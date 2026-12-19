// Render staging probe only: no participant database, credentials or public write routes.
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {statSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';
export function createStagingProbe(directory){
 if(!statSync(directory).isDirectory())throw Error('persistent directory required');
 const db=new DatabaseSync(join(directory,'staging-probe.sqlite'));
 db.exec('CREATE TABLE IF NOT EXISTS probe(id INTEGER PRIMARY KEY CHECK(id=1),marker TEXT NOT NULL,starts INTEGER NOT NULL)');
 db.prepare('INSERT INTO probe VALUES(1,?,1) ON CONFLICT(id) DO UPDATE SET starts=starts+1').run(randomUUID());
 const server=createServer({maxHeaderSize:8192,headersTimeout:5000,requestTimeout:5000,keepAliveTimeout:1000},(req,res)=>{
  let status=404,body={code:'not-found'};
  if(req.method==='GET'&&req.url==='/healthz'){
   try{const row=db.prepare('SELECT starts FROM probe WHERE id=1').get();if(!row)throw Error('missing probe');status=200;body={ok:true,mode:'staging-health-only'}}catch{status=503;body={ok:false}}
  }
  if(req.method==='GET'&&req.url==='/staging-persistence'){
   try{const row=db.prepare('SELECT marker,starts FROM probe WHERE id=1').get();if(!row)throw Error('missing probe');status=200;body={mode:'staging-health-only',syntheticMarker:row.marker,startupCount:row.starts}}catch{status=503;body={ok:false}}
  }
  res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','connection':'close'});res.end(JSON.stringify(body));
 });
 server.maxConnections=32;
 return {server,inspect:()=>db.prepare('SELECT marker,starts FROM probe WHERE id=1').get(),close:()=>db.close()};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.env.QS_MODE!=='staging-health-only')throw Error('explicit staging mode required');
 const port=Number(process.env.PORT||10000);
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('invalid port');
 process.umask(0o077);
 const probe=createStagingProbe('/var/data');
 probe.server.listen(port,'0.0.0.0',()=>console.log('Quantum Space staging health probe listening'));
 const stop=()=>{probe.server.close(()=>{probe.close();process.exit(0)});probe.server.closeAllConnections()};
 process.once('SIGTERM',stop);process.once('SIGINT',stop);
}
