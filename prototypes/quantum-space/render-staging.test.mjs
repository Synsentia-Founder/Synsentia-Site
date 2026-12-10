import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createStagingProbe} from './render-staging.mjs';
const dir=mkdtempSync(join(tmpdir(),'qs-render-'));let p,n=0;
const check=async(name,fn)=>{await fn();n++;console.log('PASS '+name)};
try{
 p=createStagingProbe(dir);const first=p.inspect();p.close();p=createStagingProbe(dir);
 await check('persistent marker survives reopening',()=>assert.equal(p.inspect().marker,first.marker));
 await check('startup counter persists',()=>assert.equal(p.inspect().starts,first.starts+1));
 await new Promise(r=>p.server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+p.server.address().port;
 await check('health endpoint responds',async()=>{const r=await fetch(url+'/healthz');assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true,mode:'staging-health-only'})});
 await check('diagnostic contains only synthetic marker and count',async()=>{const r=await fetch(url+'/staging-persistence');assert.equal(r.status,200);assert.deepEqual(await r.json(),{mode:'staging-health-only',syntheticMarker:first.marker,startupCount:first.starts+1});assert.equal(r.headers.get('cache-control'),'no-store')});
 await check('diagnostic write unavailable',async()=>assert.equal((await fetch(url+'/staging-persistence',{method:'POST'})).status,404));
 await check('contribution route unavailable',async()=>assert.equal((await fetch(url+'/v1/contributions',{method:'POST',body:'{}'})).status,404));
 await check('admin route unavailable',async()=>assert.equal((await fetch(url+'/v1/admin')).status,404));
 await check('health write unavailable',async()=>assert.equal((await fetch(url+'/healthz',{method:'POST'})).status,404));
 console.log(n+' Render staging checks passed');
}finally{if(p?.server.listening)await new Promise(r=>{p.server.close(r);p.server.closeAllConnections()});p?.close();rmSync(dir,{recursive:true,force:true})}
