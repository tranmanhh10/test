export const historyLimit = 40;

export const baseline = {
  prices: { puppyCents: 135000, sessionCents: 15000, sessions: 10, weeks: 10, minMinutes: 60, maxMinutes: 75, currency: 'SGD' }
};

const bind = (db, sql, ...params) => db.prepare(sql).bind(...params);

export async function active(db) {
  if (!db) return { id: 'base', items: {} };
  const { results } = await db.prepare(`
    SELECT a.release_id, i.item_id || '/' || i.scope AS slot, r.payload, r.id
    FROM active_release a
    LEFT JOIN release_items i ON i.release_id = a.release_id
    LEFT JOIN revisions r ON r.id = i.revision_id
  `).all();
  return {
    id: results[0]?.release_id || 'base',
    items: Object.fromEntries(results.filter(row => row.slot).map(row => [row.slot, { id: row.id, value: JSON.parse(row.payload) }]))
  };
}

export function priceData(snapshot = {}) {
  const data = snapshot.items?.['prices/shared']?.value ?? baseline.prices;
  const money = cents => (cents / 100).toLocaleString('en-SG', { maximumFractionDigits: 2, minimumFractionDigits: cents % 100 ? 2 : 0 });
  return { ...data, puppy: money(data.puppyCents), session: money(data.sessionCents), duration: [data.minMinutes, data.maxMinutes] };
}

export async function initialize(db, user) {
  return db.batch([
    bind(db, "INSERT OR IGNORE INTO content_items VALUES ('prices','settings','prices')"),
    bind(db, "INSERT OR IGNORE INTO revisions (id,item_id,scope,payload,actor) VALUES ('initial-prices','prices','shared',?,?)", JSON.stringify(baseline.prices), user),
    bind(db, "INSERT OR IGNORE INTO releases (id,actor) VALUES ('initial',?)", user),
    bind(db, "INSERT OR IGNORE INTO release_items VALUES ('initial','prices','shared','initial-prices')"),
    bind(db, "INSERT OR IGNORE INTO active_release VALUES (1,'initial')")
  ]);
}

export async function draft(db, item, scope) {
  const row = await bind(db, 'SELECT r.id,r.payload FROM drafts d JOIN revisions r ON r.id=d.revision_id WHERE d.item_id=? AND d.scope=?', item, scope).first();
  return row && { id: row.id, value: JSON.parse(row.payload) };
}

export async function saveDraft(db, item, scope, value, expected, user) {
  const id = crypto.randomUUID();
  const [created] = await db.batch([
    bind(db, `INSERT INTO revisions (id,item_id,scope,parent_id,payload,actor)
      SELECT ?,?,?,NULLIF(?,''),?,? WHERE COALESCE(
        (SELECT revision_id FROM drafts WHERE item_id=? AND scope=?),
        (SELECT i.revision_id FROM release_items i JOIN active_release a ON a.release_id=i.release_id WHERE i.item_id=? AND i.scope=?),
        '')=?`, id, item, scope, expected, JSON.stringify(value), user, item, scope, item, scope, expected),
    bind(db, `INSERT INTO drafts SELECT item_id,scope,id FROM revisions WHERE id=?
      ON CONFLICT(item_id,scope) DO UPDATE SET revision_id=excluded.revision_id`, id)
  ]);
  return created.meta.changes === 1 ? id : null;
}

export async function applyRelease(db, { expected, revisions = [], restore, user }) {
  const id = crypto.randomUUID();
  const queries = [
    bind(db, `INSERT INTO releases (id,parent_id,restored_from,actor)
      SELECT ?,release_id,?,? FROM active_release WHERE slot=1 AND release_id=?
      AND (? IS NULL OR EXISTS (SELECT 1 FROM releases WHERE id=?))
      AND ?=(SELECT count(*) FROM drafts WHERE revision_id IN (SELECT value FROM json_each(?)))`,
      id, restore || null, user, expected, restore || null, restore || null, revisions.length, JSON.stringify(revisions)),
    bind(db, 'INSERT INTO release_items SELECT ?,i.item_id,i.scope,i.revision_id FROM release_items i WHERE i.release_id=? AND EXISTS (SELECT 1 FROM releases WHERE id=?)', id, restore || expected, id)
  ];
  for (const revision of revisions) {
    queries.push(bind(db, `INSERT INTO release_items SELECT ?,r.item_id,r.scope,r.id FROM revisions r
      WHERE r.id=? AND EXISTS (SELECT 1 FROM releases WHERE id=?)
      ON CONFLICT(release_id,item_id,scope) DO UPDATE SET revision_id=excluded.revision_id`, id, revision, id));
    queries.push(bind(db, 'DELETE FROM drafts WHERE revision_id=? AND EXISTS (SELECT 1 FROM releases WHERE id=?)', revision, id));
  }
  queries.push(
    bind(db, 'UPDATE active_release SET release_id=? WHERE slot=1 AND release_id=? AND EXISTS (SELECT 1 FROM releases WHERE id=?)', id, expected, id),
    bind(db, 'INSERT INTO audit_events (actor,action,subject,revision) SELECT ?,?,?,id FROM releases WHERE id=?', user, restore ? 'restore' : 'publish', expected, id)
  );
  const [created] = await db.batch(queries);
  return created.meta.changes === 1 ? id : null;
}

export async function snapshot(db, release) {
  const entry = await bind(db, 'SELECT id FROM releases WHERE id=?', release).first();
  if (!entry) return null;
  const { results } = await bind(db, 'SELECT i.item_id,i.scope,r.id,r.payload FROM release_items i JOIN revisions r ON r.id=i.revision_id WHERE i.release_id=?', release).all();
  return { id: entry.id, items: Object.fromEntries(results.map(row => [row.item_id + '/' + row.scope, { id: row.id, value: JSON.parse(row.payload) }])) };
}
