// Operator-only, bounded offline encrypted snapshot envelope. No key storage or network.
import {createCipheriv,createDecipheriv,randomBytes,createHash} from 'node:crypto';
import {openSync,closeSync,readFileSync,writeFileSync,fstatSync,fsyncSync,unlinkSync,mkdtempSync,rmSync,lstatSync,constants} from 'node:fs';
import {join} from 'node:path';
import {inspectSnapshot,stageSessionRecovery} from './backup-restore.mjs';
const magic=Buffer.from('QSBAK001','ascii'),maxBytes=64*1024*1024;
const sha=b=>createHash('sha256').update(b).digest('hex');
function checkKey(key){if(!Buffer.isBuffer(key)||key.length!==32)throw Error('32-byte key required')}
function boundedRead(path,limit){
 const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW);
 try{const s=fstatSync(fd);if(!s.isFile()||s.size<1||s.size>limit)throw Error('invalid file size');const b=readFileSync(fd);if(b.length!==s.size||b.length>limit)throw Error('file changed');return b}finally{closeSync(fd)}
}
function exclusiveWrite(path,bytes){
 let fd;
 try{fd=openSync(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);writeFileSync(fd,bytes);fsyncSync(fd)}
 catch(e){if(fd!==undefined){closeSync(fd);fd=undefined;unlinkSync(path)}throw e}
 finally{if(fd!==undefined)closeSync(fd)}
}
export function encryptSessionSnapshot(source,destination,key,{profile='session'}={}){
 checkKey(key);
 // Operator must supply a quiescent, immutable staged snapshot, not a live database.
 const stat=lstatSync(source);if(!stat.isFile()||stat.size>maxBytes)throw Error('invalid snapshot');
 const receipt=inspectSnapshot(source,{profile}),plain=boundedRead(source,maxBytes);
 try{
  if(sha(plain)!==receipt.sha256)throw Error('snapshot changed');
  const nonce=randomBytes(12),header=Buffer.concat([magic,nonce,Buffer.from(receipt.sha256,'hex')]);
  const cipher=createCipheriv('aes-256-gcm',key,nonce,{authTagLength:16});cipher.setAAD(header);
  const envelope=Buffer.concat([header,cipher.update(plain),cipher.final(),cipher.getAuthTag()]);
  exclusiveWrite(destination,envelope);
  return {version:1,algorithm:'AES-256-GCM',ciphertextSha256:sha(envelope),bytes:envelope.length};
 }finally{plain.fill(0)}
}
export function recoverEncryptedSession(source,destination,key,expectedHash,{scratchParent,clock=Date.now,profile='session'}={}){
 checkKey(key);
 if(typeof scratchParent!=='string'||!scratchParent)throw Error('private scratch directory required');
 const root=lstatSync(scratchParent);if(!root.isDirectory()||(root.mode&0o077)!==0)throw Error('private scratch directory required');
 const envelope=boundedRead(source,maxBytes+68);
 if(typeof expectedHash!=='string'||!/^[a-f0-9]{64}$/.test(expectedHash)||sha(envelope)!==expectedHash)throw Error('encrypted checksum mismatch');
 if(envelope.length<=68||!envelope.subarray(0,8).equals(magic))throw Error('invalid envelope');
 const header=envelope.subarray(0,52),nonce=header.subarray(8,20),expectedPlain=header.subarray(20).toString('hex');
 const decipher=createDecipheriv('aes-256-gcm',key,nonce,{authTagLength:16});decipher.setAAD(header);decipher.setAuthTag(envelope.subarray(-16));
 let partial,tail,plain,scratch;
 try{
  partial=decipher.update(envelope.subarray(52,-16));tail=decipher.final();plain=Buffer.concat([partial,tail]);
  if(sha(plain)!==expectedPlain)throw Error('decrypted checksum mismatch');
  scratch=mkdtempSync(join(scratchParent,'qs-decrypt-'));
  const staged=join(scratch,'snapshot.sqlite');exclusiveWrite(staged,plain);
  return stageSessionRecovery(staged,destination,expectedPlain,{clock,profile});
 }finally{partial?.fill(0);tail?.fill(0);plain?.fill(0);if(scratch)rmSync(scratch,{recursive:true,force:true})}
}
