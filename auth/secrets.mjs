import { createHash,randomBytes,scrypt,timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive=promisify(scrypt);
const work={N:32768,r:8,p:3,maxmem:40*1024*1024};
let pending=0;
export const token=()=>randomBytes(32).toString('base64url');
export const sha=value=>createHash('sha256').update(value).digest('hex');
export const nextId=()=> 'usr_'+randomBytes(16).toString('hex');
export const passwordOk=value=>typeof value==='string'&&Buffer.byteLength(value)<=512&&[...value].length>=15;
export function emailOf(raw) {
  if(typeof raw!=='string') return null;
  const value=raw.trim().toLowerCase(), addresses=value.split('@');
  if(value.length>254||addresses.length!==2||!addresses[0]||addresses[0].length>64) return null;
  const parts=addresses[1].split('.');
  return addresses[0].split('.').every(x=>/^[a-z0-9!#$%&'*+/=?^_`{|}~-]+$/.test(x))&&
    parts.length>1&&parts.every(p=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(p))?value:null;
}
export function identityOf(value) {
  const text=String(value??'').trim().toLowerCase();
  return /^usr_[a-f0-9]{32}$/.test(text)?text:emailOf(text);
}
async function material(password,salt) {
  if(pending>=2) throw new Error('PASSWORD_CAPACITY');
  pending++;
  try{return await derive(password,Buffer.from(salt,'hex'),32,work);}
  finally{pending--;}
}
export async function encodePassword(password) {
  if(!passwordOk(password)) throw new Error('Use a password of at least 15 characters.');
  const salt=randomBytes(16).toString('hex');
  return salt+':'+(await material(password,salt)).toString('hex');
}
export async function checkPassword(password,prepared) {
  if(!passwordOk(password)) return false;
  const [salt,value]=(prepared||'0'.repeat(32)+':'+'0'.repeat(64)).split(':');
  return timingSafeEqual(await material(password,salt),Buffer.from(value,'hex'))&&Boolean(prepared);
}
export const cookies={login:'asl-account',challenge:'asl-visual'};
export const cookie=(name,value,seconds,secure=false)=>name+'='+value+'; Path=/admin/; HttpOnly; SameSite=Strict; Max-Age='+seconds+(secure?'; Secure':'');
export function browserToken(req,name) {
  const parts=(req.headers.get('Cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'='));
  const raw=parts.length===1?parts[0].slice(name.length+1):'';
  return /^[A-Za-z0-9_-]{43}$/.test(raw)?sha(raw):null;
}
