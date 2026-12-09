// Offline SQLite reference adapter. Node 22.13+ (node:sqlite). Trusted callers only.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {randomUUID,createHash} from 'node:crypto';
const schema=readFileSync(new URL('./storage.sql',import.meta.url),'utf8');
const hash=s=>createHash('sha256').update(s).digest('hex');
export function openStore(path,{initialize=false,clock=Date.now,limit=3,windowMs=300000,topicLimit=2,leaseMs=60000}={}){
 for(const n of [limit,windowMs,topicLimit,leaseMs])if(!Number.isSafeInteger(n)||n<1)throw new Error('invalid configuration');
 const db=new DatabaseSync(path);db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
 if(initialize)db.exec(schema);
 const run=(s,...a)=>db.prepare(s).run(...a),get=(s,...a)=>db.prepare(s).get(...a),all=(s,...a)=>db.prepare(s).all(...a);
 function tx(fn){db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}
 function now(){const t=clock(),last=get('SELECT last_clock_ms FROM scheduler_state WHERE singleton=1').last_clock_ms;
  if(!Number.isSafeInteger(t)||t<last||t>8640000000000000)throw new Error('invalid clock');
  run('UPDATE scheduler_state SET last_clock_ms=? WHERE singleton=1',t);return t}
 function topic(id,title){return tx(()=>run('INSERT INTO topics VALUES(?,?,1)',id,title))}
 // Synthetic admission only: upstream validation, source classification and quotas NOT implemented here.
 function admit({id,topicId,name='Guest',source,cohort='guest',body,consent,formatJson=null,principal=null}){
  if(consent!==true||typeof body!=='string'||!body.trim()||[...body].length>4000)throw new Error('invalid admission');
  return tx(()=>{const t=now();if(!get('SELECT id FROM topics WHERE id=? AND open=1',topicId))throw new Error('closed topic');
   run("INSERT INTO submissions(id,topic_id,declared_name,authenticated_principal,source_bucket,cohort,body,format_json,consent,payload_hash,created_ms,updated_ms,state) VALUES(?,?,?,?,?,?,?,?,1,?,?,?,'pending')",id,topicId,name,principal,source,cohort,body,formatJson,hash(JSON.stringify([topicId,name,principal,body,formatJson])),t,t);return id})
 }
 function approve(id,actor,reason,{failAfterDecision=false}={}){
  return tx(()=>{const t=now();const s=get("SELECT id FROM submissions WHERE id=? AND state='pending' AND consent=1",id);if(!s)throw new Error('not pending');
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
   const s=get("SELECT o.submission_id AS id,s.topic_id,s.cohort FROM outbox o JOIN submissions s ON s.id=o.submission_id JOIN topics p ON p.id=s.topic_id WHERE o.state='queued' AND s.state='approved' AND p.open=1 AND (SELECT count(*) FROM dispatch_slots d WHERE d.topic_id=s.topic_id AND d.at_ms>?)<? ORDER BY CASE WHEN s.cohort=? THEN 0 ELSE 1 END,o.created_ms,o.submission_id LIMIT 1",t-windowMs,topicLimit,preferred);
   if(!s)return null;const lease=randomUUID();
   run("UPDATE outbox SET state='reserved',lease_id=?,lease_until_ms=? WHERE submission_id=?",lease,t+leaseMs,s.id);
   run('INSERT INTO dispatch_slots(submission_id,topic_id,at_ms,attempt_id) VALUES(?,?,?,?)',s.id,s.topic_id,t,lease);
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
 function retract(id,actor,reason){return tx(()=>{const t=now();if(!get("SELECT id FROM submissions WHERE id=? AND state='approved'",id))throw new Error('not approved');
  run("UPDATE submissions SET state='retracted',updated_ms=? WHERE id=?",t,id);
  run("INSERT INTO decisions(submission_id,actor_id,action,reason,at_ms) VALUES(?,?,'retract',?,?)",id,actor,reason,t);
  run("UPDATE outbox SET state=CASE WHEN state='reserved' THEN 'uncertain' WHEN state='queued' THEN 'cancelled' ELSE state END WHERE submission_id=?",id);
 })}
 return Object.freeze({topic,admit,approve,reserve,publishNative,retract,publicRead:()=>all('SELECT * FROM public_contributions ORDER BY id'),inspect:()=>all('SELECT submission_id,state FROM outbox ORDER BY submission_id'),close:()=>db.close()});
}
