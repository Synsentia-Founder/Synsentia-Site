// Loopback-only disposable synthetic browser rehearsal. Never mount on public Render service.
// Browser selects a fictional actor; server signs using ephemeral synthetic keys.
// This is NOT independent browser authentication or real participant enrollment.
import {createServer} from 'node:http';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {openGroupMessagingRehearsal} from './group-messaging-rehearsal.mjs';
export function createGroupLoopback(path,{clock=Date.now}={}){
 const engine=openGroupMessagingRehearsal(path,{clock});
 const ticket=randomBytes(32).toString('hex');
 const actors=new Set(['fictional-alice','fictional-bob','fictional-eve']);
 const operations=new Set(['create','invite','invitations','accept','decline','rooms','post','read','leave','withdraw','activity','moderate']);
 const assets=new Map([['/group-metadata-notices.mjs',['group-metadata-notices.mjs','text/javascript; charset=utf-8']],['/group-kitty-doorbell.mjs',['group-kitty-doorbell.mjs','text/javascript; charset=utf-8']],['/',['group-loopback.html','text/html; charset=utf-8']],['/group-loopback-browser.mjs',['group-loopback-browser.mjs','text/javascript; charset=utf-8']],['/browser-rehearsal.css',['browser-rehearsal.css','text/css; charset=utf-8']]]);
 let count=0,active=0,closed=false;
 const headers={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",'connection':'close'};
 const server=createServer({maxHeaderSize:8192,requestTimeout:5000,headersTimeout:5000},(req,res)=>{
  const send=(status,value)=>{if(!res.destroyed&&!res.writableEnded){res.writeHead(status,{...headers,'content-type':'application/json; charset=utf-8'});res.end(JSON.stringify(value))}};
  const host='127.0.0.1:'+server.address()?.port,origin='http://'+host;
  if(req.headers.host!==host||req.headers['sec-fetch-site']==='cross-site'){send(403,{code:'unavailable'});return}
  if(req.method==='GET'&&assets.has(req.url)){const [file,type]=assets.get(req.url);res.writeHead(200,{...headers,'content-type':type});res.end(readFileSync(new URL('./'+file,import.meta.url)));return}
  if(req.url!=='/act'||req.method!=='POST'){send(404,{code:'unavailable'});return}
  const supplied=req.headers['x-rehearsal-ticket'];
  if(req.headers.origin!==origin||typeof supplied!=='string'||!/^[a-f0-9]{64}$/.test(supplied)||!timingSafeEqual(Buffer.from(ticket),Buffer.from(supplied))){send(403,{code:'unavailable'});return}
  if(req.headers['content-type']!=='application/json'||req.headers['content-encoding']){send(415,{code:'unavailable'});return}
  if(active>=4||count>=200){send(429,{code:'budget'});return}active++;count++;
  let released=false;const release=()=>{if(!released){released=true;active--}};res.once('close',release);res.once('finish',release);
  let size=0,done=false;const chunks=[];const timer=setTimeout(()=>{done=true;req.destroy()},5000);res.once('close',()=>clearTimeout(timer));
  req.on('error',()=>{done=true;clearTimeout(timer)});
  req.on('data',b=>{if(done)return;size+=b.length;if(size>16384){done=true;send(413,{code:'unavailable'});return}chunks.push(b)});
  req.on('end',()=>{clearTimeout(timer);if(done)return;done=true;try{
   const x=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));
   if(!x||!actors.has(x.actor)||!operations.has(x.op)||!Array.isArray(x.args)){send(400,{code:'unavailable'});return}
   send(200,engine.act(x.actor,x.op,x.args));
  }catch{send(400,{code:'unavailable'})}});
 });
 server.maxConnections=12;
 return Object.freeze({ticket,start:()=>new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>resolve('http://127.0.0.1:'+server.address().port))}),close:()=>new Promise(resolve=>{if(closed){resolve();return}closed=true;server.close(()=>{engine.close();resolve()});server.closeAllConnections()})});
}
