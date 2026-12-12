// Explicitly gated synthetic-only hosted entrypoint. No raw participant secret accepted.
import {createPublicKey} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {statSync} from 'node:fs';
import {join} from 'node:path';
import {createHostedRehearsal} from './hosted-session-rehearsal.mjs';
export function parseHostedConfig(env,now=Date.now()){
 if(env.QS_MODE!=='synthetic-session-pilot'||env.QS_HOSTED_BOUNDARY_APPROVED!=='yes')throw Error('explicit hosted boundary approval required');
 if(!Number.isSafeInteger(now)||now<0)throw Error('invalid clock');
 const host=env.QS_PILOT_HOST,port=Number(env.PORT||10000),deadline=Number(env.QS_PILOT_EXPIRES_MS);
 if(typeof host!=='string'||!/^[a-z0-9][a-z0-9-]{0,62}\.onrender\.com$/.test(host)||!Number.isInteger(port)||port<1||port>65535)throw Error('invalid host or port');
 if(!Number.isSafeInteger(deadline)||deadline<=now||deadline-now>1800000)throw Error('invalid pilot deadline');
 const pem=env.QS_PILOT_PUBLIC_KEY,digest=env.QS_PILOT_BEARER_DIGEST;
 if(typeof pem!=='string'||pem.length>2048||!pem.startsWith('-----BEGIN PUBLIC KEY-----')||typeof digest!=='string'||!/^[a-f0-9]{64}$/.test(digest))throw Error('invalid registration');
 const key=createPublicKey(pem);if(key.asymmetricKeyType!=='ed25519')throw Error('invalid registration key');
 return {host,port,deadline,pem:key.export({type:'spki',format:'pem'}),digest};
}
export async function startHostedPilot(config,{clock=Date.now,lockRoot='/var/data',bind='0.0.0.0',emit=()=>{}}={}){
 if(!statSync(lockRoot).isDirectory())throw Error('lock directory required');
 const t=clock();if(config.deadline<=t||config.deadline-t>1800000)throw Error('invalid pilot deadline');
 const pilot=createHostedRehearsal({mode:'synthetic-hosted-rehearsal',hostHeader:config.host,lockPath:join(lockRoot,'qs-session-pilot.lock'),clock,bind,approvedHostedBoundary:true});
 let timer,closing;
 const close=()=>closing??=(async()=>{clearTimeout(timer);await pilot.close()})();
 try{
  const enrollment=pilot.operator.enroll({principal:'independent-synthetic-participant',pem:config.pem,digest:config.digest,audience:'synsentia-session',scope:'contribute',lifetimeMs:config.deadline-clock()-1000});
  if(!enrollment.ok||enrollment.expires>config.deadline)throw Error('enrollment denied or deadline exceeded');
  const address=await pilot.start(config.port);
  // Nonsecret receipt only; never emit PEM, bearer, signature or withdrawal capability.
  emit({id:enrollment.id,kid:enrollment.kid,expires:enrollment.expires});
  timer=setTimeout(()=>{close().catch(()=>{process.exitCode=1})},Math.max(0,config.deadline-clock()));
  return {address,enrollment,close};
 }catch(e){await close();throw e}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 process.umask(0o077);
 try{
 const config=parseHostedConfig(process.env);
 const pilot=await startHostedPilot(config,{emit:r=>console.log(JSON.stringify({event:'synthetic-enrollment',...r}))});
 const stop=()=>pilot.close().catch(()=>{process.exitCode=1});
 process.once('SIGINT',stop);process.once('SIGTERM',stop);
 }catch{console.error('Synthetic session startup refused');process.exitCode=1}
}
