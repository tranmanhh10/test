import { imageId, imageReference } from './image-reference.js';
import { ImageError, isImageType } from './image-upload.js';

export const imageLimits = { count:500, bytes:512 * 1024 * 1024 };
export const imagePaths = { library:'/admin/media/', admin:'/admin/images/', public:'/media/images/' };
const storedKey = (id, thumbnail = false) => 'cms-images/' + id + (thumbnail ? '/thumbnail' : '/main');
const rowColumns = 'id,filename,width,height,thumbnail_width,bytes,created_at,state';

function metadata(row, privateView = true) {
  const url = (privateView ? imagePaths.admin + 'file/' : imagePaths.public) + row.id;
  return { ...row, ref:'image:' + row.id, url, thumb:url + '/thumbnail' };
}

export function imageStore(db,bucket) {
  const refsCache = new WeakMap();
  const bind = (query,...args) => db.prepare(query).bind(...args);
  const rowById = id => bind('SELECT ' + rowColumns + ' FROM cms_images WHERE id=?',id).first();

  async function removeObjects(id) {
    await bucket.delete([storedKey(id),storedKey(id,true)]);
  }

  return {
    async options() {
      const { results } = await db.prepare("SELECT " + rowColumns + " FROM cms_images WHERE state='ready' ORDER BY rowid DESC").all();
      return results.map(row => metadata(row));
    },
    async library(query,page) {
      const match = query ? "WHERE instr(lower(filename),lower(?))>0" : '';
      const args = query ? [query] : [];
      const count = await bind('SELECT COUNT(*) AS total FROM cms_images ' + match,...args).first('total');
      const pages = Math.max(1,Math.ceil(count/24));
      const current = Math.min(page,pages);
      const [totals, listing] = await db.batch([
        db.prepare('SELECT COUNT(*) AS count, COALESCE(SUM(bytes),0) AS bytes FROM cms_images'),
        bind(`SELECT ${rowColumns}, (datetime(created_at,'+1 hour') < CURRENT_TIMESTAMP) AS stale FROM cms_images
          ${match} ORDER BY rowid DESC LIMIT 24 OFFSET ?`,...args,(current-1)*24)
      ]);
      const images = listing.results.map(row => metadata(row));
      const usage = images.length ? await bind(`SELECT DISTINCT id,item_id,source,field FROM cms_image_usage
        WHERE id IN (SELECT value FROM json_each(?)) ORDER BY item_id,source,field`,JSON.stringify(images.map(row=>row.id))).all() : {results:[]};
      return { images, usage:usage.results, current, pages, totals:totals.results[0] };
    },
    async allowed(ref) {
      const id = imageReference(ref);
      return Boolean(id && (await rowById(id))?.state === 'ready');
    },
    async snapshot(data, privateView) {
      if (refsCache.has(data)) return refsCache.get(data);
      const resolve = async () => {
        const ids = new Set();
        for (const {value} of Object.values(data.items)) {
          const id = imageReference(value.uploadedImage);
          if (id) ids.add(id);
        }
        if (!ids.size) return { images:{}, missing:false };
        const { results } = await bind(`SELECT ${rowColumns} FROM cms_images WHERE state='ready'
          AND id IN (SELECT value FROM json_each(?))`,JSON.stringify([...ids])).all();
        return { images:Object.fromEntries(results.map(row=>['image:'+row.id,metadata(row,privateView)])), missing:results.length!==ids.size };
      };
      const promise = resolve();
      refsCache.set(data,promise);
      return promise;
    },
    async create(image,actor) {
      const id = crypto.randomUUID();
      const inserted = await bind(`INSERT INTO cms_images (id,filename,width,height,thumbnail_width,bytes,created_by,state)
        SELECT ?,?,?,?,?,?,?,'pending' WHERE EXISTS(SELECT 1 FROM memberships WHERE user_id=? AND role='admin')
        AND (SELECT COUNT(*) FROM cms_images) < ?
        AND (SELECT COALESCE(SUM(bytes),0) FROM cms_images)+? <= ?`,
        id,image.filename,image.width,image.height,image.thumbnailWidth,image.bytes,actor,actor,imageLimits.count,image.bytes,imageLimits.bytes).run();
      if (!inserted.meta.changes) {
        const canUpload = await bind("SELECT 1 AS allowed FROM memberships WHERE user_id=? AND role='admin'",actor).first('allowed');
        throw new ImageError(canUpload ? 'quota' : 'forbidden',canUpload ? 507 : 403);
      }
      try {
        const options = { httpMetadata:{ contentType:image.type } };
        await bucket.put(storedKey(id),image.main,options);
        await bucket.put(storedKey(id,true),image.thumb,options);
        const [visible] = await db.batch([
          bind(`UPDATE cms_images SET state='ready' WHERE id=? AND state='pending'
            AND EXISTS(SELECT 1 FROM memberships WHERE user_id=? AND role='admin')`,id,actor),
          bind("INSERT INTO audit_events (actor,action,subject) SELECT ?,'image-upload',? WHERE changes()=1",actor,id)
        ]);
        if (!visible.meta.changes) throw new ImageError('forbidden',403);
      } catch (error) {
        // A D1 failure can be ambiguous. Fence cleanup so a committed ready image is never removed.
        try {
          const cleanup = await bind("UPDATE cms_images SET state='deleting' WHERE id=? AND state='pending'",id).run();
          if (cleanup.meta.changes) {
            await removeObjects(id);
            await bind("DELETE FROM cms_images WHERE id=? AND state='deleting'",id).run();
          }
        } catch {
          console.error('ASL_IMAGE_CLEANUP_PENDING');
        }
        throw error;
      }
      const { ref,url,thumb,filename } = metadata({id,filename:image.filename});
      return {ref,url,thumb,filename};
    },
    async remove(id,actor) {
      const marked = await bind(`UPDATE cms_images SET state='deleting' WHERE id=?
        AND (state IN ('ready','deleting') OR (state='pending' AND datetime(created_at,'+1 hour') < CURRENT_TIMESTAMP))
        AND EXISTS(SELECT 1 FROM memberships WHERE user_id=? AND role='admin')
        AND NOT EXISTS(SELECT 1 FROM cms_image_usage WHERE id=?)`,id,actor,id).run();
      if (!marked.meta.changes) throw new ImageError('used',409);
      await removeObjects(id);
      await db.batch([
        bind("DELETE FROM cms_images WHERE id=? AND state='deleting'",id),
        bind("INSERT INTO audit_events (actor,action,subject) SELECT ?,'image-delete',? WHERE changes()=1",actor,id)
      ]);
    },
    async serve(request,fragment,privateView) {
      const [id,variant,extra] = fragment.split('/');
      const thumb = variant === 'thumbnail';
      const hidden = { 'Cache-Control':'private, no-store' };
      const absent = () => new Response(null,{status:404,headers:hidden});
      if (!imageId.test(id) || extra !== undefined || (variant !== undefined && !thumb)) return absent();
      if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405,headers:{...hidden,Allow:'GET, HEAD'}});
      const condition = privateView ? '' : ` AND EXISTS(
        SELECT 1 FROM active_release a JOIN release_items i ON i.release_id=a.release_id
        JOIN revisions r ON r.id=i.revision_id
        WHERE json_extract(r.payload,'$.uploadedImage')='image:' || cms_images.id
          AND COALESCE(json_extract(r.payload,'$.archived'),0)=0)`;
      if (!await bind("SELECT 1 AS found FROM cms_images WHERE id=? AND state='ready'" + condition,id).first('found')) return absent();
      const key = storedKey(id,thumb);
      const file = request.method === 'HEAD' ? await bucket.head(key) : await bucket.get(key);
      const type = file?.httpMetadata?.contentType;
      if (!isImageType(type)) return absent();
      const headers = {
        'Cache-Control': privateView ? 'private, no-store' : 'private, max-age=0, must-revalidate',
        'Content-Type':type,'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",
        ETag:file.httpEtag
      };
      if (!privateView && request.headers.get('if-none-match')===file.httpEtag) {
        await file.body?.cancel();
        return new Response(null,{status:304,headers});
      }
      return new Response(request.method === 'HEAD' ? null : file.body,{headers:{...headers,'Content-Length':String(file.size)}});
    }
  };
}
