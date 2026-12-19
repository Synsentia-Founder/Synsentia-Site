import assert from 'node:assert/strict';
import {openOfflineApi} from './offline-api.mjs';
let t=1000,n=0;
const api=openOfflineApi(':memory:',{store:{initialize:true},rateClock:()=>t});
const call=(source,path='/v1/withdrawals')=>api.public.handle({method:'POST',path,source,rawBody:'{}'});
const check=(name,fn)=>{fn();n++;console.log('PASS '+name)};
try{
 check('malformed sensitive requests consume budget',()=>{for(let i=0;i<12;i++)assert.equal(call('a').status,400);assert.equal(call('a').status,429)});
 check('budget shared across sensitive endpoints',()=>assert.equal(call('a','/v1/challenge').status,429));
 check('other source retains capacity',()=>assert.equal(call('b').status,400));
 check('new minute restores capacity',()=>{t=60000;assert.equal(call('a').status,400)});
 check('global cap bounds distributed attempts',()=>{for(let i=0;i<239;i++)assert.equal(call('source'+i).status,400);assert.equal(call('overflow').status,429)});
 check('clock rollback fails closed',()=>{t=59000;assert.equal(call('fresh').status,429)});
 console.log(n+' attempt budget checks passed');
}finally{api.close()}
