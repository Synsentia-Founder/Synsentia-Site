// Offline composition boundary. No HTTP listener, credential verifier or external publication.
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {validateSegments} from './safe-format.mjs';
import {openStore} from './durable-store.mjs';
export function openParticipation(path,options={}){
 const store=openStore(path,options);
 // Adapter must derive these values from trusted transport/authentication, never request JSON.
 const validSource=s=>typeof s==='string'&&s.length>0&&s.length<=128&&!/[\p{Cc}\p{Cf}]/u.test(s);
 const fail=code=>({ok:false,code});
 function submit(source,request,principal=null,sessionGuard=null){
  if(principal!==null&&!/^[A-Za-z0-9_-]{1,128}$/.test(principal))return fail('invalid-principal');
  if(!validSource(source)||!request||typeof request!=='object'||Array.isArray(request))return fail('invalid-request');
  if(Object.keys(request).some(k=>!['topic','name','segments','consent','correctionOf','correctionToken','replayKey','withdrawalCommitment'].includes(k)))return fail('unexpected-field');
  if(request.consent!==true)return fail('consent-required');
  if(!validSource(request.topic))return fail('invalid-topic');
  if(request.name!==undefined&&(!validSource(request.name)||[...request.name].length>80||!request.name.trim()))return fail('invalid-name');
  if(request.correctionOf!==undefined&&!/^[a-f0-9-]{36}$/.test(request.correctionOf))return fail('correction-unavailable');
  if(request.correctionToken!==undefined&&(request.correctionOf===undefined||typeof request.correctionToken!=='string'||! /^[a-f0-9]{64}$/.test(request.correctionToken)))return fail('correction-unavailable');
  if(request.replayKey!==undefined&&(typeof request.replayKey!=='string'||! /^[a-f0-9]{64}$/.test(request.replayKey)))return fail('invalid-replay-key');
  if(request.withdrawalCommitment!==undefined&&(typeof request.withdrawalCommitment!=='string'||! /^[a-f0-9]{64}$/.test(request.withdrawalCommitment)||request.replayKey===undefined))return fail('invalid-withdrawal-commitment');
  const fmt=validateSegments(request.segments);if(!fmt.ok)return fmt;
  const body=fmt.segments.map(s=>s.text).join('');
  if(!body.trim())return fail('empty-body');
  const id=randomUUID(),withdrawalToken=randomBytes(32).toString('hex');
  const withdrawalHash=request.withdrawalCommitment??createHash('sha256').update(withdrawalToken).digest('hex');
  // All public participants still use guest capacity; durable admission quotas now apply. No live exposure.
  let admission;try{admission=store.admit({id,topicId:request.topic,name:request.name?.trim()||'Guest',source:principal?'principal:'+principal:'transport:'+source,cohort:'guest',principal,body,consent:true,withdrawalHash,correctionOf:request.correctionOf??null,correctionToken:request.correctionToken??null,formatJson:JSON.stringify(fmt.segments),replayKey:request.replayKey??null,clientCommitment:request.withdrawalCommitment??null},sessionGuard);}
  catch(e){if(e.message==='closed topic')return fail('unknown-topic');if(['source-full','group-full','admission-budget','correction-unavailable','replay-conflict'].includes(e.message))return fail(e.message);throw e}
  if(admission?.sessionDenied||admission?.ok===false)return fail('invalid-proof');
  if(admission?.replayed)return {ok:true,id:admission.id,state:admission.state,replayed:true};
  return {ok:true,id,state:'pending',...(request.withdrawalCommitment===undefined?{withdrawalToken}:{clientHeldWithdrawal:true})};
 }
 function recover(id,principal){
  const token=randomBytes(32).toString('hex');
  return store.recoverWithdrawal(id,principal,createHash('sha256').update(token).digest('hex'))?{ok:true,withdrawalToken:token}:fail('withdrawal-unavailable');
 }
 function read(topic,page){return (page?store.publicPage(topic,page.limit,page.after):store.publicRead().filter(r=>r.topic_id===topic)).map(r=>({id:r.id,topic:r.topic_id,name:r.declared_name,attribution:r.authenticated_principal?'enrolled key verified':'self-declared / unverified',principal:r.authenticated_principal,body:r.body,segments:JSON.parse(r.format_json||'null'),date:r.publication_date,correctionOf:r.correction_of}))}
 // Separate capability surfaces; actual authentication must live in the future server adapter.
 return Object.freeze({sessions:store.sessions,sessionSubmit:(source,request,principal,guard)=>submit(source,request,principal,guard),guest:Object.freeze({submit:(source,request)=>submit(source,request),read,withdraw:store.withdraw}),trustedIdentity:Object.freeze({recover,submit:(source,request,principal)=>submit(source,request,principal)}),steward:Object.freeze({topic:store.topic,approve:store.approve,reject:store.reject,sweep:store.sweep,retract:store.retract}),worker:Object.freeze({reserve:store.reserve,publishNative:store.publishNative}),close:store.close});
}
