import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {openRollingBudget} from './rolling-attempt.mjs';
const dir=mkdtempSync(join(tmpdir(),'qs-rolling-')),path=join(dir,'test.sqlite');let t=59999,a,b,n=0;
const opts={clock:()=>t,sourceLimit:2,globalLimit:4};
const check=(name,fn)=>{fn();n++;console.log('PASS '+name)};
try{
 a=openRollingBudget(path,opts);
 check('initial allowance',()=>{assert(a.allow('a'));assert(a.allow('a'));assert(!a.allow('a'))});
 check('calendar boundary does not refill allowance',()=>{t++;assert(!a.allow('a'))});
 check('second connection shares allowance',()=>{b=openRollingBudget(path,opts);assert(!b.allow('a'));assert(b.allow('b'));assert(b.allow('c'));assert(!a.allow('d'))});
 check('configuration mismatch fails closed',()=>assert.throws(()=>openRollingBudget(path,{...opts,sourceLimit:3}),/configuration mismatch/));
 check('restart preserves allowance',()=>{b.close();b=null;a.close();a=openRollingBudget(path,opts);assert(!a.allow('a'));assert(!a.allow('d'))});
 check('clock rollback denied',()=>{t--;assert(!a.allow('fresh'));t++});
 check('exact rolling expiry permits only elapsed slots',()=>{t=119999;assert(a.allow('a'));assert(a.allow('a'));assert(!a.allow('d'));t++;assert(a.allow('d'))});
 check('separate withdrawal namespace',()=>{b=openRollingBudget(path,{...opts,namespace:'session_withdrawal_ingress'});assert(b.allow('a'))});
 console.log(n+' rolling attempt checks passed');
}finally{b?.close();a?.close();rmSync(dir,{recursive:true,force:true})}
