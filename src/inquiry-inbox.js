import { adminUI, adminRedirect, adminHeading, readForm } from './cms-http.js';
import { esc } from './layout.js';

const states = { new: ['New','新咨询'], 'in-progress': ['In progress','处理中'], closed: ['Closed','已关闭'] };
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

function validDate(date) {
  if (!datePattern.test(date)) return false;
  try {
    return new Date(date + 'T00:00:00Z').toISOString().slice(0,10) === date;
  } catch {
    return false;
  }
}

function stateOptions(current,t) {
  return Object.entries(states).map(([key, label]) => `<option value="${key}"${key === current ? ' selected' : ''}>${t(...label)}</option>`).join('');
}

export async function inquiryInbox(request, db, user, role) {
  const { page, t } = adminUI(request);
  const intro = `<p class="breadcrumb"><a href="/admin/inquiries/">${t('Back to inquiries','返回咨询收件箱')}</a></p>`;
  if (role !== 'admin') return page(t('<h1>Administrator access required</h1>','<h1>需要管理员权限</h1>'), 403);
  const url = new URL(request.url);
  const detail = /^\/admin\/inquiries\/([^/]+)\/$/.exec(url.pathname);
  const id = detail?.[1];
  if (id && !uuidPattern.test(id)) return page(t('<h1>Inquiry not found</h1>','<h1>找不到咨询</h1>'), 404);
  if (request.method === 'POST') {
    if (!id) return page(t('<h1>Method not allowed</h1>','<h1>不支持此请求方式</h1>'), 405);
    if (request.headers.get('origin') !== url.origin) return page(t('<h1>Request rejected</h1>','<h1>请求已拒绝</h1>'), 403);
    const form = await readForm(request);
    const next = form?.get('status');
    const version = form?.get('version');
    if (!Object.hasOwn(states, next) || !/^[1-9]\d{0,9}$/.test(version || '')) return page(t('<h1>Check the inquiry status</h1>','<h1>请检查咨询状态</h1>'), 422);
    const [updated] = await db.batch([
      db.prepare(`UPDATE inquiries SET status=?, version=version+1, updated_at=CURRENT_TIMESTAMP
        WHERE id=? AND version=? AND status<>? AND EXISTS (SELECT 1 FROM memberships WHERE user_id=? AND role='admin')`).bind(next, id, Number(version), next, user),
      db.prepare(`INSERT INTO audit_events (actor,action,subject,revision) SELECT ?,'inquiry-status',?,? WHERE changes()=1`).bind(user, id, next)
    ]);
    if (updated.meta.changes !== 1) return page(`<h1>${t('Inquiry status unchanged','咨询状态未更改')}</h1><p>${t('Reload the inquiry to check its current status.','请重新打开咨询以查看当前状态。')}</p><p><a href="/admin/inquiries/${id}/">${t('Open inquiry','打开咨询')}</a></p>`, 409);
    return adminRedirect('/admin/inquiries/' + id + '/');
  }

  if (request.method !== 'GET') return page(t('<h1>Method not allowed</h1>','<h1>不支持此请求方式</h1>'), 405);
  if (id) {
    const lead = await db.prepare('SELECT id,name,email,phone,service_id,message,locale,status,version,created_at FROM inquiries WHERE id=?').bind(id).first();
    if (!lead) return page(intro + t('<h1>Inquiry not found</h1>','<h1>找不到咨询</h1>'), 404);
    const details = [
      [t('Received (UTC)','收到时间（UTC）'), lead.created_at],
      [t('Language','语言'), lead.locale === 'zh-Hans-SG' ? '简体中文' : 'English'],
      [t('Name','姓名'), lead.name], [t('Email','邮箱'), lead.email],
      [t('Phone','电话'), lead.phone], [t('Service interest','感兴趣的服务'), lead.service_id]
    ];
    return page(intro + adminHeading(t('Inquiry details','咨询详情')) + `
      <section><dl class="details">${details.map(([label,value]) => `<dt>${label}</dt><dd>${esc(value || '—')}</dd>`).join('')}</dl>
      <h2>${t('Message','咨询留言')}</h2><p class="inquiry-message">${esc(lead.message)}</p></section>
      <section><h2>${t('Handling status','处理状态')}</h2><form method="post"><label>${t('Status','状态')}<select name="status">${stateOptions(lead.status,t)}</select></label>
      <input type="hidden" name="version" value="${lead.version}"><button>${t('Update status','更新状态')}</button></form></section>`, 200, ['inquiries', role]);

  }

  if (url.pathname !== '/admin/inquiries/') return page(t('<h1>Page not found</h1>','<h1>找不到页面</h1>'), 404);
  const status = url.searchParams.get('status') || '';
  const date = url.searchParams.get('date') || '';
  const pageNumber = Number(url.searchParams.get('page') || 1);
  if ((status && !Object.hasOwn(states, status)) || (date && !validDate(date)) ||
      !Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > 1000) return page(t('<h1>Invalid inquiry filters</h1><p><a href="/admin/inquiries/">Clear filters</a></p>','<h1>筛选条件无效</h1><p><a href="/admin/inquiries/">清除筛选条件</a></p>'), 400);
  const where = [];
  const params = [];
  if (status) {
    where.push('status=?');
    params.push(status);
  }
  if (date) {
    where.push("created_at>=? AND created_at<datetime(?,'+1 day')");
    params.push(date + ' 00:00:00', date);
  }
  const pageSize = 25;
  const result = await db.prepare(`SELECT id, name, locale, status, created_at FROM inquiries
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC,id DESC LIMIT ? OFFSET ?`)
    .bind(...params, pageSize + 1, (pageNumber - 1) * pageSize).all();
  const entries = result.results.slice(0, pageSize);
  const cursor = (target, label) => {
    const query = new URLSearchParams();
    if (status) query.set('status', status);
    if (date) query.set('date', date);
    query.set('page', target);
    return `<a href="/admin/inquiries/?${esc(query)}">${label}</a>`;
  };
  return page(adminHeading(t('Inquiries','咨询收件箱'), t('Open an inquiry to read the message and update its status.','打开咨询以查看留言并更新处理状态。')) + `
    <section><form method="get" action="/admin/inquiries/"><div class="fields"><label>${t('Status','状态')}<select name="status"><option value="">${t('All statuses','所有状态')}</option>${stateOptions(status,t)}</select></label>
    <label>${t('Received date (UTC)','收到日期（UTC）')}<input name="date" type="date" value="${esc(date)}"></label></div><button>${t('Apply filters','应用筛选')}</button></form></section>
    <section><h2>${t('Results','结果')}</h2>${entries.length ? `<ul class="history">${entries.map(row => `<li><div><a href="/admin/inquiries/${row.id}/">${esc(row.name)}</a>
    <br><small>${esc(row.created_at)} UTC · ${row.locale === 'zh-Hans-SG' ? 'ZH' : 'EN'}</small></div><strong class="badge${row.status === 'new' ? ' draft' : ''}">${t(...states[row.status])}</strong></li>`).join('')}</ul>` :
    `<p>${t('No inquiries match your filters.','没有符合筛选条件的咨询。')}</p>`}
    <nav class="links" aria-label="${t('Result pages','结果分页')}">${pageNumber > 1 ? cursor(pageNumber - 1, t('Previous page','上一页')) : ''}${result.results.length > pageSize && pageNumber < 1000 ? cursor(pageNumber + 1, t('Next page','下一页')) : ''}</nav></section>`, 200, ['inquiries', role]);
}
