import assert from 'node:assert/strict';
import {generateKeyPairSync,randomBytes,createHash} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {openSessionApi} from './session-api.mjs';import {snapshot,stageSessionRecovery} from './backup-restore.mjs';
import {contributionBinding} from './offline-api.mjs';
const dir=mkdtempSync(join(tmpdir(),'qs-recovery-')),path=join(dir,'source.sqlite'),backup=join(dir,'backup.sqlite'),restored=join(dir,'recovered.sqlite');
let t=120000,api,n=0;
const open=(p,initialize=false)=>openSessionApi(p,{store:{initialize,clock:()=>t,sessionOptions:{principalLimit:2,maxActive:3}},rate:{sourceLimit:100}});
const enroll=()=>{const token=randomBytes(32).toString('hex'),key=generateKeyPairSync('ed25519');const e=api.admin.enroll({principal:'reviewed',pem:key.publicKey.export({type:'spki',format:'pem'}),digest:createHash('sha256').update(token).digest('hex'),audience:'synsentia-session',scope:'contribute',lifetimeMs:360000});assert(e.ok);return {...e,token}};
const challenge=(e,source)=>api.public.challenge({id:e.id,token:e.token,binding:contributionBinding({}),source});
const check=(name,fn)=>{fn();n++;console.log('PASS '+name)};
try{
 api=open(path,true);api.admin.topic('t','Topic');const a=enroll(),b=enroll();
 check('principal allowance shared across credentials and sources',()=>{assert(challenge(a,'a').ok);assert(challenge(b,'b').ok);assert.equal(challenge(a,'c').code,'principal-attempt-budget')});
 check('principal allowance survives restart',()=>{api.close();api=open(path);assert.equal(challenge(b,'d').code,'principal-attempt-budget')});
 t+=60000;
 check('new principal window',()=>assert(challenge(a,'a').ok));
 const receipt=snapshot(path,backup,{profile:'session'});
 assert(api.admin.revoke(a.id));
 check('older snapshot cannot restore revoked session in recovery candidate',()=>{const r=stageSessionRecovery(backup,restored,receipt.sha256,{clock:()=>t});assert.equal(r.revoked,2);assert.equal(r.readyForLive,false);assert.equal(r.requiresReconciliation,true)});
 api.close();api=open(restored);
 check('all recovered credentials denied',()=>{assert.equal(challenge(a,'a').ok,false);assert.equal(challenge(b,'b').ok,false)});
 check('fresh enrollment still uses recovered principal allowance',()=>{const c=enroll();assert(challenge(c,'c').ok);assert.equal(challenge(c,'d').code,'principal-attempt-budget')});
 check('recovery refuses overwrite',()=>assert.throws(()=>stageSessionRecovery(backup,restored,receipt.sha256,{clock:()=>t})));
 console.log(n+' recovery and principal rate checks passed');
}finally{api?.close();rmSync(dir,{recursive:true,force:true})}
