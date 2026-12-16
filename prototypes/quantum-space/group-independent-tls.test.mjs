import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';import {request} from 'node:https';
import {createIndependentGroupTls,createGroupTlsTransport} from './group-independent-tls.mjs';
import {createIndependentGroupClient} from './group-independent-client.mjs';
const dir=mkdtempSync(join(tmpdir(),'qs-group-tls-'));let server;const clients=[];
try{
 const keyPath=join(dir,'key'),certPath=join(dir,'cert');
 const gen=spawnSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',keyPath,'-out',certPath,'-days','1','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1'],{stdio:'ignore',timeout:15000});assert.equal(gen.status,0);
 const cert=readFileSync(certPath);server=createIndependentGroupTls({mode:'synthetic-group-local-tls',browser:true,tls:{key:readFileSync(keyPath),cert}});
 const origin=await server.start();
 const fetcher=(url,opts,trust=true)=>new Promise((resolve,reject)=>{const req=request(url,{method:opts.method,headers:opts.headers,ca:trust?cert:undefined,rejectUnauthorized:true,timeout:5000},res=>{let data='';res.setEncoding('utf8');res.on('data',b=>data+=b);res.on('end',()=>resolve({status:res.statusCode,json:async()=>JSON.parse(data)}));res.on('error',reject)});req.on('error',reject);req.on('timeout',()=>req.destroy(Error('timeout')));req.end(opts.body)});
 assert.throws(()=>createGroupTlsTransport('http://127.0.0.1:1234'));assert.throws(()=>createGroupTlsTransport('https://example.com'));
 const transport=createGroupTlsTransport(origin,fetcher);
 const asset=await new Promise((resolve,reject)=>{const q=request(origin+'/',{ca:cert},r=>{let body='';r.on('data',x=>body+=x);r.on('end',()=>resolve({status:r.statusCode,headers:r.headers,body}))});q.on('error',reject);q.end()});
 assert.equal(asset.status,200);assert.match(asset.body,/Independent participant/);assert.match(asset.headers['content-security-policy'],/frame-ancestors 'none'/);
 const foreign=await fetcher(origin+'/challenge',{method:'POST',headers:{origin:'https://example.invalid','content-type':'application/json'},body:'{}'});assert.equal(foreign.status,403);
 const sameOrigin=await fetcher(origin+'/challenge',{method:'POST',headers:{origin,'content-type':'application/json'},body:'{}'});assert.equal(sameOrigin.status,400);

 async function enroll(principal){const c=await createIndependentGroupClient();clients.push(c);const r=server.operator.enroll({principal,...c.enrollmentMaterial,lifetimeMs:1800000});assert(r.ok);c.bind(r);return {c,r}}
 const a=await enroll('fictional-alice'),b=await enroll('fictional-bob');
 await assert.rejects(()=>a.c.act(createGroupTlsTransport(origin,(u,o)=>fetcher(u,o,false)),'rooms',[]));
 const act=(x,op,args)=>x.c.act(transport,op,args);
 const r=(await act(a,'create',['Synthetic room'])).room;assert(r);
 assert(!(await act(b,'read',[r,null,10])).ok);const i=(await act(a,'invite',[r,'fictional-bob'])).invitation;assert((await act(b,'accept',[i])).ok);assert((await act(a,'post',[r,'Synthetic TLS message',true])).ok);assert.equal((await act(b,'read',[r,null,10])).items[0].body,'Synthetic TLS message');
 assert(server.operator.revoke(b.r.id));assert(!(await act(b,'rooms',[])).ok);
 console.log('PASS actual trusted local TLS, untrusted certificate denial, independent signed delivery and revocation');
}finally{for(const c of clients)c.close();await server?.close();rmSync(dir,{recursive:true,force:true})}
