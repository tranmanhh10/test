import { inquiryTestUser } from './inquiry-store.js';
import { active } from './cms-store.js';
import { admin } from './cms-admin.js';
import { adminUI } from './cms-http.js';
import { assets } from './asset-bundle.js';
import { services } from './content.js';
import { context, href, pageDocument } from './layout.js';
import { notFound, templates } from './pages.js';
import { hasReceipt, receiver, submit } from './inquiry.js';
import { imagePaths, imageStore } from './image-store.js';

const headers = {
  'Content-Security-Policy': "default-src 'self'; frame-ancestors 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; img-src 'self' data:",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'X-Robots-Tag': 'noindex, nofollow'
};

const assetTypes = {
  'admin.css': 'text/css; charset=utf-8',
  'admin.js': 'text/javascript; charset=utf-8',
  'site.css': 'text/css; charset=utf-8',
  'site.js': 'text/javascript; charset=utf-8'
};

function response(body, status, type, extra = {}) {
  return new Response(body, { status, headers: { ...headers, 'Content-Type': type, 'Cache-Control': 'private, no-store', ...extra } });
}

function redirect(path) {
  return response(null, 301, 'text/plain; charset=utf-8', { Location: path });
}

function sitemap() {
  // Private preview has zero indexable routes. Enable entries with the public crawl policy after content approval.
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml"></urlset>`;
}

async function render(request, env, supplied) {
    const url = new URL(request.url);
    const locale = Number(url.pathname === '/zh' || url.pathname.startsWith('/zh/'));
    const path = locale ? url.pathname.slice(3) || '/' : url.pathname;
    const head = request.method === 'HEAD';
    const method = request.method;
    if (path === '/contact-us/' && method === 'POST') return submit(request, env, locale ? 'zh-Hans-SG' : 'en-SG', href(locale, '/thank-you/'));
    if (method !== 'GET' && !head) return response('Method not allowed', 405, 'text/plain; charset=utf-8', { Allow: path === '/contact-us/' ? 'GET, HEAD, POST' : 'GET, HEAD' });

    if (!locale && path === '/robots.txt') {
      return response(head ? null : 'User-agent: *\nDisallow: /\nSitemap: ' + url.origin + '/sitemap.xml\n', 200, 'text/plain; charset=utf-8');
    }
    if (!locale && path === '/sitemap.xml') return response(head ? null : sitemap(), 200, 'application/xml; charset=utf-8');
    const asset = path.startsWith('/assets/') && !locale ? path.slice(8) : '';
    if (Object.hasOwn(assets, asset)) {
      const bytes = head ? null : Uint8Array.from(atob(assets[asset]), (byte) => byte.charCodeAt(0));
      return response(bytes, 200, assetTypes[asset] || (asset.endsWith('.avif') ? 'image/avif' : 'image/webp'), { 'Cache-Control': 'private, max-age=3600' });
    }

    if (path === '/fq/' || path === '/fq') return redirect(href(locale, '/faq/'));
    const requestedService = url.searchParams.get('service') || '';
    const selected = services.some((item) => item.slug === requestedService) ? requestedService : '';
    if (url.pathname === '/zh') return redirect('/zh/');
    if (!path.endsWith('/') && templates.has(path + '/')) {
      const suffix = path === '/contact-us' && selected ? '?service=' + encodeURIComponent(selected) : '';
      return redirect(href(locale, path + '/') + suffix);
    }

    const template = templates.get(path);
    const data = supplied || await active(env.DB);
    const media = await env.IMAGES?.snapshot(data,Boolean(supplied));
    if (supplied && media?.missing) return response('A referenced image is unavailable',422,'text/plain; charset=utf-8');
    const c = context(locale, template ? path : '/404/', url.origin, selected, data,media?.images);
    const hasTestAccess = !supplied && (path === '/contact-us/' || path === '/privacy/') && Boolean(await inquiryTestUser(request, env));
    const state = {
      testMode: hasTestAccess,
      enabled: !supplied && (hasTestAccess || Boolean(receiver(env))),
      received: template && path === '/thank-you/' ? await hasReceipt(request, env) : false
    };
    const page = template ? template(c, state) : notFound(c);
    return response(head ? null : pageDocument(c, page, false), template ? 200 : 404, 'text/html; charset=utf-8', { 'X-ASL-Revision': data.id });
}

export default {
  async fetch(request, env = {}) {
    try {
      const path = new URL(request.url).pathname;
      if (path === '/admin') return redirect('/admin/');
      const images = env.DB && env.BUCKET ? imageStore(env.DB,env.BUCKET) : null;
      const runtime = images ? { ...env, IMAGES:images } : env;
      if (path.startsWith(imagePaths.public)) {
        return images ? await images.serve(request,path.slice(imagePaths.public.length),false) : response(null,404,'text/plain');
      }
      if (path.startsWith('/admin/')) return await admin(request, runtime, render);
      return await render(request, runtime);
    } catch {
      console.error('ASL_REQUEST_FAILED');
      if (new URL(request.url).pathname.startsWith('/admin/')) {
        const { t, page } = adminUI(request);
        return page(t('<h1>Temporary admin error</h1><p>Try again shortly.</p>', '<h1>管理后台暂时出错</h1><p>请稍后重试。</p>'), 503);
      }
      return response('Temporarily unavailable', 503, 'text/plain; charset=utf-8');
    }
  }
};
