// Operator-only content-addressed copy. Private directory must be controlled by operator.
// This binds inspected bytes to an expected digest, not their provenance or freshness.
import {openSync,closeSync,fstatSync,lstatSync,readFileSync,writeFileSync,fsyncSync,unlinkSync,constants} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
export function stageEvidenceCopy(source,privateDir,expectedHash,{differentFrom}={}){
 if(typeof expectedHash!=='string'||!/^[a-f0-9]{64}$/.test(expectedHash))throw Error('invalid digest');
 const root=lstatSync(privateDir);if(!root.isDirectory()||(root.mode&0o077)!==0)throw Error('private directory required');
 const fd=openSync(source,constants.O_RDONLY|constants.O_NOFOLLOW);
 let bytes;
 try{
  const before=fstatSync(fd);
  if(!before.isFile()||before.size<1||before.size>64*1024*1024)throw Error('invalid evidence file');
  if(differentFrom){const other=lstatSync(differentFrom);if(!other.isFile()||(other.dev===before.dev&&other.ino===before.ino))throw Error('aliased evidence')}
  bytes=readFileSync(fd);const after=fstatSync(fd);
  if(bytes.length!==before.size||after.size!==before.size||after.mtimeMs!==before.mtimeMs||hash(bytes)!==expectedHash)throw Error('evidence changed or digest mismatch');
 }finally{closeSync(fd)}
 const path=join(privateDir,expectedHash+'.sqlite');let out;
 try{out=openSync(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o400);writeFileSync(out,bytes);fsyncSync(out)}
 catch(e){if(out!==undefined){closeSync(out);out=undefined;unlinkSync(path)}throw e}
 finally{if(out!==undefined)closeSync(out);bytes?.fill(0)}
 return {path,sha256:expectedHash,requiresIndependentProvenance:true};
}
