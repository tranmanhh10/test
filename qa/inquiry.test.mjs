import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../dist/server/index.js';
import { localD1 } from './d1.mjs';

const origin = 'https://staging.example';
const language = ['/contact-us/', '/zh/contact-us/'];
const idHeader = 'oai-authenticated-user-id';

test('staging only accepts synthetic submissions by Admin and records one inquiry on retry', async (t) => {
  const DB = localD1();
  t.after(() => DB.close());
  await DB.prepare("INSERT INTO memberships (user_id,role) VALUES ('test-admin','admin'),('test-editor','editor')").run();
  const env = { DB, INQUIRY_MODE: 'staging', INQUIRY_RECEIPT_SECRET: 'test fixture only never a hosted signing key' };
  const send = (path, user, options = {}, active = env) => worker.fetch(new Request(origin + path, {
    ...options,
    headers: { ...(user ? { [idHeader]: user } : {}), ...options.headers }
  }), active);
  const fields = { name: 'Fictional <Example>', email: 'fictional@example.test', phone: '', service: 'puppy-foundation', message: 'Synthetic inbox check', idempotencyKey: crypto.randomUUID() };
  const post = (path, body = fields, user = 'test-admin', active = env) => send(path, user, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(body)
  }, active);

  for (const path of language) {
    assert.match(await (await send(path, 'test-admin')).text(), /data-enabled="true"/);
    assert.match(await (await send(path, 'test-editor')).text(), /data-enabled="false"/);
  }
  assert.equal((await post(language[0], fields, '')).status, 503);
  assert.equal((await post(language[0], fields, 'test-editor')).status, 503);
  assert.equal((await post(language[0], { ...fields, email: 'accidental@example.com' })).status, 422);
  assert.equal((await post(language[0], { ...fields, website: 'unrequested' })).status, 422);
  assert.equal((await post(language[0], fields, 'test-admin', { ...env, INQUIRY_MODE: '' })).status, 503);
  const outcomes = await Promise.all([post(language[0]), post(language[1])]);
  assert.deepEqual(outcomes.map(result => result.status), [200, 200]);
  assert.deepEqual(await Promise.all(outcomes.map(async result => (await result.json()).redirect)), ['/thank-you/', '/zh/thank-you/']);
  assert.equal((await post(language[1], { ...fields, message: 'A changed payload' })).status, 409);
  const { id, locale, submission_key: key } = await DB.prepare('SELECT id,locale,submission_key FROM inquiries').first();
  assert.ok(['en-SG','zh-Hans-SG'].includes(locale));
  assert.notEqual(key, fields.idempotencyKey);
  assert.equal((await DB.prepare('SELECT count(*) AS total FROM inquiries').first()).total, 1);
  for (const [index, result] of outcomes.entries()) {
    const cookie = result.headers.get('Set-Cookie').split(';')[0];
    const page = await send(index ? '/zh/thank-you/' : '/thank-you/', 'test-admin', { headers: { Cookie: cookie } });
    assert.match(await page.text(), index ? /我们已收到您的咨询/ : /We have received your inquiry/);
  }
  assert.equal((await send('/admin/inquiries/', 'test-editor')).status, 403);
  assert.equal((await send('/admin/inquiries/' + id + '/', 'test-editor')).status, 403);
  assert.equal((await send('/admin/inquiries/' + id + '/')).status, 303);
  const detail = await (await send('/admin/inquiries/' + id + '/', 'test-admin')).text();
  assert.match(detail, /Fictional &lt;Example&gt;/);
  assert.doesNotMatch(detail, /<Example>/);
  const update = (target, version) => send('/admin/inquiries/' + id + '/', 'test-admin', {
    method: 'POST', headers: { Origin: origin }, body: new URLSearchParams({ status: target, version })
  });
  assert.equal((await update('in-progress', 1)).status, 303);
  assert.equal((await update('closed', 1)).status, 409);
  assert.equal((await update('closed', 2)).status, 303);
  assert.equal((await update('new', 3)).status, 303);
  assert.match(await (await send('/admin/inquiries/?status=new', 'test-admin')).text(), /Fictional/);
  assert.doesNotMatch(await (await send('/admin/inquiries/?status=closed', 'test-admin')).text(), /Fictional/);
  assert.equal((await send('/admin/inquiries/?date=2026-11-31', 'test-admin')).status, 400);
  assert.deepEqual((await DB.prepare('SELECT revision FROM audit_events WHERE action=\'inquiry-status\'').all()).results.map(event => event.revision), ['in-progress','closed','new']);

  for (let i = 0; i < 7; i++) {
    const next = await post(language[i % 2], { ...fields, idempotencyKey: crypto.randomUUID() });
    assert.equal(next.status, 200);
  }
  assert.equal((await post(language[0], { ...fields, idempotencyKey: crypto.randomUUID() })).status, 429);
  assert.equal((await post(language[0])).status, 200);
  assert.equal((await DB.prepare('SELECT count(*) AS total FROM inquiries').first()).total, 8);
});

test('write failure preserves retry key and never returns a success cookie', async (t) => {
  const DB = localD1();
  t.after(() => DB.close());
  await DB.prepare("INSERT INTO memberships (user_id,role) VALUES ('admin','admin')").run();
  const original = DB.batch;
  const env = { DB, INQUIRY_MODE: 'staging', INQUIRY_RECEIPT_SECRET: 'test fixture only never a hosted signing key' };
  const fields = { name: 'Fictional Example', email: 'fictional@example.test', message: 'Synthetic failure fixture', idempotencyKey: crypto.randomUUID() };
  const post = () => worker.fetch(new Request(origin + '/zh/contact-us/', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin, [idHeader]: 'admin' }, body: JSON.stringify(fields)
  }), env);
  DB.batch = () => Promise.reject(Error('Fictional storage failure'));
  const log = t.mock.method(console, 'error', () => {});
  const failed = await post();
  assert.equal(failed.status, 502);
  assert.equal(failed.headers.get('Set-Cookie'), null);
  assert.deepEqual(log.mock.calls[0].arguments, ['ASL_INQUIRY_WRITE_FAILED']);
  DB.batch = original;
  assert.equal((await post()).status, 200);
  assert.equal((await post()).status, 200);
  assert.equal((await DB.prepare('SELECT count(*) AS total FROM inquiries').first()).total, 1);
});
