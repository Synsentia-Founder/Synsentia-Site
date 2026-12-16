// Local operator-only snapshot and restore staging. Never overwrite a database.
import {DatabaseSync} from 'node:sqlite';
import {dirname,join} from "node:path";
import {linkSync,mkdtempSync,rmSync,existsSync,statSync,readFileSync,copyFileSync,constants,chmodSync} from 'node:fs';
import {createHash} from 'node:crypto';
const digest=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
export function inspectSnapshot(path,{profile='legacy'}={}){
 if(!['legacy','session','session-rolling','group'].includes(profile))throw Error('invalid snapshot profile');
 if(!existsSync(path)||!statSync(path).isFile())throw Error('missing snapshot');
 const db=new DatabaseSync(path,{readOnly:true});
 try{
 if(db.prepare('PRAGMA integrity_check').all().some(r=>Object.values(r)[0]!=='ok'))throw Error('integrity check failed');
 if(db.prepare('PRAGMA foreign_key_check').all().length)throw Error('foreign key check failed');
 const required=['topics','submissions','receipts','identity_keys','discussion_intake','attempt_state','replay_keys','outbox'];
 const tables=new Set(db.prepare("SELECT name FROM sqlite_schema WHERE type='table'").all().map(r=>r.name));
 if(required.some(t=>!tables.has(t))&&profile==='legacy'&&!tables.has('session_enrollments'))throw Error('incomplete service schema');
 const sessionTables=['session_clock','session_enrollments','session_principal_attempts','session_attempt_state','session_attempt_sources','session_withdrawal_state','session_withdrawal_sources'];
 if(profile!=='group'&&(profile==='session'||profile==='session-rolling'||sessionTables.some(t=>tables.has(t)))){
  if([...['topics','submissions','receipts','replay_keys','outbox'],...sessionTables].some(t=>!tables.has(t)))throw Error('incomplete session schema');
  if(db.prepare('SELECT count(*) n FROM session_principal_attempts WHERE epoch<0 OR n<=0').get().n)throw Error('invalid principal budget');
  const clock=db.prepare('SELECT last FROM session_clock WHERE id=1').get();
  if(!clock||!Number.isSafeInteger(clock.last)||clock.last<0)throw Error('invalid session clock');
  if(db.prepare('SELECT count(*) n FROM session_enrollments WHERE expires<=issued OR issued<0 OR issued>? OR (revoked IS NOT NULL AND (revoked<issued OR revoked>?))').get(clock.last,clock.last).n)throw Error('invalid session timestamps');
  for(const name of ['session_attempt','session_withdrawal']){
   const s=db.prepare('SELECT epoch,last_ms,total FROM '+name+'_state WHERE singleton=1').get(),total=db.prepare('SELECT COALESCE(sum(n),0) n FROM '+name+'_sources').get().n;
   if(!s||s.total!==total||s.total<0||s.last_ms< -1||s.epoch< -1||db.prepare('SELECT count(*) n FROM '+name+'_sources WHERE n<=0').get().n)throw Error('invalid session budget');
  }
 }
 if(profile==='group'){
 const needed=['chat_clock','chat_rooms','chat_members','chat_invites','chat_messages','chat_transfer','chat_redactions','chat_closed','chat_appeals','chat_expired','session_clock','session_enrollments','session_principal_attempts'];
 if(needed.some(t=>!tables.has(t)))throw Error('incomplete group schema');
 const delivery=['chat_send_slots','chat_cancelled_sends','chat_receipts'];
 if(tables.has('chat_send_slots')||tables.has('chat_cancelled_sends')){
  if(!delivery.every(name=>tables.has(name)))throw Error('incomplete delivery schema');
  if(db.prepare('SELECT ticket FROM ('+delivery.map(name=>'SELECT ticket FROM '+name).join(' UNION ALL ')+') GROUP BY ticket HAVING count(*)>1 LIMIT 1').get())throw Error('contradictory delivery state');
 }
 const c=db.prepare('SELECT t FROM chat_clock WHERE singleton=1').get(),s=db.prepare('SELECT last FROM session_clock WHERE id=1').get();
 if(!c||!s||![c.t,s.last].every(v=>Number.isSafeInteger(v)&&v>=0))throw Error('invalid group clock');
 if(db.prepare('SELECT count(*) n FROM chat_rooms r WHERE NOT EXISTS(SELECT 1 FROM chat_closed c WHERE c.room=r.id) AND NOT EXISTS(SELECT 1 FROM chat_members m WHERE m.room=r.id AND m.principal=r.owner)').get().n)throw Error('owner missing');
 for(const table of ['chat_members','chat_invites','chat_transfer'])if(db.prepare('SELECT count(*) n FROM '+table+' x JOIN chat_closed c ON c.room=x.room').get().n)throw Error('closed room access');
 if(db.prepare("SELECT count(*) n FROM chat_messages m WHERE m.body<>'' AND (EXISTS(SELECT 1 FROM chat_redactions x WHERE x.message=m.id) OR EXISTS(SELECT 1 FROM chat_expired x WHERE x.message=m.id))").get().n)throw Error('redacted body present');
 if(db.prepare('SELECT count(*) n FROM session_enrollments WHERE expires<=issued OR issued<0 OR issued>? OR (revoked IS NOT NULL AND (revoked<issued OR revoked>?))').get(s.last,s.last).n)throw Error('invalid session timestamps');
 }
 const rollingNames=['session_ingress','session_withdrawal_ingress'];
 const rollingTables=rollingNames.flatMap(n=>[n+'_config',n+'_events']);
 if(profile==='session-rolling'||rollingTables.some(t=>tables.has(t))){
  if(rollingTables.some(t=>!tables.has(t)))throw Error('incomplete rolling budget schema');
  for(const name of rollingNames){
   const c=db.prepare('SELECT * FROM '+name+'_config WHERE id=1').get();
   if(!c||![c.window_ms,c.source_limit,c.global_limit].every(v=>Number.isSafeInteger(v)&&v>0)||c.source_limit>c.global_limit||!Number.isSafeInteger(c.last_ms)||c.last_ms< -1)throw Error('invalid rolling configuration');
   if(db.prepare('SELECT count(*) n FROM '+name+'_events WHERE at_ms<0 OR at_ms>? OR at_ms<=?').get(c.last_ms,c.last_ms-c.window_ms).n)throw Error('invalid rolling event timestamps');
   if(db.prepare('SELECT count(*) n FROM '+name+'_events').get().n>c.global_limit||db.prepare('SELECT count(*) n FROM (SELECT bucket FROM '+name+'_events GROUP BY bucket HAVING count(*)>?)').get(c.source_limit).n)throw Error('invalid rolling allowance');
  }
 }
 return {sha256:digest(path),bytes:statSync(path).size};
 }finally{db.close()}
}
export function snapshot(source,destination,options={}){
 if(!existsSync(source)||existsSync(destination))throw Error('source missing or destination exists');
 const db=new DatabaseSync(source,{readOnly:true});
 try{db.prepare('VACUUM INTO ?').run(destination)}finally{db.close()}
 chmodSync(destination,0o600);return inspectSnapshot(destination,options);
}
export function stageRestore(source,destination,expectedHash,options={}){
 if(!/^[a-f0-9]{64}$/.test(expectedHash)||inspectSnapshot(source,options).sha256!==expectedHash)throw Error('snapshot checksum mismatch');
 copyFileSync(source,destination,constants.COPYFILE_EXCL);chmodSync(destination,0o600);
 const result=inspectSnapshot(destination,options);
 if(result.sha256!==expectedHash)throw Error('restore checksum mismatch');
 return result;
}

// Operator-only staging for eventual recovery. Never start a listener on an
// ordinary exact-copy restore. This creates a separate candidate and invalidates
// every recovered session, including those revoked after the snapshot was taken.
export function stageSessionRecovery(source,destination,expectedHash,{clock=Date.now,profile='session'}={}){
 if(!['session','group'].includes(profile))throw Error('invalid recovery profile');
 // Keep all intermediate files private until both revocation and inspection succeed.
 const work=mkdtempSync(join(dirname(destination),'.qs-recovery-'));
 try{
 const temp=join(work,'candidate');
 stageRestore(source,temp,expectedHash,{profile});
 const db=new DatabaseSync(temp);let revoked,discardedDeliveryRows=0;
 try{
  db.exec('BEGIN IMMEDIATE');
  try{
   const last=db.prepare('SELECT last FROM session_clock WHERE id=1').get().last,t=clock();
   if(!Number.isSafeInteger(t)||t<last||t<0||(profile==='group'&&t<db.prepare('SELECT t FROM chat_clock WHERE singleton=1').get().t))throw Error('invalid recovery clock');
   revoked=db.prepare('UPDATE session_enrollments SET revoked=? WHERE revoked IS NULL').run(t).changes;
   if(profile==='group'){
    // A stale copy cannot settle delivery. Preserve the source for separate audit.
    for(const table of ['chat_send_slots','chat_send_ticket','chat_cancelled_sends','chat_receipts']){
     if(db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?").get(table))
      discardedDeliveryRows+=db.prepare('DELETE FROM '+table).run().changes;
    }
    db.exec('CREATE TABLE IF NOT EXISTS group_recovery_gate(id INTEGER PRIMARY KEY CHECK(id=1),blocked INTEGER NOT NULL CHECK(blocked=1)); INSERT OR IGNORE INTO group_recovery_gate VALUES(1,1);');
   }
   db.prepare('UPDATE session_clock SET last=? WHERE id=1').run(t);
   db.exec('COMMIT');
  }catch(e){db.exec('ROLLBACK');throw e}
 }finally{db.close()}
 const recovered=inspectSnapshot(temp,{profile});
 // link fails if the destination already exists. Never fall back to overwriting.
 if(['-wal','-shm','-journal'].some(suffix=>existsSync(destination+suffix)))throw Error('destination sidecar exists');
 linkSync(temp,destination);
 return {sourceSha256:expectedHash,recovered,revoked,discardedDeliveryRows,requiresReconciliation:true,readyForLive:false};
 }finally{rmSync(work,{recursive:true,force:true})}
}
