import assert from 'node:assert/strict';
import {openStore} from './durable-store.mjs';
import {openDiscussionIntake} from './discussion-intake.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const dir=mkdtempSync(join(tmpdir(),'qs-intake-')),path=join(dir,'test.sqlite');
let t=1000,n=0,s,i;
const check=(name,fn)=>{fn();n++;console.log('PASS '+name)};
const form={title:'An inquiry',body:'What can we learn?',consent:true};
try{
 s=openStore(path,{initialize:true,clock:()=>t});i=openDiscussionIntake(path,{clock:()=>t});
 let first;
 check('guest gets two per rolling day',()=>{first=i.submit('guest',form);assert(first.ok);assert(i.submit('guest',form).ok);assert.equal(i.submit('guest',form).code,'discussion-limit')});
 check('pending is not public',()=>assert.equal(i.publicRead(first.id),null));
 check('approval creates topic and opening text',()=>{assert(i.approve(first.id,'steward','reviewed'));assert.equal(i.publicRead(first.id).body,form.body);assert(s.admit({id:'reply',topicId:first.id,source:'reply',body:'reply',consent:true}))});
 check('approval does not replenish quota',()=>assert.equal(i.submit('guest',form).code,'discussion-limit'));
 check('registered allowance shared across transports',()=>{for(let j=0;j<5;j++)assert(i.submit('source'+j,form,'registered').ok);assert.equal(i.submit('new',form,'registered').code,'discussion-limit')});
 check('established allowance ten',()=>{i.establish('established',true);for(let j=0;j<10;j++)assert(i.submit('source',form,'established').ok);assert.equal(i.submit('source',form,'established').code,'discussion-limit')});
 check('cannot self-assign tier',()=>assert.equal(i.submit('other',{...form,tier:'established'}).code,'invalid-intake'));
 check('consent required',()=>assert.equal(i.submit('other',{...form,consent:false}).code,'invalid-intake'));
 check('invalid body safely rejected',()=>assert.equal(i.submit('other',{title:'x',consent:true}).code,'invalid-intake'));
 i.close();i=openDiscussionIntake(path,{clock:()=>t});
 check('restart preserves quota',()=>assert.equal(i.submit('guest',form).code,'discussion-limit'));
 check('rolling day boundary',()=>{t+=86400000;assert(i.submit('guest',form).ok)});
 check('rejection not public',()=>{const r=i.submit('other',form);assert(i.reject(r.id,'steward','reviewed'));assert.equal(i.publicRead(r.id),null)});
 console.log(n+' discussion intake checks passed');
}finally{i?.close();s?.close();rmSync(dir,{recursive:true,force:true})}
