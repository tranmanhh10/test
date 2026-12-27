import { inquiryTestUser, insertTestInquiry } from './inquiry-store.js';
import { fieldLimits } from './contact.js';
import { services } from './content.js';

const maxBytes = 15000;
const receiptCookie = '__Host-asl-receipt';
const receiptSeconds = 600;
const keyPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const allowedPhone = /^[+0-9().\s\-]+$/;
const allowedEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const json = (body, status, headers = {}) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

export function receiver(env) {
  if (env.INQUIRY_MODE === 'staging' || env.INQUIRY_ENABLED !== 'true' || !env.INQUIRY_WEBHOOK_TOKEN || env.INQUIRY_RECEIPT_SECRET?.length < 32 || !env.INQUIRY_RECEIPT_SECRET) return null;
  try {
    const url = new URL(env.INQUIRY_WEBHOOK_URL);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

async function mac(secret, value) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(value))), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function hasReceipt(request, env) {
  if (!receiver(env) && !await inquiryTestUser(request, env)) return false;
  const cookie = request.headers.get('cookie')?.split(';').map((part) => part.trim()).find((part) => part.startsWith(receiptCookie + '='));
  const value = cookie?.slice(receiptCookie.length + 1) || '';
  const [expires, signature] = value.split('.');
  if (!/^\d{10}$/.test(expires) || !/^[0-9a-f]{64}$/.test(signature || '') || Number(expires) <= Date.now() / 1000) return false;
  const expected = await mac(env.INQUIRY_RECEIPT_SECRET, expires);
  let difference = 0;
  for (let i = 0; i < expected.length; i++) difference |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  return difference === 0;
}

async function readSubmission(request) {
  const body = request.body?.getReader();
  if (!body) return null;
  const decoder = new TextDecoder();
  let source = '';
  let size = 0;
  while (true) {
    const { done, value } = await body.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await body.cancel();
      return null;
    }
    source += decoder.decode(value, { stream: true });
  }
  const data = JSON.parse(source + decoder.decode());
  return data && typeof data === 'object' && !Array.isArray(data) ? data : null;
}

export async function submit(request, env, locale, thankYou) {
  const endpoint = receiver(env);
  const testUser = await inquiryTestUser(request, env);
  if (!endpoint && !testUser) return json({ code: 'unavailable' }, 503);
  if (request.headers.get('origin') !== new URL(request.url).origin) return json({ code: 'origin' }, 403);
  if (!/^application\/json(?:;|$)/i.test(request.headers.get('content-type') || '')) return json({ code: 'format' }, 415);

  let body;
  try {
    body = await readSubmission(request);
  } catch {
    return json({ code: 'invalid' }, 400);
  }
  if (!body || !keyPattern.test(body.idempotencyKey || '')) return json({ code: 'invalid' }, 400);

  if (body.website) return json({ code: 'validation' }, 422);

  const data = {};
  const fields = [];
  for (const [name, limit] of Object.entries(fieldLimits)) {
    const value = typeof body[name] === 'string' ? body[name].trim() : '';
    data[name] = value;
    if (value.length > limit) fields.push(name);
  }
  if (!data.name) fields.push('name');
  if (!allowedEmail.test(data.email) || (testUser && !data.email.toLowerCase().endsWith('.test'))) fields.push('email');
  if (data.phone && (!allowedPhone.test(data.phone) || !/[0-9]/.test(data.phone))) fields.push('phone');
  if (data.service && !services.some((service) => service.slug === data.service)) fields.push('service');
  if (!data.message) fields.push('message');
  if (fields.length) return json({ code: 'validation', fields: [...new Set(fields)] }, 422);

  try {
    if (testUser) {
      const secret = env.INQUIRY_RECEIPT_SECRET;
      const [key, fingerprint, rateSubject] = await Promise.all([
        mac(secret, 'key:' + body.idempotencyKey),
        mac(secret, 'lead:' + JSON.stringify(data)),
        mac(secret, 'rate:' + testUser)
      ]);
      const result = await insertTestInquiry(env.DB, data, key, fingerprint, rateSubject, locale, testUser);
      if (result === 'rate-limited') return json({ code: result }, 429, { 'Retry-After': '600' });
      if (result === 'conflict') return json({ code: result }, 409);
    } else {
      const receipt = await fetch(endpoint, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.INQUIRY_WEBHOOK_TOKEN, 'Idempotency-Key': body.idempotencyKey },
        body: JSON.stringify({ ...data, locale })
      });
      if (receipt.status === 429) return json({ code: 'rate-limited' }, 429);
      if (!receipt.ok || (await receipt.json()).accepted !== true) return json({ code: 'delivery' }, 502);
    }
    const expires = String(Math.floor(Date.now() / 1000) + receiptSeconds);
    const proof = expires + '.' + await mac(env.INQUIRY_RECEIPT_SECRET, expires);
    return json({ redirect: thankYou }, 200, { 'Set-Cookie': `${receiptCookie}=${proof}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${receiptSeconds}` });
  } catch {
    if (testUser) console.error('ASL_INQUIRY_WRITE_FAILED');
    return json({ code: 'delivery' }, 502);
  }
}
