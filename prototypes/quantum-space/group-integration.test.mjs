import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {generateKeyPairSync,createHash} from 'node:crypto';
import {openGroupMessagingRehearsal} from './group-messaging-rehearsal.mjs';
import {openGroupSession} from './group-session.mjs';
import {openChatGroups} from './chat-groups.mjs';
import {appendEvidence} from './group-evidence.mjs';
import {preserveWitnessReceipt,readWitnessReceipt} from './group-witness.mjs';
const dir=mkdtempSync(join(tmpdir(),'qs-next-'));let n=0;
const check=(name,fn)=>{fn();n++;console.log('PASS '+name)};
try{
 const fencePath=join(dir,'fence'),old=openGroupSession(fencePath,{clock:()=>100000}),journalOptions={stream:'fence-test',writerKey:generateKeyPairSync('ed25519').privateKey};
 const upgraded=openGroupSession(fencePath,{clock:()=>100000,journalOptions});
 try{check('preexisting unjournaled connection fenced before registry writes',()=>{assert.throws(()=>old.admin.revoke('0'.repeat(64)),/journal configuration required/);assert.throws(()=>old.admin.expireContent(),/journal configuration required/);assert.equal(upgraded.admin.journalEvents().length,0)})}finally{old.close();upgraded.close()}
 const a=openGroupMessagingRehearsal(join(dir,'synthetic'),{clock:()=>100000});
 try{
 const alice='fictional-alice',bob='fictional-bob',eve='fictional-eve',r=a.act(alice,'create',['Example']).room;
 check('signed invitation and acceptance',()=>assert(a.act(bob,'accept',[a.act(alice,'invite',[r,bob]).invitation]).ok));
 check('signed message delivery to member only',()=>{assert(a.act(alice,'post',[r,'Synthetic greeting',true]).ok);assert.equal(a.act(bob,'read',[r,null,10]).items[0].body,'Synthetic greeting');assert(!a.act(eve,'read',[r,null,10]).ok)});
 check('departure revokes reads',()=>{assert(a.act(bob,'leave',[r]).ok);assert(!a.act(bob,'read',[r,null,10]).ok)});
 }finally{a.close()}
 const g=openChatGroups(join(dir,'appeals'),{clock:()=>100000});
 try{
 const r=g.create('owner','Example').room;g.accept('author',g.invite('owner',r,'author').invitation);
 const m=g.post('author',r,'Synthetic text',true).id;assert(g.moderate('owner',r,m,'example').ok);assert(g.appeal('author',r,m,'review please').ok);
 check('conflicted adjudicators denied',()=>{assert(!g.decideAppeal('owner',m,'upheld').ok);assert(!g.decideAppeal('author',m,'upheld').ok)});
 check('decision visible only to author and no restored body',()=>{assert(g.decideAppeal('reviewer',m,'reconsider').ok);assert.equal(g.ownAppeals('author')[0].outcome,'reconsider');assert.equal(g.ownAppeals('owner').length,0);assert.equal(g.read('author',r,null,10).items[0].state,'moderated');assert(!g.decideAppeal('reviewer',m,'upheld').ok)});
 }finally{g.close()}
 const writer=generateKeyPairSync('ed25519'),witness=generateKeyPairSync('ed25519'),hash=x=>createHash('sha256').update(x).digest('hex');
 const events=[appendEvidence([],{stream:'synthetic',kind:'withdrawal',commitment:hash('example'),at:1},writer.privateKey)];
 const anchors={events,stream:'synthetic',writerKey:writer.publicKey,witnessKey:witness.publicKey,expectedCount:1,expectedHead:events[0].hash,requiredCutoff:2,referenceHash:hash('reference')};
 const path=join(dir,'receipt');
 check('exclusive witness receipt and independent readback',()=>{preserveWitnessReceipt(path,anchors,witness.privateKey);assert(readWitnessReceipt(path,anchors).verified);assert.throws(()=>preserveWitnessReceipt(path,anchors,witness.privateKey));assert.throws(()=>readWitnessReceipt(path,{...anchors,requiredCutoff:3}))});
 console.log(n+' integrated checks passed');
}finally{rmSync(dir,{recursive:true,force:true})}
