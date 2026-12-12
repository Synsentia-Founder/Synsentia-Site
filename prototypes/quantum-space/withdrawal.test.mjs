import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openOfflineApi} from './offline-api.mjs';
const dir=mkdtempSync(join(tmpdir(),'qs-withdrawal-'));const path=join(dir,'test.db');
let t=1000,a,n=0;
const opts={store:{clock:()=>t,limit:5,topicLimit:5},auth:{clock:()=>t}};
const check=(name,fn)=>{fn();n++;console.log('PASS '+name)};
const call=(path,body,method='POST')=>a.public.handle({path,method,source:'synthetic',rawBody:JSON.stringify(body)});
const add=()=>{const r=call('/v1/contributions',{contribution:{topic:'one',segments:[{text:'synthetic'}],consent:true}});assert.equal(r.status,202);return r.body};
const withdraw=(r,token=r.withdrawalToken)=>call('/v1/withdrawals',{id:r.id,token});
try{
 a=openOfflineApi(path,{...opts,store:{...opts.store,initialize:true}});a.admin.topic('one','One');
 let x=add();
 check('withdrawal capability is random and not predictable',()=>{assert.match(x.withdrawalToken,/^[a-f0-9]{64}$/);const y=add();assert.notEqual(x.withdrawalToken,y.withdrawalToken);assert.equal(withdraw(y,x.withdrawalToken).status,404);assert.equal(withdraw(y).status,200)});
 check('wrong token has no effect',()=>assert.equal(withdraw(x,'0'.repeat(64)).status,404));
 check('withdrawal survives restart and cannot be repeated',()=>{a.close();a=openOfflineApi(path,opts);assert.equal(withdraw(x).status,200);assert.equal(withdraw(x).status,404);assert.throws(()=>a.steward.approve(x.id,'s','review'))});
 check('approved queued contribution can be withdrawn',()=>{x=add();a.steward.approve(x.id,'s','review');assert.equal(withdraw(x).status,200);assert.equal(a.worker.reserve(),null)});
 check('reserved contribution cannot publish after withdrawal',()=>{x=add();a.steward.approve(x.id,'s','review');const r=a.worker.reserve();assert.equal(withdraw(x).status,200);assert.throws(()=>a.worker.publishNative(r.id,r.lease))});
 check('published native contribution can be retracted',()=>{x=add();a.steward.approve(x.id,'s','review');const r=a.worker.reserve();a.worker.publishNative(r.id,r.lease);const item=call('/v1/topics/one/contributions',{},'GET').body.items[0];assert.equal(item.id,x.id);assert(!('withdrawalToken' in item));assert(!('withdrawal_hash' in item));assert.equal(withdraw(x).status,200);assert.equal(call('/v1/topics/one/contributions',{},'GET').body.items.length,0)});
 check('withdrawal response contains no credential',()=>{x=add();assert.deepEqual(withdraw(x).body,{ok:true})});
 console.log(n+' withdrawal checks passed');
}finally{if(a)a.close();rmSync(dir,{recursive:true,force:true})}
