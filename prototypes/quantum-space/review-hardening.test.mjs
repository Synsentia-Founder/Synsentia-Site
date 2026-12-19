import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {createAuth} from './auth-contract.mjs';
import {openStore} from './durable-store.mjs';
let t=1000,n=0;
const check=(name,fn)=>{fn();n++;console.log('PASS '+name)};
const a=createAuth({clock:()=>t,ttlMs:10,maxPerPrincipal:2,maxPerSource:2});
const enroll=principal=>a.admin.enroll(principal,generateKeyPairSync('ed25519').publicKey.export({type:'spki',format:'pem'})).kid;
const k=enroll('one'),k2=enroll('one'),k3=enroll('two');
check('principal cap spans keys and sources',()=>{assert(a.public.challenge(k,null,'a').ok);assert(a.public.challenge(k2,null,'b').ok);assert.equal(a.public.challenge(k,null,'c').code,'principal-capacity')});
check('other principal still gets challenge',()=>assert(a.public.challenge(k3,null,'a').ok));
check('source cap spans principals',()=>assert.equal(a.public.challenge(k3,null,'a').code,'source-capacity'));
check('expired challenge frees capacity',()=>{t+=10;assert(a.public.challenge(k,null,'a').ok)});
const s=openStore(':memory:',{initialize:true,clock:()=>t,pendingTtlMs:100,guestCapacity:2,guestSourceLimit:2});
try{
 s.topic('one','One');
 const add=id=>s.admit({id,topicId:'one',source:'a',body:'synthetic',consent:true});
 check('pending cap enforced',()=>{add('a');add('b');assert.throws(()=>add('c'),/source-full/)});
 check('reject never enters publication queue',()=>{s.reject('a','steward','synthetic');assert.equal(s.reserve(),null);add('c');assert.throws(()=>s.approve('a','steward','test'))});
 check('expired pending cannot be approved',()=>{t+=100;assert.throws(()=>s.approve('b','steward','test'));assert.equal(s.reserve(),null)});
 check('expiry restores guest capacity',()=>{add('d');add('e');assert.throws(()=>add('f'),/source-full/)});
 console.log(n+' review-hardening checks passed');
}finally{s.close()}
