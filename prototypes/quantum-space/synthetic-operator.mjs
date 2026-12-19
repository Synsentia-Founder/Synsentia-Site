// Operator-only synthetic credential custody. Never use these credentials for real contributors.
import {generateKeyPairSync,randomBytes,createPublicKey,sign} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {contributionBinding} from './offline-api.mjs';
import {pathToFileURL} from 'node:url';
export function loadOrCreateSyntheticCredentials(directory){
 const folder=join(directory,'synthetic-operator');
 mkdirSync(folder,{recursive:true,mode:0o700});
 if((statSync(folder).mode&0o077)!==0)throw Error('credential directory must be private');
 const path=join(folder,'credentials.json');
 try{
  const pair=generateKeyPairSync('ed25519');
  writeFileSync(path,JSON.stringify({token:randomBytes(32).toString('hex'),privateKey:pair.privateKey.export({type:'pkcs8',format:'pem'})}),{flag:'wx',mode:0o600});
 }catch(e){if(e.code!=='EEXIST')throw e}
 if((statSync(path).mode&0o077)!==0)throw Error('credential file must be private');
 const value=JSON.parse(readFileSync(path,'utf8'));
 if(!/^[a-f0-9]{64}$/.test(value.token))throw Error('invalid credential file');
 return {...value,publicKey:createPublicKey(value.privateKey).export({type:'spki',format:'pem'})};
}
export async function runSyntheticDrill(base,credentials,{fetcher=fetch}={}){
 const call=async(path,body,authorized=true)=>{
  const res=await fetcher(base+path,{method:body===undefined?'GET':'POST',redirect:'error',signal:AbortSignal.timeout(10000),headers:{...(authorized?{authorization:'Bearer '+credentials.token}:{}),...(body===undefined?{}:{'content-type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});
  return {status:res.status,body:await res.json()};
 };
 const requireStatus=(r,status)=>{if(r.status!==status)throw Error('unexpected HTTP status '+r.status+' expected '+status);return r.body};
 const info=requireStatus(await call('/v1/staging-info'),200);
 if(info.mode!=='synthetic-only'||info.topic!=='synthetic')throw Error('unexpected staging mode');
 requireStatus(await call('/v1/staging-info',undefined,false),401);
 const contribution={topic:'synthetic',segments:[{text:'Synthetic operator transport drill'}],consent:true};
 const challenge=requireStatus(await call('/v1/challenge',{kid:info.kid,binding:contributionBinding(contribution)}),200);
 const proof={id:challenge.id,signature:sign(null,Buffer.from(challenge.message),credentials.privateKey).toString('base64')};
 const accepted=requireStatus(await call('/v1/contributions',{contribution,proof}),202);
 try{
  requireStatus(await call('/v1/contributions',{contribution,proof}),401);
  const visible=requireStatus(await call('/v1/topics/synthetic/contributions'),200);
  if(visible.items.some(r=>r.id===accepted.id))throw Error('pending item exposed');
 }finally{requireStatus(await call('/v1/withdrawals',{id:accepted.id,token:accepted.withdrawalToken}),200)}
 return {ok:true,checks:['gate','signed-submission','replay-denial','pending-invisibility','withdrawal']};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 process.umask(0o077);
 try{const credentials=loadOrCreateSyntheticCredentials('/var/data');console.log(JSON.stringify(await runSyntheticDrill('https://synsentia-quantum-space.onrender.com',credentials)))}catch{console.error('Synthetic drill failed; no credentials printed');process.exitCode=1}
}
