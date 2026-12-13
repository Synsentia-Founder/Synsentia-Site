// Offline independent checkpoint receipt. Witness is a distinct operator/key custody boundary.
// Never send message contents, participant keys or bearer tokens.
import {verifyEvidence,attestEvidence} from './group-evidence.mjs';
import {openSync,writeFileSync,fsyncSync,closeSync,constants,readFileSync,lstatSync} from 'node:fs';
export function preserveWitnessReceipt(path,input,witnessPrivateKey){
 const checkpoint=attestEvidence({stream:input.stream,count:input.expectedCount,head:input.expectedHead,cutoff:input.requiredCutoff,referenceHash:input.referenceHash},witnessPrivateKey);
 verifyEvidence({...input,checkpoint});
 const fd=openSync(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);
 try{writeFileSync(fd,JSON.stringify(checkpoint)+'\n');fsyncSync(fd)}finally{closeSync(fd)}
 return checkpoint;
}
export function readWitnessReceipt(path,anchors){
 const st=lstatSync(path);if(!st.isFile()||(st.mode&0o077)!==0||st.size>4096)throw Error('invalid private receipt');
 const checkpoint=JSON.parse(readFileSync(path,'utf8'));
 return verifyEvidence({...anchors,checkpoint});
}
