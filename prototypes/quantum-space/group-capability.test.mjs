import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {testBrowserCrypto} from './group-capability.mjs';
import {createSyntheticServer} from './render-synthetic-api.mjs';
const r=await testBrowserCrypto({secure:true,crypto:webcrypto});assert.equal(Object.keys(r).length,7);assert(Object.values(r).every(Boolean));
assert(!(await testBrowserCrypto({secure:false,crypto:webcrypto})).ed25519);
const server=createSyntheticServer({public:{handle(){throw Error('unrelated API')}}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
try{const page=await fetch(origin+'/rehearsal/capability/');assert.equal(page.status,200);assert.match(page.headers.get('content-security-policy'),/connect-src 'none'/);assert.match(await page.text(),/Test browser cryptography/);
for(const asset of ['group-capability.mjs','group-capability.css','group-kitty-doorbell.mjs','browser-rehearsal.css'])assert.equal((await fetch(origin+'/rehearsal/capability/'+asset)).status,200);
assert.equal((await fetch(origin+'/rehearsal/capability/',{method:'POST'})).status,405);
console.log('PASS capability checks, insecure context, static assets and offline policy');
}finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
