// Loopback-only HTTP adapter for synthetic staging; not an internet-facing server.
import {createServer} from 'node:http';
import {TextDecoder} from 'node:util';
export function createLoopbackServer(api,{port=0,requestTimeout=5000,maxConcurrent=16}={}){
 if(!Number.isInteger(port)||port<0||port>65535||!Number.isSafeInteger(requestTimeout)||requestTimeout<1||!Number.isSafeInteger(maxConcurrent)||maxConcurrent<1)throw Error('invalid listener configuration');
 let active=0;
 const send=(res,status,body)=>{
  if(res.destroyed||res.writableEnded)return;
  const payload=JSON.stringify(body);
  res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; frame-ancestors 'none'",'content-length':Buffer.byteLength(payload),'connection':'close'});
  res.end(payload);
 };
 const server=createServer({maxHeaderSize:8192,requestTimeout,headersTimeout:requestTimeout,keepAliveTimeout:1000},(req,res)=>{
  if(active>=maxConcurrent){send(res,503,{code:'busy'});return}
  active++;
  let released=false;const release=()=>{if(!released){released=true;active--}};
  res.once('close',release);res.once('finish',release);
  // Deny cross-origin browser requests and DNS rebinding. No forwarded headers trusted.
  const host='127.0.0.1:'+server.address().port;
  if(req.headers.host!==host||req.headers.origin!==undefined||req.headers['sec-fetch-site']==='cross-site'){send(res,403,{code:'origin-denied'});return}
  if(!['GET','POST'].includes(req.method)){send(res,405,{code:'method-not-allowed'});return}
  if(typeof req.url!=='string'||req.url.length>512||!req.url.startsWith('/v1/')){send(res,404,{code:'not-found'});return}
  if(req.method==='POST'&&!/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type']??'')){send(res,415,{code:'unsupported-content-type'});return}
  if(req.headers['content-encoding']!==undefined){send(res,415,{code:'unsupported-encoding'});return}
  const length=req.headers['content-length'];
  if(length!==undefined&&(!/^\d+$/.test(length)||Number(length)>32768)){send(res,413,{code:'payload-too-large'});return}
  let bytes=0,done=false;const chunks=[];
  const timer=setTimeout(()=>{if(!done){done=true;send(res,408,{code:'request-timeout'});req.destroy()}},requestTimeout);
  res.once('close',()=>clearTimeout(timer));
  req.on('error',()=>{done=true;clearTimeout(timer);send(res,400,{code:'request-error'})});
  req.on('data',chunk=>{
   if(done)return;
   bytes+=chunk.length;
   if(bytes>32768){done=true;clearTimeout(timer);send(res,413,{code:'payload-too-large'});return}
   chunks.push(chunk);
  });
  req.on('end',()=>{
   if(done)return;done=true;clearTimeout(timer);
   if(req.method==='GET'&&bytes){send(res,400,{code:'unexpected-body'});return}
   let rawBody;try{rawBody=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks))}catch{send(res,400,{code:'invalid-utf8'});return}
   try{
    const r=api.public.handle({method:req.method,path:req.url,rawBody,source:req.socket.remoteAddress});
    send(res,r.status,r.body);
   }catch{send(res,500,{code:'internal-error'})}
  });
 });
 server.maxConnections=maxConcurrent*2;
 server.on('checkContinue',(req,res)=>send(res,417,{code:'expectation-failed'}));
 return Object.freeze({
  async start(){await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',()=>{server.removeListener('error',reject);resolve()})});return 'http://127.0.0.1:'+server.address().port},
  async close(){await new Promise((resolve,reject)=>{server.close(e=>e?reject(e):resolve());server.closeAllConnections()})}
 });
}
