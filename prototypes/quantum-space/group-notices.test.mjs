import assert from 'node:assert/strict';
import {webcrypto,generateKeyPairSync} from 'node:crypto';
import {openGroupSession} from './group-session.mjs';
import {openBrowserEnrollment} from './group-browser-enrollment.mjs';
import {createGroupNoticePoller} from './group-notices.mjs';
const api=openGroupSession(':memory:',{journalOptions:{stream:'notice-test',writerKey:generateKeyPairSync('ed25519').privateKey},sessionOptions:{principalLimit:1000}});
let n=0;const clients=[];const check=async(name,fn)=>{await fn();n++;console.log('PASS '+name)};
try{
 await check('insecure browser context refuses enrollment',async()=>assert.rejects(openBrowserEnrollment({crypto:webcrypto,secureContext:false})));
 async function enroll(principal){const c=await openBrowserEnrollment({crypto:webcrypto,secureContext:true});clients.push(c);const material=JSON.parse(c.publicMaterial());assert.deepEqual(Object.keys(material).sort(),['digest','pem']);const r=api.admin.enroll({principal,...material,lifetimeMs:1800000});assert(r.ok);c.acceptReceipt(JSON.stringify(r));return c}
 const a=await enroll('alice'),b=await enroll('bob');
 const act=(c,op,args)=>c.act(api.public,op,args),poll=createGroupNoticePoller((op,args)=>act(b,op,args));
 const r=(await act(a,'create',['Example'])).room;
 await check('notifications disabled by default and require consent',async()=>{assert(!(await poll.poll()).ok);assert(!poll.enable(false));assert(poll.enable(true));assert.deepEqual(await poll.poll(),{ok:true,newInvitations:false,newMessages:false})});
 const i=(await act(a,'invite',[r,'bob'])).invitation;
 await check('new invitation signal contains no content',async()=>assert.deepEqual(await poll.poll(),{ok:true,newInvitations:true,newMessages:false}));
 assert((await act(b,'accept',[i])).ok);await poll.poll();
 await check('new authorized message signal and duplicate suppression',async()=>{assert((await act(a,'post',[r,'Private synthetic text',true])).ok);assert.deepEqual(await poll.poll(),{ok:true,newInvitations:false,newMessages:true});assert.deepEqual(await poll.poll(),{ok:true,newInvitations:false,newMessages:false})});
 await check('departure and opt-out prevent subsequent signals',async()=>{assert((await act(b,'leave',[r])).ok);assert((await act(a,'post',[r,'After departure',true])).ok);assert.deepEqual(await poll.poll(),{ok:true,newInvitations:false,newMessages:false});poll.disable();assert(!(await poll.poll()).ok)});
 await check('disable during outstanding poll discards result',async()=>{let release;const p=createGroupNoticePoller(op=>op==='invitations'?new Promise(r=>{release=r}):Promise.resolve([]));p.enable(true);const result=p.poll();p.disable();release([{id:'synthetic'}]);assert(!(await result).ok)});
 console.log(n+' browser enrollment and notification checks passed');
}finally{for(const c of clients)c.close();api.close()}
