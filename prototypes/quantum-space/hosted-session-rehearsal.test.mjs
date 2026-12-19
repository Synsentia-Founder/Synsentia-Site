import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {request} from 'node:http';
import {openSessionApi} from './session-api.mjs';import {snapshot,inspectSnapshot,stageRestore} from './backup-restore.mjs';import {createHostedRehearsal} from './hosted-session-rehearsal.mjs';
const dir=mkdtempSync(join(tmpdir(),'qs-hosted-test-')),path=join(dir,'session.sqlite'),snap=join(dir,'snapshot.sqlite'),restored=join(dir,'restored.sqlite');let api,pilot,t=59999,n=0;
const opts={store:{clock:()=>t},rolling:true,rate:{sourceLimit:2,globalLimit:4}};
const check=async(name,fn)=>{await fn();n++;console.log('PASS '+name)};
try{
 api=openSessionApi(path,{...opts,store:{...opts.store,initialize:true}});
 await check('integrated rolling boundary protection',()=>{for(let i=0;i<2;i++)assert.equal(api.public.challenge({source:'a'}).code,'invalid-proof');t++;assert.equal(api.public.challenge({source:'a'}).code,'attempt-budget')});
 const receipt=snapshot(path,snap,{profile:'session-rolling'});stageRestore(snap,restored,receipt.sha256,{profile:'session-rolling'});
 api.close();api=openSessionApi(restored,opts);
 await check('integrated allowance survives restore',()=>assert.equal(api.public.challenge({source:'a'}).code,'attempt-budget'));
 await check('independent withdrawal allowance remains',()=>{api.public.withdraw('','', 'a');const db=new DatabaseSync(restored,{readOnly:true});try{assert.equal(db.prepare('SELECT count(*) n FROM session_withdrawal_ingress_events').get().n,1)}finally{db.close()}});
 api.close();api=null;
 await check('missing rolling tables rejected',()=>{const db=new DatabaseSync(restored);db.exec('DROP TABLE session_ingress_events');db.close();assert.throws(()=>inspectSnapshot(restored,{profile:'session-rolling'}),/incomplete rolling budget schema/)});
 pilot=createHostedRehearsal({mode:'synthetic-hosted-rehearsal',hostHeader:'pilot.example',lockPath:join(dir,'lock'),clock:()=>t});const root=await pilot.start();
 const post=(route,headers={})=>new Promise((resolve,reject)=>{const req=request(root+route,{method:'POST',headers:{host:'pilot.example','content-type':'application/json',...headers},timeout:5000},res=>{res.resume();res.on('end',()=>resolve({status:res.statusCode}));res.on('error',reject)});req.on('error',reject);req.on('timeout',()=>req.destroy(Error('timeout')));req.end('{}')});
 await check('host and browser boundary enforced',async()=>{assert.equal((await post('/v1/session/challenge',{host:'wrong.example'})).status,403);assert.equal((await post('/v1/session/challenge',{origin:'https://example.org'})).status,403)});
 await check('no remote operator endpoint',async()=>assert.equal((await post('/v1/session/enroll')).status,404));
 await check('forwarded addresses do not create allowance',async()=>{for(let i=0;i<60;i++)assert.equal((await post('/v1/session/challenge',{'x-forwarded-for':'192.0.2.'+i})).status,401);assert.equal((await post('/v1/session/challenge',{'x-forwarded-for':'198.51.100.1'})).status,429)});
 console.log(n+' hosted preparation checks passed');
}finally{await pilot?.close();api?.close();rmSync(dir,{recursive:true,force:true})}
