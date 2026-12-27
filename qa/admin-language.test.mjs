import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../dist/server/index.js';
import { localD1 } from './d1.mjs';

const origin = 'https://staging.example';

test('Admin uses only English and Simplified Chinese and preserves the editing scope when switched', async t => {
  const DB = localD1();
  t.after(() => DB.close());
  await DB.prepare("INSERT INTO memberships (user_id,role) VALUES ('layout-owner','admin')").run();
  const request = (path, { cookie, body, env = { DB } } = {}) => worker.fetch(new Request(origin + path, {
    headers: { 'oai-authenticated-user-id': 'layout-owner', Origin: origin, ...(cookie && { Cookie: cookie }) },
    ...(body && { method: 'POST', body: new URLSearchParams(body) })
  }), env);
  const zh = await request('/admin/content/?item=page-home&scope=en&ui=zh');
  assert.equal(zh.status, 200);
  assert.equal(zh.headers.get('Content-Language'), 'zh-Hans');
  assert.match(zh.headers.get('Set-Cookie'), /asl-admin-lang=zh; Path=\/admin\/; Max-Age=\d+; Secure; HttpOnly; SameSite=Lax/);
  const entry = await zh.text();
  assert.match(entry, /lang="zh-Hans"/);
  assert.match(entry, /<h2>English<\/h2>/);
  assert.match(entry, /<button>保存草稿<\/button>/);
  assert.match(entry, /item=page-home&amp;scope=en&amp;ui=en/);

  const paths = [
    ['/admin/', 'Website admin', '网站管理'],
    ['/admin/?view=pricing', 'Training fees', '训练费用'],
    ['/admin/?view=history', 'Versions', '版本'],
    ['/admin/content/', 'Find content', '查找内容'],
    ['/admin/content/?new=resource', 'Save new draft', '保存新草稿'],
    ['/admin/content/?item=menu&scope=shared', 'Link order', '链接顺序'],
    ['/admin/content/?item=service-life-skills&scope=zh', 'Focus areas', '训练重点'],
    ['/admin/inquiries/', 'Apply filters', '应用筛选'],
    ['/admin/members/', 'Update access', '更新权限'],
    ['/admin/storage/', 'Run storage check', '运行存储检查']
  ];
  for (const [path, english, chinese] of paths) {
    const es = await request(path);
    const cs = await request(path, { cookie: 'asl-admin-lang=zh' });
    assert.equal(es.status, 200, path);
    assert.equal(cs.status, 200, path);
    assert.equal(es.headers.get('Content-Language'), 'en', path);
    assert.equal(cs.headers.get('Content-Language'), 'zh-Hans', path);
    const enHtml = await es.text();
    const zhHtml = await cs.text();
    assert.ok(enHtml.includes(english), path);
    assert.ok(zhHtml.includes(chinese), path);
    for (const html of [enHtml, zhHtml]) {
      assert.doesNotMatch(html, /<html lang="vi"|Tổng quan|Bảng giá|Lưu bản nháp|Nội dung website|Hộp thư tư vấn/u, path);
      assert.match(html, />English</, path);
      assert.match(html, />简体中文</, path);
    }
  }
  const invalid = await request('/admin/?ui=vi');
  assert.equal(invalid.headers.get('Content-Language'), 'en');
  assert.equal(invalid.headers.has('Set-Cookie'), false);
  const backToEnglish = await request('/admin/inquiries/?status=closed&ui=en', { cookie: 'asl-admin-lang=zh' });
  assert.match(backToEnglish.headers.get('Set-Cookie'), /asl-admin-lang=en;/);
  assert.match(await backToEnglish.text(), /status=closed&amp;ui=zh/);

  const save = await request('/admin/content/?item=page-home&scope=en', {
    cookie: 'asl-admin-lang=zh', body: { action: 'save', expected: '', title: 'QA title' }
  });
  assert.equal(save.status, 303);
  const saved = await request(save.headers.get('Location'), { cookie: 'asl-admin-lang=zh' });
  assert.match(await saved.text(), /草稿已保存/);
  const fail = await request('/admin/', { cookie: 'asl-admin-lang=zh', env: {} });
  assert.equal(fail.status, 503);
  assert.match(await fail.text(), /数据库不可用/);
});
