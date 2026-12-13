import assert from 'node:assert/strict';
import {openGroupSession,groupBinding} from './group-session.mjs';
import {snapshot} from './backup-restore.mjs';
import {encryptSessionSnapshot,recoverEncryptedSession} from './encrypted-backup.mjs';
import {generateKeyPairSync,randomBytes,createHash,sign} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
const dir=mkdtempSync(join(tmpdir(),'qs-group-backup-')),src=join(dir,'src'),snap=join(dir,'snap'),enc=join(dir,'enc'),rest=join(dir,'rest');
let t=100000000,n=0,a,b;const key=randomBytes(32),opts={clock:()=>t,sessionOptions:{principalLimit:1000}};
const check=(name,fn)=>{fn();n++;console.log('PASS '+name)};
function credential(api,p){const pair=generateKeyPairSync('ed25519'),token=randomBytes(32).toString('hex');const e=api.admin.enroll({principal:p,pem:pair.publicKey.export({type:'spki',format:'pem'}),digest:createHash('sha256').update(token).digest('hex'),lifetimeMs:3600000});assert(e.ok);return {...e,token,key:pair.privateKey}}
function call(api,e,op,args){const c=api.public.challenge({id:e.id,token:e.token,binding:groupBinding(op,args)});assert(c.ok);return api.public.execute({id:e.id,token:e.token,nonce:c.nonce,signature:sign(null,Buffer.from(c.message),e.key).toString('base64'),op,args})}
try{
 a=openGroupSession(src,opts);const alice=credential(a,'alice'),bob=credential(a,'bob'),room=call(a,alice,'create',['Private']).room;
 assert(call(a,bob,'accept',[call(a,alice,'invite',[room,'bob']).invitation]).ok);
 assert(call(a,alice,'post',[room,'synthetic secret',true]).ok);a.close();a=null;
 let receipt;
 check('group snapshot and encryption',()=>{snapshot(src,snap,{profile:'group'});receipt=encryptSessionSnapshot(snap,enc,key,{profile:'group'});assert.equal(receipt.algorithm,'AES-256-GCM')});
 check('wrong key rejected',()=>assert.throws(()=>recoverEncryptedSession(enc,rest,randomBytes(32),receipt.ciphertextSha256,{scratchParent:dir,clock:()=>t,profile:'group'})));
 check('recovery stages and invalidates sessions',()=>{const r=recoverEncryptedSession(enc,rest,key,receipt.ciphertextSha256,{scratchParent:dir,clock:()=>t,profile:'group'});assert.equal(r.revoked,2);assert.equal(r.readyForLive,false);assert.equal(r.requiresReconciliation,true)});
 b=openGroupSession(rest,opts);
 check('old credentials rejected',()=>assert(!b.public.challenge({id:alice.id,token:alice.token,binding:groupBinding('rooms',[])}).ok));
 check('synthetic reconciliation rehearsal preserves access restrictions',()=>{const fresh=credential(b,'alice'),outsider=credential(b,'eve');assert.equal(call(b,fresh,'read',[room,null,50]).items[0].body,'synthetic secret');assert(!call(b,outsider,'read',[room,null,50]).ok)});
 console.log(n+' group backup checks passed');
}finally{a?.close();b?.close();key.fill(0);rmSync(dir,{recursive:true,force:true})}
