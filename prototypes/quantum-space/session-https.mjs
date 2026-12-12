// Synthetic-only direct TLS listener. No reverse proxy trust or production entrypoint.
// Operator supplies a certificate for the exact approved origin; no TLS bypass.
import {createServer} from 'node:https';
import {isIP} from 'node:net';
import {TextDecoder} from 'node:util';
import {mkdtempSync,rmSync,openSync,closeSync,unlinkSync,constants} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {openSessionApi} from './session-api.mjs';
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
export function directSource(socket,headers){
 // Do not deploy this behind a proxy: a proxy would collapse all peers to its address.
 if(!socket.encrypted||!isIP(socket.remoteAddress??''))return null;
 if(['forwarded','x-forwarded-for','x-real-ip','x-forwarded-proto','x-forwarded-host'].some(k=>headers[k]!==undefined))return null;
 return socket.remoteAddress.replace(/^::ffff:(?=\d+\.)/,'');
}
export function acquirePilotLock(path){
 // Exclusive local filesystem lock; stale lock requires operator inspection.
 // Does not enforce singleton across hosts or distinct volumes.
 const fd=openSync(path,constants.O_CREAT|constants.O_EXCL|constants.O_WRONLY,0o600);
 let released=false;return ()=>{if(!released){released=true;closeSync(fd);unlinkSync(path)}};
}
export function createHeaderDispatcher(api){
 const out=(status,body)=>({status,body});
 const limited=new Set(['attempt-budget','principal-attempt-budget','challenge-capacity','source-full','group-full','admission-budget']);
 const result=(r,success=200)=>out(r.ok?success:limited.has(r.code)?429:r.code==='replay-conflict'?409:401,r.ok?r:{code:limited.has(r.code)?r.code:'request-denied'});
 const shape=(b,keys)=>b&&typeof b==='object'&&!Array.isArray(b)&&Object.keys(b).length===keys.length&&keys.every(k=>Object.hasOwn(b,k));
 return ({method,path,authorization,rawBody,source})=>{
  if(!source)return out(403,{code:'source-denied'});
  if(method!=='POST')return out(405,{code:'method-not-allowed'});
  if(!['/v1/session/challenge','/v1/session/contributions','/v1/session/withdrawals'].includes(path))return out(404,{code:'not-found'});
  const token=typeof authorization==='string'&&/^Bearer [a-f0-9]{64}$/.test(authorization)?authorization.slice(7):null;
  let b;try{b=JSON.parse(rawBody)}catch{b=null}
  if(path.endsWith('/challenge')){
   if(!token||!shape(b,['id','binding'])||!hex(b.id)||!hex(b.binding))return result(api.public.challenge({source}));
   return result(api.public.challenge({id:b.id,token,binding:b.binding,source}));
  }
  if(path.endsWith('/contributions')){
   if(!token||!shape(b,['id','nonce','signature','contribution'])||!hex(b.id)||!hex(b.nonce)||typeof b.signature!=='string')return result(api.public.submit({source}));
   const r=api.public.submit({...b,token,source});return result(r,r.replayed?200:202);
  }
  if(!token||!shape(b,['id'])||typeof b.id!=='string'){api.public.withdraw('','',source);return out(404,{code:'withdrawal-unavailable'})}
  return api.public.withdraw(b.id,token,source)?out(200,{ok:true}):out(404,{code:'withdrawal-unavailable'});
 };
}
export function createDirectTlsPilot({tls,hostHeader,lockPath,mode,clock=Date.now}={}){
 if(mode!=='synthetic-direct-tls'||!tls?.key||!tls?.cert||typeof hostHeader!=='string'||!hostHeader||!lockPath)throw Error('explicit synthetic direct TLS configuration required');
 const release=acquirePilotLock(lockPath);let dir,api,server;
 try{
  dir=mkdtempSync(join(tmpdir(),'qs-direct-tls-'));api=openSessionApi(join(dir,'synthetic.sqlite'),{store:{initialize:true,clock}});
  api.admin.topic('synthetic','Synthetic rehearsal only');
  const handle=createHeaderDispatcher(api);let active=0;
  const send=(res,status,body)=>{if(res.destroyed||res.writableEnded)return;const data=JSON.stringify(body);res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; frame-ancestors 'none'",'content-length':Buffer.byteLength(data),connection:'close'});res.end(data)};
  server=createServer({key:tls.key,cert:tls.cert,minVersion:'TLSv1.2',maxHeaderSize:8192,headersTimeout:5000,requestTimeout:5000,keepAliveTimeout:1000},(req,res)=>{
   if(active>=8){send(res,503,{code:'busy'});return}active++;let freed=false;const free=()=>{if(!freed){freed=true;active--}};res.once('finish',free);res.once('close',free);
   const source=directSource(req.socket,req.headers);
   if(!source||req.headers.host!==(hostHeader==='loopback-dynamic'?'127.0.0.1:'+server.address().port:hostHeader)||req.headers.origin!==undefined||req.headers['sec-fetch-site']==='cross-site'){send(res,403,{code:'ingress-denied'});return}
   if(req.method==='GET'&&req.url==='/healthz'){send(res,200,{ok:true,mode:'synthetic-direct-tls'});return}
   if(req.method!=='POST'||!/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type']??'')||req.headers['content-encoding']!==undefined){send(res,415,{code:'request-denied'});return}
   let n=0,done=false;const chunks=[];const timer=setTimeout(()=>{done=true;req.destroy()},5000);res.once('close',()=>clearTimeout(timer));
   req.on('error',()=>{done=true;clearTimeout(timer);send(res,400,{code:'request-denied'})});
   req.on('data',b=>{if(done)return;n+=b.length;if(n>32768){done=true;clearTimeout(timer);send(res,413,{code:'payload-too-large'});return}chunks.push(b)});
   req.on('end',()=>{if(done)return;done=true;clearTimeout(timer);try{const rawBody=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));const r=handle({method:req.method,path:req.url,authorization:req.headers.authorization,rawBody,source});send(res,r.status,r.body)}catch{send(res,500,{code:'request-failed'})}});
  });server.maxConnections=16;server.on('checkContinue',(req,res)=>send(res,417,{code:'expectation-failed'}));
 }catch(e){api?.close();if(dir)rmSync(dir,{recursive:true,force:true});release();throw e}
 return Object.freeze({operator:Object.freeze({enroll:api.admin.enroll,revoke:api.admin.revoke}),async start(port=0,host='127.0.0.1'){if(host!=='127.0.0.1')throw Error('local rehearsal only');await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,host,resolve)});return server.address().port},async close(){try{if(server.listening)await new Promise(resolve=>{server.close(resolve);server.closeAllConnections()})}finally{try{api.close();rmSync(dir,{recursive:true,force:true})}finally{release()}}}});
}
