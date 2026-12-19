// Offline reference, not a network service. Only trusted adapters may assign source.
import { randomUUID, randomBytes, createHash } from 'node:crypto';
export function createGuestQueue({topics=[],clock=Date.now,id=randomUUID,
  token=()=>randomBytes(32).toString('hex'),sourceLimit=3,globalLimit=30,
  windowMs=3600000,maxPending=100,maxRecords=500,maxAttempts=1000,
  sourceAttempts=30,keyTtlMs=86400000,terminalTtlMs=86400000}={}) {
  for(const v of [sourceLimit,globalLimit,windowMs,maxPending,maxRecords,maxAttempts,sourceAttempts,keyTtlMs,terminalTtlMs])
    if(!Number.isSafeInteger(v)||v<1)throw new Error('invalid limits');
  const allowed=new Set(topics),records=new Map(),keys=new Map(),attempts=[],accepted=[];
  const perSource=new Map(),attemptSources=new Map();
  const fail=code=>({ok:false,code});
  let lastTime=-Infinity;
  const time=()=>{const t=clock();if(!Number.isSafeInteger(t)||t<0||t<lastTime)throw new Error('invalid clock');lastTime=t;return t};
  // Preserve natural-language formatting in bodies (including joiners); reject direction overrides.
  const clean=(s,max)=>typeof s==='string'&&s.length<=max*2&&[...s].length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u.test(s);
  const label=(s,max)=>clean(s,max)&&!/\p{Cf}|\p{Cc}/u.test(s)&&!!s.trim();
  const digest=s=>createHash('sha256').update(s).digest('hex');
  const trim=(a,t)=>{while(a.length&&a[0]<=t-windowMs)a.shift()};
  const sweep=(m,t)=>{for(const [k,a] of m){trim(a,t);if(!a.length)m.delete(k)}};
  function expire(t){
    for(const [k,v] of keys)if(v.until<=t)keys.delete(k);
    for(const [k,r] of records)if(['rejected','withdrawn','retracted'].includes(r.state)&&r.terminalAt+terminalTtlMs<=t)records.delete(k);
  }
  function submit(source,input){
    const t=time();expire(t);trim(attempts,t);trim(accepted,t);sweep(attemptSources,t);sweep(perSource,t);
    if(!label(source,128))return fail('invalid-source');
    const ab=attemptSources.get(source)||[];
    if(ab.length>=sourceAttempts)return fail('source-attempt-budget');
    if(attempts.length>=maxAttempts)return fail('attempt-budget');
    ab.push(t);attemptSources.set(source,ab);attempts.push(t);
    if(!input||typeof input!=='object'||Array.isArray(input))return fail('invalid-request');
    if(Object.keys(input).some(k=>!['topic','name','body','consent','key'].includes(k)))return fail('unexpected-field');
    if(!allowed.has(input.topic))return fail('unknown-topic');
    if(input.consent!==true)return fail('consent-required');
    if(!clean(input.body,4000)||!input.body.trim())return fail('invalid-body');
    if(input.name!==undefined&&!label(input.name,80))return fail('invalid-name');
    if(input.key!==undefined&&!label(input.key,80))return fail('invalid-key');
    const payload={topic:input.topic,name:input.name?.trim()||'Guest',body:input.body,consent:true};
    const hash=digest(JSON.stringify(payload)),k=input.key===undefined?null:JSON.stringify([source,input.key]);
    if(k!==null&&keys.has(k)){
      const v=keys.get(k);if(v.hash!==hash)return fail('key-conflict');
      return {ok:true,id:v.id,duplicate:true,state:records.get(v.id)?.state||'expired'};
    }
    if(accepted.length>=globalLimit)return fail('global-budget');
    const b=perSource.get(source)||[];if(b.length>=sourceLimit)return fail('source-budget');
    if(records.size>=maxRecords)return fail('storage-full');
    if([...records.values()].filter(r=>r.state==='pending').length>=maxPending)return fail('queue-full');
    if(k!==null&&keys.size>=maxRecords)return fail('replay-capacity');
    const rid=id();if(records.has(rid)||[...keys.values()].some(v=>v.id===rid))return fail('id-conflict');
    const secret=token();if(typeof secret!=='string'||secret.length<32||secret.length>128)throw new Error('invalid withdrawal token');
    records.set(rid,{id:rid,...payload,at:t,state:'pending',attribution:'self-declared / unverified',withdrawHash:digest(secret)});
    if(k!==null)keys.set(k,{hash,id:rid,until:t+keyTtlMs});
    b.push(t);perSource.set(source,b);accepted.push(t);
    return {ok:true,id:rid,duplicate:false,state:'pending',withdrawalToken:secret};
  }
  function withdraw(rid,secret){
    const r=records.get(rid);
    if(typeof secret!=='string'||secret.length>128||!r||r.state!=='pending'||digest(secret)!==r.withdrawHash)return fail('withdrawal-unavailable');
    const t=time();r.state='withdrawn';r.terminalAt=t;delete r.withdrawHash;return {ok:true};
  }
  function decide(rid,action,reason){
    const r=records.get(rid);if(!r||r.state!=='pending')return fail('not-pending');
    if(!['approve','reject'].includes(action)||!clean(reason,500)||!reason.trim())return fail('invalid-decision');
    const t=time();r.state=action==='approve'?'approved':'rejected';r.decision={action,reason,at:t};delete r.withdrawHash;
    if(action==='reject')r.terminalAt=t;return {ok:true};
  }
  function retract(rid,reason){
    const r=records.get(rid);if(!r||r.state!=='approved'||!clean(reason,500)||!reason.trim())return fail('invalid-retraction');
    const t=time();r.state='retracted';r.retraction={reason,at:t};r.terminalAt=t;return {ok:true};
  }
  function read(topic){return [...records.values()].filter(r=>r.topic===topic&&r.state==='approved')
    .map(r=>({id:r.id,topic:r.topic,name:r.name,body:r.body,date:new Date(r.decision.at).toISOString().slice(0,10),attribution:r.attribution}))}
  function review(){return structuredClone([...records.values()].map(({withdrawHash,...r})=>r))}
  return Object.freeze({guest:Object.freeze({submit,withdraw,read,topics:()=>[...allowed]}),steward:Object.freeze({decide,retract,review,expire:()=>expire(time())})});
}
