import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openStore} from './durable-store.mjs';
const dir=mkdtempSync(join(tmpdir(),'qs-admission-'));let t=1000,s,n=0;
const check=(label,fn)=>{fn();n++;console.log('PASS '+label)};
const opts={clock:()=>t,guestSourceLimit:2,guestCapacity:4,guestAdmissionLimit:5,establishedCapacity:2,limit:3,topicLimit:3};
const path=join(dir,'test.db');
const add=(id,source,cohort='guest')=>s.admit({id,topicId:'one',source,cohort,body:'synthetic',consent:true});
try{
 s=openStore(path,{...opts,initialize:true});s.topic('one','One');
 check('source active capacity persists across restart',()=>{add('a1','a');add('a2','a');s.close();s=openStore(path,opts);assert.throws(()=>add('a3','a'),/source-full/)});
 check('rotating sources cannot exceed guest capacity',()=>{add('b1','b');add('c1','c');assert.throws(()=>add('d1','d'),/group-full/)});
 check('established capacity isolated',()=>{add('e1','e','established');add('e2','e','established');assert.throws(()=>add('e3','f','established'),/group-full/)});
 check('approval does not release admission capacity',()=>{for(const id of ['a1','a2','b1','c1','e1','e2'])s.approve(id,'steward','synthetic');assert.throws(()=>add('d1','d'),/group-full/)});
 check('group fairness and source rotation survive restart',()=>{let r=s.reserve();assert.equal(r.id,'a1');s.publishNative(r.id,r.lease);s.close();s=openStore(path,opts);r=s.reserve();assert.equal(r.id,'e1');s.publishNative(r.id,r.lease);r=s.reserve();assert.equal(r.id,'b1');s.publishNative(r.id,r.lease);assert.equal(s.reserve(),null)});
 check('publication frees active slot but not rolling admission budget',()=>{add('d1','d');assert.throws(()=>add('d2','d'),/admission-budget/)});
 check('rolling admission budget expires',()=>{t+=3600000;assert.equal(add('d2','d'),'d2')});
 console.log(n+' durable admission checks passed');
}finally{if(s)s.close();rmSync(dir,{recursive:true,force:true})}
