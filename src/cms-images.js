import { esc } from './layout.js';
import { photographs } from './photography.js';

const messages = {
  uploading: ['Uploading and preparing your image…','正在上传并处理图片…'],
  uploaded: ['Image uploaded.','图片已上传。'],
  selected: ['Image uploaded and selected. Save your draft to keep this change.','已上传并选中图片。请保存草稿以保留更改。'],
  invalid: ['Choose a valid JPEG, PNG or WebP image.','请选择有效的 JPEG、PNG 或 WebP 图片。'],
  name: ['Rename the file and try again.','请重命名文件后重试。'],
  large: ['Choose an image of 12 MiB or less.','请选择不超过 12 MiB 的图片。'],
  optimized: ['This image is still too large after processing. Try a smaller image.','处理后的图片仍过大，请尝试较小的图片。'],
  pixels: ['Choose an image of 24 megapixels or less.','请选择不超过 2400 万像素的图片。'],
  busy: ['Another image is being processed. Try again shortly.','正在处理另一张图片，请稍后重试。'],
  quota: ['The library is full. Delete unused images and try again.','媒体库已满，请删除未使用的图片后重试。'],
  forbidden: ['Your account cannot upload images.','你的账号无法上传图片。'],
  session: ['Your session expired. Sign in again and retry.','登录已过期，请重新登录后重试。'],
  error: ['The image could not be uploaded. Try again.','无法上传图片，请重试。']
};

const localPhoto = (slot, label) => {
  const photo = photographs[slot];
  if (!photo) return {};
  const path = '/assets/photos/' + photo.file + '-';
  return { filename: label || photo.file.replaceAll('-',' '), thumb: path + photo.widths[0] + '.webp',
    url: path + photo.widths.at(-1) + '.webp' };
};

function imageTile(info, t) {
  return `<figure class="image-selection"${info.thumb ? '' : ' hidden'} data-image-preview>
    <img${info.thumb ? ' src="' + esc(info.thumb) + '"' : ''} alt="">
    <figcaption><span data-image-name>${esc(info.filename || '')}</span>
      <p><a data-image-enlarge${info.url ? ' href="' + esc(info.url) + '"' : ''} target="_blank" rel="noopener">${t('View larger image','查看大图')}</a></p>
    </figcaption></figure>`;
}

export function imageUpload(t, { selection = false, preview = {} } = {}) {
  const labels = esc(JSON.stringify(Object.fromEntries(Object.entries(messages).map(([key,pair]) => [key,t(...pair)]))));
  return `<div data-image-upload data-image-messages="${labels}"${selection ? ' data-inline-image' : ''}>
    ${imageTile(preview,t)}
    <button type="button" data-image-choose hidden>${t('Upload image','上传图片')}</button>
    <input data-image-file type="file" accept=".jpg,.jpeg,.png,.webp" aria-label="${t('Choose an image','选择图片')}" hidden>
    <p class="muted" data-image-help hidden>${t('JPEG, PNG or WebP up to 12 MiB.','JPEG、PNG 或 WebP，最大 12 MiB。')}</p>
    <p data-image-status role="status" aria-live="polite"></p>
    <noscript><p>${t('Enable JavaScript to upload and preview images.','请启用 JavaScript 上传及预览图片。')}</p></noscript></div>`;
}

export function imageControl([name,label,choices], value, previous, entry, all, role, t, prefix = '') {
  const original = name === 'heroImage' ? 'hero-' + entry.slug : entry.values.shared.artwork;
  const initial = value || (name === 'heroImage' ? 'Original image' : original);
  const option = (ref, info) => `<option value="${esc(ref)}" data-image-thumb="${esc(info.thumb || '')}" data-image-url="${esc(info.url || '')}"${ref === initial ? ' selected' : ''}>${esc(info.filename || ref)}</option>`;
  const options = choices.map(ref => option(ref, ref === 'Original image' ? localPhoto(original,t('Original image','原始图片')) : localPhoto(ref)))
    .concat(all.map(file => option(file.ref,file)));
  const preview = all.find(file => file.ref === initial) || localPhoto(initial === 'Original image' ? original : initial,
    initial === 'Original image' ? t('Original image','原始图片') : undefined);
  const canRestore = previous && previous !== initial && (choices.includes(previous) || all.some(file => file.ref === previous));
  return `<fieldset class="image-field" data-image-field>
    <legend>${t(...label)}</legend>
    ${role === 'admin' ? imageUpload(t,{ selection:true, preview }) : imageTile(preview,t) + '<p data-image-status role="status"></p>'}
    <label>${t('Choose an existing image','选择已有图片')}<select name="${esc(prefix + name)}" data-image-select>${options.join('')}</select></label>
    ${canRestore ? `<button type="button" class="secondary" data-image-restore="${esc(previous)}" data-image-restored="${t('Previous image selected. Save and publish to restore it on the website.','已选中上一张图片，请保存并发布以恢复。')}" hidden>${t('Restore previous image','恢复上一张图片')}</button>` : ''}
  </fieldset>`;
}
