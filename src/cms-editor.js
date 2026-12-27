import { byId, catalogue, siteContent } from './cms-content.js';
import { pricingOptionSlugs } from './content.js';
import { draft, initialize, saveDraft, applyRelease } from './cms-store.js';
import { adminUI, adminRedirect, adminHeading, previewLabel, readForm, verificationNotice } from './cms-http.js';
import { esc } from './layout.js';
import { photographs } from './photography.js';
import { imageControl } from './cms-images.js';
import { imageFields, imageReference, selectedImage } from './image-reference.js';

function editLanguages(t, entry) {
  const label = entry?.kind === 'page' ? t('Page image','页面图片') :
    ['service','resource'].includes(entry?.kind) ? t('Image and display','图片与显示') :
      t('Settings for both languages','两种语言的设置');
  return { shared: label, en: 'English', zh: '简体中文' };
}

function editImpact(entry,t,snapshot,locale) {
  if (entry.kind === 'page') return t('This image appears on this page in English and Chinese.','这张图片会出现在本页的英文版和中文版。');
  if (entry.kind === 'service') {
    const services = siteContent(snapshot,'/',locale === 'zh' ? 1 : 0).services;
    const related = services.filter(service => service.relatedIds.includes(entry.slug) ||
      (service.slug === entry.slug && entry.slug !== 'puppy-foundation'));
    const pages = [t('Home','首页'),t('Services','服务'),
      ...(pricingOptionSlugs.includes(entry.slug) ? [t('Pricing','价格')] : []),
      ...related.map(service => service.name[locale === 'zh' ? 1 : 0])];
    return t('The image appears on these pages in both languages: ','这张图片会出现在以下页面的英文版和中文版：') +
      pages.join(t(', ','、'));
  }
  if (entry.kind === 'resource') return t('These settings apply to this item on the Resources page in both languages.','这些设置适用于资源页上此条目的两种语言版本。');
  if (entry.kind === 'faq') return t('These display settings apply to this question in both languages.','这些显示设置同时适用于此问题的英文和中文版本。');
  if (entry.id === 'menu') return t('Link order changes the website menu on all pages in both languages.','链接顺序会影响所有页面的英文和中文菜单。');
  return t('Email and phone are used across the website. Social links appear on the Contact page in both languages.','电子邮箱和电话用于整个网站。社交链接显示在两种语言的联系页上。');
}
const names = {
  home:['Home','首页'], about:['About','关于我们'], services:['Services page','服务页面'], pricing:['Pricing page','价格页面'],
  faq:['FAQ page','常见问题页面'], resources:['Resources page','资源页面'], contact:['Contact','联系我们'],
  privacy:['Privacy','隐私'], 'thank-you':['Confirmation page','确认页面'], 'not-found':['404 page','404 页面'],
  business:['Contact details','联系信息'], menu:['Navigation menu','导航菜单']
};
function nameFor(entry, locale, t) {
  if (entry.kind !== 'faq' && names[entry.slug]) return t(...names[entry.slug]);
  const seed = entry.values[locale];
  return seed?.name || seed?.question || seed?.title || t('New item','新条目');
}
export const contentRoutes = [...catalogue.filter(entry => entry.kind === 'page' || entry.kind === 'utility').map(entry => entry.values.shared.enPath || '/404/'),
  ...catalogue.filter(entry => entry.kind === 'service').map(entry => '/services/' + entry.slug + '/')];
const art = Object.keys(photographs);
const slugs = catalogue.filter(entry => entry.kind === 'service').map(entry => entry.slug);
const navPaths = byId.get('menu').values.shared.order;
const editablePage = [
  ['title',['SEO title','SEO 标题'],130,false], ['description',['SEO description','SEO 描述'],350,false],
  ['heroTitle',['Page heading','页面标题'],150,false], ['heroSummary',['Opening paragraph','开头段落'],800,false], ['heroAlt',['Hero image alternative text','头图替代文本'],180,false]
];
const draftLink = (entry, scope) => '/admin/content/?item=' + encodeURIComponent(entry.id) + '&scope=' + scope;
const hidden = (name,value) => `<input type="hidden" name="${name}" value="${esc(value)}">`;

function fields(entry, scope) {
  const localized = scope !== 'shared';
  if (entry.kind === 'page' || entry.kind === 'utility') {
    if (localized) return entry.id === 'page-thank-you' ? editablePage.slice(0,2) : editablePage;
    return entry.kind === 'page' ? [['heroImage',['Hero image','头图'], ['Original image', ...art]]] : [];
  }
  if (entry.kind === 'service') return localized
    ? [['name',['Service name','服务名称'],120],['seo',['SEO title','SEO 标题'],130],['intro',['Introduction','介绍'],500],
      ['who',['Who this is for','适用对象'],500],['short',['Summary','摘要'],600],['topics',['Focus areas (one per line)','训练重点（每行一项）'],'lines'],
      ['approach',['Approach','训练方法'],1200],['question',['FAQ question','常见问题'],220],['answer',['Answer','回答'],1200],['formLabel',['Contact form label','联系表单中的显示名称'],120]]
    : [['order',['Display order','显示顺序'],'number'],['artwork',['Service card image','服务卡片图片'],art],['relatedIds',['Related service IDs (one per line)','相关服务 ID（每行一项）'],'related'],['fee',['Fee type','费用类型'],['puppy','session','custom']]];
  if (entry.kind === 'faq') return localized
    ? [['question',['Question','问题'],220],['answer',['Answer','回答'],1400,!entry.values.shared.usesPrice],['bullets',['Key points (one per line)','要点（每行一项）'],'lines',false]]
    : [['order',['Display order','显示顺序'],'number'],['open',['Show expanded on load','页面加载时展开'],'boolean']];
  if (entry.kind === 'resource') return localized
    ? [['title',['Title','标题'],170],['summary',['Description','描述'],900],['alt',['Image alternative text','图片替代文本'],180,false]]
    : [['order',['Display order','显示顺序'],'number'],['group',['Category','类别'],['websites','videos']],['url',['Destination URL (HTTPS)','目标链接（HTTPS）'],'url'],['artwork',['Thumbnail','缩略图'],art],['externalOnly',['External viewing only','仅限外部网站观看'],'boolean'],['archived',['Hide this resource','隐藏此资源'],'boolean']];
  if (entry.id === 'business') return localized ? [['area',['Service area','服务范围'],120]]
    : [['email',['Contact email','联系邮箱'],'email'],['phone',['Displayed phone number','显示的电话号码'],35],['tel',['Dialable number in international format','国际格式电话号码'],'tel'],
      ['instagram',['Instagram URL','Instagram 链接'],'url'],['tiktok',['TikTok URL','TikTok 链接'],'url'],['whatsapp',['WhatsApp URL','WhatsApp 链接'],'url']];
  if (entry.id === 'menu') return localized ? navPaths.map(route => [route,['Label for ' + route, route + ' 的标签'],80])
    : [['order',['Link order (one route per line)','链接顺序（每行一条路径）'],'routes']];
  return [];
}

const optionNames = {
  'Original image':['Original image','原始图片'], puppy:['Puppy package','幼犬套餐'], session:['Individual session','单次训练'],
  custom:['Custom quote','定制报价'], websites:['Websites','网站'], videos:['Videos','视频']
};
function input([name, label, type, required = true], value, t, prefix = '') {
  const caption = esc(t(...label));
  const attr = ' name="' + esc(prefix + name) + '"';
  const req = required ? ' required' : '';
  if (type === 'boolean') return `<label class="toggle"><input type="checkbox"${attr} value="1"${value ? ' checked' : ''}> ${caption}</label>`;
  if (Array.isArray(type)) return `<label>${caption}<select${attr}>${type.map(option => `<option value="${esc(option)}"${option === value ? ' selected' : ''}>${esc(optionNames[option] ? t(...optionNames[option]) : option)}</option>`).join('')}</select></label>`;
  if (['lines','related','routes'].includes(type) || type > 200) {
    const text = Array.isArray(value) ? value.join('\n') : value || '';
    return `<label>${caption}<textarea${attr}${req} maxlength="${type > 200 ? type : 1600}" rows="4">${esc(text)}</textarea></label>`;
  }
  const fieldType = ['email','url','number','tel'].includes(type) ? type : 'text';
  const limits = type === 'number' ? ' min="0" max="999" step="1"' : ` maxlength="${typeof type === 'number' ? type : 300}"`;
  return `<label>${caption}<input${attr} type="${fieldType}" value="${esc(value ?? '')}"${limits}${req}></label>`;
}

async function values(form, schema, entry, defaults, images) {
  const result = { ...defaults };
  for (const [name,, type, required = true] of schema) {
    const text = (form.get(name) ?? '').trim();
    if (type === 'boolean') {
      result[name] = text === '1';
      continue;
    }
    if (!text && required) return null;
    if (Array.isArray(type)) {
      if (!type.includes(text) && !(imageFields.includes(name) && await images?.allowed(text))) return null;
      result[name] = text;
    } else if (['lines','related','routes'].includes(type)) {
      const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
      if (lines.length > 12 || lines.some(line => line.length > 200) || (required && !lines.length)) return null;
      if (type === 'routes' && (lines.length !== navPaths.length || new Set(lines).size !== lines.length || lines.some(line => !navPaths.includes(line)))) return null;
      if (type === 'related' && (new Set(lines).size !== lines.length || lines.some(line => !slugs.includes(line) || line === entry.slug))) return null;
      if (type === 'lines' && !required && !lines.length) delete result[name];
      else result[name] = lines;
    } else if (type === 'number') {
      if (!/^\d{1,3}$/.test(text)) return null;
      result[name] = Number(text);
    } else {
      if (text.length > (typeof type === 'number' ? type : 300) || /[\x00-\x08\x0B-\x1F\x7F]/.test(text)) return null;
      if (type === 'email' && !/^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(text)) return null;
      if (type === 'tel' && !/^\+[1-9]\d{6,14}$/.test(text)) return null;
      if (name === 'phone' && !/^\+?[0-9][0-9 ()-]{5,34}$/.test(text)) return null;
      if (type === 'url') {
        try {
          const url = new URL(text);
          if (url.protocol !== 'https:' || url.username || url.password) return null;
          result[name] = url.href;
          continue;
        } catch {
          return null;
        }
      }
      result[name] = text;
    }
  }
  return result;
}

async function saveImageChoice(data,field,published,defaults,store,keepPrevious) {
  const choice = data[field];
  const original = published?.[field] || defaults[field] || 'Original image';
  if (imageReference(choice)) {
    data.uploadedImage = choice;
    // Keep a bundled image available to releases from before hosted uploads.
    data[field] = original;
  }
  if (!keepPrevious) return;
  const current = selectedImage(published,field) || original;
  const previous = choice !== current ? current : published?.previousImage;
  if (previous && previous !== choice && (!imageReference(previous) || await store.allowed(previous))) data.previousImage = previous;
}

function previews(entry) {
  const path = entry.values.shared.enPath;
  const paths = entry.kind === 'service' ? ['/', '/services/', '/services/' + entry.slug + '/', '/contact-us/', '/pricing/'] :
    entry.kind === 'resource' ? ['/resources/'] : entry.kind === 'faq' ? ['/faq/'] :
    entry.kind === 'settings' ? contentRoutes.filter(route => route !== '/404/') : [path || '/404/'];
  return paths.flatMap(route => [route, '/zh' + route]);
}

function previewUrl(path, entry, scope, id) {
  return '/admin/content/?' + new URLSearchParams({ item: entry.id, scope, preview: path, revision: id });
}

export async function editContent(request, env, render, current, role, user) {
  const ui = adminUI(request);
  const { locale, page, t } = ui;
  const url = new URL(request.url);
  const item = url.searchParams.get('item');
  const entry = item ? await resolveEntry(env.DB, item) : null;
  const language = editLanguages(t,entry);
  const scope = url.searchParams.get('scope') || (env.IMAGES && entry?.kind === 'page' ? 'shared' : locale);
  const intro = `<p class="breadcrumb"><a href="/admin/content/">${t('Back to website content','返回网站内容')}</a></p>`;
  if (!item && url.searchParams.has('new')) return addEntry(request, env, user, intro, role, ui);
  if (!item && request.method === 'GET') {
    const sections = { page:t('Main pages','主要页面'), service:t('Services','服务'), faq:t('Frequently asked questions','常见问题'),
      resource:t('Resources','资源'), settings:t('Website-wide settings','全站设置'), utility:t('System pages','系统页面') };
    const db = env.DB;
    const [{ results }, { results: drafts }] = await Promise.all([
      db.prepare("SELECT id,kind,slug FROM content_items WHERE id LIKE 'resource-extra-%' OR id LIKE 'faq-extra-%' ORDER BY rowid DESC LIMIT 100").all(),
      db.prepare('SELECT item_id, scope FROM drafts').all()
    ]);
    const pending = new Map();
    for (const row of drafts) if (!pending.has(row.item_id) || row.scope === 'en') pending.set(row.item_id, row.scope);
    const records = [...catalogue, ...results.map(extraEntry)];
    return page(adminHeading(t('Website content','网站内容'), t('Choose a page or item to edit its images, settings or text.','请选择页面或条目来修改图片、设置或文字。')) +
      `<label class="find-content" hidden>${t('Find content','查找内容')}<input type="search" placeholder="${t('For example, services or contact','例如：服务、联系')}" data-content-search aria-controls="content-groups"></label><p role="status" data-no-content hidden>${t('No content matches your search.','没有内容符合搜索条件。')}</p>` +
      `<nav class="tabs" aria-label="${t('Content groups','内容分组')}">${Object.entries(sections).map(([kind,title]) => `<a href="#group-${kind}" data-content-jump>${title}</a>`).join('')}</nav>` +
      '<div id="content-groups">' + Object.entries(sections).map(([kind, heading]) =>
      `<section id="group-${kind}" data-content-group><div class="section-head"><h2>${heading}</h2>${['resource','faq'].includes(kind) ?
      `<a class="button-link secondary" href="/admin/content/?new=${kind}">${kind === 'faq' ? t('Add question','添加问题') : t('Add resource','添加资源')}</a>` : ''}</div>
      <ul class="content-list">${records.filter(record => record.kind === kind).map(record => {
        const localized = current.items[record.id + '/' + locale]?.value;
        const label = record.kind === 'page' && env.IMAGES ? nameFor(record, locale, t) :
          localized?.heroTitle || localized?.title || localized?.name || localized?.question || nameFor(record, locale, t);
        const scope = pending.get(record.id);
        return `<li data-content-row><a href="${esc(draftLink(record, scope || (env.IMAGES && record.kind === 'page' ? 'shared' : locale)))}"><span>${esc(label)}</span>${scope ? `<span class="badge draft">${t('Draft available','有草稿')}</span>` : ''}</a></li>`;
      }).join('')}</ul></section>`).join('') + '</div>', 200, ['content', role]);
  }
  if (!entry || !Object.hasOwn(language, scope) || !fields(entry, scope).length) return page(intro + t('<h1>Content not found</h1>','<h1>找不到内容</h1>'), 404);
  const db = env.DB;
  const slot = entry.id + '/' + scope;
  const stored = current.items[slot];
  const saved = await draft(db, entry.id, scope);
  const defaults = entry.values[scope] || {};
  const link = draftLink(entry, scope);
  const routes = previews(entry);
  const isNew = entry.extra && !current.items[entry.id + '/shared'];
  const siblings = isNew ? await Promise.all(Object.keys(language).map(async key => [key, await draft(db, entry.id, key)])) : [[scope, saved]];
  const pending = Object.fromEntries(siblings.filter(([, value]) => value).map(([key,value]) => [entry.id + '/' + key,value]));
  const ready = !isNew || Object.keys(pending).length === 3;

  if (request.method === 'GET' && url.searchParams.has('preview')) {
    const path = url.searchParams.get('preview');
    if (!saved || url.searchParams.get('revision') !== saved.id || !routes.includes(path)) {
      return page(intro + t('<h1>Draft preview is unavailable</h1>','<h1>草稿预览不可用</h1>'), 404);
    }
    if (!ready) return page(intro + t('<h1>Save both translations before previewing</h1>','<h1>请先保存两种语言的内容，再预览</h1>'), 422);
    return render(new Request(url.origin + path), env, { id: 'draft-' + saved.id, items: { ...current.items, ...pending } });
  }
  if (request.method === 'POST') {
    if (request.headers.get('origin') !== url.origin) return page(t('<h1>Request rejected</h1>','<h1>请求已拒绝</h1>'), 403);
    const form = await readForm(request);
    if (!form) return page(t('<h1>Invalid form</h1>','<h1>表单无效</h1>'), 400);
    const action = form.get('action');
    if (action === 'save') {
      const schema = fields(entry,scope);
      if (entry.id === 'business' && scope === 'shared') {
        // Preserve social links when a contact form opened before this release is submitted.
        const previous = saved?.value || stored?.value;
        for (const [name,, type] of schema) {
          if (type === 'url' && !form.has(name)) form.set(name, previous?.[name] ?? defaults[name]);
        }
      }
      const data = await values(form,schema,entry,defaults,env.IMAGES);
      const image = schema.find(([name])=>imageFields.includes(name))?.[0];
      if (data && image && env.IMAGES) await saveImageChoice(data,image,stored?.value,defaults,env.IMAGES,true);
      if (!data) return page(intro + t('<h1>Check your entries</h1><p>Complete all required fields. Use the browser Back button to review your entries.</p>','<h1>请检查填写内容</h1><p>请填写所有必填项。使用浏览器的返回按钮检查内容。</p>'), 422);
      await initialize(db, user);
      await db.prepare('INSERT OR IGNORE INTO content_items VALUES (?,?,?)').bind(entry.id, entry.kind, entry.slug).run();
      const revision = await saveDraft(db, entry.id, scope, data, form.get('expected') || '', user).catch(error => {
        if (error.message !== 'Image is unavailable') throw error;
        return null;
      });
      if (!revision) {
        return page(intro + t('<h1>The draft has changed</h1><p>Open the latest draft before saving again.</p>','<h1>草稿已更改</h1><p>请打开最新草稿后再保存。</p>'), 409);
      }
      return adminRedirect(link + '&saved=1');
    }
    if (role !== 'admin') return page(t('<h1>Administrator access required</h1>','<h1>需要管理员权限</h1>'), 403);
    if (action !== 'publish' || !saved || saved.id !== form.get('revision') || current.id !== form.get('expected')) {
      return page(intro + t('<h1>The draft has changed</h1><p>Open the latest draft before publishing.</p>','<h1>草稿已更改</h1><p>请打开最新草稿后再发布。</p>'), 409);
    }
    if (!ready) return page(intro + t('<h1>Save both translations before publishing</h1>','<h1>请先保存两种语言的内容，再发布</h1>'), 422);
    if (isNew && JSON.stringify(Object.values(pending).map(row => row.id)) !== form.get('bundle')) {
      return page(intro + t('<h1>The draft has changed</h1><p>Review the latest preview before publishing.</p>','<h1>草稿已更改</h1><p>请检查最新预览后再发布。</p>'), 409);
    }
    const revisionIds = Object.values(pending).map(row => row.id);
    const candidate = { id: 'draft-' + saved.id, items: { ...current.items, ...pending } };
    const pages = await Promise.all(routes.map(path => render(new Request(url.origin + path), env, candidate)));
    if (pages.some((response,index) => response.status !== (routes[index].endsWith('/404/') ? 404 : 200) ||
        response.headers.get('X-ASL-Revision') !== candidate.id)) {
      return page(intro + t('<h1>Publication check failed</h1><p>The website still displays the previous published version.</p>','<h1>发布前检查未通过</h1><p>网站仍显示之前发布的版本。</p>'), 422);
    }
    const release = await applyRelease(db, { expected: current.id, revisions: revisionIds, user });
    if (!release) return page(intro + t('<h1>The draft has changed</h1>','<h1>草稿已更改</h1>'), 409);
    return adminRedirect(link + '&verify=' + release);
  }
  if (request.method !== 'GET') return page(t('<h1>Method not allowed</h1>','<h1>不支持此请求方式</h1>'), 405);
  const valuesToEdit = { ...defaults, ...(saved?.value || stored?.value) };
  const options = env.IMAGES && fields(entry,scope).some(([name])=>imageFields.includes(name)) ? await env.IMAGES.options() : null;
  const verify = url.searchParams.get('verify');
  const displayVerify = verify === current.id ? verificationNotice(verify,routes,t) : '';
  const isPage = ['page','utility'].includes(entry.kind);
  const label = saved?.value?.name || saved?.value?.title || stored?.value?.name || stored?.value?.title || nameFor(entry,locale,t)
  return page(intro + adminHeading(label, t('Save a draft to preview your changes before publishing.','请保存草稿，然后预览更改并发布。')) +
    `<nav class="tabs" aria-label="${t('Editing sections and languages','编辑栏目与语言')}">${Object.entries(language).filter(([key]) => fields(entry,key).length).map(([key,text]) =>
      key === scope ? `<strong aria-current="page">${text}</strong>` : `<a href="${esc(draftLink(entry,key))}">${text}</a>`).join('')}</nav>
    ${url.searchParams.has('saved') && saved ? `<p role="status">${t('Draft saved. You can preview it below.','草稿已保存。你可以在下方查看预览。')}</p>` : ''}
    ${displayVerify}<section><div class="section-head"><h2>${language[scope]}</h2>${saved ? `<span class="badge draft">${t('Draft','草稿')}</span>` : ''}</div>
    ${scope === 'shared' ? `<p class="muted">${esc(editImpact(entry,t,current,locale))}</p>` : ''}
    ${isPage && scope !== 'shared' ? `<p class="muted">${t('Leave a field blank to use the original page text.','字段留空时使用页面的原始内容。')}</p>` : ''}
    <form method="post" action="${esc(link)}"><div class="content-fields">${fields(entry, scope).map(field => options && imageFields.includes(field[0])
      ? imageControl(field,selectedImage(valuesToEdit,field[0]),valuesToEdit.previousImage,entry,options,role,t)
      : input(field,valuesToEdit[field[0]],t)).join('')}</div>
    ${hidden('expected', saved?.id || stored?.id || '')}${hidden('action','save')}<button>${t('Save draft','保存草稿')}</button></form></section>
    ${saved ? `<section class="review"><h2>${t('Preview and publish','预览和发布')}</h2>
      ${ready ? `<ul class="preview-links">${routes.map(path => `<li><a href="${esc(previewUrl(path,entry,scope,saved.id))}" target="_blank" rel="noopener">${esc(previewLabel(path,t))}</a></li>`).join('')}</ul>
      ${role === 'admin' ? `<form method="post" action="${esc(link)}">${hidden('action','publish')}${hidden('expected',current.id)}${hidden('revision',saved.id)}${isNew ? hidden('bundle', JSON.stringify(Object.values(pending).map(row => row.id))) : ''}<button>${isNew ? t('Publish both languages','发布两种语言版本') : t('Publish draft','发布草稿')}</button></form>` : `<p class="muted">${t('An administrator can publish this draft.','管理员可以发布此草稿。')}</p>`}` :
      `<p>${t('Save the display settings and both translations before previewing or publishing.','预览或发布前，请保存显示设置及两种语言的内容。')}</p>`}</section>` : ''}`, 200, ['content', role]);
}

function extraEntry(entry) {
  const kind = entry.kind;
  const shared = kind === 'faq'
    ? { anchor: entry.slug, icon: 'info', group: 'main', usesPrice: false, order: 99 }
    : { group: 'websites', order: 99, artwork: 'resource-walk' };
  return { ...entry, extra: true, values: { shared, en: {}, zh: {} } };
}

async function resolveEntry(db, id) {
  if (byId.has(id)) return byId.get(id);
  if (!/^(resource|faq)-extra-[a-f0-9-]{36}$/.test(id)) return null;
  const result = await db.prepare('SELECT id,kind,slug FROM content_items WHERE id=?').bind(id).first();
  return result ? extraEntry(result) : null;
}

async function addEntry(request, env, user, intro, role, { page, t, locale }) {
  const url = new URL(request.url);
  const kind = url.searchParams.get('new');
  if (!['faq','resource'].includes(kind)) return page(intro + t('<h1>Content type unavailable</h1>','<h1>此内容类型不可用</h1>'),404);
  const label = kind === 'faq' ? t('Add question','添加问题') : t('Add resource','添加资源');
  const id = kind + '-extra-' + crypto.randomUUID();
  const entry = extraEntry({ id, kind, slug: id });
  const language = editLanguages(t,entry);
  if (request.method === 'GET') {
    const options = env.IMAGES && kind === 'resource' ? await env.IMAGES.options() : null;
    const groups = Object.keys(language).map(scope => `<fieldset><legend>${language[scope]}</legend><div class="content-fields">${fields(entry,scope).map(field =>
      options && imageFields.includes(field[0])
        ? imageControl(field,entry.values[scope][field[0]],null,entry,options,role,t,scope + ':')
        : input(field,entry.values[scope][field[0]],t,scope + ':')).join('')}</div></fieldset>`);
    return page(intro + adminHeading(label, t('Fill in the display settings and both translations.','请填写显示设置及两种语言的内容。')) +
      `<form method="post">${groups.join('')}<button>${t('Save new draft','保存新草稿')}</button></form>`, 200, ['content', role]);
  }
  if (request.method !== 'POST') return page(t('<h1>Method not allowed</h1>','<h1>不支持此请求方式</h1>'),405);
  if (request.headers.get('origin') !== url.origin) return page(t('<h1>Request rejected</h1>','<h1>请求已拒绝</h1>'),403);
  const posted = await readForm(request);
  if (!posted) return page(t('<h1>Invalid form</h1>','<h1>表单无效</h1>'),400);
  const revisions = [];
  for (const scope of Object.keys(language)) {
    const inputs = new URLSearchParams();
    for (const [name,value] of posted) if (name.startsWith(scope + ':')) inputs.append(name.slice(scope.length + 1),value);
    const schema = fields(entry,scope);
    const validated = await values(inputs,schema,entry,entry.values[scope],env.IMAGES);
    if (validated && scope === 'shared' && kind === 'resource' && env.IMAGES) {
      await saveImageChoice(validated,'artwork',null,entry.values[scope],env.IMAGES,false);
    }
    if (!validated) return page(intro + t('<h1>Check the fields in both languages</h1><p>Use the browser Back button to review your entries.</p>','<h1>请检查两种语言的字段</h1><p>使用浏览器的返回按钮检查填写内容。</p>'),422);
    revisions.push({ scope, revision: crypto.randomUUID(), payload: JSON.stringify(validated) });
  }
  await initialize(env.DB,user);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO content_items VALUES (?,?,?)').bind(id,kind,id),
    ...revisions.flatMap(row => [
      env.DB.prepare('INSERT INTO revisions (id,item_id,scope,payload,actor) VALUES (?,?,?,?,?)').bind(row.revision,id,row.scope,row.payload,user),
      env.DB.prepare('INSERT INTO drafts VALUES (?,?,?)').bind(id,row.scope,row.revision)
    ])
  ]);
  return adminRedirect(draftLink(entry,locale));
}
