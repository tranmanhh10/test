const MiB = 1024 * 1024;
const mainLimit = 3 * MiB;
const thumbLimit = 256 * 1024;
const maxUpload = mainLimit + thumbLimit;

export class ImageError extends Error {
  constructor(code, status) {
    super(code);
    this.status = status;
  }
}

function invalid() {
  throw new ImageError('invalid',415);
}

// Browser encoders produce a single WebP frame; reject other containers, animation and metadata.
function webpDimensions(data, edge) {
  if (data.length < 26) return invalid();
  const view = new DataView(data.buffer,data.byteOffset,data.byteLength);
  const tag = offset => view.getUint32(offset,false);
  if (tag(0) !== 0x52494646 || tag(8) !== 0x57454250 || view.getUint32(4,true) + 8 !== data.length) return invalid();
  let canvas, alpha = false, frame;
  const dim24 = start => data[start] + (data[start+1] << 8) + (data[start+2] << 16) + 1;
  for (let cursor = 12; cursor < data.length;) {
    if (data.length - cursor < 8 || frame) return invalid();
    const kind = tag(cursor);
    const size = view.getUint32(cursor+4,true);
    const start = cursor + 8;
    const end = start + size + (size & 1);
    if (end > data.length || (size & 1) && data[end-1] !== 0) return invalid();
    if (kind === 0x56503858) { // VP8X
      if (cursor !== 12 || size !== 10 || data[start] !== 16 || data[start+1] || data[start+2] || data[start+3]) return invalid();
      canvas = [dim24(start+4),dim24(start+7)];
    } else if (kind === 0x414c5048) { // ALPH
      if (!canvas || alpha || size < 2) return invalid();
      alpha = true;
    } else if (kind === 0x56503820) { // VP8
      const header = data[start] + (data[start+1] << 8) + (data[start+2] << 16);
      if (size < 11 || (header & 1) || !(header & 16) || (header >>> 5) + 10 > size ||
          data[start+3] !== 0x9d || data[start+4] !== 1 || data[start+5] !== 0x2a || Boolean(canvas) !== alpha) return invalid();
      frame = [view.getUint16(start+6,true) & 0x3fff,view.getUint16(start+8,true) & 0x3fff];
    } else if (kind === 0x5650384c) { // VP8L
      if (size < 6 || data[start] !== 0x2f || alpha) return invalid();
      const packed = view.getUint32(start+1,true);
      if (packed >>> 29) return invalid();
      frame = [(packed & 0x3fff)+1, ((packed >>> 14) & 0x3fff)+1];
    } else return invalid();
    cursor = end;
  }
  if (!frame || frame.some((value,index) => value < 1 || value > edge || canvas && canvas[index] !== value)) return invalid();
  return { width:frame[0], height:frame[1] };
}

function jpegDimensions(data,edge) {
  if (data[0] !== 255 || data[1] !== 216 || data.at(-2) !== 255 || data.at(-1) !== 217) return invalid();
  const view = new DataView(data.buffer,data.byteOffset,data.byteLength);
  let frame, scan = false;
  for (let cursor=2; cursor<data.length-2;) {
    if (data[cursor++] !== 255) return invalid();
    while (data[cursor] === 255) cursor++;
    const marker = data[cursor++];
    if (cursor+2 > data.length-2) return invalid();
    const length = view.getUint16(cursor);
    const end = cursor+length;
    if (length < 2 || end > data.length-2) return invalid();
    if (marker === 192 || marker === 194) {
      if (frame || length < 11 || data[cursor+2] !== 8) return invalid();
      frame = { height:view.getUint16(cursor+3),width:view.getUint16(cursor+5) };
    } else if (marker === 218) {
      if (!frame || length < 6 || end === data.length-2) return invalid();
      scan = true;
      cursor = end;
      while (cursor < data.length-2) {
        if (data[cursor++] !== 255) continue;
        const next = data[cursor];
        if (next === 0 || next >= 208 && next <= 215) cursor++;
        else { cursor--; break; }
      }
      continue;
    } else if (![196,219,221,224].includes(marker)) return invalid();
    cursor = end;
  }
  if (!scan || !frame.width || !frame.height || frame.width > edge || frame.height > edge) return invalid();
  return frame;
}

export const isImageType = type => type === 'image/webp' || type === 'image/jpeg';

async function boundedBody(request) {
  if (!request.body) return invalid();
  const chunks = [];
  let length = 0;
  const reader = request.body.getReader();
  try {
    while (true) {
      const {value,done} = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxUpload) {
        await reader.cancel();
        throw new ImageError('large',413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const data = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    data.set(chunk,offset);
    offset += chunk.byteLength;
  }
  return data;
}

export async function readImage(request) {
  if (request.headers.get('content-type') !== 'application/octet-stream') return invalid();
  if (Number(request.headers.get('content-length')) > maxUpload) throw new ImageError('large',413);
  const length = Number(request.headers.get('x-image-main-length'));
  if (!Number.isInteger(length) || length < 26 || length > mainLimit) return invalid();

  let filename;
  try {
    filename = decodeURIComponent(request.headers.get('x-image-name') || '').trim();
  } catch {
    throw new ImageError('name',400);
  }
  if (!filename || filename.length > 180 || /[\p{C}/\\]/u.test(filename) || !/\.(jpe?g|png|webp)$/i.test(filename)) {
    throw new ImageError('name',400);
  }
  const bytes = await boundedBody(request);
  if (bytes.length <= length || bytes.length - length > thumbLimit) return invalid();
  const main = bytes.subarray(0,length);
  const thumb = bytes.subarray(length);
  const type = main[0] === 255 ? 'image/jpeg' : 'image/webp';
  const dimensionsOf = type === 'image/webp' ? webpDimensions : jpegDimensions;
  const dimensions = dimensionsOf(main,1920);
  const thumbnail = dimensionsOf(thumb,480);
  if (thumbnail.width > dimensions.width || thumbnail.height > dimensions.height ||
      Math.abs(thumbnail.width * dimensions.height - thumbnail.height * dimensions.width) > Math.max(dimensions.width,dimensions.height)) return invalid();
  return {filename,main,thumb,type,...dimensions,thumbnailWidth:thumbnail.width,bytes:bytes.length};
}
