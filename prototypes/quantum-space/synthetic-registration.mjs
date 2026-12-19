// Explicit single-participant synthetic rehearsal configuration. No production enrollment.
import {createPublicKey} from 'node:crypto';
export function selectSyntheticRegistration(env,loadOperator){
 const mode=env.QS_SYNTHETIC_CUSTODY??'operator';
 const hasPublic=env.QS_SYNTHETIC_PUBLIC_KEY!==undefined,hasDigest=env.QS_SYNTHETIC_GATE_DIGEST!==undefined;
 if(mode==='operator'){
  if(hasPublic||hasDigest)throw Error('ambiguous synthetic registration');
  const c=loadOperator();return {accessToken:c.token,publicKey:c.publicKey};
 }
 if(mode!=='independent'||!hasPublic||!hasDigest)throw Error('explicit independent registration required');
 const pem=env.QS_SYNTHETIC_PUBLIC_KEY,digest=env.QS_SYNTHETIC_GATE_DIGEST;
 if(typeof pem!=='string'||pem.length>2048||!/^-----BEGIN PUBLIC KEY-----\r?\n[A-Za-z0-9+/=\r\n]+-----END PUBLIC KEY-----\r?\n?$/.test(pem)||typeof digest!=='string'||! /^[a-f0-9]{64}$/.test(digest))throw Error('invalid synthetic registration');
 const key=createPublicKey(pem);if(key.asymmetricKeyType!=='ed25519')throw Error('unsupported registration key');
 return {publicKey:key.export({type:'spki',format:'pem'}),gateDigest:digest};
}
