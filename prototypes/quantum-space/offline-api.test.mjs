import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {openOfflineApi,contributionBinding} from './offline-api.mjs';
const a=openOfflineApi(':memory:',{store:{initialize:true,clock:()=>1000},auth:{clock:()=>1000}});
const req={topic:'one',segments:[{text:'🍄'}],consent:true};
const call=(path,body,method='POST')=>a.public.handle({method,path,source:'synthetic',rawBody:JSON.stringify(body)});
let n=0;const check=(name,fn)=>{fn();n++;console.log('PASS '+name)};
try{
 a.admin.topic('one','One');
 const kp=generateKeyPairSync('ed25519');
 const kid=a.admin.enroll('agent',kp.publicKey.export({type:'spki',format:'pem'})).kid;
 check('anonymous submission accepted',()=>assert.equal(call('/v1/contributions',{contribution:req}).status,202));
 check('no moderator routes exposed',()=>assert.equal(call('/v1/approve',{}).status,404));
 check('public surface has no admin methods',()=>assert.deepEqual(Object.keys(a.public),['handle']));
 check('oversized raw request rejected',()=>assert.equal(a.public.handle({method:'POST',path:'/v1/contributions',source:'a',rawBody:'x'.repeat(32769)}).status,413));
 check('malformed JSON rejected',()=>assert.equal(a.public.handle({method:'POST',path:'/v1/contributions',source:'a',rawBody:'{'}).status,400));
 check('caller cannot assert identity',()=>assert.equal(call('/v1/contributions',{contribution:req,role:'steward'}).status,400));
 let c,proof;
 check('public challenge issued',()=>{const r=call('/v1/challenge',{kid,binding:contributionBinding(req)});assert.equal(r.status,200);c=r.body;proof={id:c.id,signature:sign(null,Buffer.from(c.message),kp.privateKey).toString('base64')}});
 check('proof accepted only once',()=>{const r=call('/v1/contributions',{contribution:req,proof});assert.equal(r.status,202);assert.equal(r.body.authentication,'public-key');assert.equal(r.body.attribution,'enrolled key verified');assert.equal(call('/v1/contributions',{contribution:req,proof}).status,401)});
 check('invalid proof never falls back to guest',()=>assert.equal(call('/v1/contributions',{contribution:req,proof:{id:'bad',signature:'bad'}}).status,401));
 check('pending content not public',()=>{const r=call('/v1/topics/one/contributions',{},'GET');assert.equal(r.status,200);assert.deepEqual(r.body.items,[])});
 check('unknown route rejected',()=>assert.equal(call('/v1/topics/../contributions',{},'GET').status,404));
 check('unsafe link refused',()=>assert.equal(call('/v1/contributions',{contribution:{...req,segments:[{text:'x',link:'javascript:alert(1)'}]}}).status,400));
 check('changed contribution cannot reuse valid proof',()=>{const c=call('/v1/challenge',{kid,binding:contributionBinding(req)}).body;const proof={id:c.id,signature:sign(null,Buffer.from(c.message),kp.privateKey).toString('base64')};assert.equal(call('/v1/contributions',{contribution:{...req,name:'changed'},proof}).status,401);assert.equal(call('/v1/contributions',{contribution:req,proof}).status,401)});
 check('authenticated principal persists separately from display name',()=>{const c=call('/v1/challenge',{kid,binding:contributionBinding(req)}).body;const proof={id:c.id,signature:sign(null,Buffer.from(c.message),kp.privateKey).toString('base64')};const r=call('/v1/contributions',{contribution:req,proof});a.steward.approve(r.body.id,'steward','reviewed');const lease=a.worker.reserve();a.worker.publishNative(lease.id,lease.lease);const item=call('/v1/topics/one/contributions',{},'GET').body.items[0];assert.equal(item.principal,'agent');assert.equal(item.name,'Guest');assert.equal(item.attribution,'enrolled key verified')});
 console.log(n+' offline API checks passed');
}finally{a.close()}
