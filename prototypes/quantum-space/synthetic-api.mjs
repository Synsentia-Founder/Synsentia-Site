// Restricted synthetic API adapter. No listener or production database access.
import {createHash,timingSafeEqual} from 'node:crypto';
import {openOfflineApi} from './offline-api.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const hash=s=>createHash('sha256').update(s).digest();
export function openSyntheticApi({accessToken,gateDigest,publicKey}){
 if((accessToken===undefined)===(gateDigest===undefined))throw Error('exactly one gate credential required');
 if(accessToken!==undefined&&(typeof accessToken!=='string'||! /^[a-f0-9]{64}$/.test(accessToken)))throw Error('random 256-bit staging token required');
 if(gateDigest!==undefined&&(typeof gateDigest!=='string'||! /^[a-f0-9]{64}$/.test(gateDigest)))throw Error('invalid gate digest');
 const expected=gateDigest===undefined?hash(accessToken):Buffer.from(gateDigest,'hex'),dir=mkdtempSync(join(tmpdir(),'qs-synthetic-'));
 let api,kid;
 try{
  api=openOfflineApi(join(dir,'synthetic.sqlite'),{store:{initialize:true},auth:{audience:'synsentia-synthetic-staging'}});
  api.admin.topic('synthetic','Synthetic staging only');
  const enrollment=api.admin.enroll('synthetic-participant',publicKey);
  if(!enrollment.ok)throw Error('invalid synthetic public key');
  kid=enrollment.kid;
 }catch(e){api?.close();rmSync(dir,{recursive:true,force:true});throw e}
 const response=(status,body)=>({status,body,headers:{'cache-control':'no-store','content-type':'application/json'}});
 function handle({authorization,origin,method,path,rawBody=''}={}){
  if(origin!==undefined)return response(403,{code:'origin-denied'});
  if(typeof authorization!=='string'||! /^Bearer [a-f0-9]{64}$/.test(authorization)||!timingSafeEqual(hash(authorization.slice(7)),expected))return response(401,{code:'staging-access-required'});
  if(typeof rawBody!=='string'||Buffer.byteLength(rawBody)>32768)return response(413,{code:'payload-too-large'});
  if(method==='GET'&&path==='/v1/staging-info')return response(200,{mode:'synthetic-only',kid,topic:'synthetic'});
  if(method==='GET'&&path==='/v1/topics/synthetic/contributions')return api.public.handle({method,path,source:'synthetic-gate'});
  if(method!=='POST'||!['/v1/challenge','/v1/contributions','/v1/withdrawals','/v1/withdrawal-recovery'].includes(path))return response(404,{code:'not-found'});
  if(path==='/v1/contributions'){
   let body;try{body=JSON.parse(rawBody)}catch{return response(400,{code:'invalid-json'})}
   if(!body?.proof)return response(401,{code:'synthetic-proof-required'});
   if(body.contribution?.topic!=='synthetic')return response(400,{code:'synthetic-topic-required'});
  }
  return api.public.handle({method,path,rawBody,source:'synthetic-gate'});
 }
 return Object.freeze({public:Object.freeze({handle}),close(){try{api.close()}finally{rmSync(dir,{recursive:true,force:true})}}});
}
