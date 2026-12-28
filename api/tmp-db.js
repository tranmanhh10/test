import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import initSqlJs from 'sql.js';

const DB_PATH = path.join(os.tmpdir(), 'asl-cms.sqlite');
const MEDIA_DIR = path.join(os.tmpdir(), 'asl-media');
const DRIZZLE_DIR = fileURLToPath(new URL('../drizzle', import.meta.url));
const WASM_PATH = fileURLToPath(new URL('../node_modules/sql.js/dist/sql-wasm.wasm', import.meta.url));

let dbPromise;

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
        db.run("INSERT OR IGNORE INTO memberships (user_id, role) VALUES ('demo-admin', 'admin')");
        fs.writeFileSync(DB_PATH, Buffer.from(db.export()));
      }
      return db;
    })();
  }
  return dbPromise;
}

function save(db) {
  fs.writeFileSync(DB_PATH, Buffer.from(db.export()));
}

function normalize(params) {
  return params.map((p) => (p === undefined ? null : p));
}

function makeStmt(db, sql, params = []) {
  return {
    bind: (...args) => makeStmt(db, sql, normalize(args)),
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

export async function getTmpD1() {
  const db = await getDb();
  return {
    prepare: (sql) => makeStmt(db, sql),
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
