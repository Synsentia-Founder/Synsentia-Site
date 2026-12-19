import assert from 'node:assert/strict';
import {webcrypto,generateKeyPairSync} from 'node:crypto';
import {openGroupSession} from './group-session.mjs';
import {createIndependentGroupClient} from './group-independent-client.mjs';
let t=100000,n=0;
const api=openGroupSession(':memory:',{clock:()=>t,journalOptions:{stream:'independent-test',writerKey:generateKeyPairSync('ed25519').privateKey},sessionOptions:{principalLimit:1000}});
const check=async(name,fn)=>{await fn();n++;console.log('PASS '+name)};
const clients=[];
try{
 async function enroll(principal){const c=await createIndependentGroupClient({crypto:webcrypto,clock:()=>t});clients.push(c);const receipt=api.admin.enroll({principal,...c.enrollmentMaterial,lifetimeMs:10000});assert(receipt.ok);c.bind(receipt);return {c,receipt}}
 const alice=await enroll('fictional-alice'),bob=await enroll('fictional-bob'),eve=await enroll('fictional-eve');
 const act=(a,op,args)=>a.c.act(api.public,op,args);
 await check('only public enrollment material exposed',()=>{assert.deepEqual(Object.keys(alice.c.enrollmentMaterial).sort(),['digest','pem']);assert.notEqual(alice.c.enrollmentMaterial.pem,bob.c.enrollmentMaterial.pem);assert(!Object.hasOwn(alice.c,'token'))});
 const r=(await act(alice,'create',['Example'])).room;
 await check('independent clients exchange signed synthetic message',async()=>{const i=(await act(alice,'invite',[r,'fictional-bob'])).invitation;assert((await act(bob,'accept',[i])).ok);assert((await act(alice,'post',[r,'Synthetic hello',true])).ok);assert.equal((await act(bob,'read',[r,null,10])).items[0].body,'Synthetic hello');assert(!(await act(eve,'read',[r,null,10])).ok)});
 await check('client rejects substituted challenge before signing',async()=>{let executed=false;const transport={challenge:async q=>({...api.public.challenge(q),message:'substituted'}),execute:()=>{executed=true}};await assert.rejects(alice.c.act(transport,'rooms',[]),/binding mismatch/);assert(!executed)});
 await check('captured signed operation cannot replay',async()=>{let request;const transport={challenge:api.public.challenge,execute:q=>{request=q;return api.public.execute(q)}};assert((await alice.c.act(transport,'post',[r,'Replay test',true])).ok);assert(!api.public.execute(request).ok)});
 await check('revocation denies independently held credentials',async()=>{assert(api.admin.revoke(bob.receipt.id));assert(!(await act(bob,'rooms',[])).ok)});
 await check('closed and expired clients refuse use',async()=>{eve.c.close();await assert.rejects(act(eve,'rooms',[]),/inactive/);t+=10000;await assert.rejects(act(alice,'rooms',[]),/inactive/)});
 console.log(n+' independent client checks passed');
}finally{for(const c of clients)c.close();api.close()}
