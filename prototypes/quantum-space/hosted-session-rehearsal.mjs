// Synthetic hosted preparation only. No executable entrypoint or deployment.
// All peers intentionally share one ingress bucket: no trusted client-IP claim.
import {createServer} from 'node:http';
import {TextDecoder} from 'node:util';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openSessionApi} from './session-api.mjs';
import {createHeaderDispatcher,acquirePilotLock} from './session-https.mjs';
export function createHostedRehearsal({mode,hostHeader,lockPath,clock=Date.now,bind='127.0.0.1',approvedHostedBoundary=false}={}){
 if(mode!=='synthetic-hosted-rehearsal'||typeof hostHeader!=='string'||!hostHeader||!lockPath)throw Error('explicit rehearsal configuration required');
 if(bind!=='127.0.0.1'&&(bind!=='0.0.0.0'||approvedHostedBoundary!==true))throw Error('hosted boundary approval required');
 const release=acquirePilotLock(lockPath);let dir,api,server;
 try{
  dir=mkdtempSync(join(tmpdir(),'qs-hosted-rehearsal-'));
  api=openSessionApi(join(dir,'pilot.sqlite'),{store:{initialize:true,clock},rolling:true,rate:{sourceLimit:60,globalLimit:60},withdrawalRate:{sourceLimit:24,globalLimit:24}});
  api.admin.topic('synthetic','Synthetic rehearsal only');
  const handle=createHeaderDispatcher(api);let active=0;
  const send=(res,status,body)=>{if(res.destroyed||res.writableEnded)return;const json=JSON.stringify(body);res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; frame-ancestors 'none'",'content-length':Buffer.byteLength(json),connection:'close'});res.end(json)};
  server=createServer({maxHeaderSize:8192,headersTimeout:5000,requestTimeout:5000,keepAliveTimeout:1000},(req,res)=>{
   if(active>=8){send(res,503,{code:'busy'});return}active++;let freed=false;const free=()=>{if(!freed){freed=true;active--}};res.once('finish',free);res.once('close',free);
   if(req.headers.host!==hostHeader||req.headers.origin!==undefined||req.headers['sec-fetch-site']==='cross-site'){send(res,403,{code:'ingress-denied'});return}
   if(req.method==='GET'&&req.url==='/healthz'){send(res,200,{ok:true,mode:'synthetic-hosted-rehearsal',sourceModel:'shared'});return}
   if(req.method!=='POST'||!['/v1/session/challenge','/v1/session/contributions','/v1/session/withdrawals'].includes(req.url)){send(res,404,{code:'not-found'});return}
   if(!/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type']??'')||req.headers['content-encoding']!==undefined){send(res,415,{code:'request-denied'});return}
   let bytes=0,done=false;const chunks=[];const timer=setTimeout(()=>{done=true;req.destroy()},5000);res.once('close',()=>clearTimeout(timer));
   req.on('error',()=>{done=true;clearTimeout(timer);send(res,400,{code:'request-denied'})});
   req.on('data',b=>{if(done)return;bytes+=b.length;if(bytes>32768){done=true;clearTimeout(timer);send(res,413,{code:'payload-too-large'});return}chunks.push(b)});
   req.on('end',()=>{if(done)return;done=true;clearTimeout(timer);try{const rawBody=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));const r=handle({method:req.method,path:req.url,authorization:req.headers.authorization,rawBody,source:'shared-hosted-ingress'});send(res,r.status,r.body)}catch{send(res,500,{code:'request-failed'})}});
  });server.maxConnections=16;server.on('checkContinue',(req,res)=>send(res,417,{code:'expectation-failed'}));
 }catch(e){api?.close();if(dir)rmSync(dir,{recursive:true,force:true});release();throw e}
 return Object.freeze({operator:Object.freeze({enroll:api.admin.enroll,revoke:api.admin.revoke}),async start(port=0){await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,bind,resolve)});return 'http://127.0.0.1:'+server.address().port},async close(){try{if(server.listening)await new Promise(resolve=>{server.close(resolve);server.closeAllConnections()})}finally{try{api.close();rmSync(dir,{recursive:true,force:true})}finally{release()}}}});
}
