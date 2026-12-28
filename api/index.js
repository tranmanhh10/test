import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import worker from '../dist/server/index.js';
import { getTmpD1, tmpBucket } from './tmp-db.js';

const SECRET = process.env.ADMIN_COOKIE_SECRET || 'asl-demo-cookie-secret';
const DEMO_PASS = process.env.DEMO_ADMIN_PASS || '123456';

function sign(val) {
  return val + '.' + crypto.createHmac('sha256', SECRET).update(val).digest('hex');
}

function verify(cookieHeader = '') {
  const pair = cookieHeader
    .split(';')
    .map((s) => s.trim())
    .find((s) => s.startsWith('asl_user='));
  if (!pair) return '';
  const token = pair.slice('asl_user='.length);
  const dot = token.lastIndexOf('.');
  if (dot <= 0) return '';
  const val = token.slice(0, dot);
  return sign(val) === token ? val : '';
}

function loginHtml(error = '') {
  const hint = process.env.DEMO_ADMIN_PASS ? '' : '<p style="color:#555;font-size:13px">Demo password: <code>123456</code></p>';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Admin Sign In · A Smiling Leash</title></head>
<body style="font-family:system-ui,sans-serif;background:#faf8f5;color:#1f2933;margin:0;padding:48px 16px">
<form method="POST" action="/admin/login/" style="max-width:360px;margin:0 auto;background:#fff;padding:24px;border-radius:12px;box-shadow:0 2px 12px rgba(0,0,0,.08)">
  <h1 style="margin:0 0 12px;font-size:20px">Admin Sign In</h1>
  ${error ? `<p style="color:#b91c1c;font-size:14px">${error}</p>` : ''}
  ${hint}
  <label style="display:block;font-size:14px;margin-bottom:6px" for="pw">Password</label>
  <input id="pw" name="password" type="password" required autofocus style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #cbd5e1;border-radius:8px;margin-bottom:14px">
  <button type="submit" style="width:100%;padding:10px;background:#1f2933;color:#fff;border:0;border-radius:8px;font-size:15px;cursor:pointer">Sign in</button>
</form></body></html>`;
}

export default async function handler(req, res) {
  const protocol = req.headers['x-forwarded-proto'] || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
  const origin = `${protocol}://${host}`;
  const url = new URL(req.url, origin);

  if (url.pathname === '/admin/login/' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(loginHtml());
  }

  if (url.pathname === '/admin/login/' && req.method === 'POST') {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = new URLSearchParams(Buffer.concat(chunks).toString());
    if (body.get('password') !== DEMO_PASS) {
      res.writeHead(401, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(loginHtml('Incorrect password.'));
    }
    const target = url.searchParams.get('return_to');
    const safeTarget = target && target.startsWith('/') && !target.startsWith('//') ? target : '/admin/';
    res.writeHead(302, {
      'Set-Cookie': `asl_user=${sign('demo-admin')}; Path=/; HttpOnly; SameSite=Lax`,
      Location: safeTarget
    });
    return res.end();
  }

  if (url.pathname === '/admin/logout/') {
    res.writeHead(302, {
      'Set-Cookie': 'asl_user=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax',
      Location: '/'
    });
    return res.end();
  }

  const user = verify(req.headers.cookie);
  const headers = { ...req.headers };
  if (user) headers['oai-authenticated-user-id'] = user;
  else delete headers['oai-authenticated-user-id'];

  const DB = await getTmpD1();
  const options = { method: req.method, headers };
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    options.body = Readable.toWeb(req);
    options.duplex = 'half';
  }

  const response = await worker.fetch(new Request(origin + req.url, options), {
    ...process.env,
    DB,
    BUCKET: tmpBucket
  });

  res.statusCode = response.status;
  for (const [key, value] of response.headers) {
    res.appendHeader(key, value);
  }

  if (response.body) {
    const buffer = Buffer.from(await response.arrayBuffer());
    res.end(buffer);
  } else {
    res.end();
  }
}
