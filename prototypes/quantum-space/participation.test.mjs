import assert from 'node:assert/strict';
import {openParticipation} from './participation.mjs';
const s=openParticipation(':memory:',{initialize:true,clock:()=>1000});
let n=0;const check=(name,fn)=>{fn();n++;console.log('PASS '+name)};
const req={topic:'forum-1',segments:[{text:'🍄',bold:true},{text:'source',link:'https://example.org/'}],consent:true};
try{
 s.steward.topic('forum-1','Forum');s.steward.topic('lab-1','Concept Lab');
 check('guest cannot select privileges',()=>assert.equal(s.guest.submit('a',{...req,cohort:'established'}).code,'unexpected-field'));
 check('guest cannot access steward or worker operations',()=>{assert(!('approve'in s.guest));assert(!('reserve'in s.guest))});
 check('unsafe link rejected before storage',()=>assert(!s.guest.submit('a',{...req,segments:[{text:'bad',link:'javascript:alert(1)'}]}).ok));
 check('consent required',()=>assert.equal(s.guest.submit('a',{...req,consent:false}).code,'consent-required'));
 check('unknown topic rejected',()=>assert.equal(s.guest.submit('a',{...req,topic:'missing'}).code,'unknown-topic'));
 let a;
 check('valid guest contribution pending',()=>{a=s.guest.submit('a',req);assert(a.ok);assert.equal(s.guest.read('forum-1').length,0)});
 check('approval alone not publication',()=>{s.steward.approve(a.id,'synthetic-steward','reviewed');assert.equal(s.guest.read('forum-1').length,0)});
 check('native publication preserves formatting and warning',()=>{const r=s.worker.reserve();s.worker.publishNative(r.id,r.lease);const x=s.guest.read('forum-1')[0];assert.equal(x.body,'🍄source');assert(x.segments[0].bold);assert(x.segments[1].link.confirmationRequired);assert(!('source_bucket'in x))});
 check('topic isolation',()=>assert.equal(s.guest.read('lab-1').length,0));
 check('retraction hides contribution',()=>{s.steward.retract(a.id,'synthetic-steward','test');assert.equal(s.guest.read('forum-1').length,0)});
 console.log(n+' integration checks passed');
}finally{s.close()}
