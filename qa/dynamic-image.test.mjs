import assert from 'node:assert/strict';
import { execFileSync,spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync,readFileSync,rmSync } from 'node:fs';
import { createServer,request } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { crc32,inflateSync } from 'node:zlib';
import { database } from '../auth/storage.mjs';
import { createImageChallenge } from '../auth/image-challenge.mjs';
import { encodePassword,sha } from '../auth/secrets.mjs';
import { accountWebsite } from '../auth/website.mjs';

const first='usr_'+'1'.repeat(32);
const owner='owner@example.invalid';
const temporary='A synthetic initial password 913';
const regular='A synthetic chosen password 419';
const login='/admin/login/';
const nonce=page=>/name="challenge" value="([^"]+)"/.exec(page.body)?.[1];
const options=page=>Array.from(page.body.matchAll(/name="image-answer" value="([^"]+)"/g),match=>match[1]);
const image=page=>/src="(\/admin\/challenge-images\/[^"]+)"/.exec(page.body)[1];
function browser(origin, ca) {
  const jar=new Map();
  async function send(path,body,extra={}) {
    const method=extra.method||(body?'POST':'GET');
    const data=body?new URLSearchParams(body).toString():'';
    const headers={};
    if(method==='POST') Object.assign(headers,{Origin:origin.origin,'Content-Type':'application/x-www-form-urlencoded','Content-Length':Buffer.byteLength(data)});
    if(jar.size) headers.Cookie=[...jar].map(entry=>entry.join('=')).join('; ');
    Object.assign(headers,extra.headers);
    return new Promise((resolve,reject)=>{
      const sendRequest=ca?httpsRequest:request;
      const out=sendRequest(new URL(path,origin),{method,headers,ca},response=>{
        const parts=[];
        response.on('data',chunk=>parts.push(chunk));
        response.on('end',()=>{
          for(const cookie of response.headers['set-cookie']||[]) {
            const [key,value]=cookie.split(';')[0].split('=');
            if(value) jar.set(key,value);else jar.delete(key);
          }
          resolve({status:response.statusCode,headers:response.headers,body:Buffer.concat(parts).toString(),bytes:Buffer.concat(parts)});
        });
      });
      out.on('error',reject);
      out.end(data);
    });
  }
  return {send,jar};
}
async function freePort() {
  const server=createServer();
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const port=server.address().port;
  await new Promise(resolve=>server.close(resolve));
  return port;
}
async function host(t,{kind='single',file=':memory:'}={}) {
  const db=database(file);
  if(!db.prepare('SELECT 1 FROM accounts').get()) {
    db.prepare('INSERT INTO accounts (id,email,password_hash) VALUES (?,?,?)').run(first,owner,await encodePassword(temporary));
    db.prepare("INSERT INTO memberships (user_id,role) VALUES (?,'admin')").run(first);
  }
  let latest;
  const origin=new URL('http://127.0.0.1:'+await freePort());
  const server=accountWebsite(db,origin,undefined,{createChallenge:()=>latest=createImageChallenge(kind)});
  server.listen(Number(origin.port),'127.0.0.1');
  await once(server,'listening');
  let closed=false;
  const close=async()=>{
    if(closed) return;
    closed=true;
    await new Promise(resolve=>server.close(resolve));
  };
  t.after(close);
  return {db,origin,close,challenge:()=>latest,client:()=>browser(origin)};
}
function submit(agent,page,answers,identity=owner,password=temporary) {
  return agent.send(login,new URLSearchParams([
    ['identity',identity],['password',password],['challenge',nonce(page)||''],
    ...answers.map(answer=>['image-answer',answer])
  ]));
}
function checkPng(bytes) {
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(bytes.readUInt32BE(16),192);
  assert.equal(bytes.readUInt32BE(20),128);
  let offset=8;
  const chunks=[];
  while(offset<bytes.length) {
    const length=bytes.readUInt32BE(offset);
    const kind=bytes.toString('ascii',offset+4,offset+8);
    chunks.push(kind);
    assert.equal(crc32(bytes.subarray(offset+4,offset+8+length)),bytes.readUInt32BE(offset+8+length));
    if(kind==='IDAT') assert.equal(inflateSync(bytes.subarray(offset+8,offset+8+length)).length,128*(192*3+1));
    offset+=length+12;
  }
  assert.deepEqual(chunks,['IHDR','IDAT','IEND']);
}

test('Local account management with single-image sign-in and the first password change',async t=>{
  const live=await host(t);
  const admin=live.client(),editor=live.client();
  assert.equal((await admin.send('/admin/')).headers.location,login);
  assert.equal((await admin.send('/admin/api/')).status,401);
  const page=await admin.send(login+'?ui=en');
  const answers=live.challenge().answers;
  assert.equal(options(page).length,4);
  assert.equal((await submit(admin,page,answers,' OWNER@EXAMPLE.INVALID ')).headers.location,'/admin/first-password/');
  assert.equal((await admin.send('/admin/api/')).status,403);
  assert.equal((await admin.send('/admin/first-password/',{password:regular,confirm:regular})).headers.location,'/admin/');
  assert.match((await admin.send('/admin/')).body,/Website admin/);
  const account=await admin.send('/admin/account/?ui=zh');
  assert.match(account.body,/账号设置/);
  assert.match(account.body,new RegExp(first));
  assert.doesNotMatch(account.body,/undefined|image sequence|更改恢复图片/);
  const person=await admin.send('/admin/people/',{email:'editor@example.invalid',password:temporary,confirm:temporary,current:regular});
  assert.match(person.body,/editor@example.invalid/);
  const editorId=/usr_[a-f0-9]{32}/.exec(person.body)[0];
  const editorPage=await editor.send(login);
  assert.equal((await submit(editor,editorPage,live.challenge().answers,editorId)).headers.location,'/admin/first-password/');
  assert.equal((await editor.send('/admin/first-password/',{password:regular,confirm:regular})).headers.location,'/admin/');
  assert.equal((await editor.send('/admin/people/')).status,403);
  assert.equal((await editor.send('/admin/members/',{role:'admin'})).status,403);
  assert.equal((await admin.send('/admin/account/',{action:'email',email:'updated@example.invalid',current:regular})).status,303);
  assert.equal((await admin.send('/admin/account/',{action:'password',password:temporary,confirm:temporary,current:regular})).status,303);
  assert.equal((await admin.send('/')).status,200);
  await admin.send('/admin/logout/',{});
  assert.equal((await admin.send('/admin/')).headers.location,login);
  const newPage=await admin.send(login);
  assert.equal((await submit(admin,newPage,live.challenge().answers,'updated@example.invalid',temporary)).headers.location,'/admin/');
});

test('Multiple-image sign-in checks exact selection, binds images to the browser and consumes the challenge once',async t=>{
  const live=await host(t,{kind:'multiple'});
  const user=live.client(),other=live.client();
  let page=await user.send(login);
  const source=image(page);
  const png=await user.send(source);
  assert.equal(png.headers['content-type'],'image/png');
  assert.equal(png.headers['cache-control'],'private, no-store');
  checkPng(png.bytes);
  assert.equal((await other.send(source)).status,404);
  assert.equal((await other.send(login,{challenge:nonce(page)})).status,422);
  assert.equal(nonce(await user.send(login+'?ui=zh')),nonce(page));
  const old=page;
  page=await user.send(login+'?refresh=1');
  assert.notEqual(nonce(page),nonce(old));
  assert.equal((await user.send(source)).status,404);
  const mutations=[
    (correct,wrong)=>[...correct.slice(1),wrong],
    correct=>correct.slice(1),
    (correct,wrong)=>[...correct,wrong],
    (correct,wrong)=>[correct[0],correct[0],wrong]
  ];
  for(const mutate of mutations) {
    const correct=live.challenge().answers, wrong=options(page).find(id=>!correct.includes(id));
    const previous=page;
    page=await submit(user,page,mutate(correct,wrong));
    assert.equal(page.status,422);
    assert.match(page.body,/图片答案不正确|The image answer did not match/);
    assert.notEqual(nonce(page),nonce(previous));
  }
  const answers=live.challenge().answers;
  const results=await Promise.all([submit(user,page,answers),submit(user,page,answers)]);
  assert.deepEqual(results.map(r=>r.status).sort(),[303,422]);
  assert.equal((await user.send(image(page))).status,404);
});

test('Correct image answers cannot open the admin or recover an account without the password',async t=>{
  const live=await host(t);
  const guest=live.client();
  const page=await guest.send(login);
  const correct=live.challenge().answers;
  const wrong=options(page).find(id=>!correct.includes(id));
  const retry=await submit(guest,page,[wrong]);
  assert.equal(retry.status,422);
  const noPassword=await submit(guest,retry,live.challenge().answers,owner,'');
  assert.equal(noPassword.status,401);
  assert.equal(guest.jar.has('asl-account'),false);
  assert.equal((await guest.send('/admin/',null,{headers:{'oai-authenticated-user-id':first}})).headers.location,login);
  const before=live.db.prepare('SELECT password_hash FROM accounts').get().password_hash;
  for(const route of ['forgot-password','forgot-account','reset-password','image-verification','recovery-images']) {
    for(const body of [null,{identity:owner,challenge:nonce(page),'image-answer':correct[0],password:regular,confirm:regular}]) {
      const response=await guest.send('/admin/'+route+'/',body);
      assert.equal(response.status,403);
      assert.doesNotMatch(response.body,new RegExp(owner+'|'+first));
    }
  }
  assert.equal(live.db.prepare('SELECT password_hash FROM accounts').get().password_hash,before);
  assert.equal(live.db.prepare('SELECT COUNT(*) AS count FROM sessions').get().count,0);
  assert.equal((await guest.send(login,{challenge:nonce(page)},{headers:{Origin:'http://untrusted.invalid'}})).status,403);
});

test('Expired questions rotate and the submission limit persists across process state',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'asl-dynamic-limit-'));
  const file=join(dir,'records.sqlite');
  const live=await host(t,{file});
  try {
    let client=live.client();
    const page=await client.send(login);
    const answers=live.challenge().answers,time=Date.now();
    t.mock.method(Date,'now',()=>time+181_000);
    const result=await submit(client,page,answers);
    assert.equal(result.status,422);
    assert.match(result.body,/expired/);
    assert.notEqual(nonce(result),nonce(page));
    assert.equal((await client.send(image(page))).status,404);
    const user=live.client();
    for(let i=0;i<29;i++) assert.equal((await user.send(login,{})).status,422);
    assert.equal((await user.send(login,{})).status,429);
    await live.close();
    const restarted=await host(t,{file});
    client=restarted.client();
    assert.equal((await client.send(login,{})).status,429);
    await restarted.close();
  } finally {
    await live.close();
    rmSync(dir,{recursive:true,force:true});
  }
});

test('Generated PNGs, answer positions, question phrasing and all expected targets vary',()=>{
  const single=Array.from({length:64},()=>createImageChallenge('single'));
  const multiple=Array.from({length:64},()=>createImageChallenge('multiple'));
  const all=[...single,...multiple];
  assert.equal(new Set(all.map(q=>q.id)).size,all.length);
  assert.equal(new Set(all.map(q=>sha(q.cards[0].bytes))).size,all.length);
  assert.ok(new Set(single.map(q=>q.options.findIndex(x=>q.answers.includes(x.id)))).size>=3);
  assert.ok(new Set(multiple.map(q=>q.cards.findIndex(x=>q.answers.includes(x.id)))).size>=3);
  assert.equal(new Set(multiple.map(q=>q.target)).size,4);
  assert.equal(new Set(single.map(q=>q.phrasing)).size,2);
  assert.equal(new Set(multiple.map(q=>q.phrasing)).size,2);
  for(const challenge of all) for(const card of challenge.cards) checkPng(card.bytes);
});

test('Legacy migration preserves existing users, roles, CMS and valid login but removes image credentials',()=>{
  const folder=mkdtempSync(join(tmpdir(),'asl-dynamic-migrate-')),file=join(folder,'existing.sqlite');
  try {
    const fixture=new DatabaseSync(file);
    for(const name of ['0000_cms.sql','0001_inquiries.sql','0002_images.sql']) fixture.exec(readFileSync(new URL('../drizzle/'+name,import.meta.url),'utf8'));
    const previous=readFileSync(new URL('../auth/schema.sql',import.meta.url),'utf8')
      .replace('  temporary_password','  image_verifier TEXT UNIQUE,\n  temporary_password')
      .replace('  expires_at INTEGER NOT NULL\n','  purpose TEXT NOT NULL,\n  expires_at INTEGER NOT NULL\n')
      .replace('password_hash,email','password_hash,image_verifier,email');
    fixture.exec(previous);
    fixture.exec("CREATE TABLE local_migrations(name TEXT PRIMARY KEY); INSERT INTO local_migrations VALUES('account/schema.sql');");
    fixture.exec("INSERT INTO memberships(user_id,role) VALUES('owner','admin'); INSERT INTO audit_events(actor,action,subject) VALUES('owner','keep','cms');");
    fixture.prepare('INSERT INTO accounts VALUES (?,?,?,?,0)').run('owner',owner,'synthetic-hash','old-image-hmac');
    for(const purpose of ['login','reset','reveal']) {
      fixture.prepare('INSERT INTO sessions VALUES (?,?,?,?)').run(purpose,'owner',purpose,Date.now()+60_000);
    }
    fixture.close();
    const db=database(file);
    try {
      const item=db.prepare('SELECT * FROM accounts').get();
      assert.equal(item.email,owner);
      assert.equal(item.password_hash,'synthetic-hash');
      assert.equal(item.temporary_password,0);
      assert.equal('image_verifier' in item,false);
      assert.deepEqual(db.prepare('SELECT token_hash FROM sessions').all().map(s=>s.token_hash),['login']);
      assert.equal(db.prepare('SELECT role FROM memberships').get().role,'admin');
      assert.equal(db.prepare('SELECT action FROM audit_events').get().action,'keep');
      assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
      assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
      db.exec("UPDATE accounts SET password_hash='updated' WHERE id='owner'");
      assert.equal(db.prepare('SELECT COUNT(*) AS count FROM sessions').get().count,0);
    } finally {db.close();}
    database(file).close();
  } finally {rmSync(folder,{recursive:true,force:true});}
});

test('The Standalone Production entry point serves HTTPS and only sets secure authentication cookies',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'asl-dynamic-tls-'));
  const key=join(dir,'key.pem'),cert=join(dir,'cert.pem'),file=join(dir,'cms.sqlite');
  const env={...process.env,NODE_ENV:'production',ASL_ORIGIN:'https://127.0.0.1:'+await freePort(),
    ASL_DATABASE:file,ASL_TLS_KEY:key,ASL_TLS_CERT:cert};
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',key,'-out',cert,
    '-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1','-days','1'],{stdio:'ignore'});
  const passwordHash=await encodePassword(regular);
  const db=database(file);
  db.prepare('INSERT INTO accounts VALUES (?,?,?,0)').run(first,owner,passwordHash);
  db.prepare("INSERT INTO memberships(user_id,role) VALUES (?,'admin')").run(first);
  db.close();
  const app=spawn(process.execPath,['scripts/account-server.mjs'],{env});
  t.after(async()=>{
    if(app.exitCode===null) {
      app.kill();
      await once(app,'exit');
    }
    rmSync(dir,{recursive:true,force:true});
  });
  await Promise.race([
    once(app.stdout,'data'),
    once(app,'exit').then(()=>{throw new Error('HTTPS startup failed');})
  ]);
  const origin=new URL(env.ASL_ORIGIN),client=browser(origin,readFileSync(cert));
  const page=await client.send(login);
  assert.equal(page.status,200);
  assert.match(page.headers['strict-transport-security'],/max-age/);
  const cookie=page.headers['set-cookie'].find(value=>value.startsWith('asl-visual'));
  for(const flag of ['Secure','HttpOnly','SameSite=Strict']) assert.ok(cookie.includes(flag));
  checkPng((await client.send(image(page))).bytes);
  assert.equal((await client.send('/admin/reset-password/',{password:temporary})).status,403);
  assert.equal((await client.send('/admin/')).headers.location,login);
  assert.equal((await client.send('/')).status,200);

  const secureOrigin=new URL('https://127.0.0.1:'+await freePort());
  let expected;
  const server=accountWebsite(database(file),secureOrigin,undefined,{
    tls:{key:readFileSync(key),cert:readFileSync(cert),minVersion:'TLSv1.2'},
    createChallenge:()=>expected=createImageChallenge('multiple')
  });
  server.listen(Number(secureOrigin.port),'127.0.0.1');
  try {
    await once(server,'listening');
    const trusted=browser(secureOrigin,readFileSync(cert));
    const question=await trusted.send(login);
    const signedIn=await submit(trusted,question,expected.answers,owner,regular);
    assert.equal(signedIn.headers.location,'/admin/');
    const sessionCookie=signedIn.headers['set-cookie'].find(value=>value.startsWith('asl-account'));
    for(const flag of ['Secure','HttpOnly','SameSite=Strict']) assert.ok(sessionCookie.includes(flag));
    assert.equal((await trusted.send('/admin/')).status,200);
  } finally {await new Promise(resolve=>server.close(resolve));}
});
