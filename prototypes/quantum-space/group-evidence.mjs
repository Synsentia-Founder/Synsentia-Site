// Offline research prototype: authenticated sequence of opaque event commitments.
// No production event capture, key custody, or recovery release authority.
import {createHash,sign,verify,createPublicKey} from 'node:crypto';
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const label=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const kinds=new Set(['membership','ownership','withdrawal','moderation','expiry','closure','invitation','appeal','quota','session','policy']);
const zero='0'.repeat(64),sha=v=>createHash('sha256').update(v).digest('hex');
const bytes=v=>Buffer.from(JSON.stringify(v),'utf8');
const safe=v=>Number.isSafeInteger(v)&&v>=0;
function eventBytes(e){return bytes(['qs-evidence-event-v1',e.stream,e.seq,e.previous,e.kind,e.commitment,e.at])}
function checkpointBytes(c){return bytes(['qs-evidence-checkpoint-v1',c.stream,c.count,c.head,c.cutoff,c.referenceHash])}
function publicKey(k){const key=k?.type==='public'?k:createPublicKey(k);if(key.asymmetricKeyType!=='ed25519')throw Error('Ed25519 required');return key}
function keyId(k){return sha(publicKey(k).export({type:'spki',format:'der'}))}
function proof(k,payload,s){return typeof s==='string'&&/^[A-Za-z0-9+/]{86}==$/.test(s)&&verify(null,payload,publicKey(k),Buffer.from(s,'base64'))}
export function appendEvidence(events,{stream,kind,commitment,at},writer){
 if(!Array.isArray(events)||events.length>=100000||!label(stream)||!kinds.has(kind)||!hex(commitment)||!safe(at))throw Error('invalid event');
 const prior=events.at(-1);
 if(prior&&(prior.stream!==stream||at<prior.at||prior.seq!==events.length))throw Error('invalid sequence');
 const e={stream,seq:events.length+1,previous:prior?.hash??zero,kind,commitment,at};
 e.hash=sha(eventBytes(e));e.signature=sign(null,eventBytes(e),writer).toString('base64');return Object.freeze(e);
}
export function attestEvidence({stream,count,head,cutoff,referenceHash},witness){
 const c={stream,count,head,cutoff,referenceHash};
 if(!label(stream)||!safe(count)||count>100000||!safe(cutoff)||!hex(head)||!hex(referenceHash))throw Error('invalid checkpoint');
 return Object.freeze({...c,signature:sign(null,checkpointBytes(c),witness).toString('base64')});
}
export function verifyCheckpoint({checkpoint,stream,writerKey,witnessKey,expectedCount,expectedHead,requiredCutoff,referenceHash}){
 // Expected count/head/cutoff and witness key MUST be obtained independently, not from the candidate.
 if(!label(stream)||!safe(expectedCount)||expectedCount>100000||!hex(expectedHead)||!safe(requiredCutoff)||!hex(referenceHash)||keyId(writerKey)===keyId(witnessKey))throw Error('invalid trust anchors');
 if(!checkpoint||checkpoint.stream!==stream||checkpoint.count!==expectedCount||checkpoint.head!==expectedHead||checkpoint.cutoff!==requiredCutoff||checkpoint.referenceHash!==referenceHash||!proof(witnessKey,checkpointBytes(checkpoint),checkpoint.signature))throw Error('checkpoint mismatch');
 return Object.freeze({count:expectedCount,head:expectedHead,cutoff:requiredCutoff});
}
export function verifyEvidence(input){
 const {events,stream,writerKey,expectedCount,expectedHead,requiredCutoff,referenceHash}=input;
 verifyCheckpoint(input);
 if(!Array.isArray(events)||events.length!==expectedCount)throw Error('checkpoint mismatch');
 const previous=verifyWriterChain(events,stream,writerKey,requiredCutoff);
 if(previous!==expectedHead)throw Error('head mismatch');
 return Object.freeze({verified:true,count:expectedCount,head:previous,cutoff:requiredCutoff,referenceHash,readyForLive:false,requiresCaptureAudit:true});
}

// Internal consistency only. A valid prefix may be older than the last committed state.
export function verifyWriterChain(events,stream,writerKey,requiredCutoff=Number.MAX_SAFE_INTEGER){
 if(!Array.isArray(events)||events.length>100000||!label(stream)||!safe(requiredCutoff))throw Error('invalid event history');
 const key=publicKey(writerKey);
 let previous=zero,last=0;
 for(let i=0;i<events.length;i++){
  const e=events[i];
  if(!e||e.stream!==stream||e.seq!==i+1||e.previous!==previous||!kinds.has(e.kind)||!hex(e.commitment)||!safe(e.at)||e.at<last||e.at>requiredCutoff||e.hash!==sha(eventBytes(e))||!proof(key,eventBytes(e),e.signature))throw Error('event chain mismatch');
  previous=e.hash;last=e.at;
 }
 return previous;
}
