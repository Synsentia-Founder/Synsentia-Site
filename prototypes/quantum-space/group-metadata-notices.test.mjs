import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {openGroupSession} from './group-session.mjs';
import {createIndependentGroupClient} from './group-independent-client.mjs';
import {createMetadataNoticePoller} from './group-metadata-notices.mjs';
import {createKittyDoorbell} from './group-kitty-doorbell.mjs';
const api=openGroupSession(':memory:',{journalOptions:{stream:'metadata-test',writerKey:generateKeyPairSync('ed25519').privateKey},sessionOptions:{principalLimit:1000}});
let n=0;const clients=[];const check=async(name,fn)=>{await fn();n++;console.log('PASS '+name)};
try{
 async function enroll(principal){const c=await createIndependentGroupClient();clients.push(c);c.bind(api.admin.enroll({principal,...c.enrollmentMaterial,lifetimeMs:1800000}));return c}
 const a=await enroll('alice'),b=await enroll('bob'),act=(c,op,args)=>c.act(api.public,op,args);
 const r=(await act(a,'create',['Private title'])).room;
 const poll=createMetadataNoticePoller((op,args)=>{assert.equal(op,'activity');return act(b,op,args)});
 await check('opt-in and baseline',async()=>{assert(!(await poll.poll()).ok);poll.enable(true);assert.deepEqual(await poll.poll(),{ok:true,newInvitations:false,newMessages:false})});
 const i=(await act(a,'invite',[r,'bob'])).invitation;
 await check('invitation metadata only',async()=>{const x=await act(b,'activity',[]);assert.deepEqual(x.invitations,[i]);assert.deepEqual(x.rooms,[]);assert(!JSON.stringify(x).includes('Private title'));assert((await poll.poll()).newInvitations)});
 assert((await act(a,'post',[r,'Before join',true])).ok);assert((await act(b,'accept',[i])).ok);await poll.poll();
 await check('authorized watermark without content or author',async()=>{assert((await act(a,'post',[r,'Private synthetic message',true])).ok);const x=await act(b,'activity',[]);assert.deepEqual(Object.keys(x.rooms[0]).sort(),['epoch','room','watermark']);assert(!JSON.stringify(x).includes('Private'));assert((await poll.poll()).newMessages);assert(!(await poll.poll()).newMessages)});
 await check('departure and opt-out',async()=>{assert((await act(b,'leave',[r])).ok);assert.deepEqual((await act(b,'activity',[])).rooms,[]);assert(!(await poll.poll()).newMessages);poll.disable();assert(!(await poll.poll()).ok)});
 await check('optional silent mascot and generic labels',()=>{const bell=createKittyDoorbell();assert(!bell.signal({ok:true,newMessages:true}));bell.configure({enabled:true,mascot:false});assert(bell.signal({ok:true,newMessages:true}));assert(!bell.state().catVisible);bell.configure({enabled:true,mascot:true});bell.signal({ok:true,newInvitations:true});assert(bell.state().catVisible);bell.configure({enabled:false,mascot:true});assert(!bell.state().catVisible);assert.equal(bell.state().label,'')});
 console.log(n+' metadata and mascot checks passed');
}finally{for(const c of clients)c.close();api.close()}
