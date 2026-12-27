import { contentRoutes, editContent } from './cms-editor.js';
import { inquiryInbox } from './inquiry-inbox.js';
import { active, applyRelease, baseline, draft, historyLimit, initialize, saveDraft, snapshot } from './cms-store.js';
import { esc, icon } from './layout.js';
import { manageMembers } from './cms-members.js';
import { imageAdmin } from './image-admin.js';
import { imagePaths } from './image-store.js';
import { adminUI, adminRedirect, adminHeading, adminSections, cmsIdentity, previewLabel, readForm, verificationNotice } from './cms-http.js';

const routes = ['/', '/pricing/', '/faq/', '/services/puppy-foundation/', '/zh/', '/zh/pricing/', '/zh/faq/', '/zh/services/puppy-foundation/'];
const allRoutes = contentRoutes.flatMap(path => [path, '/zh' + path]);
const labels = {
  puppyCents: ['Puppy training package (SGD)', '幼犬训练套餐（新元）'],
  sessionCents: ['Individual session (SGD)', '单次训练（新元）'],
  sessions: ['Number of sessions','训练次数'], weeks: ['Number of weeks','周数'],
  minMinutes: ['Minimum duration (minutes)','最短时长（分钟）'], maxMinutes: ['Maximum duration (minutes)','最长时长（分钟）']
};
export function cmsRole(db, user) {
  return db.prepare('SELECT role FROM memberships WHERE user_id=?').bind(user).first('role');
}

const button = (label, action, fields) => `<form method="post" action="/admin/"><input type="hidden" name="action" value="${action}">${fields}<button>${label}</button></form>`;
const hidden = (key, value) => `<input type="hidden" name="${key}" value="${esc(value)}">`;

function valuesFrom(form) {
  const data = {};
  for (const key of Object.keys(labels)) {
    const raw = form.get(key);
    const money = key.endsWith('Cents');
    if (typeof raw !== 'string' || !(money ? /^\d{1,6}(\.\d{1,2})?$/ : /^\d{1,3}$/).test(raw)) return null;
    data[key] = money ? Math.round(Number(raw) * 100) : Number(raw);
    if (data[key] <= 0) return null;
  }
  if (data.maxMinutes < data.minMinutes) return null;
  return { ...data, currency: 'SGD' };
}

function previewLinks(revision, t) {
  return routes.map(path => `<li><a href="/admin/preview/?path=${encodeURIComponent(path)}&amp;revision=${encodeURIComponent(revision)}" target="_blank" rel="noopener">${esc(previewLabel(path,t))}</a></li>`).join('');
}

function conflict({ page, t }) {
  return page(t('<h1>Version conflict</h1><p>Another change was saved after you opened this form. Copy any changes you need, then <a href="/admin/">open the latest version</a>.</p>', '<h1>版本冲突</h1><p>打开表单后，已有其他更改保存。请复制需要保留的内容，再<a href="/admin/">打开最新版本</a>。</p>'), 409);
}

export async function admin(request, env, render) {
  const ui = adminUI(request);
  const { page, t } = ui;
  const url = new URL(request.url);
  const user = cmsIdentity(request);
  if (!user) return url.pathname === '/admin/api/' || url.pathname === '/admin/login/' || request.method !== 'GET' ?
    page(t('<h1>Sign in required</h1>', '<h1>请先登录</h1>'), 401) : adminRedirect('/admin/login/?return_to=' + encodeURIComponent(url.pathname + url.search));
  if (!env.DB) return page(t('<h1>Database binding unavailable</h1>', '<h1>数据库不可用</h1>'), 503);
  const role = await cmsRole(env.DB, user);

  if (!role) {
    const eligible = env.CMS_FIRST_ADMIN_ID && env.CMS_FIRST_ADMIN_ID === user;
    if (request.method === 'POST' && eligible && url.pathname === '/admin/setup/' &&
        request.headers.get('origin') === url.origin && (await readForm(request))?.get('action') === 'activate') {
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO memberships (user_id,role) SELECT ?, 'admin' WHERE NOT EXISTS (SELECT 1 FROM memberships)`).bind(user),
        env.DB.prepare(`INSERT INTO audit_events (actor,action,subject) SELECT ?,'bootstrap',? WHERE changes()=1`).bind(user, user)
      ]);
      return adminRedirect('/admin/');
    }
    if (request.method !== 'GET' || (url.pathname !== '/admin/' && url.pathname !== '/admin/setup/')) return page(t('<h1>Access restricted</h1>', '<h1>访问受限</h1>'), 403);
    const initialized = await env.DB.prepare('SELECT 1 FROM memberships LIMIT 1').first();
    if (initialized) return page(t('<h1>Admin access required</h1><p>Ask an administrator to assign your account a role.</p><p>Your Site account ID</p><code>', '<h1>需要后台访问权限</h1><p>请管理员为你的账号分配角色。</p><p>你的 Site 账号 ID</p><code>') + esc(user) + '</code>', 403);
    const status = env.BUCKET ? t('Connected','已连接') : t('Unavailable','不可用');
    return page(`<h1>${t('Set up your first administrator','设置首位管理员')}</h1><p>${t('Your Site account ID','你的 Site 账号 ID')}</p><code>${esc(user)}</code><p>${t('Database ready · Media storage','数据库已就绪 · 媒体存储')} · ${status}</p>
      ${eligible ? `<form method="post" action="/admin/setup/"><input type="hidden" name="action" value="activate"><button>${t('Activate this account','激活此账号')}</button></form>` : t('<p>Ask the site owner to approve your Site account ID.</p>', '<p>请联系网站所有者批准你的 Site 账号 ID。</p>')}`, eligible ? 200 : 403);
  }

  if (url.pathname.startsWith(imagePaths.library) || url.pathname.startsWith(imagePaths.admin)) {
    return imageAdmin(request,env.IMAGES,role,user);
  }
  const db = env.DB;
  if (url.pathname.startsWith('/admin/inquiries/')) return inquiryInbox(request, db, user, role);
  if (url.pathname === '/admin/members/') return manageMembers(request, db, role, user);
  if (url.pathname === '/admin/storage/') {
    if (role !== 'admin') return page(t('<h1>Administrator access required</h1>', '<h1>需要管理员权限</h1>'), 403);
    return verifyStorage(request, env, role, ui);
  }
  const current = await active(db);
  if (url.pathname === '/admin/content/') return editContent(request, env, render, current, role, user);
  const saved = await draft(db, 'prices', 'shared');
  if (url.pathname === '/admin/preview/' && request.method === 'GET') {
    const path = url.searchParams.get('path');
    if (!routes.includes(path) || !saved || saved.id !== url.searchParams.get('revision')) return page(t('<h1>Preview unavailable</h1><p><a href="/admin/">Open the current draft</a></p>', '<h1>无法查看预览</h1><p><a href="/admin/?view=pricing">打开当前价格草稿</a></p>'), 404);
    return render(new Request(url.origin + path), env, {
      id: 'draft-' + saved.id,
      items: { ...current.items, 'prices/shared': saved }
    });
  }

  if (url.pathname !== '/admin/') return page(t('<h1>Page not found</h1>', '<h1>找不到页面</h1>'), 404);
  if (request.method === 'POST') {
    if (request.headers.get('origin') !== url.origin) return page(t('<h1>Request rejected</h1>', '<h1>请求已拒绝</h1>'), 403);
    if (!(request.headers.get('content-type') || '').startsWith('application/x-www-form-urlencoded')) return page(t('<h1>Unsupported form</h1>', '<h1>不支持此表单格式</h1>'), 415);
    const form = await readForm(request);
    if (!form) return page(t('<h1>Form is too large or has an unsupported format</h1>', '<h1>表单过大或格式不受支持</h1>'), 400);
    const action = form.get('action');
    if (action === 'save-price') {
      const data = valuesFrom(form);
      if (!data) return page(t('<h1>Check the pricing fields</h1><p>Enter amounts above zero and a valid duration. Go back to review your entries.</p>', '<h1>请检查价格字段</h1><p>请输入大于零的金额及有效时长，然后返回检查填写内容。</p>'), 422);
      if (current.id === 'base') await initialize(db, user);
      if (!await saveDraft(db, 'prices', 'shared', data, form.get('expected') || '', user)) return conflict(ui);
      return adminRedirect('/admin/?view=pricing&saved=1');
    }
    if (role !== 'admin') return page(t('<h1>Administrator access required</h1>', '<h1>需要管理员权限</h1>'), 403);
    if (form.get('expected') !== current.id) return conflict(ui);
    if (action === 'publish' && saved?.id === form.get('revision')) {
      const candidate = { ...current, items: { ...current.items, 'prices/shared': saved } };
      if (!await preflight(routes, render, url.origin, env, candidate)) return page(t('<h1>Publication check failed</h1><p><a href="/admin/">Return to draft</a></p>', '<h1>发布前检查未通过</h1><p><a href="/admin/?view=pricing">返回价格草稿</a></p>'), 422);
      const id = await applyRelease(db, { expected: current.id, revisions: [saved.id], user });
      return id ? adminRedirect('/admin/?verify=' + id) : conflict(ui);
    }
    if (action === 'restore') {
      const restore = form.get('release');
      const target = typeof restore === 'string' ? await snapshot(db, restore) : null;
      if (!target || !await preflight(allRoutes, render, url.origin, env, target)) return page(t('<h1>Restore candidate unavailable</h1>', '<h1>无法恢复所选版本</h1>'), 422);
      const id = await applyRelease(db, { expected: current.id, restore, user });
      return id ? adminRedirect('/admin/?verify=' + id) : conflict(ui);
    }
    return page(t('<h1>Action unavailable</h1>', '<h1>此操作不可用</h1>'), 400);
  }

  if (request.method !== 'GET') return page(t('<h1>Method not allowed</h1>', '<h1>不支持此请求方式</h1>'), 405);
  const view = url.searchParams.get('view');
  const verify = url.searchParams.get('verify');
  const notice = verify === current.id ? verificationNotice(verify, allRoutes, t) : '';
  if (view === 'pricing') return pricingPage(current, saved, role, url.searchParams.has('saved'), ui);
  if (view === 'history') {
    if (role !== 'admin') return page(t('<h1>Administrator access required</h1>', '<h1>需要管理员权限</h1>'), 403);
    const { results } = await db.prepare('SELECT id,created_at,restored_from FROM releases ORDER BY rowid DESC LIMIT ?').bind(historyLimit).all();
    return historyPage(current, results, role, ui);
  }
  return overviewPage(role, notice, saved, ui);
}

function overviewPage(role, notice, priceDraft, { page, t }) {
  const help = {
    content: t('Edit pages, services, frequently asked questions and resources.','编辑网站页面、服务、常见问题和资源。'),
    prices: t('Update prices and session durations in both languages.','统一编辑两种语言版本的价格和训练时长。'),
    inquiries: t('Read inquiries and update their status. Staging uses test data.','查看咨询并更新处理状态。测试环境使用测试数据。'),
    history: t('Review published versions and restore an earlier release.','查看已发布的版本或恢复到较早的版本。')
  };
  const shortcuts = adminSections.filter(([key, , , , , restricted]) => help[key] && (!restricted || role === 'admin'));
  return page(adminHeading(t('Website admin','网站管理'), t('Choose what you want to work on.','请选择要处理的事项。')) + notice + `
    <div class="task-grid">${shortcuts.map(([key,path,en,zh,symbol]) => `<a class="task-card" href="${esc(path)}">
    <span class="task-icon">${icon(symbol)}</span><div><h2>${t(en,zh)}</h2><p>${help[key]}</p>
    ${key === 'prices' && priceDraft ? `<span class="badge draft">${t('Draft available','有草稿')}</span>` : ''}</div></a>`).join('')}</div>
    <section class="workflow"><h2>${t('How to update the website','如何更新网站')}</h2><ol>
      <li><strong>${t('Save a draft','保存草稿')}</strong><span>${t('Edit the content and save your changes.','编辑内容并保存更改。')}</span></li>
      <li><strong>${t('Preview','预览')}</strong><span>${t('Check the English and Chinese pages.','检查英文和中文页面。')}</span></li>
      <li><strong>${t('Publish','发布')}</strong><span>${role === 'admin' ? t('Publish the reviewed draft to the website.','将已检查的草稿发布到网站。') : t('Ask an administrator to review and publish.','请管理员审核并发布。')}</span></li>
    </ol></section>`, 200, ['overview', role]);
}

function pricingPage(current, saved, role, justSaved, { page, t }) {
  const price = saved?.value ?? current.items['prices/shared']?.value ?? baseline.prices;
  const expected = saved?.id ?? current.items['prices/shared']?.id ?? 'initial-prices';
  const inputs = Object.entries(labels).map(([key, label]) => {
    const money = key.endsWith('Cents');
    return `<label>${t(...label)}<input name="${key}" type="number" step="${money ? '0.01' : '1'}" min="${money ? '0.01' : '1'}" value="${price[key] / (money ? 100 : 1)}" required></label>`;
  });
  return page(adminHeading(t('Pricing','价格'), t('Prices and session durations apply to both languages.','价格和训练时长适用于两种语言版本。')) + `
    ${justSaved && saved ? `<p role="status">${t('Pricing draft saved.','价格草稿已保存。')}</p>` : ''}
    <section><div class="section-head"><h2>${t('Training fees','训练费用')}</h2>${saved ? `<span class="badge draft">${t('Draft','草稿')}</span>` : ''}</div>
    <form method="post" action="/admin/"><div class="fields price-fields">${inputs.join('')}</div>
    ${hidden('expected', expected)}${hidden('action', 'save-price')}<button>${t('Save draft','保存草稿')}</button></form></section>
    ${saved ? `<section class="review"><h2>${t('Preview and publish','预览和发布')}</h2><ul class="preview-links">${previewLinks(saved.id,t)}</ul>
      ${role === 'admin' ? button(t('Publish pricing','发布价格'), 'publish', hidden('expected', current.id) + hidden('revision', saved.id)) :
      `<p>${t('An administrator can publish this draft.','管理员可以发布此草稿。')}</p>`}</section>` : ''}`, 200, ['prices', role]);
}

function historyPage(current, history, role, { page, t }) {
  return page(adminHeading(t('Publishing history','发布历史'), t('Restoring replaces the published website content with the selected version.','恢复操作会将网站已发布的内容替换为所选版本。')) + `
    <section><h2>${t('Versions','版本')}</h2>${history.length ? `<ul class="history">${history.map(row => `<li>
    <div><strong>${esc(row.created_at)} UTC</strong> ${row.id === current.id ? `<span class="badge live">${t('Published','正在显示')}</span>` : ''}
    <p class="muted">${row.restored_from ? t('Restored version','恢复的版本') : t('Published version','已发布版本')} · ${esc(row.id.slice(0, 8))}</p></div>
    ${row.id !== current.id ? `<details class="restore"><summary>${t('Restore','恢复')}</summary><p>${t('Use this version for both languages?','是否将此版本应用于两种语言？')}</p>${button(t('Confirm restore','确认恢复'), 'restore', hidden('expected', current.id) + hidden('release', row.id))}</details>` : ''}</li>`).join('')}</ul>`
      : `<p class="muted">${t('No edits have been published. The website displays the original content.','尚未发布任何修改。网站正在显示原始内容。')}</p>`}</section>`, 200, ['history', role]);
}

async function preflight(paths, render, origin, env, data) {
  const responses = await Promise.all(paths.map(path => render(new Request(origin + path), env, data)));
  return responses.every((result, i) => result.status === (paths[i].endsWith('/404/') ? 404 : 200) && result.headers.get('X-ASL-Revision') === data.id);
}

async function verifyStorage(request, env, role, { page, t }) {
  if (request.method === 'GET') {
    return page(adminHeading(t('Storage check','存储检查'), t('Check D1 and write, read and remove a temporary R2 file.','检查 D1，并在 R2 中写入、读取和清理一个临时文件。')) +
      `<section><form method="post" action="/admin/storage/"><button>${t('Run storage check','运行存储检查')}</button></form></section>`, 200, ['storage', role]);
  }
  if (request.method !== 'POST') return page(t('<h1>Method not allowed</h1>', '<h1>不支持此请求方式</h1>'), 405);
  if (request.headers.get('origin') !== new URL(request.url).origin) return page(t('<h1>Request rejected</h1>', '<h1>请求已拒绝</h1>'), 403);
  if (!env.BUCKET) return page(t('<h1>Media binding unavailable</h1>', '<h1>媒体存储不可用</h1>'), 503);
  const key = 'diagnostics/' + crypto.randomUUID();
  const marker = crypto.randomUUID();
  let ok = false;
  try {
    const schema = await env.DB.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name='active_release'").first('name');
    await env.BUCKET.put(key, marker);
    const object = await env.BUCKET.get(key);
    ok = Boolean(schema && object && await object.text() === marker);
  } catch {
    console.error('ASL_STORAGE_CHECK_FAILED');
  } finally {
    try {
      await env.BUCKET.delete(key);
    } catch {
      ok = false;
      console.error('ASL_STORAGE_CLEANUP_FAILED');
    }
  }
  return ok ? page(t('<h1>Storage check passed</h1><p role="status">D1 schema available. R2 write, read and cleanup succeeded.</p>', '<h1>存储检查通过</h1><p role="status">D1 数据库结构可用。R2 写入、读取和清理均成功。</p>'), 200, ['storage', role]) :
    page(t('<h1>Storage check failed</h1><p><a href="/admin/storage/">Return to storage check</a></p>', '<h1>存储检查未通过</h1><p><a href="/admin/storage/">返回存储检查</a></p>'), 503);
}
