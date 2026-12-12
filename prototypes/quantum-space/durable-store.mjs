// Offline SQLite reference adapter. Node 22.13+ (node:sqlite). Trusted callers only.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createSessionRegistry} from './session-registry.mjs';
import {randomUUID,createHash,timingSafeEqual} from 'node:crypto';
const schema=readFileSync(new URL('./storage.sql',import.meta.url),'utf8');
const hash=s=>createHash('sha256').update(s).digest('hex');
export function openStore(path,{initialize=false,clock=Date.now,limit=3,windowMs=300000,topicLimit=2,leaseMs=60000,admissionWindowMs=3600000,guestSourceLimit=5,establishedSourceLimit=30,guestCapacity=100,establishedCapacity=100,guestAdmissionLimit=100,establishedAdmissionLimit=100,pendingTtlMs=7*86400000,replayTtlMs=86400000,sessionOptions=null}={}){
 for(const n of [limit,windowMs,topicLimit,leaseMs,admissionWindowMs,guestSourceLimit,establishedSourceLimit,guestCapacity,establishedCapacity,guestAdmissionLimit,establishedAdmissionLimit,pendingTtlMs,replayTtlMs])if(!Number.isSafeInteger(n)||n<1)throw new Error('invalid configuration');
 const db=new DatabaseSync(path);db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
 if(initialize)db.exec(schema);
 const sessions=sessionOptions===null?null:createSessionRegistry(db,{...sessionOptions,clock});
 const run=(s,...a)=>db.prepare(s).run(...a),get=(s,...a)=>db.prepare(s).get(...a),all=(s,...a)=>db.prepare(s).all(...a);
 function tx(fn){db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}
 function now(){const t=clock(),last=get('SELECT last_clock_ms FROM scheduler_state WHERE singleton=1').last_clock_ms;
  if(!Number.isSafeInteger(t)||t<last||t>8640000000000000)throw new Error('invalid clock');
  run('UPDATE scheduler_state SET last_clock_ms=? WHERE singleton=1',t);return t}
 function expirePending(t){
  run("INSERT INTO decisions(submission_id,actor_id,action,reason,at_ms) SELECT id,'system-expiry','reject','pending deadline elapsed',? FROM submissions WHERE state='pending' AND created_ms<=?",t,t-pendingTtlMs);
  run("UPDATE submissions SET state='rejected',updated_ms=?,withdrawal_hash=NULL WHERE state='pending' AND created_ms<=?",t,t-pendingTtlMs);
 }
 function sweep(){return tx(()=>expirePending(now()))}
 function reject(id,actor,reason){return tx(()=>{const t=now();if(!get("SELECT id FROM submissions WHERE id=? AND state='pending'",id))throw new Error('not pending');
 run("UPDATE submissions SET state='rejected',updated_ms=?,withdrawal_hash=NULL WHERE id=?",t,id);
 run("INSERT INTO decisions(submission_id,actor_id,action,reason,at_ms) VALUES(?,?,'reject',?,?)",id,actor,reason,t);return id})}
 function topic(id,title){return tx(()=>run('INSERT INTO topics VALUES(?,?,1)',id,title))}
 // Trusted synthetic admission; accepted-volume and active queue budgets persisted. Network attempts require separate controls.
 function admit({id,topicId,name='Guest',source,cohort='guest',body,consent,formatJson=null,principal=null,withdrawalHash=null,correctionOf=null,correctionToken=null,replayKey=null,clientCommitment=null},sessionGuard=null){
  if(typeof source!=='string'||!source.length||source.length>256||!['guest','established'].includes(cohort)||consent!==true||typeof body!=='string'||!body.trim()||[...body].length>4000)throw new Error('invalid admission');
  if(replayKey!==null&&(typeof replayKey!=='string'||! /^[a-f0-9]{64}$/.test(replayKey)))throw new Error('invalid-replay-key');
  const payload=hash(JSON.stringify([topicId,name,principal,cohort,body,formatJson,correctionOf,correctionToken===null?null:hash(correctionToken),clientCommitment]));
  const insert=()=>{const t=now();expirePending(t);
   run('DELETE FROM replay_keys WHERE expires_ms<=?',t);
   if(replayKey!==null){
    const prior=get('SELECT r.payload_hash,r.submission_id,s.state FROM replay_keys r JOIN submissions s ON s.id=r.submission_id WHERE r.source_bucket=? AND r.key_hash=?',source,hash(replayKey));
    if(prior){if(prior.payload_hash!==payload)throw new Error('replay-conflict');return {id:prior.submission_id,state:prior.state,replayed:true}}
   }
   if(!get('SELECT id FROM topics WHERE id=? AND open=1',topicId))throw new Error('closed topic');
   if(correctionOf!==null){
    const parent=get("SELECT s.topic_id,s.authenticated_principal,s.withdrawal_hash FROM submissions s JOIN outbox o ON o.submission_id=s.id JOIN receipts r ON r.submission_id=s.id WHERE s.id=? AND s.state='approved' AND o.state='published'",correctionOf);
    const tokenMatches=parent&&parent.withdrawal_hash&&typeof correctionToken==='string'&&/^[a-f0-9]{64}$/.test(correctionToken)&&timingSafeEqual(Buffer.from(parent.withdrawal_hash,'hex'),Buffer.from(hash(correctionToken),'hex'));
    const principalMatches=parent&&principal!==null&&parent.authenticated_principal===principal;
    if(!parent||parent.topic_id!==topicId||(!principalMatches&&!tokenMatches))throw new Error('correction-unavailable');
    if(parent.authenticated_principal!==null&&!principalMatches)throw new Error('correction-unavailable');
   }
   const sourceLimit=cohort==='guest'?guestSourceLimit:establishedSourceLimit, capacity=cohort==='guest'?guestCapacity:establishedCapacity, admissionLimit=cohort==='guest'?guestAdmissionLimit:establishedAdmissionLimit;
   const active="(s.state='pending' OR (s.state='approved' AND o.state IN ('queued','reserved','uncertain')))";
   if(get('SELECT count(*) AS n FROM submissions s LEFT JOIN outbox o ON o.submission_id=s.id WHERE '+active+' AND s.cohort=? AND s.source_bucket=?',cohort,source).n>=sourceLimit)throw new Error('source-full');
   if(get('SELECT count(*) AS n FROM submissions s LEFT JOIN outbox o ON o.submission_id=s.id WHERE '+active+' AND s.cohort=?',cohort).n>=capacity)throw new Error('group-full');
   if(get('SELECT count(*) AS n FROM submissions WHERE cohort=? AND created_ms>?',cohort,t-admissionWindowMs).n>=admissionLimit)throw new Error('admission-budget');
   run("INSERT INTO submissions(id,topic_id,declared_name,authenticated_principal,source_bucket,cohort,body,format_json,correction_of,consent,payload_hash,withdrawal_hash,created_ms,updated_ms,state) VALUES(?,?,?,?,?,?,?,?,?,1,?,?,?,?,'pending')",id,topicId,name,principal,source,cohort,body,formatJson,correctionOf,hash(JSON.stringify([topicId,name,principal,body,formatJson,correctionOf])),withdrawalHash,t,t);if(replayKey!==null)run('INSERT INTO replay_keys VALUES(?,?,?,?,?)',source,hash(replayKey),payload,id,t+replayTtlMs);return replayKey===null?id:{id,state:'pending',replayed:false}};
  if(sessionGuard!==null){if(!sessions)throw Error('session-unavailable');return sessions.withActive(sessionGuard.credentials,(identity,t)=>{if(identity.principal!==principal||!sessionGuard.verify(identity,t))return {sessionDenied:true};return insert()});}
  return tx(insert);
 }
 function approve(id,actor,reason,{failAfterDecision=false}={}){
  sweep();return tx(()=>{const t=now();const s=get("SELECT id FROM submissions WHERE id=? AND state='pending' AND consent=1",id);if(!s)throw new Error('not pending');
   run("UPDATE submissions SET state='approved',updated_ms=? WHERE id=?",t,id);
   run("INSERT INTO decisions(submission_id,actor_id,action,reason,at_ms) VALUES(?,?,'approve',?,?)",id,actor,reason,t);
   if(failAfterDecision)throw new Error('synthetic failure');
   run("INSERT INTO outbox(submission_id,state,destination,source_marker,created_ms) VALUES(?,'queued','native-offline',?,?)",id,'qs:'+id,t);return id})
 }
 function reserve(){return tx(()=>{const t=now();
   // An expired reservation is ambiguous; never blindly retry it.
   run("UPDATE outbox SET state='uncertain' WHERE state='reserved' AND lease_until_ms<=?",t);
   if(get('SELECT count(*) AS n FROM dispatch_slots WHERE at_ms>?',t-windowMs).n>=limit)return null;
   const preferred=get('SELECT preferred_cohort FROM scheduler_state WHERE singleton=1').preferred_cohort;
   const s=get("SELECT o.submission_id AS id,s.topic_id,s.cohort,s.source_bucket FROM outbox o JOIN submissions s ON s.id=o.submission_id JOIN topics p ON p.id=s.topic_id WHERE o.state='queued' AND s.state='approved' AND p.open=1 AND (SELECT count(*) FROM dispatch_slots d WHERE d.topic_id=s.topic_id AND d.at_ms>?)<? ORDER BY CASE WHEN s.cohort=? THEN 0 ELSE 1 END,COALESCE((SELECT st.last_slot FROM source_turns st WHERE st.cohort=s.cohort AND st.source_bucket=s.source_bucket),0),o.created_ms,o.submission_id LIMIT 1",t-windowMs,topicLimit,preferred);
   if(!s)return null;const lease=randomUUID();
   run("UPDATE outbox SET state='reserved',lease_id=?,lease_until_ms=? WHERE submission_id=?",lease,t+leaseMs,s.id);
   run('INSERT INTO dispatch_slots(submission_id,topic_id,at_ms,attempt_id) VALUES(?,?,?,?)',s.id,s.topic_id,t,lease);
   run('INSERT INTO source_turns VALUES(?,?,(SELECT max(id) FROM dispatch_slots)) ON CONFLICT(cohort,source_bucket) DO UPDATE SET last_slot=excluded.last_slot',s.cohort,s.source_bucket);
   run('UPDATE scheduler_state SET preferred_cohort=? WHERE singleton=1',s.cohort==='guest'?'established':'guest');
   return {id:s.id,lease};
  })}
 // Native synthetic publication: receipt and public visibility commit together.
 function publishNative(id,lease,{failBeforeCommit=false}={}){
  return tx(()=>{const t=now();const o=get("SELECT o.* FROM outbox o JOIN submissions s ON s.id=o.submission_id JOIN topics p ON p.id=s.topic_id WHERE o.submission_id=? AND o.lease_id=? AND o.state='reserved' AND o.lease_until_ms>? AND s.state='approved' AND p.open=1",id,lease,t);if(!o)throw new Error('not eligible');
   run('INSERT INTO receipts VALUES(?,?,?,?)',id,o.source_marker,'native-offline:'+id,t);
   run("UPDATE outbox SET state='published',lease_id=NULL,lease_until_ms=NULL WHERE submission_id=?",id);
   if(failBeforeCommit)throw new Error('synthetic failure');return id})
 }
 // Trusted authenticated principal only; rotate a capability without exposing the old one.
 function recoverWithdrawal(id,principal,newHash){
  if(typeof id!=='string'||typeof principal!=='string'||! /^[A-Za-z0-9_-]{1,128}$/.test(principal)||typeof newHash!=='string'||! /^[a-f0-9]{64}$/.test(newHash))return false;
  sweep();return tx(()=>{const t=now();return run("UPDATE submissions SET withdrawal_hash=?,updated_ms=? WHERE id=? AND authenticated_principal=? AND state IN ('pending','approved')",newHash,t,id,principal).changes===1});
 }
 function withdraw(id,token){
  if(typeof id!=='string'||typeof token!=='string'||! /^[a-f0-9]{64}$/.test(token))return false;
  return tx(()=>{const t=now();const s=get("SELECT state,withdrawal_hash FROM submissions WHERE id=?",id);
   if(!s||!s.withdrawal_hash||!timingSafeEqual(Buffer.from(s.withdrawal_hash,'hex'),Buffer.from(hash(token),'hex'))||!['pending','approved'].includes(s.state))return false;
   const published=get("SELECT state FROM outbox WHERE submission_id=?",id)?.state==='published';
   const state=published?'retracted':'withdrawn';
   run("UPDATE submissions SET state=?,updated_ms=?,withdrawal_hash=NULL WHERE id=?",state,t,id);
   run("INSERT INTO decisions(submission_id,actor_id,action,reason,at_ms) VALUES(?,'withdrawal-capability',?,'participant request',?)",id,published?'retract':'withdraw',t);
   run("UPDATE outbox SET state=CASE WHEN state='reserved' THEN 'uncertain' WHEN state='queued' THEN 'cancelled' ELSE state END WHERE submission_id=?",id);
   return true});
 }
 function retract(id,actor,reason){return tx(()=>{const t=now();if(!get("SELECT id FROM submissions WHERE id=? AND state='approved'",id))throw new Error('not approved');
  run("UPDATE submissions SET state='retracted',updated_ms=? WHERE id=?",t,id);
  run("INSERT INTO decisions(submission_id,actor_id,action,reason,at_ms) VALUES(?,?,'retract',?,?)",id,actor,reason,t);
  run("UPDATE outbox SET state=CASE WHEN state='reserved' THEN 'uncertain' WHEN state='queued' THEN 'cancelled' ELSE state END WHERE submission_id=?",id);
 })}
 return Object.freeze({sessions,topic,admit,approve,reject,sweep,reserve,publishNative,retract,withdraw,recoverWithdrawal,publicRead:()=>all('SELECT * FROM public_contributions ORDER BY id'),publicPage:(topic,limit,after='')=>{if(!Number.isSafeInteger(limit)||limit<1||limit>50||typeof after!=='string'||after.length>128)throw new Error('invalid-page');return all('SELECT * FROM public_contributions WHERE topic_id=? AND id>? ORDER BY id LIMIT ?',topic,after,limit)},inspect:()=>all('SELECT submission_id,state FROM outbox ORDER BY submission_id'),close:()=>db.close()});
}
