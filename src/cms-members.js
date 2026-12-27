import { esc } from './layout.js';
import { adminUI, adminRedirect, adminHeading, readForm } from './cms-http.js';

export async function manageMembers(request, db, role, actor) {
  const { t, page } = adminUI(request);
  if (role !== 'admin') return page(t('<h1>Administrator access required</h1>','<h1>需要管理员权限</h1>'), 403);
  if (request.method === 'POST') {
    if (request.headers.get('origin') !== new URL(request.url).origin) return page(t('<h1>Request rejected</h1>','<h1>请求已拒绝</h1>'), 403);
    const form = await readForm(request);
    const target = form?.get('identity');
    const change = form?.get('role');
    if (!/^[A-Za-z0-9:_-]{1,180}$/.test(target || '') || !['editor', 'admin', 'remove'].includes(change)) {
      return page(t('<h1>Check the account ID and role</h1><p><a href="/admin/members/">Return to team access</a></p>','<h1>请检查账号 ID 和角色</h1><p><a href="/admin/members/">返回团队权限</a></p>'), 422);
    }
    // Check if account exists in accounts table
    const accountExists = await db.prepare('SELECT 1 FROM accounts WHERE id=?').bind(target).first();
    if (!accountExists) {
      return page(t('<h1>Account not found</h1><p>The User ID does not exist in the system.</p><p><a href="/admin/members/">Return to team access</a></p>','<h1>账号未找到</h1><p>该用户 ID 在系统中不存在。</p><p><a href="/admin/members/">返回团队权限</a></p>'), 404);
    }
    const protectedAdmin = `NOT EXISTS (SELECT 1 FROM memberships WHERE user_id=? AND role='admin')
      OR EXISTS (SELECT 1 FROM memberships WHERE user_id<>? AND role='admin')`;
    const write = change === 'remove'
      ? db.prepare(`DELETE FROM memberships WHERE user_id=? AND (${protectedAdmin})`).bind(target, target, target)
      : db.prepare(`INSERT INTO memberships (user_id,role) SELECT ?,? WHERE (?='admin' OR ${protectedAdmin})
        ON CONFLICT(user_id) DO UPDATE SET role=excluded.role,updated_at=CURRENT_TIMESTAMP WHERE role<>excluded.role`).bind(target, change, change, target, target);
    const [result] = await db.batch([
      write,
      db.prepare("INSERT INTO audit_events (actor,action,subject,revision) SELECT ?,'membership',?,? WHERE changes()=1").bind(actor, target, change)
    ]);
    if (result.meta.changes !== 1) return page(t('<h1>Account role unchanged</h1><p>Check the current role. At least one administrator must retain access.</p><p><a href="/admin/members/">Return to team access</a></p>','<h1>账号角色未更改</h1><p>请检查当前角色。团队必须至少保留一位管理员。</p><p><a href="/admin/members/">返回团队权限</a></p>'), 409);
    return adminRedirect('/admin/members/');
  }
  if (request.method !== 'GET') return page(t('<h1>Method not allowed</h1>','<h1>不支持此请求方式</h1>'), 405);
  // Only show memberships that have corresponding accounts
  const { results } = await db.prepare(`
    SELECT m.user_id, m.role, m.updated_at 
    FROM memberships m 
    INNER JOIN accounts a ON a.id = m.user_id 
    ORDER BY m.user_id 
    LIMIT 100
  `).all();
  const roles = { admin: t('Administrator','管理员'), editor: t('Editor','编辑') };
  return page(adminHeading(t('Team access','团队权限'),
    t('Administrators publish content, handle inquiries and manage team access. Editors can save and preview drafts.',
      '管理员可以发布内容、处理咨询和管理团队权限。编辑可以保存和预览草稿。')) + `
    <section><h2>${t('Assign or revoke access','分配或撤销权限')}</h2><p class="muted">${t('Use the account ID shown when the member signs in to this Site.','请使用成员登录此 Site 时显示的账号 ID。')}</p>
    <form method="post" action="/admin/members/"><div class="fields"><label>${t('Site account ID','Site 账号 ID')}<input name="identity" required maxlength="180"></label>
    <label>${t('Role','角色')}<select name="role" required><option value="editor">${roles.editor}</option><option value="admin">${roles.admin}</option>
    <option value="remove">${t('Revoke admin access','撤销后台访问权限')}</option></select></label></div><button>${t('Update access','更新权限')}</button></form></section>
    <section><h2>${t('Current members','当前成员')}</h2><ul class="history">${results.map(row => `<li><code>${esc(row.user_id)}</code><strong>${roles[row.role]}</strong></li>`).join('')}</ul></section>`, 200, ['team', role]);
}
