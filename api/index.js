import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import worker from '../dist/server/index.js';
import { adminRedirect, adminUI, readForm } from '../dist/server/cms-http.js';
import { esc } from '../dist/server/layout.js';
import { checkPassword, cookie, cookies, emailOf, encodePassword, identityOf, nextId, sha } from '../auth/secrets.mjs';
import { current, decorate, emailInput, form, hidden, loginView, newPassword, passwords, path, signout, view } from '../auth/pages.mjs';
import { find, passwordInput, sessionLife, setCookie } from '../auth/sessions.mjs';
import { drawAnimals } from '../auth/challenge-art.mjs';
import { getTmpStores } from './tmp-db.js';

const accountCss = readFileSync(new URL('../auth/account.css', import.meta.url));
const accountRoutes = new Set([path.login, path.exit, path.account, path.first, path.editor]);
const retired = new Set(['/admin/reset-password/', '/admin/recovery-images/', '/admin/image-verification/']);
const closed = (status, error) => Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });
const CHALLENGE_TTL = 3 * 60_000;
const ANIMALS = ['dog', 'cat', 'rabbit', 'bird'];
const COOKIE_KEY = crypto
  .createHash('sha256')
  .update(process.env.ADMIN_COOKIE_SECRET || process.env.ADMIN_PASSWORD || 'asl-demo-cookie-secret')
  .digest();

function seal(payload) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', COOKIE_KEY, iv);
  const enc = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString('base64url');
}

function unseal(token) {
  if (!token) return null;
  try {
    const buf = Buffer.from(token, 'base64url');
    if (buf.length < 29) return null;
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const enc = buf.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', COOKIE_KEY, iv);
    decipher.setAuthTag(tag);
    return JSON.parse(Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8'));
  } catch {
    return null;
  }
}

function readCookie(req, name) {
  const parts = (req.headers.get('Cookie') || '')
    .split(';')
    .map((x) => x.trim())
    .filter((x) => x.startsWith(name + '='));
  return parts.length === 1 ? parts[0].slice(name.length + 1) : '';
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const pick = (items) => items[crypto.randomInt(items.length)];
const randId = () => crypto.randomBytes(16).toString('base64url');

function createStatelessChallenge() {
  const kind = crypto.randomInt(2) ? 'multiple' : 'single';
  const target = pick(ANIMALS);
  const id = randId();
  const phrasing = crypto.randomInt(2);
  if (kind === 'single') {
    const options = shuffle(ANIMALS.map((animal) => ({ id: randId(), animal })));
    const cards = [{ id: randId(), scene: [target] }];
    return { id, kind, options, cards, phrasing, answers: [options.find((c) => c.animal === target).id] };
  }
  const alternatives = ANIMALS.filter((a) => a !== target);
  const count = crypto.randomInt(4, 7);
  const right = crypto.randomInt(1, Math.min(count, 4));
  const correct = shuffle(Array.from({ length: count }, (_, i) => i < right));
  const answers = [];
  const cards = correct.map((isMatch) => {
    const cardId = randId();
    const scene = [isMatch ? target : pick(alternatives)];
    if (crypto.randomInt(2)) scene.push(pick(isMatch ? ANIMALS : alternatives));
    if (isMatch) answers.push(cardId);
    return { id: cardId, scene: shuffle(scene) };
  });
  return { id, kind, cards, target, phrasing, answers };
}

function allow(db, scope, max, duration) {
  const now = Date.now();
  return db.transaction(() => {
    db.prepare('DELETE FROM verification_limits WHERE expires_at<=?').run(now);
    const row = db.prepare('SELECT attempts FROM verification_limits WHERE scope=?').get(scope);
    if (row) {
      if (row.attempts >= max) return false;
      db.prepare('UPDATE verification_limits SET attempts=attempts+1 WHERE scope=?').run(scope);
    } else {
      if (db.prepare('SELECT COUNT(*) AS n FROM verification_limits').get().n >= 2048) return false;
      db.prepare('INSERT INTO verification_limits VALUES (?,?,?)').run(scope, 1, now + duration);
    }
    return true;
  });
}

function statelessChallenges(db, secure) {
  function load(req) {
    const state = unseal(readCookie(req, cookies.challenge));
    return state && state.expires > Date.now() ? state : null;
  }

  function issue(req, peer, refresh = false) {
    const saved = !refresh && load(req);
    if (saved) return { challenge: saved };
    if (!allow(db, 'challenge:issue:' + peer, 35, 300_000)) return null;
    const challenge = { ...createStatelessChallenge(), expires: Date.now() + CHALLENGE_TTL };
    return {
      challenge,
      cookie: cookie(cookies.challenge, seal(challenge), CHALLENGE_TTL / 1000, secure)
    };
  }

  function check(req, fields) {
    const state = load(req);
    if (!state || state.id !== fields?.get('challenge')) return 'expired';
    const choices = fields.getAll('image-answer');
    return choices.length === state.answers.length &&
      new Set(choices).size === choices.length &&
      choices.every((v) => state.answers.includes(v))
      ? 'passed'
      : 'challenge';
  }

  function image(req, challengeId, cardId) {
    const state = load(req);
    if (!state || state.id !== challengeId) return null;
    const card = state.cards.find((c) => c.id === cardId);
    return card ? drawAnimals(card.scene) : null;
  }

  return { issue, check, image };
}

function readSession(sync, req) {
  const data = unseal(readCookie(req, cookies.login));
  if (!data || !data.id || data.exp <= Date.now()) return null;
  const account = sync
    .prepare('SELECT a.*, m.role FROM accounts a JOIN memberships m ON m.user_id=a.id WHERE a.id=?')
    .get(data.id);
  if (!account) return null;
  return { ...account, temporary_password: data.tp ?? account.temporary_password };
}

async function route(req, url, origin, peer, { d1, sync, bucket }) {
  const secure = origin.protocol === 'https:';
  const cms = { ...process.env, DB: d1, BUCKET: bucket };
  const visual = statelessChallenges(sync, secure);
  const login = (account, to, tpOverride) => {
    const tp = tpOverride ?? account.temporary_password;
    const token = seal({ id: account.id, tp, exp: Date.now() + sessionLife });
    return setCookie(adminRedirect(to), cookie(cookies.login, token, sessionLife / 1000, secure));
  };
  const screen = (account) => (account.temporary_password ? path.first : '/admin/');
  const target = url.pathname;
  const get = req.method === 'GET';

  if (target !== '/admin' && !target.startsWith('/admin/')) return worker.fetch(req, cms);
  if (req.method === 'POST' && req.headers.get('Origin') !== origin.origin) return closed(403, 'request_rejected');
  if (target === '/admin') return adminRedirect('/admin/');
  if (get && target === path.asset + 'account.css') {
    return new Response(accountCss, { headers: { 'Content-Type': 'text/css; charset=utf-8' } });
  }
  if (target.startsWith(path.challengeImages)) {
    const card = /^\/admin\/challenge-images\/([A-Za-z0-9_-]{22})\/([A-Za-z0-9_-]{22})\.png$/.exec(target);
    const bytes = get && card ? visual.image(req, card[1], card[2]) : null;
    return bytes
      ? new Response(bytes, {
        headers: {
          'Content-Type': 'image/png',
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff',
          'Cross-Origin-Resource-Policy': 'same-origin'
        }
      })
      : closed(404, 'missing');
  }
  if (retired.has(target) || retired.has(target + '/')) return closed(403, 'recovery_unavailable');

  function signInPage({ message, status, refresh = false } = {}) {
    const issued = visual.issue(req, peer, refresh);
    if (!issued) return loginView(req, { message: 'limited', status: 429 });
    const response = loginView(req, { message, status, challenge: issued.challenge });
    return issued.cookie ? setCookie(response, issued.cookie) : response;
  }

  const user = readSession(sync, req);

  if (accountRoutes.has(target)) {
    if (req.method === 'HEAD') return closed(405, 'method');
    const { t } = adminUI(req);

    if (target === path.exit) {
      if (get) return adminRedirect(path.login);
      return decorate(setCookie(adminRedirect(path.login), cookie(cookies.login, '', 0, secure)), false, secure);
    }

    if (target === path.login) {
      if (get) {
        if (user) return decorate(adminRedirect(screen(user)), false, secure);
        return decorate(signInPage({ refresh: url.searchParams.get('refresh') === '1' }), false, secure);
      }
      if (!allow(sync, 'challenge:submit:' + peer, 30, 300_000)) {
        return decorate(loginView(req, { status: 429, message: 'limited' }), false, secure);
      }
      const fields = await readForm(req);
      const result = visual.check(req, fields);
      if (result !== 'passed') return decorate(signInPage({ status: 422, message: result, refresh: true }), false, secure);
      const name = identityOf(fields.get('identity'));
      const account = find(sync, name);
      if (!allow(sync, 'login-global', 40, 15 * 60_000) || !allow(sync, 'login:' + sha(account?.id || name || ''), 9, 15 * 60_000)) {
        return decorate(signInPage({ status: 429, message: 'limited', refresh: true }), false, secure);
      }
      if (!(await checkPassword(fields.get('password'), account?.password_hash))) {
        return decorate(signInPage({ status: 401, message: 'login', refresh: true }), false, secure);
      }
      const res = setCookie(login(account, screen(account)), cookie(cookies.challenge, '', 0, secure));
      return decorate(res, false, secure);
    }

    if (!user) return decorate(get ? adminRedirect(path.login) : closed(401, 'sign_in_required'), false, secure);
    const expected = screen(user);
    const first = target === path.first;
    if (expected !== '/admin/' && target !== expected) return decorate(adminRedirect(expected), false, secure);
    if (first && !user.temporary_password) return decorate(adminRedirect(path.account), false, secure);
    if (target === path.editor && user.role !== 'admin') return decorate(closed(403, 'administrator_required'), false, secure);
    const person = target === path.editor;

    function template(options = {}) {
      if (first) {
        return view(req, t('Change your initial password', '更改初始密码'),
          form(target, newPassword(t), t('Continue', '继续')) + signout(t), { description: passwords(t), ...options });
      }
      if (person) {
        return view(req, t('Create an Editor', '创建编辑账号'),
          form(target, emailInput(t) + newPassword(t) + current(t), t('Create Editor', '创建编辑')) +
          `<p><a href="${path.account}">${t('Account settings', '账号设置')}</a></p>`, { description: passwords(t), ...options });
      }
      return view(req, t('Account settings', '账号设置'),
        `<dl><dt>${t('Email', '电子邮箱')}</dt><dd>${esc(user.email)}</dd>
        <dt>${t('User ID', '用户 ID')}</dt><dd><code id="user-id">${esc(user.id)}</code></dd>
        <dt>${t('Role', '角色')}</dt><dd>${user.role === 'admin' ? t('Administrator', '管理员') : t('Editor', '编辑')}</dd></dl>` +
        (user.role === 'admin' ? `<p><a href="${path.editor}">${t('Create an Editor', '创建编辑账号')}</a></p>` : '') +
        `<h2>${t('Update email', '更新电子邮箱')}</h2>` +
        form(target, hidden('action', 'email') + emailInput(t, user.email) + current(t), t('Save email', '保存电子邮箱')) +
        `<h2>${t('Update password', '更新密码')}</h2><p>${passwords(t)}</p>` +
        form(target, hidden('action', 'password') + current(t) + newPassword(t), t('Save password', '保存密码')) + signout(t), options);
    }

    if (get) return decorate(template({ message: url.searchParams.has('saved') ? 'saved' : undefined }), false, secure);
    if (!allow(sync, 'manage:' + user.id, 15, 900_000)) return decorate(template({ status: 429, message: 'limited' }), false, secure);
    const fields = await readForm(req);
    if (!first && !(await checkPassword(fields?.get('current'), user.password_hash))) {
      return decorate(template({ status: 403, message: 'current' }), false, secure);
    }
    const email = first ? null : emailOf(fields?.get('email'));
    const available = () => email && !sync.prepare('SELECT 1 FROM accounts WHERE email=? AND id<>?').get(email, person ? '' : user.id);

    if (!first && !person && fields?.get('action') === 'email') {
      return decorate(sync.transaction(() => {
        if (!available()) return template({ status: 422, message: 'email' });
        sync.prepare('UPDATE accounts SET email=? WHERE id=?').run(email, user.id);
        return login(user, path.account + '?saved=1');
      }), false, secure);
    }

    const password = passwordInput(fields);
    if (!password || (!first && !person && fields.get('action') !== 'password') || (!person && (await checkPassword(password, user.password_hash)))) {
      return decorate(template({ status: 422, message: 'password' }), false, secure);
    }
    const value = await encodePassword(password);
    return decorate(sync.transaction(() => {
      if (person) {
        if (!available()) return template({ status: 422, message: 'email' });
        const id = nextId();
        sync.prepare('INSERT INTO accounts (id,email,password_hash) VALUES (?,?,?)').run(id, email, value);
        sync.prepare("INSERT INTO memberships(user_id,role) VALUES (?,'editor')").run(id);
        return view(req, t('Editor created', '编辑账号已创建'),
          `<p>${esc(email)}</p><p><code>${esc(id)}</code></p><p><a href="${path.account}">${t('Account settings', '账号设置')}</a></p>`);
      }
      sync.prepare('UPDATE accounts SET password_hash=?,temporary_password=0 WHERE id=?').run(value, user.id);
      return login(user, first ? '/admin/' : path.account + '?saved=1', 0);
    }), false, secure);
  }

  if (!user || screen(user) !== '/admin/') {
    return decorate(
      !get || target.startsWith('/admin/api') || target.startsWith('/admin/images/')
        ? closed(user ? 403 : 401, 'sign_in_required')
        : adminRedirect(user ? screen(user) : path.login),
      false,
      secure
    );
  }

  req.headers.set('oai-authenticated-user-id', user.id);
  return decorate(await worker.fetch(req, cms), true, secure);
}

export default async function handler(req, res) {
  const protocol = req.headers['x-forwarded-proto'] || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
  const origin = new URL(`${protocol}://${host}`);
  const url = new URL(req.url, origin);

  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (key === 'oai-authenticated-user-id') continue;
    if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(', ') : value);
  }

  const options = { method: req.method, headers };
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    options.body = Readable.toWeb(req);
    options.duplex = 'half';
  }

  const stores = await getTmpStores();
  const peer = sha(req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket?.remoteAddress || 'unknown');
  const response = await route(new Request(url, options), url, origin, peer, stores);

  res.statusCode = response.status;
  for (const [key, value] of response.headers) {
    res.appendHeader(key, value);
  }

  if (response.body && req.method !== 'HEAD') {
    const buffer = Buffer.from(await response.arrayBuffer());
    res.end(buffer);
  } else {
    res.end();
  }
}
