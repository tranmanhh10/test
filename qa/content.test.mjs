import assert from 'node:assert/strict';
import test from 'node:test';
import { localD1 } from './d1.mjs';
import worker from '../dist/server/index.js';

const origin = 'https://staging.example';
async function fixture(t) {
  const DB = localD1();
  t.after(() => DB.close());
  await DB.prepare("INSERT INTO memberships (user_id,role) VALUES ('owner','admin'),('writer','editor')").run();
  const env = { DB };
  function request(path, user, fields) {
    const options = fields ? { method: 'POST', body: new URLSearchParams(fields) } : {};
    const headers = { Origin: origin, ...(user ? { 'oai-authenticated-user-id': user } : {}) };
    return worker.fetch(new Request(origin + path, { ...options, headers }), env);
  }
  async function edit(item, scope, data, user = 'writer') {
    const path = '/admin/content/?' + new URLSearchParams({ item, scope });
    const start = await request(path, user, { action: 'save', expected: '', ...data });
    assert.equal(start.status, 303);
    const revision = await DB.prepare('SELECT revision_id FROM drafts WHERE item_id=? AND scope=?').bind(item,scope).first('revision_id');
    const expected = await DB.prepare('SELECT release_id FROM active_release').first('release_id');
    return { path, revision, expected };
  }
  function publish(entry, user = 'owner') {
    return request(entry.path, user, { action: 'publish', revision: entry.revision, expected: entry.expected });
  }
  return { DB, request, edit, publish };
}

test('bilingual page draft is isolated, published with escaping and restored independently', async t => {
  const { DB, request, edit, publish } = await fixture(t);
  const enBefore = await (await request('/')).text();
  const zhBefore = await (await request('/zh/')).text();
  const draft = await edit('page-home', 'zh', {
    title: 'CMS 测试页面', description: '中文描述',
    heroTitle: '新标题 <文字> "引号"', heroSummary: '新简介', heroAlt: '狗狗'
  });
  const preview = draft.path + '&preview=%2Fzh%2F&revision=' + draft.revision;
  assert.equal((await request(preview)).status, 303);
  assert.equal((await request(preview, 'unknown')).status, 403);
  const previewBody = await (await request(preview, 'writer')).text();
  assert.match(previewBody, /新标题 &lt;文字&gt; &quot;引号&quot;/);
  assert.match(previewBody, /alt="狗狗"/);
  assert.doesNotMatch(await (await request('/zh/')).text(), /新标题/);
  assert.equal((await publish(draft, 'writer')).status, 403);
  assert.equal((await publish(draft)).status, 303);
  assert.match(await (await request('/zh/')).text(), /<title>CMS 测试页面/);
  assert.equal(await (await request('/')).text(), enBefore);
  const latest = await DB.prepare('SELECT release_id FROM active_release').first('release_id');
  assert.equal((await request('/admin/', 'owner', { action: 'restore', expected: latest, release: 'initial' })).status, 303);
  assert.equal(await (await request('/zh/')).text(), zhBefore);
});

test('structured services, resource grouping and shared contacts use active records', async t => {
  const { request, edit, publish } = await fixture(t);
  let draft = await edit('service-life-skills','shared',{
    order: '0', artwork:'life-card', relatedIds:'puppy-foundation\nbehaviour-modification', fee:'session'
  });
  assert.equal((await publish(draft)).status, 303);
  draft = await edit('service-life-skills','zh',{
    name:'新生活技能', seo:'新生活技能训练', intro:'新介绍', who:'适用对象', short:'新摘要', topics:'目标一\n目标二',
    approach:'新方法', question:'新问题？', answer:'新回答', formLabel:'新表单标签'
  });
  assert.equal((await publish(draft)).status, 303);
  const form = await (await request('/zh/contact-us/?service=life-skills')).text();
  assert.match(form, /value="life-skills" selected>新表单标签/);
  let zh = await (await request('/zh/services/life-skills/')).text();
  assert.match(zh, /新生活技能/);
  assert.match(zh, /<picture class="photograph" data-photo="life-card"><source type="image\/avif"/);
  const english = await (await request('/services/life-skills/')).text();
  assert.doesNotMatch(english, /新生活技能/);

  draft = await edit('resource-social','shared',{ order:'0', group:'videos', url:'https://example.test/new-resource', artwork:'resource-social', externalOnly:'1' });
  assert.equal((await publish(draft)).status, 303);
  zh = await (await request('/zh/resources/')).text();
  assert.match(zh, /href="https:\/\/example\.test\/new-resource"/);
  const rejected = await request('/admin/content/?item=resource-social&scope=shared','writer',{
    action:'save', expected:'', order:'0', group:'videos', url:'javascript:untrusted-text', artwork:'resource-social'
  });
  assert.equal(rejected.status, 422);
  draft = await edit('business','shared',{ email:'staging@example.test', phone:'+65 1000 1234', tel:'+6510001234' });
  assert.equal((await publish(draft)).status, 303);
  for (const path of ['/', '/zh/', '/contact-us/', '/zh/contact-us/', '/privacy/', '/zh/privacy/']) {
    const body = await (await request(path)).text();
    assert.match(body, /mailto:staging@example\.test/);
    assert.match(body, /tel:\+6510001234/);
  }
});

test('a fifth website resource requires both translations and publishes together', async t => {
  const { DB, request, publish } = await fixture(t);
  const start = '/admin/content/?new=resource';
  const shared = {
    'shared:order':'4', 'shared:group':'websites', 'shared:url':'https://example.test/fifth',
    'shared:artwork':'resource-walk', 'en:title':'Fifth website', 'en:summary':'English description'
  };
  assert.equal((await request(start,'writer',shared)).status,422);
  const created = await request(start,'writer',{...shared,'zh:title':'第五个网站','zh:summary':'中文说明'});
  assert.equal(created.status,303);
  const path = created.headers.get('Location');
  const item = new URL(path,origin).searchParams.get('item');
  const { results } = await DB.prepare("SELECT revision_id,scope FROM drafts WHERE item_id=? ORDER BY CASE scope WHEN 'shared' THEN 0 WHEN 'en' THEN 1 ELSE 2 END").bind(item).all();
  assert.equal(results.length,3);
  const bundle = JSON.stringify(results.map(row => row.revision_id));
  const revision = results[1].revision_id;
  const data = { action:'publish', expected:'initial', revision, bundle };
  assert.equal((await publish({path,revision,expected:'initial'},'writer')).status,403);
  assert.equal((await request(path,'owner',{...data,bundle:'[]'})).status,409);
  assert.doesNotMatch(await (await request('/resources/')).text(), /example\.test\/fifth/);
  const preview = path + '&preview=%2Fzh%2Fresources%2F&revision=' + revision;
  assert.match(await (await request(preview,'writer')).text(),/第五个网站/);
  assert.equal((await request(path,'owner',data)).status,303);
  for (const [route,title] of [['/resources/','Fifth website'],['/zh/resources/','第五个网站']]) {
    const html = await (await request(route)).text();
    const websites = html.split('id="websites"')[1].split('</section>')[0];
    const videos = html.split('id="videos"')[1].split('</section>')[0];
    assert.equal([...websites.matchAll(/rel="external noreferrer"/g)].length,5);
    assert.equal([...videos.matchAll(/rel="external noreferrer"/g)].length,4);
    assert.ok(websites.includes(title));
  }
});

test('contact social URLs use the current shared CMS workflow and survive an older form submission', async t => {
  const { DB, request, edit, publish } = await fixture(t);
  const path = '/admin/content/?item=business&scope=shared';
  const contacts = { email: 'staging@example.test', phone: '+65 1000 1234', tel: '+6510001234' };
  const instagram = 'https://www.instagram.com/qa-contact';
  for (const [query, label] of [['', 'Instagram URL'], ['&ui=zh', 'Instagram 链接']]) {
    const form = await (await request(path + query, 'writer')).text();
    assert.ok(form.includes(label));
    assert.match(form, /name="instagram" type="url" value="https:\/\/www\.instagram\.com\/a\.smiling\.leash"/);
    assert.match(form, /name="tiktok" type="url"/);
    assert.match(form, /name="whatsapp" type="url"/);
  }
  const rejected = await request(path, 'writer', { action: 'save', ...contacts, instagram: 'http://example.test/profile' });
  assert.equal(rejected.status, 422);
  const draft = await edit('business', 'shared', { ...contacts, instagram });
  const preview = path + '&preview=%2Fzh%2Fcontact-us%2F&revision=' + draft.revision;
  assert.ok((await (await request(preview, 'writer')).text()).includes('href="' + instagram + '"'));
  assert.ok(!(await (await request('/zh/contact-us/')).text()).includes(instagram));
  assert.equal((await publish(draft, 'writer')).status, 403);
  assert.equal((await publish(draft)).status, 303);
  assert.equal((await request(path, 'writer', { action: 'save', expected: draft.revision, ...contacts })).status, 303);
  const preserved = await DB.prepare("SELECT revision_id FROM drafts WHERE item_id='business' AND scope='shared'").first('revision_id');
  const active = await DB.prepare('SELECT release_id FROM active_release').first('release_id');
  assert.equal((await publish({ path, revision: preserved, expected: active })).status, 303);
  for (const route of ['/contact-us/', '/zh/contact-us/']) {
    const html = await (await request(route)).text();
    assert.ok(html.includes('href="' + instagram + '"'));
    assert.ok(html.includes('href="https://www.tiktok.com/@a.smiling.leash"'));
    assert.ok(html.includes('href="https://api.whatsapp.com/qr/PZ6U45QYBRIVP1"'));
  }
});
