import assert from 'node:assert/strict';
import {randomBytes,generateKeyPairSync,createHash} from 'node:crypto';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync,readdirSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {openSessionApi} from './session-api.mjs';
import {snapshot} from './backup-restore.mjs';
import {encryptSessionSnapshot,recoverEncryptedSession} from './encrypted-backup.mjs';
const dir=mkdtempSync(join(tmpdir(),'qs-encrypted-')),db=join(dir,'live.sqlite'),snap=join(dir,'snapshot.sqlite'),enc=join(dir,'encrypted.qsb'),restored=join(dir,'restored.sqlite'),tampered=join(dir,'tampered.qsb');
const key=randomBytes(32),wrong=randomBytes(32),sha=b=>createHash('sha256').update(b).digest('hex');let api,n=0,t=120000;
const check=(name,fn)=>{fn();n++;console.log('PASS '+name)};
try{
 api=openSessionApi(db,{store:{initialize:true,clock:()=>t}});api.admin.topic('t','Synthetic confidential fixture');
 const token=randomBytes(32).toString('hex'),pair=generateKeyPairSync('ed25519');
 const e=api.admin.enroll({principal:'fixture',pem:pair.publicKey.export({type:'spki',format:'pem'}),digest:sha(token),audience:'synsentia-session',scope:'contribute',lifetimeMs:360000});assert(e.ok);
 snapshot(db,snap,{profile:'session'});let receipt;
 check('authenticated encryption and restrictive permissions',()=>{receipt=encryptSessionSnapshot(snap,enc,key);assert.equal(receipt.ciphertextSha256,sha(readFileSync(enc)));assert.equal(statSync(enc).mode&0o777,0o600);assert(!readFileSync(enc).includes(Buffer.from('Synthetic confidential fixture')))});
 check('no overwrite',()=>assert.throws(()=>encryptSessionSnapshot(snap,enc,key)));
 const opts={scratchParent:dir,clock:()=>t};
 check('wrong key denied without plaintext output',()=>{assert.throws(()=>recoverEncryptedSession(enc,restored,wrong,receipt.ciphertextSha256,opts));assert(!existsSync(restored))});
 check('wrong expected checksum denied',()=>assert.throws(()=>recoverEncryptedSession(enc,restored,key,'0'.repeat(64),opts)));
 check('modified ciphertext rejected even with updated checksum',()=>{const b=readFileSync(enc);b[60]^=1;writeFileSync(tampered,b);assert.throws(()=>recoverEncryptedSession(tampered,restored,key,sha(b),opts));assert(!existsSync(restored))});
 check('encrypted restore revokes recovered sessions',()=>{const r=recoverEncryptedSession(enc,restored,key,receipt.ciphertextSha256,opts);assert.equal(r.revoked,1);assert.equal(r.readyForLive,false);assert.equal(r.requiresReconciliation,true)});
 check('temporary plaintext cleanup',()=>assert(!readdirSync(dir).some(s=>s.startsWith('qs-decrypt-'))));
 check('recovery never overwrites destination',()=>assert.throws(()=>recoverEncryptedSession(enc,restored,key,receipt.ciphertextSha256,opts)));
 console.log(n+' encrypted backup checks passed');
}finally{api?.close();key.fill(0);wrong.fill(0);rmSync(dir,{recursive:true,force:true})}
