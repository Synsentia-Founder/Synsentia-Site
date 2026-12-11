import assert from 'node:assert/strict';
import {createSyntheticServer} from './render-synthetic-api.mjs';
const server=createSyntheticServer({public:{handle(){return {status:401,body:{code:'staging-access-required'}}}}});
let n=0;const check=async(name,fn)=>{await fn();n++;console.log('PASS '+name)};
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 await check('slashless rehearsal redirects locally',async()=>{const r=await fetch(url+'/rehearsal',{redirect:'manual'});assert.equal(r.status,308);assert.equal(r.headers.get('location'),'/rehearsal/')});
 await check('rehearsal HTML served',async()=>{const r=await fetch(url+'/rehearsal/');assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/text\/html/);assert.match(await r.text(),/Synthetic interface rehearsal/)});
 await check('stylesheet served',async()=>{const r=await fetch(url+'/rehearsal/browser-rehearsal.css');assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/text\/css/)});
 await check('module served',async()=>{const r=await fetch(url+'/rehearsal/browser-rehearsal.mjs');assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/javascript/)});
 await check('browser network and form submission disabled',async()=>{const r=await fetch(url+'/rehearsal/');const c=r.headers.get('content-security-policy');assert.match(c,/connect-src 'none'/);assert.match(c,/form-action 'none'/)});
 await check('static writes denied',async()=>assert.equal((await fetch(url+'/rehearsal/',{method:'POST'})).status,405));
 await check('arbitrary files not served',async()=>assert.equal((await fetch(url+'/rehearsal/synthetic-operator.mjs')).status,404));
 await check('encoded traversal not served',async()=>assert.equal((await fetch(url+'/rehearsal/%2e%2e%2fsynthetic-operator.mjs')).status,404));
 await check('API access still gated',async()=>assert.equal((await fetch(url+'/v1/staging-info')).status,401));
 console.log(n+' rehearsal hosting checks passed');
}finally{await new Promise(r=>{server.close(r);server.closeAllConnections()})}
