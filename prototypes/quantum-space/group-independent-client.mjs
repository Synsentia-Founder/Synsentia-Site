// Browser-compatible independent synthetic client. Private key and bearer stay in this closure.
// Operator receives only public enrollment material. No storage, no network transport implied.
import {encodeGroupOperation} from './group-binding.mjs';
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
const isHex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
export async function createIndependentGroupClient({crypto=globalThis.crypto,clock=Date.now}={}){
 const key=await crypto.subtle.generateKey({name:'Ed25519'},false,['sign','verify']);
 const spki=await crypto.subtle.exportKey('spki',key.publicKey),kid=hex(await crypto.subtle.digest('SHA-256',spki));
 let token=hex(crypto.getRandomValues(new Uint8Array(32))),enrollment=null,closed=false;
 const digest=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)));
 const pem='-----BEGIN PUBLIC KEY-----\n'+b64(spki)+'\n-----END PUBLIC KEY-----\n';
 function bind(receipt){
  if(closed||enrollment||receipt?.ok!==true||!isHex(receipt.id)||receipt.kid!==kid||!Number.isSafeInteger(receipt.expires)||receipt.expires<=clock())throw Error('invalid enrollment receipt');
  enrollment=Object.freeze({id:receipt.id,expires:receipt.expires});
 }
 async function act(transport,op,args){
  if(closed||!enrollment||enrollment.expires<=clock())throw Error('inactive client');
  // Snapshot arguments before async work; sign exactly the canonical request.
  const encoded=encodeGroupOperation(op,args),[operation,frozenArgs]=JSON.parse(new TextDecoder().decode(encoded));
  const binding=hex(await crypto.subtle.digest('SHA-256',encoded)),id=enrollment.id;
  const c=await transport.challenge({id,token,binding});
  if(closed)throw Error('inactive client');
  if(c?.ok!==true)return c;
  if(!isHex(c.nonce)||!Number.isSafeInteger(c.expires)||c.expires<=clock()||c.expires>enrollment.expires||c.expires>clock()+120000)throw Error('invalid challenge');
  const expected=JSON.stringify(['synsentia-group-auth-v1','synsentia-group','chat',id,kid,c.nonce,c.expires,binding]);
  if(c.message!==expected)throw Error('challenge binding mismatch');
  const signature=b64(await crypto.subtle.sign('Ed25519',key.privateKey,new TextEncoder().encode(expected)));
  if(closed)throw Error('inactive client');
  return transport.execute({id,token,nonce:c.nonce,signature,op:operation,args:frozenArgs});
 }
 return Object.freeze({enrollmentMaterial:Object.freeze({pem,digest}),bind,act,close(){closed=true;token='';enrollment=null}});
}
