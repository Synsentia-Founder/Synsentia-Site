import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openAttemptBudget} from './attempt-store.mjs';
import {openOfflineApi} from './offline-api.mjs';
const dir=mkdtempSync(join(tmpdir(),'qs-shared-')),path=join(dir,'test.sqlite');
let t=1000,n=0,a,b,api;
const check=(name,fn)=>{fn();n++;console.log('PASS '+name)};
const opts={clock:()=>t,sourceLimit:2,globalLimit:3};
try{
 a=openAttemptBudget(path,opts);b=openAttemptBudget(path,opts);
 check('connections share source quota',()=>{assert(a.allow('x'));assert(b.allow('x'));assert(!a.allow('x'))});
 check('connections share global quota',()=>{assert(b.allow('y'));assert(!a.allow('z'))});
 a.close();a=openAttemptBudget(path,opts);
 check('restart does not reset quota',()=>assert(!a.allow('z')));
 check('next window restores quota',()=>{t=60000;assert(b.allow('z'));assert(a.allow('z'))});
 check('rollback across connections fails closed',()=>{t=59000;assert(!a.allow('q'))});
 api=openOfflineApi(':memory:',{store:{initialize:true,limit:100,topicLimit:100,guestCapacity:100,guestSourceLimit:100,guestAdmissionLimit:100}});
 api.admin.topic('t','Topic');
 const get=(suffix='')=>api.public.handle({method:'GET',path:'/v1/topics/t/contributions'+suffix,source:'synthetic'});
 for(let i=0;i<51;i++){
 const r=api.public.handle({method:'POST',path:'/v1/contributions',source:'synthetic',rawBody:JSON.stringify({contribution:{topic:'t',segments:[{text:'entry '+i}],consent:true}})});
 assert.equal(r.status,202);api.steward.approve(r.body.id,'steward','synthetic');const lease=api.worker.reserve();api.worker.publishNative(lease.id,lease.lease);
 }
 let first;
 check('public first page bounded',()=>{first=get().body;assert.equal(first.items.length,50);assert.equal(first.nextCursor,first.items[49].id)});
 check('public next page no duplicate',()=>{const r=get('?after='+first.nextCursor);assert.equal(r.status,200);assert.equal(r.body.items.length,1);assert(!first.items.some(x=>x.id===r.body.items[0].id));assert.equal(r.body.nextCursor,null)});
 check('malformed cursor rejected',()=>assert.equal(get('?after=../').status,404));
 console.log(n+' shared budget and pagination checks passed');
}finally{api?.close();a?.close();b?.close();rmSync(dir,{recursive:true,force:true})}
