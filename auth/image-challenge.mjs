import { randomBytes,randomInt } from 'node:crypto';
import { drawAnimals } from './challenge-art.mjs';
import { allow } from './storage.mjs';
import { browserToken,cookie,cookies,sha,token } from './secrets.mjs';

const animals=['dog','cat','rabbit','bird'];
const id=()=>randomBytes(16).toString('base64url');
const duration=3*60_000;
function shuffle(values) {
  for(let i=values.length-1;i>0;i--) {
    const j=randomInt(i+1);
    [values[i],values[j]]=[values[j],values[i]];
  }
  return values;
}
const random=items=>items[randomInt(items.length)];

export function createImageChallenge(kind=randomInt(2)?'multiple':'single') {
  const target=random(animals), challengeId=id(), phrasing=randomInt(2);
  if(kind==='single') {
    const options=shuffle(animals.map(animal=>({id:id(),animal})));
    const cards=[{id:id(),bytes:drawAnimals([target])}];
    return {id:challengeId,kind,options,cards,phrasing,answers:[options.find(choice=>choice.animal===target).id]};
  }
  const alternatives=animals.filter(animal=>animal!==target);
  const count=randomInt(4,7), right=randomInt(1,Math.min(count,4));
  const correct=shuffle(Array.from({length:count},(_,index)=>index<right));
  const answers=[];
  const cards=correct.map(isMatch=>{
    const cardId=id();
    const scene=[isMatch?target:random(alternatives)];
    if(randomInt(2)) scene.push(random(isMatch?animals:alternatives));
    if(isMatch) answers.push(cardId);
    return {id:cardId,bytes:drawAnimals(shuffle(scene))};
  });
  return {id:challengeId,kind,cards,target,phrasing,answers};
}

export function challenges(db,secure,create=createImageChallenge) {
  const browserStates=new Map();
  const keyFor=req=>browserToken(req,cookies.challenge);
  function purge() {
    const now=Date.now();
    for(const [key,challenge] of browserStates) if(challenge.expires<=now) browserStates.delete(key);
  }
  const timer=setInterval(purge,duration).unref();
  function issue(req,peer,refresh=false) {
    purge();
    const existing=keyFor(req);
    if(!refresh&&browserStates.has(existing)) return {challenge:browserStates.get(existing)};
    if(!allow(db,'challenge:issue:'+peer,35,300_000)) return null;
    if(browserStates.size>=64&&!browserStates.has(existing)) return null;
    const raw=token(), challenge={...create(),expires:Date.now()+duration};
    browserStates.delete(existing);
    browserStates.set(sha(raw),challenge);
    return {challenge,cookie:cookie(cookies.challenge,raw,duration/1000,secure)};
  }
  function check(req,fields) {
    purge();
    const key=keyFor(req),state=browserStates.get(key);
    if(!state||state.id!==fields?.get('challenge')) return 'expired';
    browserStates.delete(key);
    const choices=fields.getAll('image-answer');
    return choices.length===state.answers.length&&new Set(choices).size===choices.length&&
      choices.every(value=>state.answers.includes(value))?'passed':'challenge';
  }
  function image(req,challengeId,cardId) {
    purge();
    const challenge=browserStates.get(keyFor(req));
    return challenge?.id===challengeId?challenge.cards.find(card=>card.id===cardId)?.bytes:null;
  }
  return {issue,check,image,close:()=>clearInterval(timer)};
}
