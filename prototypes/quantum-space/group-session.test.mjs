import assert from 'node:assert/strict';
import {generateKeyPairSync,randomBytes,createHash,sign} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {openGroupSession,groupBinding} from './group-session.mjs';
const dir=mkdtempSync(join(tmpdir(),'qs-group-auth-')),path=join(dir,'db.sqlite');let t=1000000,n=0;
const journalOptions={stream:'synthetic-test',writerKey:generateKeyPairSync('ed25519').privateKey};
const open=()=>openGroupSession(path,{clock:()=>t,journalOptions,sessionOptions:{principalLimit:1000,maxLifetimeMs:10000}});
let a=open(),b=open();
const create=p=>{const k=generateKeyPairSync('ed25519'),token=randomBytes(32).toString('hex');const e=a.admin.enroll({principal:p,pem:k.publicKey.export({type:'spki',format:'pem'}),digest:createHash('sha256').update(token).digest('hex'),lifetimeMs:10000});assert(e.ok);return {...e,token,key:k.privateKey}};
const request=(api,e,op,args)=>{const c=api.public.challenge({id:e.id,token:e.token,binding:groupBinding(op,args)});assert(c.ok);return {id:e.id,token:e.token,nonce:c.nonce,signature:sign(null,Buffer.from(c.message),e.key).toString('base64'),op,args}};
const call=(api,e,op,args)=>api.public.execute(request(api,e,op,args));
const check=(name,fn)=>{fn();n++;console.log('PASS '+name)};
try{
 const alice=create('alice'),bob=create('bob'),eve=create('eve');
 const r=call(a,alice,'create',['Room']).room,s=call(b,eve,'create',['Other']).room;
 check('signed invitation and acceptance',()=>{const i=call(a,alice,'invite',[r,'bob']).invitation;assert(call(b,bob,'accept',[i]).ok)});
 check('signed post replay denied',()=>{const q=request(a,alice,'post',[r,'hello',true]);assert(a.public.execute(q).ok);assert(!a.public.execute(q).ok)});
 check('signed read authorized only in member room',()=>{assert.equal(call(b,bob,'read',[r,null,50]).items[0].body,'hello');assert(!call(b,bob,'read',[s,null,50]).ok)});
 check('room substitution invalidates proof',()=>{const q=request(a,alice,'post',[r,'x',true]);q.args[0]=s;assert(!a.public.execute(q).ok)});
 check('operation substitution invalidates proof',()=>{const q=request(a,alice,'rooms',[]);q.op='invitations';assert(!a.public.execute(q).ok)});
 check('signature from other participant denied',()=>{const q=request(a,alice,'post',[r,'x',true]);q.signature=sign(null,Buffer.from('unrelated'),eve.key).toString('base64');assert(!a.public.execute(q).ok)});
 check('bearer alone insufficient',()=>{const q=request(a,alice,'rooms',[]);delete q.signature;assert(!a.public.execute(q).ok)});
 check('membership removed after challenge across connections',()=>{const q=request(b,bob,'read',[r,null,50]);assert(call(a,alice,'remove',[r,'bob']).ok);assert(!b.public.execute(q).ok)});
 check('session revoked after challenge across connections',()=>{const q=request(b,bob,'rooms',[]);assert(a.admin.revoke(bob.id));assert(!b.public.execute(q).ok)});
 check('restart invalidates outstanding nonce',()=>{const q=request(a,alice,'rooms',[]);a.close();a=open();assert(!a.public.execute(q).ok);assert.deepEqual(call(a,alice,'rooms',[]).map(v=>v.id),[r])});
 check('expiry at execution denied',()=>{const q=request(a,alice,'rooms',[]);t+=10000;assert(!a.public.execute(q).ok)});
 check('journal persists across connections and restart; no private text',()=>{const events=a.admin.journalEvents();assert.deepEqual(events,b.admin.journalEvents());assert.deepEqual(events.filter(e=>e.kind!=='session').map(e=>e.kind),['membership','membership','invitation','membership','policy','membership']);assert(events.some(e=>e.kind==='session'));assert(!JSON.stringify(events).includes('hello'));assert.throws(()=>openGroupSession(path,{clock:()=>t}),/journal configuration required/)});
 console.log(n+' signed group checks passed');
}finally{a.close();b.close();rmSync(dir,{recursive:true,force:true})}
