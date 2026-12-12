import assert from 'node:assert/strict';
import {openParticipation} from './participation.mjs';
let t=1000,n=0;
const s=openParticipation(':memory:',{initialize:true,clock:()=>t,limit:10,topicLimit:10,guestSourceLimit:20});
const check=(name,fn)=>{fn();n++;console.log('PASS '+name)};
const req={topic:'one',segments:[{text:'original'}],consent:true};
const add=(r=req)=>s.guest.submit('source',r);
const publish=x=>{assert(x.ok);s.steward.approve(x.id,'steward','reviewed');const r=s.worker.reserve();assert.equal(r.id,x.id);s.worker.publishNative(r.id,r.lease)};
try{
 s.steward.topic('one','One');s.steward.topic('two','Two');
 const a=add();
 const correction={...req,segments:[{text:'corrected'}],correctionOf:a.id,correctionToken:a.withdrawalToken};
 check('pending original cannot receive author correction',()=>assert.equal(add(correction).code,'correction-unavailable'));
 publish(a);
 check('unproven author cannot assert correction',()=>assert.equal(add({...correction,correctionToken:'0'.repeat(64)}).code,'correction-unavailable'));
 check('cross-topic author correction rejected',()=>assert.equal(add({...correction,topic:'two'}).code,'correction-unavailable'));
 let b;
 check('authorized correction still requires moderation',()=>{b=add(correction);assert(b.ok);assert.equal(s.guest.read('one').length,1)});
 check('published correction preserves original and explicit lineage',()=>{publish(b);const items=s.guest.read('one');assert.equal(items.length,2);assert.equal(items.find(x=>x.id===a.id).body,'original');assert.equal(items.find(x=>x.id===b.id).correctionOf,a.id);assert(!('correctionToken' in items.find(x=>x.id===b.id)))});
 check('retracted parent no longer linked in public projection',()=>{assert(s.guest.withdraw(a.id,a.withdrawalToken));const items=s.guest.read('one');assert.equal(items.length,1);assert.equal(items[0].correctionOf,null);assert.equal(add(correction).code,'correction-unavailable')});
 const c=s.trustedIdentity.submit('source',req,'agent');publish(c);
 check('authenticated parent requires same principal',()=>{const r={...req,correctionOf:c.id,correctionToken:c.withdrawalToken};assert.equal(add(r).code,'correction-unavailable');assert.equal(s.trustedIdentity.submit('source',r,'other').code,'correction-unavailable');const d=s.trustedIdentity.submit('source',{...req,correctionOf:c.id},'agent');assert(d.ok);publish(d);assert.equal(s.guest.read('one').find(x=>x.id===d.id).correctionOf,c.id)});
 console.log(n+' correction checks passed');
}finally{s.close()}
