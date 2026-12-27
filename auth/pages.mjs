import { adminUI,adminHeading } from '../dist/server/cms-http.js';
import { esc } from '../dist/server/layout.js';

export const path={login:'/admin/login/',account:'/admin/account/',first:'/admin/first-password/',
  forgot:'/admin/forgot-password/',lost:'/admin/forgot-account/',
  exit:'/admin/logout/',editor:'/admin/people/',asset:'/admin/account-assets/',challengeImages:'/admin/challenge-images/'};
export const text=(name,label,options='')=>`<label>${label}<input name="${name}" ${options}></label>`;
export const form=(to,body,label)=>`<form method="post" action="${to}" class="auth-form">${body}<button>${label}</button></form>`;
export const hidden=(name,value)=>`<input type="hidden" name="${name}" value="${esc(value)}">`;
export const secretField=(t,name,label,kind='current-password')=>text(name,label,'type="password" autocomplete="'+kind+'" required');
export const newPassword=t=>secretField(t,'password',t('New password','新密码'),'new-password')+
  secretField(t,'confirm',t('Confirm new password','确认新密码'),'new-password');
export const current=t=>secretField(t,'current',t('Current password','当前密码'));
export const identity=t=>text('identity',t('Email or User ID','电子邮箱或用户 ID'),'autocomplete="username" required maxlength="254"');
export const emailInput=(t,value='',required=true)=>text('email',t('Email / username','电子邮箱 / 用户名'),
  'type="email" maxlength="254" autocomplete="username" value="'+esc(value)+'" '+(required?'required':''));
export const signout=t=>form(path.exit,'',t('Sign out','退出登录'));
export const back=t=>`<p><a href="${path.login}">${t('Back to sign in','返回登录')}</a></p>`;
export const passwords=t=>t('Use at least 15 characters.','请至少使用 15 个字符。');
const feedback={
  login:['Check the email or User ID and password.','请检查电子邮箱或用户 ID 及密码。'],
  password:['Use matching passwords of at least 15 characters, different from the old password.','请输入一致且不同于旧密码的新密码，至少 15 个字符。'],
  current:['Check the current password.','请检查当前密码。'],
  email:['Enter a valid email address that is available.','请输入有效且未被使用的电子邮箱。'],
  limited:['Too many attempts. Try again later.','尝试次数过多，请稍后重试。'],
  challenge:['The image answer did not match. Try the new question.','图片答案不正确。请尝试新的问题。'],
  expired:['The question expired or was already used. Answer the new question.','问题已过期或已使用。请回答新的问题。'],
  saved:['Your changes were saved.','已保存你的更改。']
};
export function view(req,title,html,{status=200,message,description}={}) {
  const {t,page}=adminUI(req);
  const detail=message?`<p role="${status>=400?'alert':'status'}">${t(...feedback[message])}</p>`:'';
  return page(adminHeading(title,description||'')+`<section class="auth-panel">${detail}${html}</section>`,status);
}
const animalNames={dog:['Dog','狗'],cat:['Cat','猫'],rabbit:['Rabbit','兔子'],bird:['Bird','鸟']};
function imageQuestion(t,challenge) {
  const single=challenge.kind==='single';
  const question=single?[
    t('What animal is shown in this image?','这张图片里是哪种动物？'),
    t('Which animal do you see?','你看到的是哪种动物？')
  ][challenge.phrasing]:[
    t('Select all images containing a '+animalNames[challenge.target][0].toLowerCase()+'.','请选择所有含有'+animalNames[challenge.target][1]+'的图片。'),
    t('Which images show at least one '+animalNames[challenge.target][0].toLowerCase()+'?','哪些图片中至少有一只'+animalNames[challenge.target][1]+'？')
  ][challenge.phrasing];
  const image=(card,index)=>`<img src="${path.challengeImages}${challenge.id}/${card.id}.png" alt="${t('Challenge image','验证图片')} ${index+1}" width="192" height="128">`;
  const controls=single?`<div class="visual-sample">${image(challenge.cards[0],0)}</div><div class="visual-options">${challenge.options.map(option=>
    `<label><input type="radio" name="image-answer" value="${option.id}" required><span>${t(...animalNames[option.animal])}</span></label>`).join('')}</div>`:
    `<div class="visual-grid">${challenge.cards.map((card,i)=>`<label><input type="checkbox" name="image-answer" value="${card.id}">
      ${image(card,i)}<span>${t('Image','图片')} ${i+1}</span></label>`).join('')}</div>`;
  return hidden('challenge',challenge.id)+`<fieldset class="visual-question"><legend>${question}</legend>${controls}</fieldset>`;
}

export function loginView(req,options={}) {
  const {t}=adminUI(req);
  const challenge=options.challenge?imageQuestion(t,options.challenge):'';
  const actions=`<div class="auth-actions">${options.challenge?`<button>${t('Sign in','登录')}</button>`:''}
      <a href="${path.login}?refresh=1">${t('New image question','换一道图片题')}</a></div>`;
  return view(req,t('Sign in','登录'),`<form method="post" action="${path.login}" class="auth-form">
    ${identity(t)+secretField(t,'password',t('Password','密码'))+challenge+actions}</form>
    <div class="auth-links"><a href="${path.forgot}">${t('Forgot password?','忘记密码？')}</a>
    <a href="${path.lost}">${t('Forgot account?','忘记账号？')}</a></div>`,options);
}

export function forgotPasswordView(req,options={}) {
  const {t}=adminUI(req);
  const challenge=options.challenge?imageQuestion(t,options.challenge):'';
  const actions=`<div class="auth-actions">${options.challenge?`<button>${t('Reset password','重置密码')}</button>`:''}
      <a href="${path.forgot}?refresh=1">${t('New image question','换一道图片题')}</a></div>`;
  return view(req,t('Forgot password','忘记密码'),`<form method="post" action="${path.forgot}" class="auth-form">
    ${identity(t)+challenge+actions}</form>`+back(t),options);
}

export function forgotAccountView(req,options={}) {
  const {t}=adminUI(req);
  const challenge=options.challenge?imageQuestion(t,options.challenge):'';
  const actions=`<div class="auth-actions">${options.challenge?`<button>${t('Reset account','重置账号')}</button>`:''}
      <a href="${path.lost}?refresh=1">${t('New image question','换一道图片题')}</a></div>`;
  const description=t('Enter a new email and password to recover your account. This will update your login credentials while keeping all your data.',
    '输入新的电子邮箱和密码以恢复你的账号。这将更新你的登录凭据，同时保留所有数据。');
  return view(req,t('Forgot account','忘记账号'),`<form method="post" action="${path.lost}" class="auth-form">
    ${emailInput(t,'',true)+newPassword(t)+challenge+actions}</form>`+back(t),{description,...options});
}

export function recoveryUnavailable(req) {
  const {t}=adminUI(req);
  return view(req,t('Account recovery unavailable','账户恢复暂不可用'),
    `<p>${t('Image questions check interaction. Account recovery requires proof of account ownership.',
      '图片问题用于验证交互。恢复账户需要验证账户归属。')}</p>`+back(t),{status:403});
}

export async function decorate(response,account=false,secure=false) {
  const headers=new Headers(response.headers);
  if(!secure&&headers.getSetCookie().some(x=>x.startsWith('asl-admin-lang='))) {
    const existing=headers.getSetCookie();
    headers.delete('Set-Cookie');
    for(const item of existing) headers.append('Set-Cookie',item.startsWith('asl-admin-lang=')?item.replace('; Secure',''):item);
  }
  if(!headers.get('Content-Type')?.startsWith('text/html')) return new Response(response.body,{status:response.status,headers});
  const chinese=headers.get('Content-Language')==='zh-Hans';
  let html=(await response.text()).replace('</head>','<link rel="stylesheet" href="'+path.asset+'account.css"></head>');
  if(account) html=html.replace('<div class="header-actions">','<div class="header-actions"><a href="'+path.account+'">'+(chinese?'账号设置':'Account settings')+'</a>');
  headers.delete('Content-Length');
  return new Response(html,{status:response.status,headers});
}
