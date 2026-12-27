const verification = document.querySelector('[data-verify]');
if (verification) {
  const paths = JSON.parse(verification.dataset.routes);
  Promise.all(paths.map(path => fetch(path, { cache: 'no-store' }))).then(responses => {
    if (!responses.every((response, index) => response.status === (paths[index].endsWith('/404/') ? 404 : 200) && response.headers.get('X-ASL-Revision') === verification.dataset.verify)) throw Error();
    verification.textContent = verification.dataset.success.replace('{count}', paths.length);
  }).catch(() => {
    verification.classList.add('verification-error');
    verification.replaceChildren(document.createTextNode(verification.dataset.failure + ' '));
    const history = document.createElement('a');
    history.href = '/admin/?view=history';
    history.textContent = verification.dataset.history;
    verification.append(history);
  });
}

const search = document.querySelector('[data-content-search]');
if (search) {
  const normalize = value => value.normalize('NFKC').toLowerCase();
  const groups = [...document.querySelectorAll('[data-content-group]')];
  const jumps = [...document.querySelectorAll('[data-content-jump]')];
  const empty = document.querySelector('[data-no-content]');
  search.closest('label').hidden = false;
  search.addEventListener('input', () => {
    const query = normalize(search.value.trim());
    for (const group of groups) {
      const heading = normalize(group.querySelector('h2').textContent);
      const rows = [...group.querySelectorAll('[data-content-row]')];
      for (const row of rows) {
        row.hidden = query !== '' && !heading.includes(query) && !normalize(row.textContent).includes(query);
      }
      group.hidden = query !== '' && !rows.some(row => !row.hidden);
    }
    for (const jump of jumps) jump.hidden = document.getElementById(jump.hash.slice(1)).hidden;
    empty.hidden = groups.some(group => !group.hidden);
  });
}

const imageMiB = 1024 * 1024;

function scaledCanvas(source,edge) {
  const scale = Math.min(1,edge/Math.max(source.width,source.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1,Math.round(source.width*scale));
  canvas.height = Math.max(1,Math.round(source.height*scale));
  canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height);
  return canvas;
}

const encodePhoto = (canvas,type,quality) => new Promise(resolve=>canvas.toBlob(resolve,type,quality));

async function encodeWebP(canvas, quality) {
  const image = await encodePhoto(canvas, 'image/webp', quality);
  if (image?.type !== 'image/webp' || image.size < 38) return image;
  
  const header = new DataView(await image.slice(0, 38).arrayBuffer());
  // VP8X is the extended WebP feature descriptor chunk.
  if (header.getUint32(12) !== 0x56503858 ||
      header.getUint32(16, true) !== 10) return image;
  
  const flags = header.getUint8(20);
  // ICCP is the color profile chunk.
  if ((flags !== 0x20 && flags !== 0x30) ||
      header.getUint32(30) !== 0x49434350) return image;
  
  const profileSize = header.getUint32(34, true);
  const frameOffset = 38 + profileSize + (profileSize & 1);
  if (frameOffset + 8 > image.size) return image;
  
  const headerSize = flags === 0x30 ? 30 : 12;
  header.setUint8(20, flags & ~0x20);
  header.setUint32(4, headerSize + image.size - frameOffset - 8, true);
  return new Blob(
    [new Uint8Array(header.buffer, 0, headerSize), image.slice(frameOffset)],
    { type: 'image/webp' }
  );
}

async function prepareImage(file) {
  if (file.size > 12 * imageMiB) throw Error('large');
  const sample = new Uint8Array(await file.slice(0,12).arrayBuffer());
  const start = (...bytes) => bytes.every((value,index)=>sample[index]===value);
  const jpeg = start(255,216,255) && /\.jpe?g$/i.test(file.name);
  const png = start(137,80,78,71,13,10,26,10) && /\.png$/i.test(file.name);
  const webp = start(82,73,70,70) && sample.slice(8,12).join(',')==='87,69,66,80' && /\.webp$/i.test(file.name);
  if (!jpeg && !png && !webp) throw Error('invalid');
  const bitmap = await createImageBitmap(file).catch(()=>{ throw Error('invalid'); });
  try {
    if (bitmap.width*bitmap.height > 24000000) throw Error('pixels');
    const canvas = scaledCanvas(bitmap,1920);
    let main = await encodeWebP(canvas, 0.83);
    let type = 'image/webp';
    if (main?.type !== type) {
      type = 'image/jpeg';
      const context = canvas.getContext('2d');
      context.globalCompositeOperation = 'destination-over';
      context.fillStyle = '#fff';
      context.fillRect(0,0,canvas.width,canvas.height);
      main = await encodePhoto(canvas,type,0.83);
    }
    if (main?.type !== type) throw Error('invalid');
    const thumbnail = scaledCanvas(canvas, 480);
    const thumb = type === 'image/webp'
      ? await encodeWebP(thumbnail, 0.79)
      : await encodePhoto(thumbnail, type, 0.79);
    if (thumb?.type !== type) throw Error('invalid');
    if (main.size > 3*imageMiB || thumb.size > 256*1024) throw Error('optimized');
    return {main,thumb};
  } finally {
    bitmap.close();
  }
}

function previewImage(container, { thumb, url, name }) {
  const figure = container.querySelector('[data-image-preview]');
  if (!figure) return;
  figure.hidden = !thumb;
  if (!thumb) return;
  figure.querySelector('img').src = thumb;
  figure.querySelector('[data-image-enlarge]').href = url;
  figure.querySelector('[data-image-name]').textContent = name;
}

for (const field of document.querySelectorAll('[data-image-field]')) {
  const select = field.querySelector('[data-image-select]');
  const restore = field.querySelector('[data-image-restore]');
  select.addEventListener('change', () => {
    const option = select.selectedOptions[0];
    if (option) previewImage(field,{ thumb:option.dataset.imageThumb, url:option.dataset.imageUrl, name:option.textContent });
  });
  if (restore) {
    restore.hidden = false;
    restore.addEventListener('click', () => {
      select.value = restore.dataset.imageRestore;
      select.dispatchEvent(new Event('change'));
      const status = field.querySelector('[data-image-status]');
      if (status) status.textContent = restore.dataset.imageRestored;
      select.focus();
    });
  }
}

for (const box of document.querySelectorAll('[data-image-upload]')) {
  const input = box.querySelector('[data-image-file]');
  const button = box.querySelector('[data-image-choose]');
  const status = box.querySelector('[data-image-status]');
  const labels = JSON.parse(box.dataset.imageMessages);
  const select = box.closest('[data-image-field]')?.querySelector('[data-image-select]');
  const save = box.closest('form')?.querySelector('button:not([type="button"])');
  button.hidden = false;
  box.querySelector('[data-image-help]').hidden = false;
  button.addEventListener('click',() => input.click());
  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;
    button.disabled = true;
    if (save) save.disabled = true;
    status.textContent = labels.uploading;
    try {
      const {main,thumb} = await prepareImage(file);
      const response = await fetch('/admin/images/upload/', {
        method:'POST', body:new Blob([main,thumb]), headers:{
          'Content-Type':'application/octet-stream','X-Image-Name':encodeURIComponent(file.name),'X-Image-Main-Length':String(main.size)
        }
      });
      if (response.status === 401) throw Error('session');
      const data = await response.json();
      if (!response.ok) throw Error(data.code);
      if (select) {
        const option = new Option(data.filename,data.ref);
        option.dataset.imageThumb = data.thumb;
        option.dataset.imageUrl = data.url;
        select.add(option);
        select.value = data.ref;
        select.dispatchEvent(new Event('change'));
      } else {
        previewImage(box,{ thumb:data.thumb,url:data.url,name:data.filename });
      }
      status.textContent = select ? labels.selected : labels.uploaded;
    } catch (error) {
      status.textContent = Object.hasOwn(labels,error.message) ? labels[error.message] : labels.error;
    } finally {
      input.value = '';
      button.disabled = false;
      if (save) save.disabled = false;
    }
  });
}
