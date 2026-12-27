import { passwordOk,sha,token } from './secrets.mjs';

const accountQuery='SELECT a.*,m.role FROM accounts a JOIN memberships m ON m.user_id=a.id';
export const sessionLife=28_800_000;
export const find=(db,id)=>id&&db.prepare(accountQuery+' WHERE a.id=? OR a.email=?').get(id,id);
export function session(db,key) {
  return key&&db.prepare(accountQuery+' JOIN sessions s ON s.account_id=a.id WHERE s.token_hash=? AND s.expires_at>?')
    .get(key,Date.now());
}
export function setCookie(response,value) {
  response.headers.append('Set-Cookie',value);
  return response;
}
export function grant(db,id) {
  const raw=token(),now=Date.now();
  db.prepare('DELETE FROM sessions WHERE expires_at<=?').run(now);
  db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(sha(raw),id,now+sessionLife);
  db.prepare(`DELETE FROM sessions WHERE token_hash IN
    (SELECT token_hash FROM sessions WHERE account_id=? ORDER BY rowid DESC LIMIT -1 OFFSET 12)`).run(id);
  return raw;
}
export const passwordInput=fields=>passwordOk(fields?.get('password'))&&fields.get('password')===fields.get('confirm')?fields.get('password'):null;
