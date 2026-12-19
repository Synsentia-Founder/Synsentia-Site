// Offline request dispatcher. No network listener. Public API never returns administrative capabilities.
import {createHash} from 'node:crypto';
// Versioned deterministic JSON subset: object keys sorted by UTF-16 code units, arrays ordered.
export function canonicalJson(value,depth=0){
 if(depth>32)throw new Error('binding-depth');
 if(value===null||typeof value==='boolean'||typeof value==='string')return JSON.stringify(value);
 if(typeof value==='number'&&Number.isFinite(value))return JSON.stringify(value);
 if(Array.isArray(value))return '['+value.map(v=>canonicalJson(v,depth+1)).join(',')+']';
 if(value&&typeof value==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(value)))return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonicalJson(value[k],depth+1)).join(',')+'}';
 throw new Error('invalid-binding-value');
}
export const contributionBinding=contribution=>createHash('sha256').update(canonicalJson(['synsentia-binding-v2','POST','/v1/contributions',contribution])).digest('hex');
export const discussionBinding=request=>createHash('sha256').update(canonicalJson(['synsentia-binding-v2','POST','/v1/discussion-intake',request])).digest('hex');
export const recoveryBinding=id=>createHash('sha256').update(JSON.stringify(['POST','/v1/withdrawal-recovery',id])).digest('hex');
import {openDiscussionIntake} from './discussion-intake.mjs';
import {openAttemptBudget} from './attempt-store.mjs';
import {openIdentityRegistry} from './identity-registry.mjs';
import {createAuth} from './auth-contract.mjs';
import {openParticipation} from './participation.mjs';
export function openOfflineApi(path,options={}){
 const service=openParticipation(path,options.store);
 let registry,auth;
 try{registry=openIdentityRegistry(path);auth=createAuth({...options.auth,registry})}catch(e){registry?.close();service.close();throw e}
 let budget;
 try{budget=openAttemptBudget(path,{clock:options.rateClock??Date.now})}catch(e){registry.close();service.close();throw e}
 let intake;
 try{intake=openDiscussionIntake(path,{clock:options.store?.clock??Date.now})}catch(e){budget.close();registry.close();service.close();throw e}
 const allow=budget.allow;
 const response=(status,body)=>({status,body,headers:{'cache-control':'no-store','content-type':'application/json'}});
 function handle({method,path,rawBody='',source}={}){
  // Source is a trusted transport adapter argument, not a request-body property.
  if(typeof source!=='string'||!source||source.length>100)return response(400,{code:'invalid-source'});
  if(typeof rawBody!=='string'||Buffer.byteLength(rawBody)>32768)return response(413,{code:'payload-too-large'});
  if(method==='GET'&&typeof path==='string'){
   const topicMatch=/^\/v1\/topics\/([A-Za-z0-9_-]{1,128})$/.exec(path);
   if(topicMatch){const item=intake.publicRead(topicMatch[1]);return response(item?200:404,item?{item}:{code:'not-found'})}
   const match=/^\/v1\/topics\/([A-Za-z0-9_-]{1,128})\/contributions(?:\?after=([a-zA-Z0-9_-]{1,128}))?$/.exec(path);
   if(match){const items=service.guest.read(match[1],{limit:50,after:match[2]??''});return response(200,{items,nextCursor:items.length===50?items[49].id:null})}
  }
  if(method!=='POST'||!['/v1/challenge','/v1/contributions','/v1/withdrawals','/v1/withdrawal-recovery','/v1/discussion-intake'].includes(path))return response(404,{code:'not-found'});
  if(['/v1/withdrawals','/v1/withdrawal-recovery','/v1/challenge','/v1/discussion-intake'].includes(path)&&!allow(source))return response(429,{code:'attempt-budget'});
  let body;try{body=JSON.parse(rawBody)}catch{return response(400,{code:'invalid-json'})}
  if(!body||typeof body!=='object'||Array.isArray(body))return response(400,{code:'invalid-body'});
  if(path==='/v1/discussion-intake'){
   if(Object.keys(body).some(k=>!['discussion','proof'].includes(k)))return response(400,{code:'unexpected-field'});
   let principal=null;
   if(body.proof!==undefined){const p=body.proof;if(!p||typeof p!=='object'||Object.keys(p).length!==2||typeof p.id!=='string'||typeof p.signature!=='string')return response(401,{code:'invalid-proof'});
    let binding;try{binding=discussionBinding(body.discussion)}catch{return response(400,{code:'invalid-binding'})}
    const verified=auth.public.authenticate(p.id,p.signature,binding);if(!verified.ok)return response(401,{code:'invalid-proof'});principal=verified.identity.principal;
   }
   const result=intake.submit(source,body.discussion,principal);
   return response(result.ok?202:['discussion-limit','intake-full','intake-daily-cap'].includes(result.code)?429:400,result);
  }
  if(path==='/v1/withdrawal-recovery'){
   const p=body.proof;
   if(Object.keys(body).length!==2||typeof body.id!=='string'||! /^[a-f0-9-]{36}$/.test(body.id)||!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==2||typeof p.id!=='string'||typeof p.signature!=='string')return response(400,{code:'invalid-request'});
   const r=auth.public.authenticate(p.id,p.signature,recoveryBinding(body.id));
   if(!r.ok)return response(401,{code:'invalid-proof'});
   const recovered=service.trustedIdentity.recover(body.id,r.identity.principal);
   return response(recovered.ok?200:404,recovered);
  }
  if(path==='/v1/withdrawals'){
   if(Object.keys(body).length!==2||typeof body.id!=='string'||typeof body.token!=='string')return response(400,{code:'invalid-request'});
   return service.guest.withdraw(body.id,body.token)?response(200,{ok:true}):response(404,{code:'withdrawal-unavailable'});
  }
  if(path==='/v1/challenge'){
   if(Object.keys(body).length!==2||typeof body.kid!=='string'||typeof body.binding!=='string')return response(400,{code:'invalid-request'});
   const r=auth.public.challenge(body.kid,body.binding,source);return response(r.ok?200:r.code==='unavailable'?404:['invalid-binding','invalid-source'].includes(r.code)?400:429,r);
  }
  if(Object.keys(body).some(k=>!['proof','contribution'].includes(k)))return response(400,{code:'unexpected-field'});
  let identity=auth.public.guest();
  if(body.proof!==undefined){
   const p=body.proof;
   if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).some(k=>!['id','signature'].includes(k))||typeof p.id!=='string'||typeof p.signature!=='string')return response(401,{code:'invalid-proof'});
   if(!body.contribution||typeof body.contribution!=='object')return response(400,{code:'invalid-body'});
   let binding;try{binding=contributionBinding(body.contribution)}catch{return response(400,{code:'invalid-binding'})}
   const r=auth.public.authenticate(p.id,p.signature,binding);if(!r.ok)return response(401,{code:'invalid-proof'});identity=r.identity;
  }
  // Proof binds this canonical contribution; authenticated principal is stored separately from display name.
  // All participants still use guest capacity; enrollment does not grant operational privileges.
  const r=identity.kind==='public-key'?service.trustedIdentity.submit(source,body.contribution,identity.principal):service.guest.submit(source,body.contribution);
  return response(r.ok?(r.replayed?200:202):r.code==='replay-conflict'?409:['source-full','group-full','admission-budget'].includes(r.code)?429:400,{...r,authentication:identity.kind,attribution:identity.kind==='public-key'?'enrolled key verified':'self-declared / unverified'});
 }
 return Object.freeze({public:Object.freeze({handle}),admin:Object.freeze({enroll:auth.admin.enroll,revoke:auth.admin.revoke,topic:service.steward.topic,establishDiscussionTier:intake.establish}),steward:Object.freeze({...service.steward,discussionPending:intake.pending,approveDiscussion:intake.approve,rejectDiscussion:intake.reject}),worker:service.worker,close:()=>{try{service.close()}finally{try{registry.close()}finally{try{budget.close()}finally{intake.close()}}}}});
}
