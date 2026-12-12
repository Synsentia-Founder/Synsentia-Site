import assert from 'node:assert/strict';
import {generateKeyPairSync,randomBytes,createHash,sign} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {openSessionApi} from './session-api.mjs';import {contributionBinding} from './offline-api.mjs';
const dir=mkdtempSync(join(tmpdir(),'qs-session-api-')),path=join(dir,'db.sqlite');let t=100000000,api,n=0;
const open=initialize=>openSessionApi(path,{store:{initialize,clock:()=>t,guestSourceLimit:1,sessionOptions:{maxLifetimeMs:1000,maxActive:2,maxDaily:8}},rate:{sourceLimit:100},withdrawalRate:{sourceLimit:100}});
const create=()=>{const k=generateKeyPairSync('ed25519'),token=randomBytes(32).toString('hex');const e=api.admin.enroll({principal:'reviewed',pem:k.publicKey.export({type:'spki',format:'pem'}),digest:createHash('sha256').update(token).digest('hex'),audience:'synsentia-session',scope:'contribute',lifetimeMs:1000});assert(e.ok);return {...e,token,key:k.privateKey}};
const contribution={topic:'t',segments:[{text:'synthetic example'}],consent:true};
const challenge=e=>api.public.challenge({id:e.id,token:e.token,binding:contributionBinding(contribution),source:'synthetic'});
const request=(e,c)=>({id:e.id,token:e.token,nonce:c.nonce,signature:sign(null,Buffer.from(c.message),e.key).toString('base64'),contribution,source:'synthetic'});
const check=(name,fn)=>{fn();n++;console.log('PASS '+name)};
try{
 api=open(true);api.admin.topic('t','Topic');let a=create(),b=create(),r;
 check('challenge capped by enrollment expiry',()=>assert.equal(challenge(a).expires,a.expires));
 check('signed contribution admitted',()=>{const req=request(a,challenge(a));r=api.public.submit(req);assert(r.ok);assert.equal(api.public.submit(req).ok,false)});
 check('rotation retains participant quota',()=>assert.equal(api.public.submit(request(b,challenge(b))).code,'source-full'));
 check('revocation after challenge denies submission',()=>{const req=request(b,challenge(b));assert(api.admin.revoke(b.id));assert.equal(api.public.submit(req).ok,false)});
 check('expiry after challenge denies submission',()=>{const req=request(a,challenge(a));t+=1000;assert.equal(api.public.submit(req).ok,false)});
 check('withdrawal remains available after expiry',()=>assert(api.public.withdraw(r.id,r.withdrawalToken,'synthetic')));
 let c=create();
 check('tampered payload rejected',()=>{const req=request(c,challenge(c));req.contribution={...contribution,name:'Changed'};assert.equal(api.public.submit(req).ok,false)});
 check('wrong token rejected',()=>{const req=request(c,challenge(c));req.token=randomBytes(32).toString('hex');assert.equal(api.public.submit(req).ok,false)});
 check('restart invalidates outstanding challenges but retains enrollment',()=>{const req=request(c,challenge(c));api.close();api=open(false);assert.equal(api.public.submit(req).ok,false);assert(challenge(c).ok)});
 check('new signed admission after withdrawal',()=>assert(api.public.submit(request(c,challenge(c))).ok));
 console.log(n+' session API checks passed');
}finally{api?.close();rmSync(dir,{recursive:true,force:true})}
