// Offline request dispatcher. No network listener. Public API never returns administrative capabilities.
import {createAuth} from './auth-contract.mjs';
import {openParticipation} from './participation.mjs';
export function openOfflineApi(path,options={}){
 const auth=createAuth(options.auth),service=openParticipation(path,options.store);
 const response=(status,body)=>({status,body,headers:{'cache-control':'no-store','content-type':'application/json'}});
 function handle({method,path,rawBody='',source}={}){
  // Source is a trusted transport adapter argument, not a request-body property.
  if(typeof source!=='string'||!source||source.length>100)return response(400,{code:'invalid-source'});
  if(typeof rawBody!=='string'||Buffer.byteLength(rawBody)>32768)return response(413,{code:'payload-too-large'});
  if(method==='GET'&&typeof path==='string'&&/^\/v1\/topics\/[A-Za-z0-9_-]{1,128}\/contributions$/.test(path)){
   // Offline bounded projection only; durable pagination still required.
   return response(200,{items:service.guest.read(path.split('/')[3]).slice(0,50)});
  }
  if(method!=='POST'||!['/v1/challenge','/v1/contributions'].includes(path))return response(404,{code:'not-found'});
  let body;try{body=JSON.parse(rawBody)}catch{return response(400,{code:'invalid-json'})}
  if(!body||typeof body!=='object'||Array.isArray(body))return response(400,{code:'invalid-body'});
  if(path==='/v1/challenge'){
   if(Object.keys(body).length!==1||typeof body.kid!=='string')return response(400,{code:'invalid-request'});
   const r=auth.public.challenge(body.kid);return response(r.ok?200:429,r);
  }
  if(Object.keys(body).some(k=>!['proof','contribution'].includes(k)))return response(400,{code:'unexpected-field'});
  let identity=auth.public.guest();
  if(body.proof!==undefined){
   const p=body.proof;
   if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).some(k=>!['id','signature'].includes(k))||typeof p.id!=='string'||typeof p.signature!=='string')return response(401,{code:'invalid-proof'});
   const r=auth.public.authenticate(p.id,p.signature);if(!r.ok)return response(401,{code:'invalid-proof'});identity=r.identity;
  }
  // Proof is consumed for this request. Still guest admission until durable principal attribution/quotas exist.
  // Never represent a verified proof as a durable authenticated author or established cohort yet.
  const r=service.guest.submit(source,body.contribution);
  return response(r.ok?202:400,{...r,authentication:identity.kind,attribution:'self-declared / unverified'});
 }
 return Object.freeze({public:Object.freeze({handle}),admin:Object.freeze({enroll:auth.admin.enroll,revoke:auth.admin.revoke,topic:service.steward.topic}),steward:service.steward,worker:service.worker,close:service.close});
}
