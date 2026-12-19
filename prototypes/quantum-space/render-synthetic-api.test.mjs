import assert from 'node:assert/strict';
import {generateKeyPairSync,randomBytes,sign} from 'node:crypto';
import {openSyntheticApi} from './synthetic-api.mjs';
import {createSyntheticServer} from './render-synthetic-api.mjs';
import {contributionBinding} from './offline-api.mjs';
const token=randomBytes(32).toString('hex'),pair=generateKeyPairSync('ed25519');
const api=openSyntheticApi({accessToken:token,publicKey:pair.publicKey.export({type:'spki',format:'pem'})});
const server=createSyntheticServer(api);let n=0;
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port;
 const call=async(path,body,headers={})=>fetch(url+path,{method:body===undefined?'GET':'POST',headers:{authorization:'Bearer '+token,...(body===undefined?{}:{'content-type':'application/json'}),...headers},body:body===undefined?undefined:JSON.stringify(body)});
 const check=async(name,fn)=>{await fn();n++;console.log('PASS '+name)};
 await check('health only returns mode',async()=>assert.deepEqual(await (await fetch(url+'/healthz')).json(),{ok:true,mode:'synthetic-api-only'}));
 await check('unauthorized access denied',async()=>assert.equal((await fetch(url+'/v1/staging-info')).status,401));
 await check('cross origin denied',async()=>assert.equal((await call('/v1/staging-info',undefined,{origin:'https://example.com'})).status,403));
 await check('wrong content type denied',async()=>assert.equal((await call('/v1/contributions',{}, {'content-type':'text/plain'})).status,415));
 await check('large request denied',async()=>assert.equal((await call('/v1/contributions',{text:'x'.repeat(32769)})).status,413));
 await check('admin denied',async()=>assert.equal((await call('/v1/admin',{})).status,404));
 const kid=(await (await call('/v1/staging-info')).json()).kid;
 const contribution={topic:'synthetic',segments:[{text:'Synthetic HTTPS transport rehearsal'}],consent:true};
 const c=await (await call('/v1/challenge',{kid,binding:contributionBinding(contribution)})).json();
 const proof={id:c.id,signature:sign(null,Buffer.from(c.message),pair.privateKey).toString('base64')};
 await check('signed HTTP submission accepted',async()=>assert.equal((await call('/v1/contributions',{contribution,proof})).status,202));
 await check('proof replay rejected',async()=>assert.equal((await call('/v1/contributions',{contribution,proof})).status,401));
 await check('pending text not publicly projected',async()=>assert.deepEqual((await (await call('/v1/topics/synthetic/contributions')).json()).items,[]));
 await check('global request budget enforced',async()=>{let denied=false;for(let i=0;i<61;i++){const r=await call('/v1/staging-info');await r.text();if(r.status===429){denied=true;break}}assert(denied)});
 console.log(n+' hosted synthetic transport checks passed');
}finally{await new Promise(r=>{server.close(r);server.closeAllConnections()});api.close()}
