// Actual local TLS sockets. Ephemeral test certificate, never a production key.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {request} from 'node:https';
import {checkServerIdentity} from 'node:tls';
import {createDirectTlsPilot} from './session-https.mjs';
import {newSessionClient,sessionClientDrill} from './session-client.mjs';
const dir=mkdtempSync(join(tmpdir(),'qs-tls-real-')),keyPath=join(dir,'key.pem'),certPath=join(dir,'cert.pem');
let pilot,n=0;
const check=async(name,fn)=>{await fn();n++;console.log('PASS '+name)};
try{
 const gen=spawnSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',keyPath,'-out',certPath,'-days','1','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1'],{stdio:'ignore',timeout:15000});
 if(gen.status!==0)throw Error('ephemeral test certificate generation failed');
 const cert=readFileSync(certPath),key=readFileSync(keyPath);
 pilot=createDirectTlsPilot({tls:{key,cert},hostHeader:'loopback-dynamic',lockPath:join(dir,'pilot.lock'),mode:'synthetic-direct-tls'});
 const client=newSessionClient(),e=pilot.operator.enroll({...client.registration,principal:'synthetic-tls-fixture',audience:'synsentia-session',scope:'contribute',lifetimeMs:120000});assert(e.ok);
 const port=await pilot.start(),origin='https://127.0.0.1:'+port;
 const call=(url,opts={},trusted=true)=>new Promise((resolve,reject)=>{
  const u=new URL(url);if(u.origin!==origin)throw Error('unexpected origin');
  const req=request(u,{method:opts.method??'GET',headers:opts.headers,ca:trusted?cert:undefined,rejectUnauthorized:true,checkServerIdentity:(_host,peer)=>checkServerIdentity(u.hostname,peer),timeout:5000},res=>{
   let text='';res.setEncoding('utf8');res.on('data',v=>text+=v);res.on('end',()=>resolve({status:res.statusCode,json:async()=>JSON.parse(text)}));res.on('error',reject);
  });req.on('error',reject);req.on('timeout',()=>req.destroy(Error('timeout')));req.end(opts.body);
 });
 await check('untrusted certificate rejected',async()=>assert.rejects(()=>call(origin+'/healthz',{},false)));
 await check('trusted TLS certificate and health endpoint',async()=>assert.deepEqual(await (await call(origin+'/healthz')).json(),{ok:true,mode:'synthetic-direct-tls'}));
 await check('forged proxy source refused over TLS',async()=>assert.equal((await call(origin+'/healthz',{headers:{'x-forwarded-for':'192.0.2.1'}})).status,403));
 await check('wrong host refused over TLS',async()=>assert.equal((await call(origin+'/healthz',{headers:{host:'example.invalid'}})).status,403));
 await check('actual encrypted independent client submission and withdrawal',async()=>assert((await sessionClientDrill(origin,client,e,{fetcher:call})).ok));
 await check('second process lock path refused',()=>assert.throws(()=>createDirectTlsPilot({tls:{key,cert},hostHeader:'loopback-dynamic',lockPath:join(dir,'pilot.lock'),mode:'synthetic-direct-tls'})));
 console.log(n+' actual local TLS checks passed');
}finally{await pilot?.close();rmSync(dir,{recursive:true,force:true})}
