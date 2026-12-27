import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import worker from '../dist/server/index.js';
import { localD1 } from './d1.mjs';

export async function exerciseImages(visit,db,bucket,{readOriginal} = {}) {
  const origin = 'https://media-check.example.test';
  const owner = 'media-admin';
  const editor = 'media-editor';
  const home = '/admin/content/?item=page-home&scope=shared';
  const about = '/admin/content/?item=page-about&scope=shared';
  const publicImage = ref => '/media/images/'+ref.slice(6);
  const form = (path,values) => visit(path,{ actor:owner, method:'POST', body:new URLSearchParams(values) });
  const html = async (path,actor=owner) => (await visit(path,{actor})).text();
  const main = await readFile(new URL('../assets/photos/spaniel-by-the-window-768.webp',import.meta.url));
  const thumb = await readFile(new URL('../assets/photos/spaniel-by-the-window-384.webp',import.meta.url));
  const upload = (name,actor=owner,headers={},body=Buffer.concat([main,thumb]))=>visit('/admin/images/upload/',{
    actor,method:'POST',body,headers:{'Content-Type':'application/octet-stream','X-Image-Name':encodeURIComponent(name),
      'X-Image-Main-Length':String(main.length),...headers}
  });
  const remove = ref => form('/admin/media/delete/',{id:ref.slice(6),confirm:'yes'});
  async function add(name) {
    const response = await upload(name);
    assert.equal(response.status,201,await response.clone().text());
    return response.json();
  }
  async function save(path,ref) {
    const expected = (await html(path)).match(/name="expected" value="([^"]*)"/)[1];
    assert.equal((await form(path,{action:'save',expected,heroImage:ref})).status,303);
    return html(path);
  }
  async function publish(path) {
    const page = await html(path);
    const [,expected,revision] = page.match(/name="expected" value="([^"]+)"[^>]*><input type="hidden" name="revision" value="([^"]+)"/);
    assert.equal((await form(path,{action:'publish',expected,revision})).status,303);
  }

  await db.batch([db.prepare("INSERT INTO memberships(user_id,role) VALUES ('media-admin','admin')"),
    db.prepare("INSERT INTO memberships(user_id,role) VALUES ('media-editor','editor')")]);
  assert.match(await html('/admin/content/'),/item=page-home&amp;scope=shared/);
  assert.match(await html(home),/This image appears on this page in English and Chinese/);
  assert.match(await html(home),/Upload image/);
  assert.doesNotMatch(await html(home,editor),/data-image-choose/);
  assert.equal((await upload('hero.jpg',null)).status,401);
  assert.equal((await upload('hero.jpg',editor)).status,403);
  assert.equal((await upload('hero.jpg',owner,{Origin:'https://unrelated.example.test'})).status,403);
  assert.equal((await upload('folder/hero.jpg')).status,400);
  assert.equal((await upload('movie.mp4')).status,400);
  assert.equal((await upload('hero.jpg',owner,{},Buffer.concat([main,thumb.subarray(0,60)]))).status,415);
  assert.equal((await upload('hero.jpg',owner,{},Buffer.alloc(4*1024*1024))).status,413);
  const first = await add('same-name.jpg');
  const second = await add('same-name.jpg');
  assert.notEqual(first.ref,second.ref);
  assert.equal((await visit(publicImage(first.ref))).status,404);
  assert.equal((await visit(first.url)).status,303);
  const privateFile = await visit(first.thumb,{actor:owner});
  assert.equal(privateFile.status,200);
  assert.equal(privateFile.headers.get('Content-Type'),'image/webp');
  assert.ok(Buffer.from(await privateFile.arrayBuffer()).equals(thumb));
  assert.match(await html('/admin/media/?q=same-name.jpg'),/same-name.jpg/);
  assert.doesNotMatch(await html('/admin/media/?q=absent'),/class="image-card"/);
  assert.equal((await bucket.head('cms-images/'+first.ref.slice(6)+'/main')).size,main.length);

  const draft = await save(home,first.ref);
  assert.match(draft,new RegExp(first.thumb));
  const preview = draft.match(/href="([^"]+preview=%2F[^"]*)"/)[1].replaceAll('&amp;','&');
  assert.match(await html(preview),new RegExp(first.url));
  assert.equal((await visit(publicImage(first.ref))).status,404);
  assert.equal((await remove(first.ref)).status,409);
  await publish(home);
  await save(about,first.ref);
  await publish(about);
  const replacement = await save(home,second.ref);
  assert.match(replacement,/Restore previous image/);
  assert.match(await html('/'),new RegExp(publicImage(first.ref)));
  await publish(home);
  assert.match(await html('/zh/'),new RegExp(publicImage(second.ref)));
  assert.match(await html('/about/'),new RegExp(publicImage(first.ref)));
  assert.equal((await remove(first.ref)).status,409);
  assert.match(await html('/admin/media/'),/Where it is used/);

  await save(home,first.ref);
  await publish(home);
  const served = await visit(publicImage(first.ref));
  assert.equal(served.headers.get('Content-Type'),'image/webp');
  assert.ok(Buffer.from(await served.arrayBuffer()).equals(main));
  const head = await visit(publicImage(first.ref),{method:'HEAD'});
  assert.equal(Number(head.headers.get('Content-Length')),main.length);
  const etag = head.headers.get('ETag');
  assert.equal((await visit(publicImage(first.ref),{headers:{'If-None-Match':etag}})).status,304);
  const unused = await add('unused.png');
  assert.equal((await remove(unused.ref)).status,303);
  assert.equal(await bucket.head('cms-images/'+unused.ref.slice(6)+'/main'),null);
  assert.equal((await visit(unused.thumb,{actor:owner})).status,404);
  assert.equal((await visit(publicImage(second.ref))).status,404);
  assert.equal((await remove(second.ref)).status,409);
  const counts = await db.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action IN ('image-upload','image-delete')").first('n');
  assert.equal(counts,4);
  if (readOriginal) {
    const legacy = await readOriginal('/');
    assert.equal(legacy.status,200);
    assert.doesNotMatch(await legacy.text(),/\/media\/images\//);
  }
  return { origin,published:publicImage(first.ref),bytes:main };
}

function bucketFixture() {
  const files = new Map();
  return {
    async put(key,value,{httpMetadata}) {
      files.set(key,{size:value.byteLength,httpMetadata,httpEtag:'"'+key+'"',value});
    },
    async head(key) { return files.get(key) || null; },
    async get(key) {
      const file = files.get(key);
      return file ? {...file,body:new Blob([file.value]).stream()} : null;
    },
    async delete(keys) { for (const key of keys) files.delete(key); }
  };
}

test('hosted camera-roll uploads preserve drafts, publication, previous images, and access roles', async t => {
  const DB = localD1();
  t.after(()=>DB.close());
  const BUCKET = bucketFixture();
  const visit = (path,{actor,method='GET',headers={},body} = {}) => worker.fetch(new Request('https://media-check.example.test'+path,{
    method,body,headers:{...(actor && {'oai-authenticated-user-id':actor}),
      ...(method==='POST' && {Origin:'https://media-check.example.test'}),...headers}
  }),{DB,BUCKET});
  await exerciseImages(visit,DB,BUCKET);
});

test('failed thumbnail storage leaves no ready record or abandoned primary image', async t => {
  const DB = localD1();
  t.after(()=>DB.close());
  await DB.prepare("INSERT INTO memberships(user_id,role) VALUES ('media-admin','admin')").run();
  const bucket = bucketFixture();
  const save = bucket.put;
  let primary;
  bucket.put = (key,...args) => {
    if (key.endsWith('/thumbnail')) throw Error('test storage failure');
    primary = key;
    return save(key,...args);
  };
  const {imageStore} = await import('../dist/server/image-store.js');
  const store = imageStore(DB,bucket);
  await assert.rejects(store.create({filename:'fixture.webp',main:new Uint8Array([1]),thumb:new Uint8Array([1]),
    width:1,height:1,thumbnailWidth:1,bytes:2,type:'image/webp'},'media-admin'));
  assert.equal((await DB.prepare('SELECT COUNT(*) AS n FROM cms_images').first('n')),0);
  const cleaned = await DB.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='image-upload'").first('n');
  assert.equal(cleaned,0);
  assert.ok(primary);
  assert.equal(await bucket.head(primary),null);
});

// This is a real 16 × 12 JPEG. Browsers that cannot encode WebP use JPEG.
test('JPEG fallback is accepted with verified dimensions',async () => {
  const sample = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAUDBAQEAwUEBAQFBQUGBwwIBwcHBw8LCwkMEQ8SEhEPERETFhwXExQaFRERGCEYGh0dHx8fExciJCIeJBweHx7/2wBDAQUFBQcGBw4ICA4eFBEUHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh7/wAARCAAMABADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAABf/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AI0ASHv/2Q==','base64');
  const {readImage} = await import('../dist/server/image-upload.js');
  const image = await readImage(new Request('https://media-check.example.test/admin/images/upload/',{
    method:'POST',body:Buffer.concat([sample,sample]),
    headers:{'Content-Type':'application/octet-stream','X-Image-Name':'photo.png','X-Image-Main-Length':String(sample.length)}
  }));
  assert.equal(image.type,'image/jpeg');
  assert.equal(image.width,16);
  assert.equal(image.height,12);
});
