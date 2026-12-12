// Loopback-only synthetic session transport; no hosted entry point or real participants.
import {createLoopbackServer} from './loopback-server.mjs';
import {openSessionApi} from './session-api.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
export function createSessionDispatcher(api){
 const response=(status,body)=>({status,body});
 const result=r=>response(r.ok?200:['attempt-budget','principal-attempt-budget','challenge-capacity','source-full','group-full','admission-budget'].includes(r.code)?429:r.code==='replay-conflict'?409:401,r.ok?r:{code:['attempt-budget','principal-attempt-budget','challenge-capacity','source-full','group-full','admission-budget','replay-conflict'].includes(r.code)?r.code:'request-denied'});
 const shape=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
 return Object.freeze({public:Object.freeze({handle({method,path,rawBody,source}){
  // Source is supplied by loopback transport, never JSON or forwarded headers.
  if(source!=='127.0.0.1')return response(403,{code:'source-denied'});
  if(method!=='POST')return response(405,{code:'method-not-allowed'});
  if(!['/v1/session/challenge','/v1/session/contributions','/v1/session/withdrawals'].includes(path))return response(404,{code:'not-found'});
  let b;try{b=JSON.parse(rawBody)}catch{b=null}
  if(path==='/v1/session/challenge'){
   if(!shape(b,['id','token','binding'])||![b.id,b.token,b.binding].every(hex))return result(api.public.challenge({source}));
   return result(api.public.challenge({id:b.id,token:b.token,binding:b.binding,source}));
  }
  if(path==='/v1/session/contributions'){
   if(!shape(b,['id','token','nonce','signature','contribution'])||![b.id,b.token,b.nonce].every(hex)||typeof b.signature!=='string')return result(api.public.submit({source}));
   const r=api.public.submit({id:b.id,token:b.token,nonce:b.nonce,signature:b.signature,contribution:b.contribution,source});
   const out=result(r);if(r.ok&&!r.replayed)out.status=202;return out;
  }
  if(!shape(b,['id','token'])||typeof b.id!=='string'||!hex(b.token)){api.public.withdraw('', '',source);return response(404,{code:'withdrawal-unavailable'})}
  return api.public.withdraw(b.id,b.token,source)?response(200,{ok:true}):response(404,{code:'withdrawal-unavailable'});
 }})});
}
export function createSyntheticSessionNetwork({port=0,rate={},withdrawalRate={},clock=Date.now}={}){
 const dir=mkdtempSync(join(tmpdir(),'qs-session-network-'));let api,server;
 try{
  api=openSessionApi(join(dir,'synthetic.sqlite'),{store:{initialize:true,clock},rate,withdrawalRate});
  api.admin.topic('synthetic','Synthetic rehearsal only');
  server=createLoopbackServer(createSessionDispatcher(api),{port});
 }catch(e){api?.close();rmSync(dir,{recursive:true,force:true});throw e}
 return Object.freeze({start:server.start,operator:Object.freeze({enroll:api.admin.enroll,revoke:api.admin.revoke}),async close(){try{await server.close()}finally{api.close();rmSync(dir,{recursive:true,force:true})}}});
}
