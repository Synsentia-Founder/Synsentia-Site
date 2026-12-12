import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {openSessionApi} from './session-api.mjs';import {directSource,acquirePilotLock,createHeaderDispatcher} from './session-https.mjs';import {newSessionClient,sessionClientDrill} from './session-client.mjs';
const dir=mkdtempSync(join(tmpdir(),'qs-header-')),t=120000;let api,release,n=0;
const check=async(name,fn)=>{await fn();n++;console.log('PASS '+name)};
try{
 await check('direct TLS peer only',()=>{assert.equal(directSource({encrypted:true,remoteAddress:'::ffff:127.0.0.1'},{}),'127.0.0.1');assert.equal(directSource({encrypted:false,remoteAddress:'127.0.0.1'},{}),null);assert.equal(directSource({encrypted:true,remoteAddress:'127.0.0.1'},{'x-forwarded-for':'192.0.2.1'}),null)});
 await check('second local pilot lock denied',()=>{const p=join(dir,'pilot.lock');release=acquirePilotLock(p);assert.throws(()=>acquirePilotLock(p));release();release=null});
 api=openSessionApi(join(dir,'db.sqlite'),{store:{initialize:true,clock:()=>t}});api.admin.topic('synthetic','Synthetic');const client=newSessionClient(),e=api.admin.enroll({...client.registration,principal:'fixture',audience:'synsentia-session',scope:'contribute',lifetimeMs:60000}),handle=createHeaderDispatcher(api);
 const fetcher=async(url,opts)=>{const r=handle({method:opts.method,path:new URL(url).pathname,authorization:opts.headers.authorization,rawBody:opts.body,source:'127.0.0.1'});return {status:r.status,json:async()=>r.body}};
 await check('HTTP origin rejected before credential transmission',async()=>assert.rejects(()=>sessionClientDrill('http://example.test',client,e,{fetcher,clock:()=>t})));
 await check('body credential rejected',()=>assert.equal(handle({method:'POST',path:'/v1/session/challenge',source:'127.0.0.1',rawBody:JSON.stringify({id:e.id,token:client.token,binding:'a'.repeat(64)})}).status,401));
 await check('header client contract simulated end-to-end',async()=>assert((await sessionClientDrill('https://example.test',client,e,{fetcher,clock:()=>t})).ok));
 await check('operator methods not exposed',()=>assert.equal(handle({method:'POST',path:'/v1/session/enroll',source:'127.0.0.1',rawBody:'{}'}).status,404));
 console.log(n+' TLS contract checks passed (dispatcher simulation, not actual TLS handshake)');
}finally{release?.();api?.close();rmSync(dir,{recursive:true,force:true})}
