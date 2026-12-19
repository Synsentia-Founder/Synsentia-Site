// Client-held Ed25519 key and bearer. No credential logging; HTTPS only.
import {generateKeyPairSync,randomBytes,createHash,sign} from 'node:crypto';
import {contributionBinding} from './offline-api.mjs';
export function newSessionClient(){
 const pair=generateKeyPairSync('ed25519'),token=randomBytes(32).toString('hex');
 return {privateKey:pair.privateKey,token,registration:{pem:pair.publicKey.export({type:'spki',format:'pem'}),digest:createHash('sha256').update(token).digest('hex')},kid:createHash('sha256').update(pair.publicKey.export({type:'spki',format:'der'})).digest('hex')};
}
export async function sessionClientDrill(origin,client,enrollment,{fetcher=fetch,clock=Date.now,audience='synsentia-session'}={}){
 const u=new URL(origin);if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('approved HTTPS origin required');
 if(!enrollment?.ok||enrollment.kid!==client.kid||!Number.isSafeInteger(enrollment.expires)||enrollment.expires<=clock())throw Error('invalid enrollment');
 const call=async(path,body,token=client.token)=>{const r=await fetcher(u.origin+path,{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body)});return {status:r.status,body:await r.json()}};
 const contribution={topic:'synthetic',segments:[{text:'Independent session synthetic rehearsal'}],consent:true};
 const binding=contributionBinding(contribution),r=await call('/v1/session/challenge',{id:enrollment.id,binding});
 if(r.status!==200)throw Error('challenge denied');
 const c=r.body,m=JSON.parse(c.message),t=clock();
 if(!Array.isArray(m)||m.length!==8||m[0]!=='synsentia-session-auth-v1'||m[1]!==audience||m[2]!=='contribute'||m[3]!==enrollment.id||m[4]!==client.kid||m[5]!==c.nonce||! /^[a-f0-9]{64}$/.test(c.nonce)||m[6]!==c.expires||!Number.isSafeInteger(c.expires)||c.expires<=t||c.expires>Math.min(enrollment.expires,t+120000)||m[7]!==binding)throw Error('challenge mismatch');
 const req={id:enrollment.id,nonce:c.nonce,signature:sign(null,Buffer.from(c.message),client.privateKey).toString('base64'),contribution};
 const accepted=await call('/v1/session/contributions',req);if(accepted.status!==202||!accepted.body.ok)throw Error('submission denied');
 try{if((await call('/v1/session/contributions',req)).status!==401)throw Error('replay not denied')}
 finally{if((await call('/v1/session/withdrawals',{id:accepted.body.id},accepted.body.withdrawalToken)).status!==200)throw Error('withdrawal failed')}
 return {ok:true,checks:['header-bearer','challenge-binding','signed-submission','replay-denial','withdrawal']};
}
