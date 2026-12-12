import assert from 'node:assert/strict';
import {generateKeyPairSync,randomBytes,sign} from 'node:crypto';
import {openSyntheticApi} from './synthetic-api.mjs';
import {contributionBinding} from './offline-api.mjs';
const token=randomBytes(32).toString('hex'),pair=generateKeyPairSync('ed25519');
const api=openSyntheticApi({accessToken:token,publicKey:pair.publicKey.export({type:'spki',format:'pem'})});
let n=0;
const check=(name,fn)=>{fn();n++;console.log('PASS '+name)};
const call=(path,body,opts={})=>api.public.handle({authorization:'Bearer '+token,method:body===undefined?'GET':'POST',path,rawBody:body===undefined?'':JSON.stringify(body),...opts});
try{
 check('missing gate denied',()=>assert.equal(call('/v1/staging-info',undefined,{authorization:undefined}).status,401));
 check('incorrect gate denied',()=>assert.equal(call('/v1/staging-info',undefined,{authorization:'Bearer '+'0'.repeat(64)}).status,401));
 check('browser origin denied',()=>assert.equal(call('/v1/staging-info',undefined,{origin:'https://example.com'}).status,403));
 check('admin routes unavailable',()=>assert.equal(call('/v1/admin',{}).status,404));
 check('intake routes unavailable',()=>assert.equal(call('/v1/discussion-intake',{}).status,404));
 const contribution={topic:'synthetic',segments:[{text:'Synthetic example'}],consent:true};
 check('guest writes denied',()=>assert.equal(call('/v1/contributions',{contribution}).status,401));
 check('non synthetic topic denied',()=>assert.equal(call('/v1/contributions',{contribution:{...contribution,topic:'real'},proof:{}}).status,400));
 const kid=call('/v1/staging-info').body.kid;
 const challenge=call('/v1/challenge',{kid,binding:contributionBinding(contribution)}).body;
 const proof={id:challenge.id,signature:sign(null,Buffer.from(challenge.message),pair.privateKey).toString('base64')};
 check('authenticated synthetic contribution accepted',()=>assert.equal(call('/v1/contributions',{contribution,proof}).status,202));
 check('pending contribution remains invisible',()=>assert.deepEqual(call('/v1/topics/synthetic/contributions').body.items,[]));
 check('proof replay denied',()=>assert.equal(call('/v1/contributions',{contribution,proof}).status,401));
 check('no administrative capability exposed',()=>assert.deepEqual(Object.keys(api).sort(),['close','public']));
 console.log(n+' synthetic API boundary checks passed');
}finally{api.close()}
