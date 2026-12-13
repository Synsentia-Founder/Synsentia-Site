import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createChatGroupStore} from './chat-groups.mjs';
import {openGroupSession} from './group-session.mjs';
import {snapshot,stageSessionRecovery,inspectSnapshot} from './backup-restore.mjs';
import {reconcileGroupRecovery} from './group-reconcile.mjs';
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
const dir=mkdtempSync(join(tmpdir(),'qs-reconcile-')),src=join(dir,'src'),snap=join(dir,'snap'),ref=join(dir,'ref'),dst=join(dir,'dst');let t=100000000,n=0;
const check=(name,fn)=>{fn();n++;console.log('PASS '+name)};
try{
 openGroupSession(src,{clock:()=>t}).close();const db=new DatabaseSync(src),g=createChatGroupStore(db,{clock:()=>t});
 const r=g.create('alice','Room').room,s=g.create('alice','Second').room;
 assert(g.accept('bob',g.invite('alice',r,'bob').invitation).ok);
 const m=g.post('alice',s,'withdraw later',true).id;
 const keep=g.post('alice',s,'keep',true).id;
 const i=g.invite('alice',s,'eve').invitation;
 const old=snapshot(src,snap,{profile:'group'});
 t+=1000;assert(g.remove('alice',r,'bob').ok);assert(g.withdraw('alice',s,m).ok);db.close();
 const current=snapshot(src,ref,{profile:'group'});
 const staged=stageSessionRecovery(snap,dst,old.sha256,{clock:()=>t,profile:'group'});
 const opts={expectedCandidateHash:staged.recovered.sha256,expectedReferenceHash:current.sha256};
 check('incorrect evidence hash rejected',()=>assert.throws(()=>reconcileGroupRecovery(dst,ref,{...opts,expectedReferenceHash:'0'.repeat(64)})));
 check('same file rejected',()=>assert.throws(()=>reconcileGroupRecovery(dst,dst,opts)));
 check('reconciliation suppresses withdrawn content and changed memberships',()=>{const x=reconcileGroupRecovery(dst,ref,opts);assert.equal(x.affectedRooms,1);assert.equal(x.suppressedMessages,1);assert.equal(x.readyForLive,false)});
 const recovered=new DatabaseSync(dst,{readOnly:true});
 try{
 check('changed membership room closed',()=>{assert(recovered.prepare('SELECT room FROM chat_closed WHERE room=?').get(r));assert.equal(recovered.prepare('SELECT count(*) n FROM chat_members WHERE room=?').get(r).n,0)});
 check('unchanged content retained, withdrawn text empty',()=>{assert.equal(recovered.prepare('SELECT body FROM chat_messages WHERE id=?').get(m).body,'');assert.equal(recovered.prepare('SELECT body FROM chat_messages WHERE id=?').get(keep).body,'keep')});
 check('old invitations cancelled',()=>assert(!recovered.prepare('SELECT id FROM chat_invites WHERE id=?').get(i)));
 }finally{recovered.close()}
 check('quarantine still blocks startup',()=>assert.throws(()=>openGroupSession(dst),/quarantined/));
 check('reconciled snapshot integrity',()=>assert(inspectSnapshot(dst,{profile:'group'}).sha256));
 console.log(n+' reconciliation checks passed');
}finally{rmSync(dir,{recursive:true,force:true})}
