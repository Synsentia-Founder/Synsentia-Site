// In-process synthetic messaging rehearsal. No sockets, browser credentials or real participants.
import {generateKeyPairSync,randomBytes,createHash,sign} from 'node:crypto';
import {openGroupSession,groupBinding} from './group-session.mjs';
export function openGroupMessagingRehearsal(path,{clock=Date.now}={}){
 const writerKey=generateKeyPairSync('ed25519').privateKey;
 const api=openGroupSession(path,{clock,journalOptions:{stream:'synthetic-rehearsal',writerKey},sessionOptions:{principalLimit:1000}});
 const actors=new Map();
 try{
  for(const name of ['fictional-alice','fictional-bob','fictional-eve']){
   const key=generateKeyPairSync('ed25519'),token=randomBytes(32).toString('hex');
   const e=api.admin.enroll({principal:name,pem:key.publicKey.export({type:'spki',format:'pem'}),digest:createHash('sha256').update(token).digest('hex'),lifetimeMs:1800000});
   if(!e.ok)throw Error('synthetic enrollment failed');
   actors.set(name,{id:e.id,token,key:key.privateKey});
  }
 }catch(e){api.close();throw e}
 function act(name,op,args){
  const a=actors.get(name);if(!a)return {ok:false,code:'unavailable'};
  const c=api.public.challenge({id:a.id,token:a.token,binding:groupBinding(op,args)});
  if(!c.ok)return c;
  return api.public.execute({id:a.id,token:a.token,nonce:c.nonce,signature:sign(null,Buffer.from(c.message),a.key).toString('base64'),op,args});
 }
 return Object.freeze({act,close:()=>{actors.clear();api.close()}});
}
