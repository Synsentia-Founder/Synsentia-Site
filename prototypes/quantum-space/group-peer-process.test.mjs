import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {openGroupSession} from './group-session.mjs';
import {startSyntheticPeer} from './group-peer-process.mjs';
import {createSyntheticEnrollmentDesk} from './group-enrollment-desk.mjs';
const api=openGroupSession(':memory:',{journalOptions:{stream:'peer-test',writerKey:generateKeyPairSync('ed25519').privateKey},sessionOptions:{principalLimit:1000}});
const desk=createSyntheticEnrollmentDesk(api.admin),a=startSyntheticPeer(api),b=startSyntheticPeer(api);
try{
 const slot=desk.offer('fictional-alice');assert(desk.submit(slot,await a.material()));assert(!desk.approve(slot,false).ok);const ar=desk.approve(slot,true);assert(ar.ok);assert(!desk.approve(slot,true).ok);await a.bind(ar);
 const bs=desk.offer('fictional-bob');assert(desk.submit(bs,await b.material()));const br=desk.approve(bs,true);assert(br.ok);await b.bind(br);
 const r=(await a.act('create',['Example'])).room;assert(r);assert(!(await b.act('read',[r,null,10])).ok);
 const i=(await a.act('invite',[r,'fictional-bob'])).invitation;assert((await b.act('accept',[i])).ok);
 assert((await a.act('post',[r,'Synthetic peer greeting',true])).ok);assert.equal((await b.act('read',[r,null,10])).items[0].body,'Synthetic peer greeting');
 assert(api.admin.revoke(br.id));assert(!(await b.act('rooms',[])).ok);
 console.log('PASS separate process enrollment, delivery, prejoin denial and revocation');
}finally{a.close();b.close();api.close()}
