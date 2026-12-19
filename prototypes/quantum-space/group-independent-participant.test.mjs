import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {openGroupSession} from './group-session.mjs';
import {createSyntheticEnrollmentDesk} from './group-enrollment-desk.mjs';
import {openIndependentParticipant} from './group-independent-participant.mjs';
let now=1000000;const clock=()=>now;
const engine=openGroupSession(':memory:',{clock,journalOptions:{stream:'independent-controller-test',writerKey:generateKeyPairSync('ed25519').privateKey}});
const desk=createSyntheticEnrollmentDesk(engine.admin,{clock});
let delay=false,release,entered;
const transport={challenge:q=>engine.public.challenge(q),async execute(q){const result=engine.public.execute(q);if(delay&&q.op==='read'){delay=false;entered();await new Promise(r=>{release=r})}return result}};
const clients=[];
async function enroll(name){const c=await openIndependentParticipant({transport,secureContext:true,clock});clients.push(c);assert.equal(await c.refresh(),false);const slot=desk.offer(name);const material=JSON.parse(c.publicMaterial());assert.deepEqual(Object.keys(material).sort(),['digest','pem']);assert(desk.submit(slot,material));assert(!desk.approve(slot,false).ok);const receipt=desk.approve(slot,true);assert(receipt.ok);c.acceptReceipt(JSON.stringify(receipt));return {c,receipt}}
try{
 const {c:a}=await enroll('fictional-alice'),{c:b,receipt:br}=await enroll('fictional-bob'),{c:e}=await enroll('fictional-eve');
 assert(await a.create('Fictional group'));const room=a.snapshot().groups[0].id;
 assert(await a.select(room));assert(await a.post('Before invitation',true));assert(await a.invite('fictional-bob'));assert(await b.refresh());assert.equal(b.snapshot().invitations.length,1);
 assert(await b.accept(b.snapshot().invitations[0].id));assert(await b.select(room));assert.equal(b.snapshot().items.length,0);
 assert(b.enableNotices(true));assert.deepEqual(await b.activity(),{ok:true,newInvitations:false,newMessages:false});
 assert(await a.post('New fictional message',true));assert((await b.activity()).newMessages);assert.equal(b.snapshot().items.length,0);assert(await b.read());assert.equal(b.snapshot().items[0].body,'New fictional message');
 assert(await e.refresh());assert.equal(e.snapshot().groups.length,0);assert.equal(await e.select(room),false);
 assert(engine.admin.revoke(br.id));assert.equal(await b.read(),false);assert.equal(b.snapshot().items.length,0);assert.equal(b.snapshot().groups.length,0);
 delay=true;const started=new Promise(r=>{entered=r});const pending=a.read();await started;a.close();release();assert.equal(await pending,false);assert.equal(a.snapshot().items.length,0);assert.equal(a.snapshot().state,'closed');
 now+=1800001;assert.equal(await e.refresh(),false);assert.equal(e.snapshot().groups.length,0);
 console.log('PASS independent controller: operator consent, no actor selection, prejoin denial, signed exchange, metadata-only activity, revocation, expiry and delayed-response fencing');
}finally{for(const c of clients)c.close();engine.close()}
