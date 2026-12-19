// Public, nonsecret transport probe. Deliberately no enrollment, database or real credentials.
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
export const MARKER='synsentia-public-disposable-probe-v1';
export function createDisposableProbe({host='synsentia-quantum-space.onrender.com',clock=Date.now}={}){
 const deadline=clock()+1800000;
 let active=0;
 const send=(res,status,body)=>{if(res.destroyed||res.writableEnded)return;const data=JSON.stringify(body);res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; frame-ancestors 'none'",'content-length':Buffer.byteLength(data),connection:'close'});res.end(data)};
 const server=createServer({maxHeaderSize:8192,headersTimeout:5000,requestTimeout:5000,keepAliveTimeout:1000},(req,res)=>{
  if(active>=8){send(res,503,{code:'busy'});return}active++;let freed=false;const free=()=>{if(!freed){freed=true;active--}};res.once('finish',free);res.once('close',free);
  // Health has no secret, state or operator function and permits platform health Host.
  if(req.method==='GET'&&req.url==='/healthz'){send(res,200,{ok:true,mode:'disposable-transport-only',expired:clock()>=deadline});return}
  if(req.headers.host!==host||req.headers.origin!==undefined||req.headers['sec-fetch-site']==='cross-site'){send(res,403,{code:'denied'});return}
  if(clock()>=deadline){send(res,410,{code:'probe-expired'});return}
  if(req.method==='GET'&&req.url==='/transport-probe'){send(res,200,{ok:true,mode:'disposable-transport-only',marker:MARKER});return}
  if(req.method!=='POST'||req.url!=='/transport-probe'){send(res,404,{code:'not-found'});return}
  if(req.headers.authorization!=='Bearer '+MARKER||req.headers['content-type']!=='application/json'||req.headers['content-encoding']!==undefined){send(res,403,{code:'probe-denied'});return}
  let size=0,done=false;const chunks=[];const timer=setTimeout(()=>{done=true;req.destroy()},5000);res.once('close',()=>clearTimeout(timer));
  req.on('error',()=>{done=true;clearTimeout(timer);send(res,400,{code:'denied'})});
  req.on('data',b=>{if(done)return;size+=b.length;if(size>256){done=true;clearTimeout(timer);send(res,413,{code:'too-large'});return}chunks.push(b)});
  req.on('end',()=>{if(done)return;done=true;clearTimeout(timer);if(Buffer.concat(chunks).toString('utf8')!==JSON.stringify({marker:MARKER})){send(res,400,{code:'probe-denied'});return}send(res,200,{ok:true,mode:'disposable-transport-only',headerReceived:true,bodyReceived:true})});
 });
 server.maxConnections=16;server.on('checkContinue',(req,res)=>send(res,417,{code:'denied'}));return server;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const port=Number(process.env.PORT||10000);if(!Number.isInteger(port)||port<1||port>65535)throw Error('invalid port');
 // Dedicated command is the opt-in. No participant or stored-data modules imported.
 const server=createDisposableProbe();server.listen(port,'0.0.0.0',()=>console.log('Disposable public transport probe listening'));
 const stop=()=>{server.close();server.closeAllConnections()};process.once('SIGTERM',stop);process.once('SIGINT',stop);
}
