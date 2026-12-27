import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import worker from '../dist/server/index.js';
import { localD1 } from './d1.mjs';
import { active, applyRelease, baseline, initialize, saveDraft } from '../src/cms-store.js';

const origin = 'https://staging.example';
const idHeader = 'oai-authenticated-user-id';
const fees = { puppyCents: '1411.75', sessionCents: '166', sessions: '11', weeks: '12', minMinutes: '67', maxMinutes: '81' };

test('first administrator, stale draft, gated preview, publish and restore across eight URLs', async (t) => {
  const DB = localD1();
  t.after(() => DB.close());
  const env = { DB, CMS_FIRST_ADMIN_ID: 'owner-a', BUCKET: {} };
  const get = (path, user) => worker.fetch(new Request(origin + path, { headers: user ? { [idHeader]: user } : {} }), env);
  const post = (path, user, fields, host = origin) => worker.fetch(new Request(origin + path, {
    method: 'POST', headers: { [idHeader]: user, Origin: host }, body: new URLSearchParams(fields)
  }), env);

  assert.equal((await get('/admin/')).status, 303);
  assert.equal((await post('/admin/setup/', 'other', { action: 'activate' })).status, 403);
  assert.equal((await post('/admin/setup/', 'owner-a', { action: 'activate' }, 'https://untrusted.invalid')).status, 403);
  assert.equal((await post('/admin/setup/', 'owner-a', { action: 'activate' })).status, 303);
  await DB.prepare("INSERT INTO memberships VALUES ('editor1','editor',CURRENT_TIMESTAMP)").run();

  assert.equal((await post('/admin/', 'editor1', { action: 'save-price', expected: 'initial-prices', ...fees })).status, 303);
  const revision = await DB.prepare('SELECT revision_id FROM drafts').first('revision_id');
  assert.ok(revision);
  assert.equal((await post('/admin/', 'editor1', { action: 'save-price', expected: 'initial-prices', ...fees })).status, 409);
  const preview = '/admin/preview/?path=%2Fzh%2Fpricing%2F&revision=' + revision;
  assert.equal((await get(preview, 'other')).status, 403);
  assert.match(await (await get(preview, 'editor1')).text(), /1,411\.75/);
  assert.match(await (await get('/zh/pricing/')).text(), /1,350/);
  const publish = { action: 'publish', expected: 'initial', revision };
  assert.equal((await post('/admin/', 'editor1', publish)).status, 403);
  const result = await post('/admin/', 'owner-a', publish);
  assert.equal(result.status, 303);
  const active = await DB.prepare('SELECT release_id FROM active_release').first('release_id');
  assert.equal(result.headers.get('Location'), '/admin/?verify=' + active);
  assert.equal((await post('/admin/', 'owner-a', publish)).status, 409);
  for (const prefix of ['', '/zh']) {
    for (const path of ['/', '/pricing/', '/faq/', '/services/puppy-foundation/']) {
      const page = await get(prefix + path);
      assert.equal(page.headers.get('X-ASL-Revision'), active);
      const html = await page.text();
      assert.match(html, /1,411\.75/);
      assert.doesNotMatch(html, /1,350/);
      if (path === '/pricing/' || path === '/faq/') {
        assert.match(html, prefix ? /67至81/ : /67–81/);
        assert.doesNotMatch(html, prefix ? /60至75/ : /60–75/);
      }
    }
  }
  assert.equal((await post('/admin/', 'owner-a', { action: 'restore', expected: active, release: 'initial' })).status, 303);
  assert.match(await (await get('/zh/pricing/')).text(), /1,350/);
  const audit = await DB.prepare('SELECT action FROM audit_events ORDER BY id').all();
  assert.deepEqual(audit.results.map(r => r.action), ['bootstrap', 'publish', 'restore']);
});

test('role changes enforce least access and storage probe cleans up', async (t) => {
  const DB = localD1();
  t.after(() => DB.close());
  await DB.prepare("INSERT INTO memberships VALUES ('owner-a','admin',CURRENT_TIMESTAMP)").run();
  const files = new Map();
  const BUCKET = {
    put: async (key, text) => files.set(key, text),
    get: async key => files.has(key) ? { text: async () => files.get(key) } : null,
    delete: async key => files.delete(key)
  };
  const run = (path, user, body) => worker.fetch(new Request(origin + path, {
    method: body ? 'POST' : 'GET', headers: { [idHeader]: user, Origin: origin }, ...(body && { body: new URLSearchParams(body) })
  }), { DB, BUCKET });

  assert.equal((await run('/admin/members/', 'owner-a', { identity: 'owner-a', role: 'editor' })).status, 409);
  assert.equal((await run('/admin/members/', 'owner-a', { identity: 'owner-a', role: 'remove' })).status, 409);
  assert.equal((await run('/admin/members/', 'owner-a', { identity: 'editor-a', role: 'editor' })).status, 303);
  assert.equal((await run('/admin/', 'editor-a')).status, 200);
  assert.equal((await run('/admin/members/', 'editor-a', { identity: 'editor-a', role: 'admin' })).status, 403);
  assert.equal((await run('/admin/storage/', 'editor-a', {})).status, 403);
  const probe = await run('/admin/storage/', 'owner-a', {});
  assert.equal(probe.status, 200);
  assert.match(await probe.text(), /Storage check passed/);
  assert.equal(files.size, 0);
  assert.equal((await run('/admin/members/', 'owner-a', { identity: 'editor-a', role: 'remove' })).status, 303);
  assert.equal((await run('/admin/', 'editor-a')).status, 403);
  assert.equal((await DB.prepare("SELECT count(*) AS n FROM audit_events WHERE action='membership'").first()).n, 2);
});

test('a superseded draft cannot activate and backup restores an earlier database snapshot', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'asl-cms-backup-'));
  const DB = localD1(join(folder, 'source.sqlite'));
  t.after(async () => {
    DB.close();
    await rm(folder, { recursive: true, force: true });
  });
  await initialize(DB, 'test-admin');
  const price = { ...baseline.prices, puppyCents: 145000 };
  const first = await saveDraft(DB, 'prices', 'shared', price, 'initial-prices', 'test-editor');
  const latest = await saveDraft(DB, 'prices', 'shared', { ...price, puppyCents: 149000 }, first, 'test-editor');
  assert.ok(first && latest);
  assert.equal(await applyRelease(DB, { expected: 'initial', revisions: [first], user: 'test-admin' }), null);
  assert.equal((await active(DB)).id, 'initial');
  const archive = join(folder, 'restored.sqlite');
  await DB.backup(archive);
  const release = await applyRelease(DB, { expected: 'initial', revisions: [latest], user: 'test-admin' });
  assert.ok(release);
  assert.equal((await active(DB)).items['prices/shared'].value.puppyCents, 149000);

  const restored = localD1(archive);
  try {
    assert.equal((await active(restored)).id, 'initial');
    assert.equal((await active(restored)).items['prices/shared'].value.puppyCents, 135000);
    assert.equal(await restored.prepare('SELECT revision_id FROM drafts').first('revision_id'), latest);
    assert.equal(await restored.prepare('SELECT COUNT(*) AS n FROM audit_events').first('n'), 0);
  } finally {
    restored.close();
  }
});
