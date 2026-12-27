import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile, readdir } from 'node:fs/promises';
import worker from '../dist/server/index.js';

const origin = 'https://asml.test';
const base = ['/', '/services/', '/about/', '/pricing/', '/faq/', '/resources/', '/contact-us/', '/privacy/', '/thank-you/',
  ...['puppy-foundation', 'life-skills', 'behaviour-modification', 'rescue-rehabilitation', 'environment-management', 'special-requests'].map((id) => '/services/' + id + '/')];
const routes = new Set([...base, ...base.map((path) => '/zh' + path)]);
const request = (path, options, env) => worker.fetch(new Request(origin + path, options), env);
const matches = (source, pattern) => [...source.matchAll(pattern)];

test('30 routes have complete localized HTML, reciprocal metadata and valid internal targets', async () => {
  assert.equal(routes.size, 30);
  const pages = new Map();
  const titles = new Set();
  const descriptions = new Set();
  for (const path of routes) {
    const res = await request(path);
    assert.equal(res.status, 200, path);
    assert.equal(res.headers.get('X-Robots-Tag'), 'noindex, nofollow');
    const html = await res.text();
    pages.set(path, html);
    const zh = path.startsWith('/zh/');
    const en = zh ? path.slice(3) : path;
    assert.ok(html.includes(`<html lang="${zh ? 'zh-Hans-SG' : 'en-SG'}">`), path);
    assert.equal(matches(html, /<h1[\s>]/g).length, 1, path);
    assert.ok(html.includes(`rel="canonical" href="${origin + path}"`), path);
    for (const [tag, target] of [['en-SG', en], ['zh-Hans-SG', '/zh' + en], ['x-default', en]]) {
      assert.ok(html.includes(`hreflang="${tag}" href="${origin + target}"`), path);
    }
    const title = html.match(/<title>(.*?)<\/title>/)?.[1];
    const description = html.match(/<meta name="description" content="(.*?)">/)?.[1];
    assert.ok(title && !titles.has(title), path);
    assert.ok(description && !descriptions.has(description), path);
    titles.add(title);
    descriptions.add(description);
    for (const [, graph] of matches(html, /<script type="application\/ld\+json">([^<]*)<\/script>/g)) {
      const data = JSON.parse(graph);
      assert.equal(data['@context'], 'https://schema.org');
      assert.doesNotMatch(graph, /AggregateRating|"Offer"|"Review"/);
    }
  }
  for (const [path, html] of pages) {
    for (const [, link] of matches(html, /<a\b[^>]*?\shref="([^"]+)"/g)) {
      const target = new URL(link.replaceAll('&amp;', '&'), origin + path);
      if (target.origin !== origin) continue;
      if (target.pathname.startsWith('/assets/accreditation/')) {
        const image = await request(target.pathname + target.search, { method: 'HEAD' });
        assert.equal(image.status, 200, path + ' → ' + link);
        assert.equal(image.headers.get('Content-Type'), 'image/webp');
        continue;
      }
      assert.ok(routes.has(target.pathname), path + ' → ' + link);
      if (target.hash) assert.ok(pages.get(target.pathname).includes('id="' + target.hash.slice(1) + '"'), path + ' → ' + link);
    }
  }
});

test('section and inventory checks match both Blueprint locales', async () => {
  for (const prefix of ['', '/zh']) {
    const home = await (await request(prefix + '/')).text();
    const hub = await (await request(prefix + '/services/')).text();
    const faq = await (await request(prefix + '/faq/')).text();
    const resources = await (await request(prefix + '/resources/')).text();
    const pricing = await (await request(prefix + '/pricing/')).text();
    const details = base.filter((path) => /^\/services\/[a-z-]+\/$/.test(path));
    assert.equal(matches(home, /<article class="service-card">/g).length, 6);
    assert.equal(matches(hub, /<article class="service-card">/g).length, 6);
    assert.equal(matches(faq, /<details id=/g).length, 7);
    assert.equal(matches(resources, /rel="external noreferrer"/g).length, 8);
    assert.doesNotMatch(resources, /<iframe/i);
    assert.match(pricing, /1,350/);
    assert.match(pricing, /150/);
    for (const path of details) {
      const slug = path.split('/')[2];
      const service = await (await request(prefix + path)).text();
      const link = prefix + '/contact-us/?service=' + slug;
      assert.ok(service.includes(link));
      const form = await (await request(link)).text();
      assert.match(form, new RegExp('<option value="' + slug + '" selected>'));
      assert.match(form, new RegExp('data-language href="' + (prefix ? '' : '/zh') + '/contact-us/\\?service=' + slug + '"'));
      assert.equal(matches(form, /<(?:input|select|textarea)\b/g).length, 5);
      assert.equal(matches(form, /<(?:input|textarea)\b[^>]* required/g).length, 3);
    }
  }
});

test('true 404 and migration redirects are localized, sitemap excludes private routes', async () => {
  for (const [from, to] of [['/fq/', '/faq/'], ['/zh/fq/', '/zh/faq/'], ['/zh', '/zh/'], ['/about', '/about/']]) {
    const res = await request(from);
    assert.equal(res.status, 301);
    assert.equal(res.headers.get('location'), to);
  }
  for (const [invalid, heading] of [['/missing/path/', 'Page not found'], ['/zh/missing/path/', '页面未找到']]) {
    const res = await request(invalid);
    assert.equal(res.status, 404);
    assert.ok((await res.text()).includes(heading));
  }
  const robots = await (await request('/robots.txt')).text();
  assert.match(robots, /Disallow: \/\n/);
  const sitemap = await (await request('/sitemap.xml')).text();
  assert.match(sitemap, /<urlset/);
  assert.doesNotMatch(sitemap, /<loc>/);
});

test('preview refuses live delivery and direct visits do not receive a success message', async () => {
  const result = await request('/contact-us/', { method: 'POST', body: 'synthetic test' });
  assert.equal(result.status, 503);
  assert.equal((await result.json()).code, 'unavailable');
  for (const prefix of ['', '/zh']) {
    const page = await (await request(prefix + '/thank-you/')).text();
    assert.doesNotMatch(page, /We have received your inquiry|我们已收到您的咨询/);
  }
});

test('isolated receiver test enforces validation, failure, idempotent retry and verified receipt', async (t) => {
  const env = {
    INQUIRY_ENABLED: 'true',
    INQUIRY_WEBHOOK_URL: 'https://isolated.test/inquiries',
    INQUIRY_WEBHOOK_TOKEN: 'fake-test-token',
    INQUIRY_RECEIPT_SECRET: 'isolated test signing secret, not deployed'
  };
  const draft = {
    name: 'Test Person', email: 'test@example.test', phone: '', service: 'puppy-foundation',
    message: 'Synthetic test message', idempotencyKey: crypto.randomUUID()
  };
  const calls = [];
  const remote = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, env.INQUIRY_WEBHOOK_URL);
    calls.push(options);
    return calls.length === 1 ? Response.json({ accepted: false }, { status: 503 }) : Response.json({ accepted: true });
  });
  function post(data, site = origin) {
    return request('/zh/contact-us/', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Origin: site }, body: JSON.stringify(data)
    }, env);
  }
  assert.equal((await post(draft, 'https://other.test')).status, 403);
  const invalid = await post({ ...draft, email: 'broken', name: '' });
  assert.equal(invalid.status, 422);
  assert.deepEqual((await invalid.json()).fields, ['name', 'email']);
  assert.equal(remote.mock.callCount(), 0);
  const failed = await post(draft);
  assert.equal(failed.status, 502);
  assert.equal(failed.headers.get('set-cookie'), null);
  const retried = await post(draft);
  assert.equal(retried.status, 200);
  assert.equal((await retried.json()).redirect, '/zh/thank-you/');
  assert.equal(calls[0].headers['Idempotency-Key'], calls[1].headers['Idempotency-Key']);
  assert.equal(JSON.parse(calls[1].body).locale, 'zh-Hans-SG');
  const cookie = retried.headers.get('set-cookie');
  assert.match(cookie, /Secure; HttpOnly; SameSite=Strict/);
  const accepted = await request('/zh/thank-you/', { headers: { Cookie: cookie.split(';')[0] } }, env);
  assert.match(await accepted.text(), /我们已收到您的咨询/);
  const tampered = await request('/zh/thank-you/', { headers: { Cookie: cookie.split(';')[0] + '0' } }, env);
  assert.doesNotMatch(await tampered.text(), /我们已收到您的咨询/);
});

test('all assets are served, hero fits the budget and initial transfer is bounded', async () => {
  const html = await (await request('/')).text();
  let transfer = Buffer.byteLength(html);
  const eager = new Set(matches(html, /(?:src|href)="\/assets\/([^"?]+)(?:\?[^"]*)?"/g).map(([, file]) => file));
  const files = ['site.css', 'site.js', ...(await readdir('assets/mockups')).map((name) => 'mockups/' + name)];
  for (const file of files) {
    const res = await request('/assets/' + file);
    assert.equal(res.status, 200, file);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    const actual = (await res.arrayBuffer()).byteLength;
    assert.equal(actual, (await readFile('assets/' + file)).length);
    if (file.endsWith('.webp')) assert.ok(actual <= 180_000, file);
    if (eager.has(file)) transfer += actual;
  }
  assert.ok(transfer <= 600_000, 'Even with every referenced homepage asset: ' + transfer);
});

test('responsive photographs have localized text, valid candidates and one priority image per page', async () => {
  const seen = new Set();
  for (const path of [...routes, '/missing-page/', '/zh/missing-page/']) {
    const html = await (await request(path)).text();
    const pictures = matches(html, /<picture\b[^>]*>(.*?)<\/picture>/gs);
    assert.ok(pictures.length > 0, path);
    assert.equal(matches(html, /fetchpriority="high"/g).length, 1, path);
    for (const [, markup] of pictures) {
      const img = markup.match(/<img\b[^>]*>/)[0];
      assert.match(img, /width="[1-9]\d*" height="[1-9]\d*"/);
      assert.match(markup, /<source type="image\/avif"/);
      const alt = img.match(/alt="([^"]*)"/)[1];
      if (img.includes('beagle-against-green')) assert.equal(alt, '');
      else assert.ok(path.startsWith('/zh/') ? /[\p{Script=Han}]/u.test(alt) : /[a-z]/i.test(alt), path);
      const candidates = matches(markup, /srcset="([^"]+)" sizes="([^"]+)"/g);
      assert.equal(candidates.length, 2);
      for (const [, set] of candidates) {
        for (const candidate of set.split(', ')) {
          const [url, width] = candidate.split(' ');
          assert.match(width, /^[1-9]\d*w$/);
          const filename = new URL(url, origin).pathname.split('/').pop();
          assert.equal(filename.split('-').pop().split('.')[0], width.slice(0, -1));
          assert.doesNotMatch(url, /undefined/);
          seen.add(url);
        }
      }
    }
  }
  const files = await readdir('assets/photos');
  assert.equal(seen.size, files.length);
  for (const url of seen) {
    const res = await request(url);
    const file = new URL(url, origin).pathname.slice(8);
    assert.equal(res.status, 200, file);
    assert.equal(res.headers.get('Content-Type'), file.endsWith('.avif') ? 'image/avif' : 'image/webp');
    const bytes = Buffer.from(await res.arrayBuffer());
    assert.deepEqual(bytes, await readFile('assets/' + file));
    assert.ok(bytes.length <= 180_000, file + ' exceeds the image budget');
  }
});

test('accreditation shows the two original certificate files on the matching bilingual cards', async () => {
  for (const prefix of ['', '/zh']) {
    const about = await (await request(prefix + '/about/')).text();
    const section = about.split('id="accreditation"')[1].split('</section>')[0];
    const cards = matches(section, /<article class="credential-card">([\s\S]+?)<\/article>/g);
    assert.equal(cards.length, 3);
    assert.doesNotMatch(cards[0][1], /<img /);
    for (const [index, name, file] of [[1, 'IAABC', 'iaabc-certificate.webp'], [2, 'Behavior Works', 'lla-certificate.webp']]) {
      const card = cards[index][1];
      assert.ok(card.includes('<h3>' + name + '</h3>'));
      const images = matches(card, /<img src="([^"]+)" width="768" height="593" alt="([^"]+)" loading="lazy" decoding="async">/g);
      assert.equal(images.length, 1);
      const [, src, alt] = images[0];
      assert.equal(new URL(src, origin).pathname, '/assets/accreditation/' + file);
      assert.ok(card.includes('href="' + src + '"'));
      assert.equal(/\p{Script=Han}/u.test(alt), prefix === '/zh');
      const image = await request(src);
      assert.equal(image.status, 200);
      assert.equal(image.headers.get('Content-Type'), 'image/webp');
      assert.deepEqual(Buffer.from(await image.arrayBuffer()), await readFile('assets/accreditation/' + file));
    }
  }
});

test('Contact shows exactly the three supplied social links in each locale', async () => {
  const expected = [
    ['https://www.instagram.com/a.smiling.leash', 'Instagram'],
    ['https://www.tiktok.com/@a.smiling.leash', 'TikTok'],
    ['https://api.whatsapp.com/qr/PZ6U45QYBRIVP1', 'WhatsApp']
  ];
  for (const prefix of ['', '/zh']) {
    const contact = await (await request(prefix + '/contact-us/')).text();
    const section = contact.split('<section class="contact-social">')[1].split('</section>')[0];
    const links = matches(section, /<a href="([^"]+)" rel="external noreferrer"><svg aria-hidden="true"[^>]*>[\s\S]+?<\/svg><span lang="en">([^<]+)<\/span><\/a>/g);
    assert.deepEqual(links.map(([, url, name]) => [url, name]), expected);
    for (const [url] of expected) assert.equal(contact.split('href="' + url + '"').length, 2);
    const home = await (await request(prefix + '/')).text();
    for (const [url] of expected) assert.ok(!home.includes(url));
  }
});
