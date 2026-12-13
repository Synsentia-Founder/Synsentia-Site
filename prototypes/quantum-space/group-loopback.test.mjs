import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {createGroupLoopback} from './group-loopback.mjs';
const dir=mkdtempSync(join(tmpdir(),'qs-loopback-group-'));const h=createGroupLoopback(join(dir,'db'));let n=0;
const check=async(name,fn)=>{await fn();n++;console.log('PASS '+name)};
try{
 const url=await h.start();
 const call=(actor,op,args,headers={})=>fetch(url+'/act',{method:'POST',headers:{origin:url,'content-type':'application/json','x-rehearsal-ticket':h.ticket,...headers},body:JSON.stringify({actor,op,args})});
 const act=async(...a)=>{const r=await call(...a);assert.equal(r.status,200);return r.json()};
 const alice='fictional-alice',bob='fictional-bob',eve='fictional-eve';
 await check('local browser assets and restrictive CSP',async()=>{const r=await fetch(url);assert.equal(r.status,200);assert.match(await r.text(),/Connected synthetic rehearsal/);assert.match(r.headers.get('content-security-policy'),/connect-src 'self'/);assert.equal((await fetch(url+'/group-loopback-browser.mjs')).status,200)});
 await check('wrong ticket and origin denied',async()=>{assert.equal((await call(alice,'rooms',[],{'x-rehearsal-ticket':'0'.repeat(64)})).status,403);assert.equal((await call(alice,'rooms',[],{origin:'http://example.invalid'})).status,403)});
 await check('unknown actor and operator action denied',async()=>{assert.equal((await call('real-person','rooms',[])).status,400);assert.equal((await call(alice,'decideAppeal',[])).status,400)});
 const r=(await act(alice,'create',['Example'])).room;
 await check('invitation consent and member-only delivery across HTTP',async()=>{const i=(await act(alice,'invite',[r,bob])).invitation;assert(!(await act(bob,'read',[r,null,10])).ok);assert((await act(bob,'accept',[i])).ok);assert(!(await act(alice,'post',[r,'example',false])).ok);assert((await act(alice,'post',[r,'example',true])).ok);assert.equal((await act(bob,'read',[r,null,10])).items[0].body,'example');assert(!(await act(eve,'read',[r,null,10])).ok)});
 await check('leave removes access',async()=>{assert((await act(bob,'leave',[r])).ok);assert(!(await act(bob,'read',[r,null,10])).ok)});
 console.log(n+' connected group checks passed');
}finally{await h.close();rmSync(dir,{recursive:true,force:true})}
