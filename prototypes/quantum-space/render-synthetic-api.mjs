// Hosted synthetic-only transport. TLS termination must be provided by the hosting platform.
import {runFixedGroupDemo} from './group-fixed-demo.mjs';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {TextDecoder} from 'node:util';
import {pathToFileURL} from 'node:url';
import {loadOrCreateSyntheticCredentials} from './synthetic-operator.mjs';
import {openSyntheticApi} from './synthetic-api.mjs';
import {selectSyntheticRegistration} from './synthetic-registration.mjs';
export function createSyntheticServer(api,{maxConcurrent=8,timeoutMs=5000,demoClock=Date.now}={}){
 if(![maxConcurrent,timeoutMs].every(n=>Number.isSafeInteger(n)&&n>0))throw Error('invalid limits');
 const assets=new Map([
  ...[['','group-capability.html','text/html'],['group-capability.css','group-capability.css','text/css'],['group-capability.mjs','group-capability.mjs','text/javascript'],['group-kitty-doorbell.mjs','group-kitty-doorbell.mjs','text/javascript'],['browser-rehearsal.css','browser-rehearsal.css','text/css']].map(([route,file,type])=>['/rehearsal/capability/'+route,[file,type+'; charset=utf-8']]),
  ['/rehearsal/', ['browser-rehearsal.html','text/html; charset=utf-8']],
  ['/rehearsal/browser-rehearsal.css',['browser-rehearsal.css','text/css; charset=utf-8']],
  ['/rehearsal/browser-rehearsal.mjs',['browser-rehearsal.mjs','text/javascript; charset=utf-8']],
  ['/rehearsal/groups/',['group-browser.html','text/html; charset=utf-8']],
  ['/rehearsal/groups/browser-rehearsal.css',['browser-rehearsal.css','text/css; charset=utf-8']],
  ['/rehearsal/groups/group-browser.mjs',['group-browser.mjs','text/javascript; charset=utf-8']],
  ['/rehearsal/demo/',['group-demo-browser.html','text/html; charset=utf-8']],
  ['/rehearsal/demo/group-demo-browser.mjs',['group-demo-browser.mjs','text/javascript; charset=utf-8']],
  ['/rehearsal/demo/browser-rehearsal.css',['browser-rehearsal.css','text/css; charset=utf-8']]
 ].map(([route,[file,type]])=>[route,{type,body:readFileSync(new URL('./'+file,import.meta.url))}]));
 let active=0,epoch=-1,attempts=0,demoEpoch=-1,demoAttempts=0;
 const send=(res,status,body)=>{
  if(res.destroyed||res.writableEnded)return;
  const payload=JSON.stringify(body);
  res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; frame-ancestors 'none'",'content-length':Buffer.byteLength(payload),'connection':'close'});
  res.end(payload);
 };
 const server=createServer({maxHeaderSize:8192,headersTimeout:timeoutMs,requestTimeout:timeoutMs,keepAliveTimeout:1000},(req,res)=>{
  if(active>=maxConcurrent){send(res,503,{code:'busy'});return}
  active++;let released=false;
  const release=()=>{if(!released){released=true;active--}};
  res.once('close',release);res.once('finish',release);
  if(req.url==='/rehearsal/group-demo'){
   if(req.method!=='GET'||req.headers['content-length']!==undefined||req.headers['transfer-encoding']!==undefined||req.headers.authorization!==undefined){send(res,400,{code:'fixed-demo-only'});return}
   const minute=Math.floor(demoClock()/60000);if(minute<demoEpoch){send(res,503,{code:'clock-unavailable'});return}if(minute!==demoEpoch){demoEpoch=minute;demoAttempts=0}if(demoAttempts>=6){send(res,429,{code:'demo-budget'});return}demoAttempts++;
   try{const result=runFixedGroupDemo();send(res,result.ok?200:500,result)}catch{send(res,500,{code:'demo-unavailable'})}return;
  }
  if(req.method==='GET'&&req.url==='/healthz'){send(res,200,{ok:true,mode:'synthetic-api-only'});return}
  if(req.url==='/rehearsal/groups'&&['GET','HEAD'].includes(req.method)){
   res.writeHead(308,{'location':'/rehearsal/groups/','cache-control':'no-store','connection':'close'});res.end();return;
  }
  if(req.url==='/rehearsal'&&['GET','HEAD'].includes(req.method)){
   res.writeHead(308,{'location':'/rehearsal/','cache-control':'no-store','connection':'close'});res.end();return;
  }
  if(assets.has(req.url)){
   if(req.method!=='GET'&&req.method!=='HEAD'){send(res,405,{code:'method-not-allowed'});return}
   const asset=assets.get(req.url);
   res.writeHead(200,{'content-type':asset.type,'content-length':asset.body.length,'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'".replace("connect-src 'none'",req.url==='/rehearsal/demo/'?"connect-src 'self'":"connect-src 'none'"),'connection':'close'});
   res.end(req.method==='HEAD'?undefined:asset.body);return;
  }
  if(typeof req.url!=='string'||req.url.length>512||!req.url.startsWith('/v1/')){send(res,404,{code:'not-found'});return}
  if(!['GET','POST'].includes(req.method)){send(res,405,{code:'method-not-allowed'});return}
  if(req.headers.origin!==undefined||req.headers['sec-fetch-site']==='cross-site'){send(res,403,{code:'origin-denied'});return}
  // Global bounded ingress; do not trust client-provided forwarding headers.
  const bucket=Math.floor(Date.now()/60000);
  if(bucket<epoch){send(res,503,{code:'clock-unavailable'});return}
  if(bucket!==epoch){epoch=bucket;attempts=0}
  if(attempts>=60){send(res,429,{code:'transport-budget'});return}attempts++;
  if(req.method==='POST'&&!/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type']??'')){send(res,415,{code:'unsupported-content-type'});return}
  if(req.headers['content-encoding']!==undefined){send(res,415,{code:'unsupported-encoding'});return}
  const length=req.headers['content-length'];
  if(length!==undefined&&(!/^\d+$/.test(length)||Number(length)>32768)){send(res,413,{code:'payload-too-large'});return}
  let bytes=0,done=false;const chunks=[];
  const timer=setTimeout(()=>{if(!done){done=true;req.destroy()}},timeoutMs);
  res.once('close',()=>clearTimeout(timer));
  req.on('error',()=>{done=true;clearTimeout(timer);send(res,400,{code:'request-error'})});
  req.on('data',chunk=>{if(done)return;bytes+=chunk.length;if(bytes>32768){done=true;clearTimeout(timer);send(res,413,{code:'payload-too-large'});return}chunks.push(chunk)});
  req.on('end',()=>{
   if(done)return;done=true;clearTimeout(timer);
   if(req.method==='GET'&&bytes){send(res,400,{code:'unexpected-body'});return}
   let rawBody;try{rawBody=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks))}catch{send(res,400,{code:'invalid-utf8'});return}
   try{const r=api.public.handle({authorization:req.headers.authorization,origin:req.headers.origin,method:req.method,path:req.url,rawBody});send(res,r.status,r.body)}catch{send(res,500,{code:'internal-error'})}
  });
 });
 server.maxConnections=maxConcurrent*2;
 server.on('checkContinue',(req,res)=>send(res,417,{code:'expectation-failed'}));
 return server;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.env.QS_MODE!=='synthetic-api-only')throw Error('explicit synthetic mode required');
 const port=Number(process.env.PORT||10000);
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('invalid port');
 process.umask(0o077);
 const registration=selectSyntheticRegistration(process.env,()=>loadOrCreateSyntheticCredentials('/var/data'));
 const api=openSyntheticApi(registration);
 const server=createSyntheticServer(api);
 server.listen(port,'0.0.0.0',()=>console.log('Quantum Space synthetic API listening'));
 const stop=()=>{server.close(()=>{api.close();process.exit(0)});server.closeAllConnections()};
 process.once('SIGINT',stop);process.once('SIGTERM',stop);
}
