import assert from 'node:assert/strict';
import {runFixedGroupDemo} from './group-fixed-demo.mjs';
import {createSyntheticServer} from './render-synthetic-api.mjs';
let n=0;const check=async(name,fn)=>{await fn();n++;console.log('PASS '+name)};
await check('fixed isolated scenario succeeds twice',()=>{for(let i=0;i<2;i++){const r=runFixedGroupDemo();assert.equal(r.mode,'fixed-synthetic-only');assert(r.ok);assert.equal(Object.keys(r.checks).length,7);assert(Object.values(r.checks).every(Boolean))}});
const server=createSyntheticServer({public:{handle(){throw Error('demo must not access existing API')}}});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
const url='http://127.0.0.1:'+server.address().port;
try{
 await check('hosted route returns only fixed scenario results',async()=>{const r=await fetch(url+'/rehearsal/group-demo');assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');assert((await r.json()).ok)});
 await check('POST and credential input rejected',async()=>{assert.equal((await fetch(url+'/rehearsal/group-demo',{method:'POST',body:'private input'})).status,400);assert.equal((await fetch(url+'/rehearsal/group-demo',{headers:{authorization:'Bearer synthetic'}})).status,400)});
 await check('query parameters not accepted',async()=>assert.equal((await fetch(url+'/rehearsal/group-demo?message=example')).status,404));
 await check('bounded demo requests',async()=>{for(let i=0;i<5;i++)assert.equal((await fetch(url+'/rehearsal/group-demo')).status,200);assert.equal((await fetch(url+'/rehearsal/group-demo')).status,429)});
}finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
console.log(n+' fixed demo checks passed');
