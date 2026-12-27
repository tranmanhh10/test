import { readFileSync, readdirSync } from 'node:fs';
import { backup, DatabaseSync } from 'node:sqlite';

export function localD1(file = ':memory:') {
  const sql = new DatabaseSync(file);
  sql.exec('PRAGMA foreign_keys=ON');
  sql.exec('CREATE TABLE IF NOT EXISTS local_migrations (name TEXT PRIMARY KEY)');
  const dir = new URL('../drizzle/', import.meta.url);
  for (const name of readdirSync(dir).filter(entry => entry.endsWith('.sql')).sort()) {
    if (sql.prepare('SELECT name FROM local_migrations WHERE name=?').get(name)) continue;
    sql.exec('BEGIN');
    try {
      sql.exec(readFileSync(new URL(name, dir), 'utf8'));
      sql.prepare('INSERT INTO local_migrations VALUES (?)').run(name);
      sql.exec('COMMIT');
    } catch (error) {
      sql.exec('ROLLBACK');
      throw error;
    }
  }

  const statement = (source, params) => ({
    bind: (...args) => statement(source, args),
    all: async () => ({ results: sql.prepare(source).all(...params) }),
    first: async (column) => {
      const row = sql.prepare(source).get(...params);
      return column ? row?.[column] ?? null : row ?? null;
    },
    run: async () => ({ meta: sql.prepare(source).run(...params) }),
    execute: () => {
      const query = sql.prepare(source);
      return query.columns().length ? { results: query.all(...params), meta: { changes: 0 } } : { results: [], meta: query.run(...params) };
    }
  });
  return {
    prepare: (source) => statement(source, []),
    batch: async (queries) => {
      sql.exec('BEGIN');
      try {
        const results = [];
        for (const query of queries) results.push(query.execute());
        sql.exec('COMMIT');
        return results;
      } catch (error) {
        sql.exec('ROLLBACK');
        throw error;
      }
    },
    backup: (destination) => backup(sql, destination),
    close: () => sql.close()
  };
}
