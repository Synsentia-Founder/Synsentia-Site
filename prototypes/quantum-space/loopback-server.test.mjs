import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {request} from 'node:http';
import {openOfflineApi} from './offline-api.mjs';
import {createLoopbackServer} from './loopback-server.mjs';
const dir=mkdtempSync(join(tmpdir(),'qs-http-'));
const api=openOfflineApi(join(dir,'test.sqlite'),{store:{initialize:true}});
const server=createLoopbackServer(api);
let n=0;
try{
 api.admin.topic('t','Topic');
 const url=await server.start();
 const call=(path,body,options={})=>new Promise((resolve,reject)=>{
  const req=request(url+path,{method:body===undefined?'GET':'POST',...options,headers:{...(body===undefined?{}:{'content-type':'application/json'}),...options.headers}},res=>{let text='';res.setEncoding('utf8');res.on('data',x=>text+=x);res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:JSON.parse(text)}));res.on('error',reject)});
  req.on('error',reject);req.end(body);
 });
 const check=async(name,fn)=>{await fn();n++;console.log('PASS '+name)};
 await check('loopback public read',async()=>{const r=await call('/v1/topics/t/contributions');assert.equal(r.status,200);assert.deepEqual(r.body.items,[]);assert.equal(r.headers['cache-control'],'no-store')});
 await check('guest HTTP submission',async()=>{const r=await call('/v1/contributions',JSON.stringify({contribution:{topic:'t',segments:[{text:'example'}],consent:true}}));assert.equal(r.status,202)});
 await check('admin inaccessible',async()=>assert.equal((await call('/v1/approve','{}')).status,404));
 await check('cross origin denied',async()=>assert.equal((await call('/v1/contributions','{}',{headers:{origin:'https://example.com'}})).status,403));
 await check('untrusted host denied',async()=>assert.equal((await call('/v1/topics/t/contributions',undefined,{headers:{host:'example.com'}})).status,403));
 await check('wrong content type refused',async()=>assert.equal((await call('/v1/contributions','{}',{headers:{'content-type':'text/plain'}})).status,415));
 await check('oversized body refused',async()=>assert.equal((await call('/v1/contributions','x'.repeat(32769))).status,413));
 await check('invalid UTF8 refused',async()=>assert.equal((await call('/v1/contributions',Buffer.from([0xff]))).status,400));
 await check('unsupported method refused',async()=>assert.equal((await call('/v1/topics/t/contributions',undefined,{method:'DELETE'})).status,405));
 await check('discussion intake via HTTP',async()=>{const r=await call('/v1/discussion-intake',JSON.stringify({discussion:{title:'Question',body:'Opening inquiry',consent:true}}));assert.equal(r.status,202);assert.equal((await call('/v1/topics/'+r.body.id)).status,404);assert(api.steward.approveDiscussion(r.body.id,'steward','reviewed'));assert.equal((await call('/v1/topics/'+r.body.id)).body.item.body,'Opening inquiry')});
 console.log(n+' loopback HTTP checks passed');
}finally{await server.close();api.close();rmSync(dir,{recursive:true,force:true})}
