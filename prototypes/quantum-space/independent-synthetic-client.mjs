// Independent synthetic client: only public key and gate digest are enrolled.
// No production identity or server-side possession of participant private key.
import {createHash,createPublicKey,generateKeyPairSync,randomBytes,sign} from 'node:crypto';
import {contributionBinding} from './offline-api.mjs';
export function generateIndependentClient(){
 const pair=generateKeyPairSync('ed25519'),token=randomBytes(32).toString('hex');
 return {token,privateKey:pair.privateKey,registration:{publicKey:pair.publicKey.export({type:'spki',format:'pem'}),gateDigest:createHash('sha256').update(token).digest('hex')}};
}
export async function independentDrill(base,client,{fetcher=fetch,allowLoopback=false}={}){
 const u=new URL(base);
 if(u.username||u.password||u.pathname!=='/'||u.search||u.hash||!(u.protocol==='https:'||(allowLoopback&&u.protocol==='http:'&&u.hostname==='127.0.0.1')))throw Error('HTTPS origin required');
 const call=async(path,body,authorized=true)=>{
  const r=await fetcher(u.origin+path,{method:body===undefined?'GET':'POST',redirect:'error',signal:AbortSignal.timeout(10000),headers:{...(authorized?{authorization:'Bearer '+client.token}:{}),...(body===undefined?{}:{'content-type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});
  return {status:r.status,body:await r.json()};
 };
 const expect=(r,status)=>{if(r.status!==status)throw Error('unexpected HTTP status '+r.status);return r.body};
 const kid=createHash('sha256').update(createPublicKey(client.privateKey).export({type:'spki',format:'der'})).digest('hex');
 const info=expect(await call('/v1/staging-info'),200);
 if(info.kid!==kid||info.topic!=='synthetic'||info.mode!=='synthetic-only')throw Error('wrong enrollment');
 expect(await call('/v1/staging-info',undefined,false),401);
 const contribution={topic:'synthetic',segments:[{text:'Independent synthetic client rehearsal'}],consent:true};
 const binding=contributionBinding(contribution);
 const challenge=expect(await call('/v1/challenge',{kid,binding}),200);
 const msg=JSON.parse(challenge.message);
 if(!Array.isArray(msg)||msg.length!==6||msg[0]!=='synsentia-auth-v1'||msg[1]!=='synsentia-synthetic-staging'||msg[2]!==kid||msg[3]!==challenge.id||msg[4]!==challenge.expires||msg[5]!==binding||!Number.isSafeInteger(msg[4])||msg[4]<=Date.now()||msg[4]>Date.now()+180000)throw Error('challenge mismatch');
 const proof={id:challenge.id,signature:sign(null,Buffer.from(challenge.message),client.privateKey).toString('base64')};
 const accepted=expect(await call('/v1/contributions',{contribution,proof}),202);
 try{
  if(accepted.authentication!=='public-key')throw Error('missing authenticated attribution');
  expect(await call('/v1/contributions',{contribution,proof}),401);
  if(expect(await call('/v1/topics/synthetic/contributions'),200).items.some(x=>x.id===accepted.id))throw Error('pending exposure');
 }finally{expect(await call('/v1/withdrawals',{id:accepted.id,token:accepted.withdrawalToken}),200)}
 return {ok:true,checks:['enrollment-match','gate','challenge-binding','signed-submission','replay-denial','pending-invisibility','withdrawal']};
}
