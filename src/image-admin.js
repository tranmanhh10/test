import { adminHeading, adminRedirect, adminUI, readForm } from './cms-http.js';
import { imageUpload } from './cms-images.js';
import { byId } from './cms-content.js';
import { esc } from './layout.js';
import { imageId } from './image-reference.js';
import { imageLimits, imagePaths } from './image-store.js';
import { ImageError, readImage } from './image-upload.js';

const root = imagePaths.library;
const fileRoot = imagePaths.admin + 'file/';
const json = (data,status) => Response.json(data,{ status, headers:{
  'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'
} });

function itemName(id, locale) {
  const item = byId.get(id);
  const localized = item?.values[locale];
  return localized?.name || localized?.title || localized?.question || (item?.slug || id).replaceAll('-',' ');
}

function deleteForm(file,t) {
  const label = file.state === 'ready' ? t('Delete image','删除图片') : t('Retry cleanup','重试清理');
  return `<details><summary>${label}</summary><p>${t('Permanently remove this unused image?','永久删除这张未使用的图片？')}</p>
    <form method="post" action="${root}delete/"><input type="hidden" name="id" value="${file.id}">
    <input type="hidden" name="confirm" value="yes"><button>${t('Confirm','确认')}</button></form></details>`;
}

async function library(request,store,role,ui) {
  const { t,page,locale } = ui;
  const url = new URL(request.url);
  const query = (url.searchParams.get('q') || '').trim().slice(0,120);
  const requested = Math.max(1,Math.trunc(Number(url.searchParams.get('page'))) || 1);
  const { images,usage,current,pages,totals } = await store.library(query,requested);
  const link = index => root + '?' + new URLSearchParams({q:query,page:String(index)});
  const labels = { draft:t('Draft','草稿'), published:t('Published','已发布'), history:t('Publishing history','发布历史'),
    previous:t('Previous image','上一张图片') };
  const cards = images.map(file=>{
    const name = esc(file.filename);
    const uses = usage.filter(row=>row.id===file.id);
    const references = uses.map(use=>`<li><a href="/admin/content/?${esc(new URLSearchParams({item:use.item_id,scope:'shared'}))}">${esc(itemName(use.item_id,locale))}</a> · ${labels[use.field==='previousImage' ? 'previous' : use.source]}</li>`);
    const ready = file.state === 'ready';
    const canDelete = role === 'admin' && !uses.length && (file.state !== 'pending' || file.stale);
    return `<li class="image-card">${ready ? `<a href="${file.url}" target="_blank" rel="noopener"><img loading="lazy" src="${file.thumb}" alt="${name}"></a>` : ''}
      <h3>${name}</h3><p class="muted">${file.width} × ${file.height} · ${Math.ceil(file.bytes/1024)} KiB · ${esc(file.created_at.slice(0,10))}</p>
      ${uses.length ? `<details><summary>${t('Where it is used','使用位置')}</summary><ul>${references.join('')}</ul></details>` :
        `<p>${ready ? t('Unused','未使用') : t('Upload or cleanup pending','等待上传或清理')}</p>`}
      ${canDelete ? deleteForm(file,t) : ''}</li>`;
  });
  return page(adminHeading(t('Media Library','媒体库'),t('Find images and see where each one is used.','查找图片并查看使用位置。')) +
    (url.searchParams.get('status')==='deleted' ? `<p role="status">${t('Image deleted.','图片已删除。')}</p>` : '') +
    (role==='admin' ? `<section><h2>${t('Add an image','添加图片')}</h2>${imageUpload(t)}</section>` : '') +
    `<section><h2>${t('Uploaded images','已上传的图片')}</h2>
      <p>${totals.count} / ${imageLimits.count} · ${(totals.bytes/1048576).toFixed(1)} / ${imageLimits.bytes/1048576} MiB</p>
      <form method="get" action="${root}" class="image-search"><label>${t('Search by filename','按文件名搜索')}<input type="search" name="q" maxlength="120" value="${esc(query)}"></label><button>${t('Search','搜索')}</button></form>
      ${cards.length ? `<ul class="image-grid">${cards.join('')}</ul>` : `<p>${t('No matching images.','没有符合条件的图片。')}</p>`}
      ${pages > 1 ? `<nav class="tabs" aria-label="${t('Image pages','图片分页')}">${current>1 ? `<a href="${esc(link(current-1))}">${t('Previous','上一页')}</a>` : ''}
      ${current<pages ? `<a href="${esc(link(current+1))}">${t('Next','下一页')}</a>` : ''}</nav>` : ''}</section>`,200,['media',role]);
}

export async function imageAdmin(request,store,role,user) {
  const {pathname,origin} = new URL(request.url);
  const ui = adminUI(request);
  if (!store) return ui.page(adminHeading(ui.t('Image storage is unavailable','图片存储不可用')),503);
  if (pathname.startsWith(fileRoot)) return store.serve(request,pathname.slice(fileRoot.length),true);
  if (pathname === root && request.method === 'GET') return library(request,store,role,ui);
  const upload = pathname === imagePaths.admin+'upload/';
  if (request.method !== 'POST' || (!upload && pathname !== root+'delete/')) return json({code:'missing'},404);
  if (role !== 'admin' || request.headers.get('origin') !== origin) return json({code:'forbidden'},403);
  try {
    if (upload) return json(await store.create(await readImage(request),user),201);
    const form = await readForm(request);
    const id = form?.get('id');
    if (!imageId.test(id) || form.get('confirm') !== 'yes') throw new ImageError('missing',400);
    await store.remove(id,user);
    return adminRedirect(root+'?status=deleted');
  } catch (error) {
    const known = error instanceof ImageError;
    if (!known) console.error('ASL_IMAGE_STORAGE_FAILED');
    if (upload) return json({code:known ? error.message : 'error'},known ? error.status : 503);
    const message = error.message === 'used' ? ui.t('This image is still in use or being uploaded.','此图片仍在使用或正在上传。') :
      ui.t('The image could not be deleted.','无法删除图片。');
    return ui.page(adminHeading(message)+`<a href="${root}">${ui.t('Back to Media Library','返回媒体库')}</a>`,known ? error.status : 503,['media',role]);
  }
}
