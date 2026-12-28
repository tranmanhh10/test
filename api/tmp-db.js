import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import initSqlJs from 'sql.js';
import { emailOf, encodePassword } from '../auth/secrets.mjs';

const DB_PATH = path.join(os.tmpdir(), 'asl-cms.sqlite');
const MEDIA_DIR = path.join(os.tmpdir(), 'asl-media');
const DRIZZLE_DIR = fileURLToPath(new URL('../drizzle', import.meta.url));
const AUTH_SCHEMA_PATH = fileURLToPath(new URL('../auth/schema.sql', import.meta.url));
const WASM_PATH = fileURLToPath(new URL('../node_modules/sql.js/dist/sql-wasm.wasm', import.meta.url));

let dbPromise;

function save(db) {
  fs.writeFileSync(DB_PATH, Buffer.from(db.export()));
}

function normalize(params) {
  return params.map((p) => (p === undefined ? null : p));
}

async function getDb() {
  if (!dbPromise) {
    dbPromise = (async () => {
      const SQL = await initSqlJs({ locateFile: () => WASM_PATH });
      const exists = fs.existsSync(DB_PATH);
      const db = exists ? new SQL.Database(fs.readFileSync(DB_PATH)) : new SQL.Database();

      if (!exists) {
        const migrations = fs.readdirSync(DRIZZLE_DIR).filter((f) => f.endsWith('.sql')).sort();
        for (const file of migrations) {
          db.run(fs.readFileSync(path.join(DRIZZLE_DIR, file), 'utf8'));
        }
        db.run(fs.readFileSync(AUTH_SCHEMA_PATH, 'utf8'));
        db.run('CREATE TABLE IF NOT EXISTS demo_challenges (token_hash TEXT PRIMARY KEY, data TEXT NOT NULL, expires INTEGER NOT NULL)');

        const email = emailOf(process.env.ADMIN_EMAIL || 'admin@example.com');
        const password = process.env.ADMIN_PASSWORD || 'AdminDemoPassword123!';
        if (!email) throw new Error('Invalid ADMIN_EMAIL');
        const hash = await encodePassword(password);
        const id = 'usr_' + crypto.createHash('sha256').update(email).digest('hex').slice(0, 32);
        db.run('INSERT INTO accounts (id, email, password_hash, temporary_password) VALUES (?, ?, ?, 1)', [id, email, hash]);
        db.run("INSERT INTO memberships (user_id, role) VALUES (?, 'admin')", [id]);
        save(db);
      }
      return db;
    })();
  }
  return dbPromise;
}

function makeD1Stmt(db, sql, params = []) {
  return {
    bind: (...args) => makeD1Stmt(db, sql, normalize(args)),
    async first(col) {
      const stmt = db.prepare(sql);
      stmt.bind(params);
      const row = stmt.step() ? stmt.getAsObject() : null;
      stmt.free();
      return col && row ? row[col] : row;
    },
    async all() {
      const stmt = db.prepare(sql);
      stmt.bind(params);
      const results = [];
      while (stmt.step()) results.push(stmt.getAsObject());
      stmt.free();
      return { results };
    },
    async run() {
      db.run(sql, params);
      const changes = db.getRowsModified();
      save(db);
      return { meta: { changes } };
    },
    _execInBatch() {
      const stmt = db.prepare(sql);
      stmt.bind(params);
      const results = [];
      while (stmt.step()) results.push(stmt.getAsObject());
      stmt.free();
      return { results, meta: { changes: db.getRowsModified() } };
    }
  };
}

export async function getTmpStores() {
  const db = await getDb();
  let txDepth = 0;

  const d1 = {
    prepare: (sql) => makeD1Stmt(db, sql),
    async batch(stmts) {
      const out = [];
      db.run('BEGIN');
      try {
        for (const s of stmts) out.push(s._execInBatch());
        db.run('COMMIT');
        save(db);
        return out;
      } catch (err) {
        db.run('ROLLBACK');
        throw err;
      }
    }
  };

  const sync = {
    exec(sql) {
      db.run(sql);
      if (txDepth === 0) save(db);
    },
    prepare(sql) {
      return {
        get(...args) {
          const stmt = db.prepare(sql);
          stmt.bind(normalize(args));
          const row = stmt.step() ? stmt.getAsObject() : undefined;
          stmt.free();
          return row;
        },
        all(...args) {
          const stmt = db.prepare(sql);
          stmt.bind(normalize(args));
          const rows = [];
          while (stmt.step()) rows.push(stmt.getAsObject());
          stmt.free();
          return rows;
        },
        run(...args) {
          db.run(sql, normalize(args));
          const changes = db.getRowsModified();
          if (txDepth === 0) save(db);
          return { changes };
        }
      };
    },
    transaction(work) {
      txDepth++;
      if (txDepth === 1) db.run('BEGIN');
      try {
        const result = work();
        if (txDepth === 1) {
          db.run('COMMIT');
          save(db);
        }
        return result;
      } catch (err) {
        if (txDepth === 1) db.run('ROLLBACK');
        throw err;
      } finally {
        txDepth--;
      }
    }
  };

  return { d1, sync, bucket: tmpBucket };
}

function mediaPath(key) {
  return path.join(MEDIA_DIR, key.replace(/[^a-zA-Z0-9._/-]/g, '_'));
}

export const tmpBucket = {
  async put(key, data, options = {}) {
    const filePath = mediaPath(key);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const buf = Buffer.from(data instanceof ArrayBuffer ? new Uint8Array(data) : data);
    fs.writeFileSync(filePath, buf);
    const meta = {
      size: buf.length,
      httpEtag: `"${crypto.createHash('sha1').update(buf).digest('hex')}"`,
      httpMetadata: options.httpMetadata || {}
    };
    fs.writeFileSync(filePath + '.meta.json', JSON.stringify(meta));
  },
  async head(key) {
    const filePath = mediaPath(key);
    if (!fs.existsSync(filePath) || !fs.existsSync(filePath + '.meta.json')) return null;
    return JSON.parse(fs.readFileSync(filePath + '.meta.json', 'utf8'));
  },
  async get(key) {
    const meta = await this.head(key);
    if (!meta) return null;
    const buf = fs.readFileSync(mediaPath(key));
    return { ...meta, body: new Response(buf).body };
  },
  async delete(keys) {
    for (const key of Array.isArray(keys) ? keys : [keys]) {
      const filePath = mediaPath(key);
      fs.rmSync(filePath, { force: true });
      fs.rmSync(filePath + '.meta.json', { force: true });
    }
  }
};
