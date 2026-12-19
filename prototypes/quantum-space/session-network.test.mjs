import assert from 'node:assert/strict';
import {generateKeyPairSync,randomBytes,createHash,sign} from 'node:crypto';
import {createSyntheticSessionNetwork} from './session-network.mjs';
import {contributionBinding} from './offline-api.mjs';
let t=120000,n=0;
const net=createSyntheticSessionNetwork({clock:()=>t,rate:{sourceLimit:20}});
const token=randomBytes(32).toString('hex'),pair=generateKeyPairSync('ed25519');
const e=net.operator.enroll({principal:'synthetic-participant',pem:pair.publicKey.export({type:'spki',format:'pem'}),digest:createHash('sha256').update(token).digest('hex'),audience:'synsentia-session',scope:'contribute',lifetimeMs:60000});assert(e.ok);
const root=await net.start();
const post=(path,body,headers={})=>fetch(root+path,{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(body)});
const check=async(name,fn)=>{await fn();n++;console.log('PASS '+name)};
const contribution={topic:'synthetic',segments:[{text:'synthetic network example'}],consent:true};
const cbody={id:e.id,token,binding:contributionBinding(contribution)};
const challenge=async()=>{const r=await post('/v1/session/challenge',cbody);assert.equal(r.status,200);return r.json()};
const proof=c=>({id:e.id,token,nonce:c.nonce,signature:sign(null,Buffer.from(c.message),pair.privateKey).toString('base64'),contribution});
try{
 await check('no remote enrollment endpoint',async()=>assert.equal((await post('/v1/session/enroll',{})).status,404));
 await check('browser origin rejected',async()=>assert.equal((await post('/v1/session/challenge',cbody,{origin:'https://example.org'})).status,403));
 await check('source injection rejected',async()=>assert.equal((await post('/v1/session/challenge',{...cbody,source:'fake'})).status,401));
 let receipt;
 await check('signed HTTP contribution succeeds',async()=>{const req=proof(await challenge());const r=await post('/v1/session/contributions',req);assert.equal(r.status,202);receipt=await r.json();assert(receipt.ok);assert.equal((await post('/v1/session/contributions',req)).status,401)});
 await check('withdrawal token works independently',async()=>assert.equal((await post('/v1/session/withdrawals',{id:receipt.id,token:receipt.withdrawalToken})).status,200));
 await check('revocation after challenge blocks network submission',async()=>{const req=proof(await challenge());assert(net.operator.revoke(e.id));assert.equal((await post('/v1/session/contributions',req)).status,401)});
 await check('forwarded header cannot create new source bucket',async()=>{for(let i=0;i<25;i++)await post('/v1/session/challenge',{}, {'x-forwarded-for':'192.0.2.'+i});assert.equal((await post('/v1/session/challenge',{}, {'x-forwarded-for':'198.51.100.1'})).status,429)});
 console.log(n+' session network checks passed');
}finally{await net.close()}
