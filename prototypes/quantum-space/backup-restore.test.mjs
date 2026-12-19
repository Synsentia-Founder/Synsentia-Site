import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {generateKeyPairSync} from 'node:crypto';
import {openOfflineApi,contributionBinding} from './offline-api.mjs';
import {snapshot,stageRestore,inspectSnapshot} from './backup-restore.mjs';
const dir=mkdtempSync(join(tmpdir(),'qs-restore-')),source=join(dir,'source.sqlite'),backup=join(dir,'backup.sqlite'),restored=join(dir,'restored.sqlite');
let api,n=0,receipt;
const check=(name,fn)=>{fn();n++;console.log('PASS '+name)};
const call=(path,body,method='POST')=>api.public.handle({method,path,source:'test',rawBody:JSON.stringify(body)});
try{
 api=openOfflineApi(source,{store:{initialize:true}});api.admin.topic('t','Topic');
 const r=call('/v1/contributions',{contribution:{topic:'t',segments:[{text:'preserved'}],consent:true}});
 assert.equal(r.status,202);api.steward.approve(r.body.id,'steward','reviewed');const lease=api.worker.reserve();api.worker.publishNative(lease.id,lease.lease);
 const pem=generateKeyPairSync('ed25519').publicKey.export({type:'spki',format:'pem'}),kid=api.admin.enroll('test',pem).kid;api.admin.revoke(kid);
 const pending=call('/v1/discussion-intake',{discussion:{title:'Pending',body:'Private',consent:true}});assert.equal(pending.status,202);
 check('consistent snapshot from open database',()=>{receipt=snapshot(source,backup);assert.equal(receipt.sha256.length,64)});
 check('never overwrite existing backup',()=>assert.throws(()=>snapshot(source,backup)));
 check('incorrect digest rejected',()=>assert.throws(()=>stageRestore(backup,restored,'0'.repeat(64))));
 check('restore staged and verified',()=>assert.deepEqual(stageRestore(backup,restored,receipt.sha256),receipt));
 check('never overwrite existing restored database',()=>assert.throws(()=>stageRestore(backup,restored,receipt.sha256)));
 api.close();api=openOfflineApi(restored);
 check('published content recovered',()=>assert.equal(call('/v1/topics/t/contributions',{},'GET').body.items[0].body,'preserved'));
 check('revoked key remains revoked',()=>assert.equal(call('/v1/challenge',{kid,binding:contributionBinding({})}).status,404));
 check('pending intake remains private',()=>{assert.equal(call('/v1/topics/'+pending.body.id,{},'GET').status,404);assert.equal(api.steward.discussionPending()[0].id,pending.body.id)});
 console.log(n+' backup restoration checks passed');
}finally{api?.close();rmSync(dir,{recursive:true,force:true})}
