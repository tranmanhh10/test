import { readFileSync } from 'node:fs';
import { createServer as httpServer } from 'node:http';
import { createServer as httpsServer } from 'node:https';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import worker from '../dist/server/index.js';
import { adminRedirect,adminUI,readForm } from '../dist/server/cms-http.js';
import { esc } from '../dist/server/layout.js';
import { allow,cmsDatabase,transaction } from './storage.mjs';
import { browserToken,checkPassword,cookie,cookies,emailOf,encodePassword,identityOf,nextId,sha,token } from './secrets.mjs';
import { current,decorate,emailInput,forgotAccountView,forgotPasswordView,form,hidden,loginView,newPassword,passwords,path,recoveryUnavailable,signout,view } from './pages.mjs';
import { find,grant,passwordInput,session,sessionLife,setCookie } from './sessions.mjs';
import { challenges } from './image-challenge.mjs';

const css=readFileSync(new URL('./account.css',import.meta.url));
const retired=new Set(['/admin/reset-password/','/admin/recovery-images/','/admin/image-verification/']);
const recoveryRoutes=new Set([path.forgot,path.lost]);
const accountRoutes=new Set([path.login,path.exit,path.account,path.first,path.editor]);
const closed=(status,error)=>Response.json({error},{status,headers:{'Cache-Control':'no-store'}});
const badHost=message=>message.headersDistinct.host?.length!==1;

export function accountWebsite(db,origin,bucket,{tls,createChallenge}={}) {
  const secure=Boolean(tls);
  if(secure!==(origin.protocol==='https:')) throw new Error('The origin must match the server transport.');
  const cms={DB:cmsDatabase(db),BUCKET:bucket};
  const login=(id,to)=>setCookie(adminRedirect(to),cookie(cookies.login,grant(db,id),sessionLife/1000,secure));
  const visual=challenges(db,secure,createChallenge);
  const screen=account=>account.temporary_password?path.first:'/admin/';

  function signInPage(req,peer,{message,status,refresh=false}={}) {
    const issued=visual.issue(req,peer,refresh);
    if(!issued) return loginView(req,{message:'limited',status:429});
    const response=loginView(req,{message,status,challenge:issued.challenge});
    return issued.cookie?setCookie(response,issued.cookie):response;
  }

  function recoveryPage(req,peer,kind,{message,status,refresh=false}={}) {
    const issued=visual.issue(req,peer,refresh);
    if(!issued) return (kind==='password'?forgotPasswordView:forgotAccountView)(req,{message:'limited',status:429});
    const response=(kind==='password'?forgotPasswordView:forgotAccountView)(req,{message,status,challenge:issued.challenge});
    return issued.cookie?setCookie(response,issued.cookie):response;
  }

  async function accountRoute(req,url,user,loginKey,peer) {
    const target=url.pathname,get=req.method==='GET',{t}=adminUI(req);
    if(target===path.exit) {
      if(get) return adminRedirect(path.login);
      if(loginKey) db.prepare("DELETE FROM sessions WHERE token_hash=?").run(loginKey);
      return setCookie(adminRedirect(path.login),cookie(cookies.login,'',0,secure));
    }
    if(target===path.login) {
      if(get) {
        if(user) return adminRedirect(screen(user));
        return signInPage(req,peer,{refresh:url.searchParams.get('refresh')==='1'});
      }
      if(!allow(db,'challenge:submit:'+peer,30,300_000)) return loginView(req,{status:429,message:'limited'});
      const fields=await readForm(req), result=visual.check(req,fields);
      if(result!=='passed') return signInPage(req,peer,{status:422,message:result});
      const name=identityOf(fields.get('identity')),account=find(db,name);
      if(!allow(db,'login-global',40,15*60_000)||!allow(db,'login:'+sha(account?.id||name||''),9,15*60_000)) {
        return signInPage(req,peer,{status:429,message:'limited',refresh:true});
      }
      if(!await checkPassword(fields.get('password'),account?.password_hash)) {
        return signInPage(req,peer,{status:401,message:'login',refresh:true});
      }
      const response=transaction(db,()=>{
        const latest=find(db,name);
        if(!latest||latest.id!==account.id||latest.password_hash!==account.password_hash) return null;
        if(loginKey) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(loginKey);
        return login(latest.id,screen(latest));
      });
      return response??signInPage(req,peer,{status:401,message:'login',refresh:true});
    }
    if(!user) return get?adminRedirect(path.login):closed(401,'sign_in_required');
    const expected=screen(user),first=target===path.first;
    if(expected!=='/admin/'&&target!==expected) return adminRedirect(expected);
    if(first&&!user.temporary_password) return adminRedirect(path.account);
    if(target===path.editor&&user.role!=='admin') return closed(403,'administrator_required');
    const person=target===path.editor;
    function template(options={}) {
      if(first) return view(req,t('Change your initial password','更改初始密码'),
        form(target,newPassword(t),t('Continue','继续'))+signout(t),{description:passwords(t),...options});
      if(person) return view(req,t('Create an Editor','创建编辑账号'),
        form(target,emailInput(t)+newPassword(t)+current(t),t('Create Editor','创建编辑'))+
        `<p><a href="${path.account}">${t('Account settings','账号设置')}</a></p>`,{description:passwords(t),...options});
      return view(req,t('Account settings','账号设置'),
        `<dl><dt>${t('Email','电子邮箱')}</dt><dd>${esc(user.email)}</dd>
        <dt>${t('User ID','用户 ID')}</dt><dd><code id="user-id">${esc(user.id)}</code></dd>
        <dt>${t('Role','角色')}</dt><dd>${user.role==='admin'?t('Administrator','管理员'):t('Editor','编辑')}</dd></dl>`+
        (user.role==='admin'?`<p><a href="${path.editor}">${t('Create an Editor','创建编辑账号')}</a></p>`:'')+
        `<h2>${t('Update email','更新电子邮箱')}</h2>`+
        form(target,hidden('action','email')+emailInput(t,user.email)+current(t),t('Save email','保存电子邮箱'))+
        `<h2>${t('Update password','更新密码')}</h2><p>${passwords(t)}</p>`+
        form(target,hidden('action','password')+current(t)+newPassword(t),t('Save password','保存密码'))+signout(t),options);
    }
    if(get) return template({message:url.searchParams.has('saved')?'saved':undefined});
    if(!allow(db,'manage:'+user.id,15,900_000)) return template({status:429,message:'limited'});
    const fields=await readForm(req);
    if(!first&&!await checkPassword(fields?.get('current'),user.password_hash)) return template({status:403,message:'current'});
    const latest=()=>session(db,loginKey);
    const email=first?null:emailOf(fields?.get('email'));
    const available=()=>email&&!db.prepare('SELECT 1 FROM accounts WHERE email=? AND id<>?').get(email,person?'':user.id);
    if(!first&&!person&&fields?.get('action')==='email') {
      return transaction(db,()=>{
        if(!latest()) return closed(401,'sign_in_required');
        if(!available()) return template({status:422,message:'email'});
        db.prepare('UPDATE accounts SET email=? WHERE id=?').run(email,user.id);
        return login(user.id,path.account+'?saved=1');
      });
    }
    const password=passwordInput(fields);
    if(!password||(!first&&!person&&fields.get('action')!=='password')||
      (!person&&await checkPassword(password,user.password_hash))) return template({status:422,message:'password'});
    const value=await encodePassword(password);
    return transaction(db,()=>{
      const account=latest();
      if(!account) return closed(401,'sign_in_required');
      if(person) {
        if(account.role!=='admin') return closed(403,'administrator_required');
        if(!available()) return template({status:422,message:'email'});
        const id=nextId();
        db.prepare('INSERT INTO accounts (id,email,password_hash) VALUES (?,?,?)').run(id,email,value);
        db.prepare("INSERT INTO memberships(user_id,role) VALUES (?,'editor')").run(id);
        return view(req,t('Editor created','编辑账号已创建'),
          `<p>${esc(email)}</p><p><code>${esc(id)}</code></p><p><a href="${path.account}">${t('Account settings','账号设置')}</a></p>`);
      }
      db.prepare('UPDATE accounts SET password_hash=?,temporary_password=0 WHERE id=?').run(value,user.id);
      return login(user.id,first?'/admin/':path.account+'?saved=1');
    });
  }

  async function route(req,url,peer) {
    const target=url.pathname,get=req.method==='GET';
    if(target!=='/admin'&&!target.startsWith('/admin/')) return worker.fetch(req,cms);
    if(req.method==='POST'&&req.headers.get('Origin')!==origin.origin) return closed(403,'request_rejected');
    if(target==='/admin') return adminRedirect('/admin/');
    if(get&&target===path.asset+'account.css') return new Response(css,{headers:{'Content-Type':'text/css; charset=utf-8'}});
    if(target.startsWith(path.challengeImages)) {
      const card=/^\/admin\/challenge-images\/([A-Za-z0-9_-]{22})\/([A-Za-z0-9_-]{22})\.png$/.exec(target);
      const bytes=get&&card?visual.image(req,card[1],card[2]):null;
      return bytes?new Response(bytes,{headers:{'Content-Type':'image/png','Cache-Control':'private, no-store',
        'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}}):closed(404,'missing');
    }
    if(retired.has(target)||retired.has(target+'/')) return closed(403,'recovery_unavailable');
    if(recoveryRoutes.has(target)) {
      if(req.method==='HEAD') return closed(405,'method');
      const {t}=adminUI(req);
      const kind=target===path.forgot?'password':'account';
      if(get) return decorate(recoveryPage(req,peer,kind,{refresh:url.searchParams.get('refresh')==='1'}),false,secure);
      // POST request - handle recovery
      if(!allow(db,'challenge:submit:'+peer,30,300_000)) return decorate(recoveryPage(req,peer,kind,{status:429,message:'limited'}),false,secure);
      const fields=await readForm(req), result=visual.check(req,fields);
      if(result!=='passed') return decorate(recoveryPage(req,peer,kind,{status:422,message:result,refresh:true}),false,secure);
      
      if(kind==='password') {
        // Forgot password: reset password for the account
        const name=identityOf(fields.get('identity')),account=find(db,name);
        if(!allow(db,'recovery:'+sha(account?.id||name||''),3,3600_000)) {
          return decorate(recoveryPage(req,peer,kind,{status:429,message:'limited',refresh:true}),false,secure);
        }
        if(!account) {
          // Don't reveal if account exists or not, just show generic message
          return decorate(recoveryPage(req,peer,kind,{status:401,message:'login',refresh:true}),false,secure);
        }
        // Generate new temporary password
        const newPass=token().slice(0,20);
        const hash=await encodePassword(newPass);
        transaction(db,()=>{
          db.prepare('UPDATE accounts SET password_hash=?,temporary_password=1 WHERE id=?').run(hash,account.id);
        });
        return decorate(view(req,t('Password reset','密码已重置'),
          `<p>${t('Your temporary password:','你的临时密码：')}</p><p><code style="font-size:1.2em;user-select:all;">${esc(newPass)}</code></p>
          <p>${t('Use this password to sign in. You will be asked to set a new password.','使用此密码登录。你将被要求设置新密码。')}</p>
          <p><a href="${path.login}">${t('Sign in now','立即登录')}</a></p>`),false,secure);
      } else {
        // Forgot account: Update email and password for the admin account
        const email=emailOf(fields.get('email'));
        if(!email) {
          return decorate(recoveryPage(req,peer,kind,{status:422,message:'email',refresh:true}),false,secure);
        }
        
        // Check if email already exists and belongs to a different account
        const existing=db.prepare('SELECT id FROM accounts WHERE email=?').get(email);
        if(existing) {
          return decorate(recoveryPage(req,peer,kind,{status:422,message:'email',refresh:true}),false,secure);
        }
        
        // Get password
        const password=passwordInput(fields);
        if(!password) {
          return decorate(recoveryPage(req,peer,kind,{status:422,message:'password',refresh:true}),false,secure);
        }
        
        // Find the admin account (should be only one)
        const admin=db.prepare(`SELECT a.id, a.email FROM accounts a 
          JOIN memberships m ON m.user_id=a.id WHERE m.role='admin' LIMIT 1`).get();
        
        if(!admin) {
          return decorate(view(req,t('No administrator found','未找到管理员账号'),
            `<p>${t('No administrator account exists in the system.','系统中不存在管理员账号。')}</p>`+back(t),
            {status:500}),false,secure);
        }
        
        if(!allow(db,'recovery:'+sha(admin.id),3,3600_000)) {
          return decorate(recoveryPage(req,peer,kind,{status:429,message:'limited',refresh:true}),false,secure);
        }
        
        // Update email and password
        const hash=await encodePassword(password);
        transaction(db,()=>{
          db.prepare('UPDATE accounts SET email=?,password_hash=?,temporary_password=0 WHERE id=?')
            .run(email,hash,admin.id);
        });
        
        return decorate(view(req,t('Account recovered','账号已恢复'),
          `<p>${t('Your account has been recovered with new credentials:','你的账号已使用新凭据恢复：')}</p>
          <dl><dt>${t('Email','电子邮箱')}</dt><dd><strong>${esc(email)}</strong></dd>
          <dt>${t('User ID','用户 ID')}</dt><dd><code style="user-select:all;">${esc(admin.id)}</code></dd></dl>
          <p>${t('Use your new email and password to sign in.','使用你的新电子邮箱和密码登录。')}</p>
          <p><a href="${path.login}">${t('Sign in now','立即登录')}</a></p>`),false,secure);
      }
    }
    const loginKey=browserToken(req,cookies.login), user=session(db,loginKey);
    if(accountRoutes.has(target)) {
      if(req.method==='HEAD') return closed(405,'method');
      return decorate(await accountRoute(req,url,user,loginKey,peer),false,secure);
    }
    if(!user||screen(user)!=='/admin/') {
      return !get||target.startsWith('/admin/api')||target.startsWith('/admin/images/')?
        closed(user?403:401,'sign_in_required'):adminRedirect(user?screen(user):path.login);
    }
    req.headers.set('oai-authenticated-user-id',user.id);
    return decorate(await worker.fetch(req,cms),true,secure);
  }

  const server=(secure?httpsServer:httpServer)({...tls,requestTimeout:25_000,headersTimeout:8_000,maxHeaderSize:12_288},async(incoming,outgoing)=>{
    try {
      const method=incoming.method;
      if(!['GET','HEAD','POST'].includes(method)) {outgoing.writeHead(405).end();return;}
      if((!secure&&incoming.socket.remoteAddress!=='127.0.0.1')||badHost(incoming)||incoming.headers.host!==origin.host||
        !incoming.url?.startsWith('/')||incoming.url.startsWith('//')||incoming.url.includes('\\')) {outgoing.writeHead(400).end();return;}
      const url=new URL(incoming.url,origin),headers=new Headers();
      for(const [key,value] of Object.entries(incoming.headers)) {
        if(key==='oai-authenticated-user-id'||key==='forwarded'||key.startsWith('x-forwarded-')) continue;
        if(value!==undefined) headers.set(key,Array.isArray(value)?value.join(', '):value);
      }
      const body=method==='POST'?{body:Readable.toWeb(incoming),duplex:'half'}:{};
      const response=await route(new Request(url,{method,headers,...body}),url,sha(incoming.socket.remoteAddress||'unknown'));
      const transport=Object.fromEntries(response.headers);
      if(response.headers.has('Set-Cookie')) transport['set-cookie']=response.headers.getSetCookie();
      if(secure) transport['Strict-Transport-Security']='max-age=31536000';
      outgoing.writeHead(response.status,transport);
      if(response.body&&method!=='HEAD') await pipeline(Readable.fromWeb(response.body),outgoing);
      else outgoing.end();
    } catch(error) {
      if(outgoing.headersSent) outgoing.destroy();
      else outgoing.writeHead(error.message==='PASSWORD_CAPACITY'?429:503,{'Cache-Control':'no-store'}).end();
    } finally{if(!incoming.complete&&!incoming.destroyed) incoming.resume();}
  });
  server.maxConnections=100;
  server.on('close',()=>{visual.close();db.close();});
  return server;
}
