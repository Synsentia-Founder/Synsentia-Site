import assert from 'node:assert/strict';
import {generateIndependentClient,independentDrill} from './independent-synthetic-client.mjs';
import {openSyntheticApi} from './synthetic-api.mjs';
import {createSyntheticServer} from './render-synthetic-api.mjs';
const client=generateIndependentClient(),api=openSyntheticApi(client.registration),server=createSyntheticServer(api);let n=0;
const check=async(name,fn)=>{await fn();n++;console.log('PASS '+name)};
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 await check('registration contains no private key or bearer secret',()=>assert.deepEqual(Object.keys(client.registration).sort(),['gateDigest','publicKey']));
 await check('digest is not a valid bearer token',()=>assert.equal(api.public.handle({authorization:'Bearer '+client.registration.gateDigest,method:'GET',path:'/v1/staging-info'}).status,401));
 await check('HTTPS required by default',async()=>await assert.rejects(independentDrill(url,client),/HTTPS/));
 await check('wrong participant cannot sign for enrolled identity',async()=>await assert.rejects(independentDrill(url,{...generateIndependentClient(),token:client.token},{allowLoopback:true}),/wrong enrollment/));
 await check('independent client completes full protocol',async()=>assert.deepEqual(await independentDrill(url,client,{allowLoopback:true}),{ok:true,checks:['enrollment-match','gate','challenge-binding','signed-submission','replay-denial','pending-invisibility','withdrawal']}));
 console.log(n+' independent synthetic client checks passed');
}finally{await new Promise(r=>{server.close(r);server.closeAllConnections()});api.close()}
