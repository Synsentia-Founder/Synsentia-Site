// Conservative offline recovery reconciliation. Never release quarantine.
// A trusted operator supplies an independently preserved, current, quiescent reference.
// Compare exact source digests; a hash alone does not establish freshness or provenance.
import {DatabaseSync} from 'node:sqlite';
import {inspectSnapshot} from './backup-restore.mjs';
import {realpathSync,statSync,unlinkSync} from 'node:fs';
import {createHash,createPublicKey} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {verifyEvidence} from './group-evidence.mjs';
import {stageEvidenceCopy} from './group-evidence-copy.mjs';
export function reconcileGroupRecovery(candidate,reference,{expectedCandidateHash,expectedReferenceHash,checkReferenceBeforeCommit=false}={}){
 const a=statSync(candidate),b=statSync(reference);
 if(realpathSync(candidate)===realpathSync(reference)||(a.dev===b.dev&&a.ino===b.ino))throw Error('independent reference required');
 if(inspectSnapshot(candidate,{profile:'group'}).sha256!==expectedCandidateHash||inspectSnapshot(reference,{profile:'group'}).sha256!==expectedReferenceHash)throw Error('snapshot mismatch');
 const db=new DatabaseSync(candidate);let attached=false;
 try{
  db.prepare('ATTACH DATABASE ? AS evidence').run(reference);attached=true;
  db.exec('BEGIN IMMEDIATE');
  try{
   if(!db.prepare("SELECT name FROM main.sqlite_schema WHERE type='table' AND name='group_recovery_gate'").get())throw Error('quarantine required');
   if(db.prepare("SELECT name FROM evidence.sqlite_schema WHERE type='table' AND name='group_recovery_gate'").get())throw Error('reference quarantined');
   const old=db.prepare('SELECT t FROM main.chat_clock WHERE singleton=1').get().t;
   const current=db.prepare('SELECT t FROM evidence.chat_clock WHERE singleton=1').get().t;
   if(current<old)throw Error('older reference');
   const mismatch=db.prepare('SELECT count(*) n FROM main.chat_rooms c JOIN evidence.chat_rooms e ON c.id=e.id WHERE c.title<>e.title').get().n;
   if(mismatch)throw Error('room identity mismatch');
   // Rather than reconstruct missing history, close affected rooms when ownership or membership differs.
   const affected=db.prepare(`SELECT c.id FROM main.chat_rooms c
    WHERE NOT EXISTS(SELECT 1 FROM evidence.chat_rooms e WHERE e.id=c.id AND e.owner=c.owner)
    OR EXISTS(SELECT 1 FROM evidence.chat_closed e WHERE e.room=c.id)
    OR EXISTS(SELECT 1 FROM main.chat_members m WHERE m.room=c.id AND NOT EXISTS(SELECT 1 FROM evidence.chat_members e WHERE e.room=m.room AND e.principal=m.principal AND e.epoch=m.epoch AND e.after_seq=m.after_seq))
    OR EXISTS(SELECT 1 FROM evidence.chat_members e WHERE e.room=c.id AND NOT EXISTS(SELECT 1 FROM main.chat_members m WHERE m.room=e.room AND m.principal=e.principal AND m.epoch=e.epoch AND m.after_seq=e.after_seq))`).all();
   for(const {id} of affected){
    db.prepare('INSERT OR IGNORE INTO main.chat_closed VALUES(?,?)').run(id,current);
    for(const table of ['chat_members','chat_invites','chat_transfer'])db.prepare('DELETE FROM main.'+table+' WHERE room=?').run(id);
   }
   // Cancel all pending offers/invitations, never resurrect them.
   db.exec('DELETE FROM main.chat_invites; DELETE FROM main.chat_transfer;');
   // Suppress content missing, changed, redacted, or expired in the reference.
   const suppressed=db.prepare(`SELECT c.id FROM main.chat_messages c WHERE c.body<>'' AND
    (NOT EXISTS(SELECT 1 FROM evidence.chat_messages e WHERE e.id=c.id AND e.room=c.room AND e.author=c.author AND e.body=c.body AND e.created=c.created)
    OR EXISTS(SELECT 1 FROM evidence.chat_redactions e WHERE e.message=c.id)
    OR EXISTS(SELECT 1 FROM evidence.chat_expired e WHERE e.message=c.id)
    OR c.created<=?)`).all(current-30*86400000);
   for(const {id} of suppressed){db.prepare('INSERT OR IGNORE INTO main.chat_expired VALUES(?)').run(id);db.prepare("UPDATE main.chat_messages SET body='' WHERE id=?").run(id)}
   // Private appeal and moderation text is never restored to a participant-facing service automatically.
   db.exec("UPDATE main.chat_appeals SET statement=''; UPDATE main.chat_redactions SET reason=NULL;");
   db.prepare('UPDATE main.chat_clock SET t=? WHERE singleton=1').run(current);
   if(checkReferenceBeforeCommit&&inspectSnapshot(reference,{profile:'group'}).sha256!==expectedReferenceHash)throw Error('staged evidence changed before commit');
   db.exec('COMMIT');
   return {affectedRooms:affected.length,suppressedMessages:suppressed.length,quarantined:true,readyForLive:false,requiresIndependentReview:true,evidenceAuthenticated:false};
  }catch(e){db.exec('ROLLBACK');throw e}
 }finally{if(attached)db.exec('DETACH DATABASE evidence');db.close()}
}

// External signatures alone cannot show that the staged files contain this history.
function bindJournals(candidate,reference,evidence){
 const key=evidence.writerKey.type==='public'?evidence.writerKey:createPublicKey(evidence.writerKey);
 const kid=createHash('sha256').update(key.export({type:'spki',format:'der'})).digest('hex');
 function read(path,isReference){
  const db=new DatabaseSync(path,{readOnly:true});
  try{
   const tables=db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name IN ('group_journal_config','group_journal_events')").all();
   if(!tables.length)return null;
   if(tables.length!==2)throw Error('partial journal');
   const config=db.prepare('SELECT stream,kid FROM group_journal_config WHERE id=1').get();
   if(config?.stream!==evidence.stream||config.kid!==kid)throw Error('journal identity mismatch');
   if(isReference&&db.prepare('SELECT max(t,last) AS latest FROM chat_clock,session_clock WHERE singleton=1 AND id=1').get().latest>evidence.requiredCutoff)throw Error('reference beyond cutoff');
   let count=0;
   for(const row of db.prepare('SELECT seq,event FROM group_journal_events ORDER BY seq').iterate()){
    if(row.seq!==count+1||count>=evidence.events.length||!isDeepStrictEqual(JSON.parse(row.event),evidence.events[count]))throw Error('journal sequence mismatch');
    count++;
   }
   return count;
  }finally{db.close()}
 }
 const n=read(reference,true),prefix=read(candidate,false);
 if(n===null&&prefix===null)return false;
 if(n!==evidence.expectedCount||prefix===null)throw Error('journal coverage mismatch');
 return true;
}

// Separate stricter research entry point; never a release mechanism.
export function reconcileWitnessedGroupRecovery(candidate,reference,{privateDir,evidence,expectedCandidateHash,expectedReferenceHash}={}){
 const attestation=verifyEvidence({...evidence,referenceHash:expectedReferenceHash});
 const staged=stageEvidenceCopy(reference,privateDir,expectedReferenceHash,{differentFrom:candidate});
 try{
  const journalBound=bindJournals(candidate,staged.path,evidence);
  const result=reconcileGroupRecovery(candidate,staged.path,{expectedCandidateHash,expectedReferenceHash,checkReferenceBeforeCommit:true});
  if(inspectSnapshot(staged.path,{profile:'group'}).sha256!==expectedReferenceHash)throw Error('staged evidence changed');
  return {...result,journalBound,evidenceAuthenticated:true,requiresCaptureAudit:attestation.requiresCaptureAudit};
 }finally{unlinkSync(staged.path)}
}
