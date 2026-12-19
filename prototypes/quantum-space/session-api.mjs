// Synthetic offline session-signed contribution adapter. No network listener.
import {randomBytes,verify} from 'node:crypto';
import {openRollingBudget} from './rolling-attempt.mjs';
import {openAttemptBudget} from './attempt-store.mjs';
import {openParticipation} from './participation.mjs';
import {contributionBinding} from './offline-api.mjs';
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
export function openSessionApi(path,{store={},audience='synsentia-session',ttlMs=120000,maxPending=1000,rate={},withdrawalRate={},rolling=false}={}){
 if(!Number.isSafeInteger(ttlMs)||ttlMs<1||!Number.isSafeInteger(maxPending)||maxPending<1||typeof audience!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(audience))throw Error('invalid configuration');
 if(rolling&&path===':memory:')throw Error('rolling requires file database');
 const service=openParticipation(path,{...store,sessionOptions:store.sessionOptions??{}});
 let budget,withdrawalBudget,rollingBudget,rollingWithdrawal;
 try{budget=openAttemptBudget(path,{...rate,clock:store.clock??Date.now,namespace:'session_attempt'});withdrawalBudget=openAttemptBudget(path,{...withdrawalRate,clock:store.clock??Date.now,namespace:'session_withdrawal'});if(rolling){rollingBudget=openRollingBudget(path,{...rate,clock:store.clock??Date.now,namespace:'session_ingress'});rollingWithdrawal=openRollingBudget(path,{...withdrawalRate,clock:store.clock??Date.now,namespace:'session_withdrawal_ingress'})}}catch(e){rollingWithdrawal?.close();rollingBudget?.close();withdrawalBudget?.close();budget?.close();service.close();throw e}
 const pending=new Map(),registry=service.sessions;
 const limited=()=>({ok:false,code:'attempt-budget'});
 const fail=()=>({ok:false,code:'invalid-proof'});
 const credentials=(id,token)=>({id,token,audience,scope:'contribute'});
 // source MUST be supplied by a trusted ingress adapter, never client JSON.
 function challenge({id,token,binding,source}={}){
  if(!budget.allow(source)||(rollingBudget&&!rollingBudget.allow(source)))return limited();
  if(!hex(binding))return fail();
  return registry.withActive(credentials(id,token),(identity,t)=>{
   for(const [k,v] of pending)if(v.expires<=t)pending.delete(k);
   if(pending.size>=maxPending||[...pending.values()].filter(v=>v.principal===identity.principal).length>=8)return {ok:false,code:'challenge-capacity'};
   const nonce=randomBytes(32).toString('hex'),expires=Math.min(t+ttlMs,identity.expires);
   const message=JSON.stringify(['synsentia-session-auth-v1',audience,'contribute',id,identity.kid,nonce,expires,binding]);
   pending.set(nonce,{id,principal:identity.principal,kid:identity.kid,expires,binding,message});
   return {ok:true,nonce,expires,message};
  });
 }
 function submit({id,token,nonce,signature,contribution,source}={}){
  if(!budget.allow(source)||(rollingBudget&&!rollingBudget.allow(source)))return limited();
  const c=pending.get(nonce);if(!c)return fail();pending.delete(nonce);
  if(c.id!==id||typeof signature!=='string'||!/^[A-Za-z0-9+/]{86}==$/.test(signature))return fail();
  let binding;try{binding=contributionBinding(contribution)}catch{return fail()}
  if(binding!==c.binding)return fail();
  return service.sessionSubmit(source,contribution,c.principal,{credentials:credentials(id,token),verify:(identity,t)=>identity.kid===c.kid&&t<c.expires&&verify(null,Buffer.from(c.message),identity.key,Buffer.from(signature,'base64'))});
 }
 return Object.freeze({public:Object.freeze({challenge,submit,withdraw:(id,token,source)=>withdrawalBudget.allow(source)&&(!rollingWithdrawal||rollingWithdrawal.allow(source))&&service.guest.withdraw(id,token),read:service.guest.read}),admin:Object.freeze({enroll:registry.enroll,revoke:registry.revoke,topic:service.steward.topic}),close:()=>{try{rollingBudget?.close();rollingWithdrawal?.close()}finally{try{budget.close()}finally{try{withdrawalBudget.close()}finally{service.close()}}}}});
}
