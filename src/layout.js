import { priceData } from './cms-store.js';
import { revisions } from './asset-bundle.js';
import { photographs } from './photography.js';
import { siteContent } from './cms-content.js';

export const icons = {
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  external: '<path d="M13 4h7v7m0-7-9 9m7 0v6H5V6h6"/>',
  flask: '<path d="M9 3h6M10 3v7l-6 9a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2l-6-9V3M8 15h8"/>',
  medal: '<path d="m12 2 2.4 2 3.1.1 1.3 2.8 2.1 2.3-.8 3-1.6 2.5-3 .7-3.5 1.6-3.5-1.6-3-.7-1.6-2.5-.8-3 2.1-2.3 1.3-2.8 3.1-.1Z"/><path d="m8 16-2 6 4-2 2 2 2-2 4 2-2-6M9 10l2 2 4-4"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v5m10-5v5M3 10h18m-14 4h2m3 0h2m3 0h1m-11 3h2m3 0h2"/>',
  clipboard: '<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="m8 12 1 1 2-2m2 1h3m-8 5h8"/>',
  sprout: '<path d="M12 20v-8c0-5 3-8 8-8 0 5-3 8-8 8-5 0-8-2-8-7 5 0 8 2 8 7M6 21h12"/>',
  chart: '<path d="M4 20v-4h4v4m3 0v-7h4v7m3 0V9h3v11M4 10l7-5 3 2 6-4m-4 0h4v4"/>',
  users: '<circle cx="12" cy="7" r="3"/><path d="M6 21v-3a6 6 0 0 1 12 0v3M4 21H2v-3a4 4 0 0 1 3-4m15 7h2v-3a4 4 0 0 0-3-4M6 9a2.5 2.5 0 1 0-2 4m14-4a2.5 2.5 0 1 1 2 4"/>',
  user: '<circle cx="12" cy="7" r="4"/><path d="M4 22v-3a8 8 0 0 1 16 0v3"/>',
  sliders: '<path d="M3 6h5m4 0h9M3 12h10m4 0h4M3 18h3m4 0h11"/><circle cx="10" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
  shield: '<path d="M12 2 4 5v6c0 6 4 9 8 11 4-2 8-5 8-11V5Z"/><path d="m8 12 3 3 5-6"/>',
  monitor: '<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M12 17v4m-5 0h10"/>',
  play: '<path d="M6 4v16l14-8Z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  book: '<path d="M3 5h6c2 0 3 1 3 3 0-2 1-3 3-3h6v14h-7c-1 0-2 1-2 2 0-1-1-2-2-2H3Z"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="m12 12 8-8m-4 0h4v4"/>',
  database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
  file: '<path d="M5 3h9l5 5v13H5Zm9 0v6h5M8 13h8m-8 4h8"/>',
  bone: '<path d="m7 14 7-7a3 3 0 1 1 5-3 3 3 0 1 1-2 5l-7 7a3 3 0 1 1-5 3 3 3 0 1 1 2-5Z"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z"/>',
  paw: '<path d="M7 16c2-4 3-5 5-5s3 1 5 5c2 4-2 4-5 3-3 1-7 1-5-3Z"/><ellipse cx="5" cy="10" rx="1.7" ry="2.3" transform="rotate(-25 5 10)"/><ellipse cx="19" cy="10" rx="1.7" ry="2.3" transform="rotate(25 19 10)"/><ellipse cx="9.5" cy="5.8" rx="1.6" ry="2.2"/><ellipse cx="14.5" cy="5.8" rx="1.6" ry="2.2"/>',
  leash: '<path d="m15 4 4 4-5 5-4-4 5-5ZM10 9l-5 5a3 3 0 0 0 4 4l3-3m4-2 2 2m-7-4 4 4"/>',
  heart: '<path d="M12 20 4 12a4.5 4.5 0 0 1 8-4 4.5 4.5 0 0 1 8 4l-8 8Z"/><path d="M8 12h2l1-2 2 4 1-2h2"/>',
  'home-heart': '<path d="m3 11 9-7 9 7M5 10v10h14V10"/><path d="m12 17-3-3c-1.4-2 1-3.7 3-1.5 2-2.2 4.4-.5 3 1.5Z"/>',
  home: '<path d="m3 11 9-7 9 7M5 10v10h14V10M10 20v-6h4v6"/>',
  chat: '<path d="M20 11a8 8 0 0 1-8 8 9 9 0 0 1-3-.5l-5 1.5 1.5-4A8 8 0 1 1 20 11Z"/><path d="M8 11h8M8 14h5"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  pin: '<path d="M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',
  tiktok: '<path d="M13 3h3a5 5 0 0 0 5 5v3a8 8 0 0 1-5-1.7V16a5 5 0 1 1-5-5v3a2 2 0 1 0 2 2Z"/>',
  whatsapp: '<path d="M21 11.8a9 9 0 0 1-13.4 7.9L3 21l1.3-4.5A9 9 0 1 1 21 11.8Z"/><path d="M9 7.8c-.7 0-1.4.7-1.4 1.6 0 2.5 3.5 6 6 6 .9 0 1.6-.7 1.6-1.4l-2-1.1-.9.9a6 6 0 0 1-2.5-2.5l.9-.9Z"/>',
  phone: '<path d="M8 3H5C2 4 4 12 8 16s12 6 13 3v-3l-5-2-2 2a14 14 0 0 1-6-6l2-2-2-5Z"/>'
};

export const icon = (name) => `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const href = (lang, path) => lang ? '/zh' + path : path;
export const asset = (name) => '/assets/' + name + '?v=' + revisions[name];
const sizesFor = {
  hero: '(min-width: 768px) 61vw, 100vw',
  utility: '100vw',
  card: '(max-width: 460px) 92vw, (max-width: 767px) 45vw, (min-width: 1440px) 432px, 30vw',
  panel: '(max-width: 767px) 92vw, (min-width: 1440px) 650px, 44vw',
  resource: '(max-width: 767px) 25vw, (min-width: 1440px) 285px, 20vw',
  fee: '(min-width: 1440px) 280px, 24vw',
  cta: '(min-width: 1440px) 260px, 19vw'
};

const brandMark = () => `<img src="${asset('mockups/brand-mark.webp')}" width="51" height="36" alt="">`;

export function photo(c, slot, { priority = false, className = '', size, alt } = {}) {
  const uploaded = c.images[slot];
  const loading = priority ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"';
  if (uploaded) {
    const { width, height, url, thumb, thumbnail_width:thumbnailWidth } = uploaded;
    const source = size === 'resource' ? thumb : url;
    const variants = size !== 'resource' && thumbnailWidth < width
      ? ` srcset="${thumb} ${thumbnailWidth}w, ${url} ${width}w" sizes="${sizesFor[size || 'panel']}"` : '';
    return `<picture class="photograph"><img class="${className}" src="${source}"${variants} width="${width}" height="${height}" ${loading} alt="${esc(alt ?? '')}"></picture>`;
  }
  const { file, widths, height, width, alt: defaultAlt, role } = photographs[slot] || photographs['hero-home'];
  const sizes = sizesFor[size || role];
  const url = (w, format) => asset('photos/' + file + '-' + w + '.' + format);
  const set = (format) => widths.map(w => url(w, format) + ' ' + w + 'w').join(', ');
  return `<picture class="photograph" data-photo="${slot}"><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><img class="${className}" src="${url(widths[0], 'webp')}" srcset="${set('webp')}" sizes="${sizes}" width="${width}" height="${height}" ${loading} alt="${esc(alt ?? c.pick(defaultAlt))}"></picture>`;
}
export const servicePath = (slug) => '/services/' + slug + '/';

export function context(lang, path, origin, selected = '', snapshot = {}, images = {}) {
  const content = siteContent(snapshot, path, lang);
  const { services } = content;
  const t = (en, zh) => lang ? zh : en;
  const local = (route) => href(lang, route);
  return {
    lang, path, origin, selected, content, images, prices: priceData(snapshot), t, local, pick: (pair) => pair[lang],
    consult: t('Request a consultation', '申请咨询'),
    explore: t('Explore services', '探索训练服务'),
    pricing: t('View pricing', '查看费用'),
    contact: t('Contact us', '联系我们'),
    back: t('Back to home', '返回首页'),
    contactUrl: (slug = services.find((service) => servicePath(service.slug) === path)?.slug || '') => local('/contact-us/') + (slug ? '?service=' + encodeURIComponent(slug) : '')
  };
}

export const button = (url, label, kind = 'primary', current = false) => `<a class="button ${kind}"${current ? ' aria-current="page"' : ''} href="${esc(url)}"><span>${esc(label)}</span>${['primary', 'light', 'gold'].includes(kind) ? icon('arrow') : ''}</a>`;
export const textLink = (url, label) => `<a class="text-link" href="${esc(url)}">${esc(label)}</a>`;
export const row = (label, body, classes = '') => `<section class="section ${classes}"><div class="wrap">${label ? `<h2>${esc(label)}</h2>` : ''}${body}</div></section>`;

function navLinks(c, mobile) {
  const { t, local, path, pick, content: { nav, services } } = c;
  return nav.map(([route, en, zh]) => {
    const active = path === route ? ' aria-current="page"' : '';
    const parent = route === '/services/' && path.startsWith(route) && !active ? ' class="ancestor"' : '';
    const page = `<a${active}${parent} href="${local(route)}">${esc(t(en, zh))}</a>`;
    const items = route === '/services/'
      ? services.map((s) => [servicePath(s.slug), pick(s.name)])
      : route === '/resources/' ? [
        ['/resources/#websites', t('Websites', '网站')],
        ['/resources/#videos', t('Videos', '视频')]
      ] : [];
    if (!items.length) return `<li>${page}</li>`;
    const label = route === '/services/' ? t('Browse training services', '浏览训练服务') : t('Browse resources', '浏览资源');
    return `<li class="nav-services">${page}<details class="submenu"><summary aria-label="${label}">${icon('chevron')}</summary><ul>${items.map(([target, title]) => `<li><a${path === target ? ' aria-current="page"' : ''} href="${local(target)}">${esc(title)}</a></li>`).join('')}</ul></details></li>`;
  }).join('') + (mobile ? `<li>${button(c.contactUrl(), c.consult, 'primary', path === '/contact-us/')}</li>` : '');
}

export function header(c) {
  const { t, local, path, selected, content: { business } } = c;
  const linkedPath = path === '/404/' ? '/' : path;
  const opposite = href(1 - c.lang, linkedPath) + (selected && path === '/contact-us/' ? '?service=' + encodeURIComponent(selected) : '');
  const otherLanguage = `<a data-language href="${esc(opposite)}" hreflang="${t('zh-Hans-SG', 'en-SG')}" lang="${t('zh-Hans-SG', 'en-SG')}" aria-label="${t('切换至简体中文', 'Switch to English')}">${t('中文', 'EN')}</a>`;
  const currentLanguage = `<strong lang="${t('en-SG', 'zh-Hans-SG')}">${t('EN', '中文')}</strong>`;
  const language = `<div class="language" aria-label="${t('Language', '语言')}">${c.lang ? otherLanguage : currentLanguage}<span aria-hidden="true">|</span>${c.lang ? currentLanguage : otherLanguage}</div>`;
  return `<a class="skip" href="#main">${t('Skip to main content', '跳至主要内容')}</a>
  <header class="header"><div class="wrap masthead">
  <a class="brand" href="${local('/')}" lang="en">${brandMark()}<span>${esc(business.name)}</span></a>
  <nav class="desktop-nav" aria-label="${t('Main navigation', '主导航')}"><ul>${navLinks(c, false)}</ul></nav>
  <div class="header-actions">${language}<div class="desktop-cta">${button(c.contactUrl(), c.consult, 'primary', path === '/contact-us/')}</div>
  <button class="menu-trigger" type="button" aria-haspopup="dialog" aria-controls="mobile-menu" hidden>${icon('menu')}<span>${t('Menu', '菜单')}</span></button></div></div>
  <dialog class="drawer" id="mobile-menu" aria-labelledby="drawer-title"><div class="drawer-inner">
  <div class="drawer-head"><h2 id="drawer-title">${t('Menu', '菜单')}</h2><button type="button" class="menu-close" autofocus>${icon('close')}<span>${t('Close', '关闭')}</span></button></div>
  <nav aria-label="${t('Mobile navigation', '移动导航')}"><ul>${navLinks(c, true)}</ul></nav>${language}</div></dialog>
  <details class="fallback-menu"><summary>${t('Menu', '菜单')}</summary><nav aria-label="${t('Mobile navigation', '移动导航')}"><ul>${navLinks(c, true)}</ul></nav></details>
  </header>`;
}

export function footer(c) {
  const { t, local, pick, content: { nav, services, business } } = c;
  return `<footer class="footer"><div class="wrap footer-grid">
  <div class="foot-brand"><a class="brand" href="${local('/')}" lang="en">${brandMark()}<span>${esc(business.name)}</span></a><p>${t('Science-based, compassionate dog training in Singapore.', '在新加坡提供以科学与善意为本的犬只训练。')}</p></div>
  <nav aria-label="${t('Quick links', '快速链接')}"><h2>${t('Quick Links', '快速链接')}</h2><ul>${nav.map(([p,en,zh]) => `<li><a href="${local(p)}">${esc(t(en,zh))}</a></li>`).join('')}<li><a href="${local('/contact-us/')}">${c.contact}</a></li></ul></nav>
  <nav aria-label="${t('Our services', '训练服务')}"><h2>${t('Our Services', '训练服务')}</h2><ul>${services.map((s) => `<li><a href="${local(servicePath(s.slug))}">${esc(pick(s.name))}</a></li>`).join('')}</ul></nav>
  <div><h2>${t('Get in Touch', '联系我们')}</h2><ul class="footer-contact"><li><a href="mailto:${esc(business.email)}">${icon('mail')}${esc(business.email)}</a></li><li><a href="tel:${esc(business.tel)}">${icon('phone')}${esc(business.phone)}</a></li><li>${icon('pin')}<span>${t('Service area', '服务地区')}: ${esc(pick(business.area))}</span></li></ul></div>
  <div><h2>${t('Information', '更多信息')}</h2><ul><li><a href="${local('/privacy/')}">${t('Privacy Policy', '隐私政策')}</a></li></ul></div></div></footer>`;
}

export function crumbs(c, label, service = false) {
  const trail = [[c.local('/'), c.t('Home', '首页')]];
  if (service) trail.push([c.local('/services/'), c.t('Services', '训练服务')]);
  return {
    html: `<nav class="wrap crumb" aria-label="${c.t('Breadcrumb', '面包屑导航')}"><ol>${trail.map(([u, n], index) => `<li><a href="${u}">${index === 0 ? icon('home') : ''}${esc(n)}</a></li>`).join('')}<li aria-current="page">${esc(label)}</li></ol></nav>`,
    schema: { '@type': 'BreadcrumbList', itemListElement: [...trail, [c.local(c.path), label]].map(([url, name], i) => ({ '@type': 'ListItem', position: i + 1, name, item: c.origin + url })) }
  };
}

export function pageDocument(c, page, indexable) {
  const { t, local, origin, path, content: { business, page: settings } } = c;
  const url = origin + local(path);
  const title = (settings.title || page.title) + ' | ' + business.name;
  const alternate = (lang, code) => `<link rel="alternate" hreflang="${code}" href="${esc(origin + href(lang, path))}">`;
  const schema = page.schema?.length ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': page.schema }).replace(/</g, '\\u003c')}</script>` : '';
  return `<!doctype html>
<html lang="${t('en-SG','zh-Hans-SG')}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#FBF7F2"><title>${esc(title)}</title><meta name="description" content="${esc(settings.description || page.description)}">
<meta name="robots" content="${indexable ? 'index, follow' : 'noindex, nofollow'}">
${path !== '/404/' ? `<link rel="canonical" href="${esc(url)}">${alternate(0, 'en-SG')}${alternate(1, 'zh-Hans-SG')}${alternate(0, 'x-default')}` : ''}
<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(business.name)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(settings.description || page.description)}"><meta property="og:locale" content="${t('en_SG', 'zh_SG')}">${path !== '/404/' ? `<meta property="og:url" content="${esc(url)}">` : ''}
<link rel="stylesheet" href="${asset('site.css')}"><link rel="icon" href="${asset('mockups/brand-mark.webp')}"><script src="${asset('site.js')}" defer></script>${schema}</head>
<body>${header(c)}<main id="main" tabindex="-1">${page.html}</main>${footer(c)}</body></html>`;
}
