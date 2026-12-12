import assert from 'node:assert/strict';import {request} from 'node:http';import {createDisposableProbe,MARKER} from './render-disposable-probe.mjs';
let t=1000,n=0;const host='pilot.example',server=createDisposableProbe({host,clock:()=>t});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const call=(path,{method='GET',headers={},body}={})=>new Promise((resolve,reject)=>{const req=request({hostname:'127.0.0.1',port:server.address().port,path,method,headers:{host,...headers},timeout:5000},res=>{let data='';res.on('data',b=>data+=b);res.on('end',()=>resolve({status:res.statusCode,body:JSON.parse(data)}));res.on('error',reject)});req.on('error',reject);req.on('timeout',()=>req.destroy(Error('timeout')));req.end(body)});
const check=async(name,fn)=>{await fn();n++;console.log('PASS '+name)};
try{
 await check('platform health independent of Host',async()=>assert.equal((await call('/healthz',{headers:{host:'internal'}})).status,200));
 await check('public GET transport marker',async()=>assert.equal((await call('/transport-probe')).body.marker,MARKER));
 await check('wrong host and origin denied',async()=>{assert.equal((await call('/transport-probe',{headers:{host:'wrong'}})).status,403);assert.equal((await call('/transport-probe',{headers:{origin:'https://example.org'}})).status,403)});
 const options={method:'POST',headers:{authorization:'Bearer '+MARKER,'content-type':'application/json'},body:JSON.stringify({marker:MARKER})};
 await check('nonsecret header and body received',async()=>assert.deepEqual((await call('/transport-probe',options)).body,{ok:true,mode:'disposable-transport-only',headerReceived:true,bodyReceived:true}));
 await check('arbitrary marker denied',async()=>assert.equal((await call('/transport-probe',{...options,body:'{}'})).status,400));
 await check('no session routes',async()=>assert.equal((await call('/v1/session/challenge',options)).status,404));
 await check('probe expiry leaves health only',async()=>{t+=1800000;assert.equal((await call('/transport-probe')).status,410);assert.equal((await call('/healthz')).body.expired,true)});
 console.log(n+' disposable probe checks passed');
}finally{await new Promise(resolve=>{server.close(resolve);server.closeAllConnections()})}
