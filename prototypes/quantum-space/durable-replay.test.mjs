import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openStore} from './durable-store.mjs';
const dir=mkdtempSync(join(tmpdir(),'qs-replay-')),path=join(dir,'test.sqlite');
let t=1000,n=0,s;
const options={clock:()=>t,replayTtlMs:100,guestSourceLimit:1};
const key='a'.repeat(64);
const check=(name,fn)=>{fn();n++;console.log('PASS '+name)};
const add=(id,extra={})=>s.admit({id,topicId:'t',source:'transport:a',body:'example',consent:true,replayKey:key,...extra});
try{
 s=openStore(path,{...options,initialize:true});s.topic('t','Topic');
 check('first admission',()=>assert.deepEqual(add('one'),{id:'one',state:'pending',replayed:false}));
 check('retry bypasses active quota',()=>assert.deepEqual(add('two'),{id:'one',state:'pending',replayed:true}));
 check('changed payload conflicts',()=>assert.throws(()=>add('two',{body:'different'}),/replay-conflict/));
 check('different source independent',()=>assert.equal(add('other',{source:'transport:b'}).id,'other'));
 check('restart preserves replay',()=>{s.close();s=openStore(path,options);assert.equal(add('three').id,'one')});
 check('terminal state returned, not resurrected',()=>{s.reject('one','steward','synthetic');assert.deepEqual(add('four'),{id:'one',state:'rejected',replayed:true})});
 check('expiry permits new admission',()=>{t+=100;assert.deepEqual(add('five'),{id:'five',state:'pending',replayed:false})});
 check('invalid key rejected',()=>assert.throws(()=>add('six',{replayKey:'short'}),/invalid-replay-key/));
 console.log(n+' durable replay checks passed');
}finally{s?.close();rmSync(dir,{recursive:true,force:true})}
