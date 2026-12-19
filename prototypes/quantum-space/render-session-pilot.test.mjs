import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {request} from 'node:http';
import {newSessionClient} from './session-client.mjs';import {parseHostedConfig,startHostedPilot} from './render-session-pilot.mjs';
const dir=mkdtempSync(join(tmpdir(),'qs-startup-')),client=newSessionClient(),now=Date.now();
const env={QS_MODE:'synthetic-session-pilot',QS_HOSTED_BOUNDARY_APPROVED:'yes',QS_PILOT_HOST:'test-pilot.onrender.com',QS_PILOT_EXPIRES_MS:String(now+30000),QS_PILOT_PUBLIC_KEY:client.registration.pem,QS_PILOT_BEARER_DIGEST:client.registration.digest,PORT:'10000'};
let pilot,n=0;const check=async(name,fn)=>{await fn();n++;console.log('PASS '+name)};
try{
 await check('explicit activation required',()=>assert.throws(()=>parseHostedConfig({...env,QS_HOSTED_BOUNDARY_APPROVED:'no'},now)));
 await check('deadline and hostname bounded',()=>{assert.throws(()=>parseHostedConfig({...env,QS_PILOT_EXPIRES_MS:String(now+1800001)},now));assert.throws(()=>parseHostedConfig({...env,QS_PILOT_HOST:'example.org'},now));assert.throws(()=>parseHostedConfig(env,now+30000))});
 await check('invalid digest rejected',()=>assert.throws(()=>parseHostedConfig({...env,QS_PILOT_BEARER_DIGEST:'raw-secret'},now)));
 const cfg={...parseHostedConfig(env,now),port:0};let receipt;
 pilot=await startHostedPilot(cfg,{lockRoot:dir,bind:'127.0.0.1',emit:r=>receipt=r});
 await check('nonsecret receipt bound to participant key',()=>{assert.equal(receipt.kid,client.kid);assert.equal(receipt.id,pilot.enrollment.id);assert.deepEqual(Object.keys(receipt).sort(),['expires','id','kid']);assert(receipt.expires<=cfg.deadline)});
 await check('duplicate startup denied',()=>assert.rejects(()=>startHostedPilot(cfg,{lockRoot:dir,bind:'127.0.0.1'})));
 await check('loopback startup health',async()=>{const status=await new Promise((resolve,reject)=>{const req=request(pilot.address+'/healthz',{headers:{host:cfg.host},timeout:5000},res=>{res.resume();res.on('end',()=>resolve(res.statusCode));res.on('error',reject)});req.on('error',reject);req.on('timeout',()=>req.destroy(Error('timeout')));req.end()});assert.equal(status,200)});
 await check('shutdown idempotent',async()=>{await pilot.close();await pilot.close()});
 console.log(n+' startup checks passed');
}finally{await pilot?.close();rmSync(dir,{recursive:true,force:true})}
