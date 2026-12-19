import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,statSync,chmodSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {loadOrCreateSyntheticCredentials,runSyntheticDrill} from './synthetic-operator.mjs';
import {openSyntheticApi} from './synthetic-api.mjs';
import {createSyntheticServer} from './render-synthetic-api.mjs';
const dir=mkdtempSync(join(tmpdir(),'qs-operator-'));let api,server,n=0;
const check=async(name,fn)=>{await fn();n++;console.log('PASS '+name)};
try{
 const c=loadOrCreateSyntheticCredentials(dir);
 await check('credentials persist without regeneration',()=>assert.deepEqual(loadOrCreateSyntheticCredentials(dir),c));
 const path=join(dir,'synthetic-operator','credentials.json');
 await check('credential file permissions restricted',()=>assert.equal(statSync(path).mode&0o777,0o600));
 await check('unsafe permissions rejected',()=>{chmodSync(path,0o644);try{assert.throws(()=>loadOrCreateSyntheticCredentials(dir),/private/)}finally{chmodSync(path,0o600)}});
 api=openSyntheticApi({accessToken:c.token,publicKey:c.publicKey});server=createSyntheticServer(api);
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 await check('operator drill completes and returns no secrets',async()=>assert.deepEqual(await runSyntheticDrill('http://127.0.0.1:'+server.address().port,c),{ok:true,checks:['gate','signed-submission','replay-denial','pending-invisibility','withdrawal']}));
 console.log(n+' synthetic operator checks passed');
}finally{if(server)await new Promise(r=>{server.close(r);server.closeAllConnections()});api?.close();rmSync(dir,{recursive:true,force:true})}
