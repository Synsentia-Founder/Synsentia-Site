// Offline reference contract. No HTTP listener, database, credentials, or publication bridge.
import { randomUUID, createHash } from 'node:crypto';

export function createGuestQueue({ topics = [], clock = Date.now, id = randomUUID,
  sourceLimit = 3, globalLimit = 30, windowMs = 3600000, maxPending = 100,
  maxRecords = 500, maxAttempts = 1000 } = {}) {
  const allowed = new Set(topics), records = new Map(), keys = new Map();
  const attempts = [], accepted = [], perSource = new Map();
  let lastTime = -Infinity;
  const fail = code => ({ ok: false, code });
  const time = () => { const t = clock(); if (!Number.isFinite(t) || t < lastTime) throw new Error('invalid clock'); lastTime=t; return t; };
  const clean = (s, max) => typeof s === 'string' && s.length <= max &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(s);
  const trimWindow = (arr,t) => { while(arr.length && arr[0] <= t-windowMs) arr.shift(); };
  const digest = s => createHash('sha256').update(s).digest('hex');
  function submit(source, input) {
    // source must be assigned by a future trusted server, never by the request body.
    const t=time(); trimWindow(attempts,t); trimWindow(accepted,t);
    if(attempts.length>=maxAttempts) return fail('attempt-budget');
    attempts.push(t);
    if(!clean(source,128)||!source.trim()) return fail('invalid-source');
    if(!input||typeof input!=='object'||Array.isArray(input)) return fail('invalid-request');
    const fields = ['topic','name','body','consent','key'];
    if(Object.keys(input).some(k=>!fields.includes(k))) return fail('unexpected-field');
    if(!allowed.has(input.topic)) return fail('unknown-topic');
    if(input.consent!==true) return fail('consent-required');
    if(!clean(input.body,4000)||!input.body.trim()) return fail('invalid-body');
    if(input.name!==undefined&&(!clean(input.name,80)||!input.name.trim())) return fail('invalid-name');
    if(input.key!==undefined&&(!clean(input.key,80)||!input.key.trim())) return fail('invalid-key');
    const payload={topic:input.topic,name:input.name?.trim()||'Guest',body:input.body,consent:true};
    const hash=digest(JSON.stringify(payload));
    const k=input.key===undefined?null:JSON.stringify([source,input.key]);
    if(k!==null&&keys.has(k)) {
      const old=keys.get(k); return old.hash===hash?{ok:true,id:old.id,duplicate:true}:fail('key-conflict');
    }
    if(accepted.length>=globalLimit) return fail('global-budget');
    for(const [s,a] of perSource){trimWindow(a,t);if(!a.length)perSource.delete(s);}
    const bucket=perSource.get(source)||[];
    if(bucket.length>=sourceLimit) return fail('source-budget');
    if(records.size>=maxRecords) return fail('storage-full');
    if([...records.values()].filter(r=>r.state==='pending').length>=maxPending) return fail('queue-full');
    const recordId=id(); if(records.has(recordId)) return fail('id-conflict');
    const record={id:recordId,...payload,at:t,state:'pending',attribution:'self-declared / unverified'};
    records.set(recordId,record);
    if(k!==null)keys.set(k,{hash,id:recordId});
    bucket.push(t);perSource.set(source,bucket);accepted.push(t);
    return {ok:true,id:recordId,duplicate:false};
  }
  // These are internal steward methods, NOT public API endpoints. Future server must authenticate and authorize the steward.
  function decide(recordId, action, reason) {
    const r=records.get(recordId);
    if(!r||r.state!=='pending')return fail('not-pending');
    if(!['approve','reject'].includes(action)||!clean(reason,500)||!reason.trim())return fail('invalid-decision');
    r.state=action==='approve'?'approved':'rejected';
    r.decision={action,reason,at:time()};return {ok:true};
  }
  function retract(recordId,reason) {
    const r=records.get(recordId);
    if(!r||r.state!=='approved'||!clean(reason,500)||!reason.trim())return fail('invalid-retraction');
    r.state='retracted';r.retraction={reason,at:time()};return {ok:true};
  }
  // Approved read projection only. Never includes internal reasons, queue or source identifier.
  function read(topic) {return [...records.values()].filter(r=>r.topic===topic&&r.state==='approved')
    .map(({id,topic,name,body,at,attribution})=>({id,topic,name,body,at,attribution}));}
  function review() {return structuredClone([...records.values()]);}
  return Object.freeze({submit,decide,retract,read,review});
}
