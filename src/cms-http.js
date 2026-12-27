import { revisions } from './asset-bundle.js';
import { esc, icon } from './layout.js';

const secure = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin' };

export function cmsIdentity(request) {
  return request.headers.get('oai-authenticated-user-id') || '';
}

const localeCookie = 'asl-admin-lang';
const supported = value => value === 'en' || value === 'zh';

export const adminSections = [
  ['overview', '/admin/', 'Overview', '总览', 'home'],
  ['content', '/admin/content/', 'Website content', '网站内容', 'file'],
  ['media', '/admin/media/', 'Media Library', '媒体库', 'file'],
  ['prices', '/admin/?view=pricing', 'Pricing', '价格', 'calendar'],
  ['inquiries', '/admin/inquiries/', 'Inquiries', '咨询收件箱', 'mail', true],
  ['history', '/admin/?view=history', 'Publishing history', '发布历史', 'clock', true],
  ['team', '/admin/members/', 'Team access', '团队权限', 'users', true],
  ['storage', '/admin/storage/', 'Storage check', '存储检查', 'database', true]
];

export function adminUI(request) {
  const url = new URL(request.url);
  const choice = request.method === 'GET' ? url.searchParams.get('ui') : null;
  const saved = request.headers.get('Cookie')?.split(';').map(pair => pair.trim()).find(pair => pair.startsWith(localeCookie + '='))?.split('=')[1];
  const locale = supported(choice) ? choice : supported(saved) ? saved : 'en';
  const t = (english, chinese) => locale === 'zh' ? chinese : english;
  const htmlLang = t('en', 'zh-Hans');
  const persist = supported(choice) ? { 'Set-Cookie': `${localeCookie}=${locale}; Path=/admin/; Max-Age=31536000; Secure; HttpOnly; SameSite=Lax` } : {};

  const switcher = ['en', 'zh'].map(code => {
    const query = new URLSearchParams(url.search);
    query.set('ui', code);
    const label = code === 'en' ? 'English' : '简体中文';
    const lang = code === 'en' ? 'en' : 'zh-Hans';
    return code === locale ? `<span lang="${lang}" aria-current="true">${label}</span>` :
      `<a lang="${lang}" hreflang="${lang}" href="${esc(url.pathname + '?' + query)}">${label}</a>`;
  }).join('');

  function page(content, status = 200, workspace) {
    const [active, role] = workspace || [];
    const sections = adminSections.filter(([, , , , , restricted]) => !restricted || role === 'admin');
    const activeSection = sections.find(([key]) => key === active);
    const activeTitle = activeSection ? t(activeSection[2], activeSection[3]) : '';
    const links = sections.map(([key, path, en, zh, symbol]) =>
      `<a href="${esc(path)}"${key === active ? ' aria-current="page"' : ''}>${icon(symbol)}<span>${t(en,zh)}</span></a>`).join('');
    const menu = `<nav aria-label="${t('Admin navigation','管理导航')}">${links}</nav>`;
    const navigation = workspace ? `<aside class="sidebar"><div class="desktop-menu">${menu}</div>
      <details class="mobile-menu"><summary>${icon('menu')} <span>${t('Admin menu','管理菜单')}</span><small>${activeTitle}</small>${icon('chevron')}</summary>${menu}</details></aside>` : '';
    return new Response(`<!doctype html><html lang="${htmlLang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
      <title>${activeTitle ? activeTitle + ' · ' : ''}${t('A Smiling Leash Admin','A Smiling Leash 管理后台')}</title><link rel="stylesheet" href="/assets/admin.css?v=${revisions['admin.css']}"><script src="/assets/admin.js?v=${revisions['admin.js']}" defer></script></head>
      <body><a class="skip-link" href="#main">${t('Skip to main content','跳到主要内容')}</a><header class="mast"><div class="mast-inner">
      <a class="brand" href="/admin/"><img src="/assets/mockups/brand-mark.webp" width="36" height="26" alt=""><span>A Smiling Leash<small>${t('Website admin','网站管理')}</small></span></a>
      <div class="header-actions"><nav class="admin-language" aria-label="${t('Interface language','界面语言')}">${switcher}</nav>
      <a class="website-link" href="${t('/','/zh/')}" target="_blank" rel="noopener">${t('View website','查看网站')} ${icon('external')}</a></div></div></header>
      <div class="layout${workspace ? '' : ' standalone'}">${navigation}<main id="main" tabindex="-1">${content}</main></div></body></html>`, {
      status, headers: { ...secure, ...persist, 'Content-Language': htmlLang, 'Content-Type': 'text/html; charset=UTF-8',
        'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'" }
    });
  }
  return { locale, t, page };
}

export function adminHeading(title, summary) {
  return `<header class="page-header"><h1>${esc(title)}</h1>${summary ? `<p>${esc(summary)}</p>` : ''}</header>`;
}

export function verificationNotice(id, routes, t) {
  const success = t('Verified {count} website URLs after publishing.', '已核验更新后的 {count} 个网站地址。');
  const failure = t('Some pages could not be verified. Reload to retry or open publishing history.', '部分页面未通过核验。请刷新重试，或打开发布历史。');
  return `<p role="status" data-verify="${esc(id)}" data-routes="${esc(JSON.stringify(routes))}" data-success="${esc(success)}" data-failure="${esc(failure)}" data-history="${t('Publishing history','发布历史')}">${t('Checking the updated website…','正在核验更新后的页面…')}</p>`;
}

export function previewLabel(path, t) {
  const chinese = path.startsWith('/zh/');
  const route = chinese ? path.slice(3) : path;
  const titles = { '/':['Home','首页'], '/pricing/':['Pricing','价格'], '/faq/':['FAQ','常见问题'], '/services/':['Services','服务'],
    '/contact-us/':['Contact','联系我们'], '/resources/':['Resources','资源'], '/about/':['About','关于我们'], '/privacy/':['Privacy','隐私'],
    '/404/':['Page 404','404 页面'], '/thank-you/':['Confirmation','确认页面'],
    '/services/puppy-foundation/':['Puppy Foundation','幼犬基础训练'], '/services/life-skills/':['Life skills','日常生活技能训练'],
    '/services/behaviour-modification/':['Behaviour support','行为分析与调整'], '/services/rescue-rehabilitation/':['Rescue rehabilitation','救助犬适应训练'],
    '/services/environment-management/':['Environment management','环境评估与管理'], '/services/special-requests/':['Special requests','特殊需求'] };
  const name = titles[route] ? t(...titles[route]) : route;
  return name + ' · ' + (chinese ? 'ZH' : 'EN');
}

export const adminRedirect = path => new Response(null, { status: 303, headers: { ...secure, Location: path } });
export async function readForm(request) {
  if (!(request.headers.get('content-type') || '').startsWith('application/x-www-form-urlencoded')) return null;
  const stream = request.body?.getReader();
  if (!stream) return null;
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  while (true) {
    const { done, value } = await stream.read();
    if (done) break;
    size += value.byteLength;
    if (size > 32768) {
      await stream.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
  return new URLSearchParams(text + decoder.decode());
}

