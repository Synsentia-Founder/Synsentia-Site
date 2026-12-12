// Offline authentication reference. No HTTP, sessions, enrollment endpoint or production key store.
import {createPublicKey,randomBytes,verify,createHash} from 'node:crypto';
export function createAuth({clock=Date.now,audience='synsentia-offline',ttlMs=120000,maxChallenges=1000,maxKeys=500,maxPerPrincipal=8,maxPerSource=8,registry=null}={}){
 if(typeof audience!=='string'||!audience||audience.length>128||![ttlMs,maxChallenges,maxKeys,maxPerPrincipal,maxPerSource].every(n=>Number.isSafeInteger(n)&&n>0))throw new Error('invalid configuration');
 const keys=registry??new Map(),pending=new Map();let last=-1;
 const now=()=>{const t=clock();if(!Number.isSafeInteger(t)||t<0||t<last||!Number.isSafeInteger(t+ttlMs))throw new Error('invalid clock');last=t;return t};
 const label=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(s);
 const fail=code=>({ok:false,code});
 const guest=()=>Object.freeze({kind:'guest',principal:null,role:'guest'});
 // Trusted enrollment only. Proof of possession is still required on every verification.
 function enroll(principal,pem){
  if(!label(principal)||typeof pem!=='string'||pem.length>2048||!pem.startsWith('-----BEGIN PUBLIC KEY-----'))return fail('invalid-key');
  let key;try{key=createPublicKey(pem)}catch{return fail('invalid-key')}
  if(key.asymmetricKeyType!=='ed25519')return fail('unsupported-key');
  const kid=createHash('sha256').update(key.export({type:'spki',format:'der'})).digest('hex');
  if(registry){const code=registry.enroll(kid,principal,key,maxKeys);return code?fail(code):{ok:true,kid}}
  if(keys.has(kid))return fail('key-already-enrolled');
  if(keys.size>=maxKeys)return fail('key-capacity');
  keys.set(kid,{principal,key});return {ok:true,kid};
 }
 function revoke(kid){if(!keys.delete(kid))return false;for(const [id,c] of pending)if(c.kid===kid)pending.delete(id);return true}
 function challenge(kid,binding=null,source='local'){
  if(binding!==null&&(typeof binding!=='string'||! /^[a-f0-9]{64}$/.test(binding)))return fail('invalid-binding');
  const t=now();for(const [id,c] of pending)if(c.expires<=t)pending.delete(id);
  if(!keys.has(kid))return fail('unavailable');
  if(pending.size>=maxChallenges)return fail('challenge-capacity');
  if(typeof source!=='string'||!source||source.length>128)return fail('invalid-source');
  const principal=keys.get(kid).principal;
  if([...pending.values()].filter(c=>c.principal===principal).length>=maxPerPrincipal)return fail('principal-capacity');
  if([...pending.values()].filter(c=>c.source===source).length>=maxPerSource)return fail('source-capacity');
  const id=randomBytes(32).toString('hex'),expires=t+ttlMs;
  const message=JSON.stringify(['synsentia-auth-v1',audience,kid,id,expires,binding]);
  pending.set(id,{kid,message,expires,binding,principal,source});return {ok:true,id,message,expires};
 }
 function authenticate(id,signature,binding=null){
  const t=now(),c=pending.get(id);
  if(!c)return fail('invalid-proof');
  pending.delete(id); // one attempt, including invalid proofs
  if(c.binding!==binding||c.expires<=t||!keys.has(c.kid)||typeof signature!=='string'||!/^[A-Za-z0-9+/]{86}==$/.test(signature))return fail('invalid-proof');
  const k=keys.get(c.kid);
  if(!k||!verify(null,Buffer.from(c.message,'utf8'),k.key,Buffer.from(signature,'base64')))return fail('invalid-proof');
  return {ok:true,identity:Object.freeze({kind:'public-key',principal:k.principal,role:'participant',kid:c.kid})};
 }
 return Object.freeze({public:Object.freeze({guest,challenge,authenticate}),admin:Object.freeze({enroll,revoke})});
}
