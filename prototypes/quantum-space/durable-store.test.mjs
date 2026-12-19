import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openStore} from './durable-store.mjs';
const dir=mkdtempSync(join(tmpdir(),'qs-offline-'));const path=join(dir,'test.db');
let t=1000,n=0,s;const opts={clock:()=>t,limit:1,leaseMs:10};
const check=(label,fn)=>{fn();n++;console.log('PASS '+label)};
try{
 s=openStore(path,{...opts,initialize:true});s.topic('1','Synthetic topic');
 const add=id=>s.admit({id,topicId:'1',source:'synthetic',body:'🍄 test',consent:true});
 check('pending not public',()=>{add('a');assert.equal(s.publicRead().length,0)});
 check('approval rollback atomic',()=>{assert.throws(()=>s.approve('a','steward','test',{failAfterDecision:true}));assert.equal(s.inspect().length,0);s.approve('a','steward','test');assert.equal(s.publicRead().length,0)});
 let r=s.reserve();
 check('restart preserves reservation and cooldown',()=>{s.close();s=openStore(path,opts);assert.equal(s.inspect()[0].state,'reserved');assert.equal(s.reserve(),null)});
 check('publication failure rolls back receipt and visibility',()=>{assert.throws(()=>s.publishNative('a',r.lease,{failBeforeCommit:true}));assert.equal(s.publicRead().length,0);assert.equal(s.inspect()[0].state,'reserved')});
 check('native receipt and visibility atomic',()=>{s.publishNative('a',r.lease);assert.equal(s.publicRead().length,1);assert(!('source_bucket' in s.publicRead()[0]));assert.throws(()=>s.publishNative('a',r.lease))});
 check('published state survives restart',()=>{s.close();s=openStore(path,opts);assert.equal(s.publicRead()[0].id,'a')});
 check('rolling budget survives restart',()=>{add('b');s.approve('b','steward','test');assert.equal(s.reserve(),null)});
 check('expired reservation becomes uncertain',()=>{t+=300000;r=s.reserve();assert.equal(r.id,'b');t+=10;assert.equal(s.reserve(),null);assert.equal(s.inspect().find(x=>x.submission_id==='b').state,'uncertain');assert.throws(()=>s.publishNative('b',r.lease))});
 check('uncertain reservation not blindly retried',()=>{t+=300000;assert.equal(s.reserve(),null)});
 check('retraction removes public projection',()=>{s.retract('a','steward','test');assert.equal(s.publicRead().length,0)});
 check('queued retraction cancels work',()=>{add('c');s.approve('c','steward','test');s.retract('c','steward','test');assert.equal(s.reserve(),null)});
 check('persisted clock regression rejected',()=>{const old=t;t--;assert.throws(()=>s.reserve());t=old});
 console.log(n+' durable checks passed');
}finally{if(s)s.close();rmSync(dir,{recursive:true,force:true})}
