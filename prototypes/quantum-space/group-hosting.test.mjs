import assert from 'node:assert/strict';import {createSyntheticServer} from './render-synthetic-api.mjs';
const api={public:{handle(){throw Error('static rehearsal must not invoke API')}}};
const server=createSyntheticServer(api);let n=0;
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
const root='http://127.0.0.1:'+server.address().port;
const check=async(name,fn)=>{await fn();n++;console.log('PASS '+name)};
try{
 await check('canonical group route',async()=>{const r=await fetch(root+'/rehearsal/groups',{redirect:'manual'});assert.equal(r.status,308);assert.equal(r.headers.get('location'),'/rehearsal/groups/')});
 await check('fictional interface and network-denying policy',async()=>{const r=await fetch(root+'/rehearsal/groups/');assert.equal(r.status,200);assert.match(r.headers.get('content-security-policy'),/connect-src 'none'/);assert.match(r.headers.get('content-security-policy'),/form-action 'none'/);assert.match(await r.text(),/Fictional local rehearsal only/)});
 await check('script and stylesheet available',async()=>{for(const name of ['group-browser.mjs','browser-rehearsal.css'])assert.equal((await fetch(root+'/rehearsal/groups/'+name)).status,200)});
 await check('POST forbidden',async()=>assert.equal((await fetch(root+'/rehearsal/groups/',{method:'POST'})).status,405));
 await check('no private group API exposed',async()=>assert.equal((await fetch(root+'/rehearsal/groups/messages')).status,404));
 console.log(n+' group hosting checks passed');
}finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
