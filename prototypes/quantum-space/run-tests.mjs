// Run all offline suites independently; no network or live data.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const suites=['guest-queue','fair-spooler','safe-format','durable-store','participation','auth-contract','offline-api','durable-admission','withdrawal','correction','review-hardening','durable-replay','withdrawal-recovery','attempt-budget','launch-contract','identity-registry','shared-budget-page','discussion-intake','loopback-server','backup-restore','render-staging','synthetic-api','render-synthetic-api','synthetic-operator','independent-synthetic-client','browser-rehearsal','rehearsal-hosting','synthetic-registration','session-registry','session-api','session-protection','session-recovery','encrypted-backup','session-network','session-https','review-scenarios','tls-handshake','rolling-attempt','hosted-session-rehearsal','render-session-pilot','render-disposable-probe','chat-groups','group-session','group-governance','group-closure','group-backup','group-browser','group-reconcile','group-evidence','group-hosting','group-integration','group-loopback','group-fixed-demo','group-independent-client','group-peer-process','group-notices','group-metadata-notices','group-independent-tls','group-capability','group-interface','group-independent-participant','group-participant-browser','group-continuation','group-delivery','group-recovery-integrity','group-capture','group-concurrency','group-interruption','group-rotation','group-expiry-recovery','group-lock','group-crash','group-tls-restart','group-witness-drill','group-handoff'];
let failures=0;
console.log('Node '+process.version);
for(const suite of suites){
 const p=fileURLToPath(new URL('./'+suite+'.test.mjs',import.meta.url));
 const r=spawnSync(process.execPath,[p],{stdio:'inherit',timeout:60000});
 if(r.error||r.status!==0){failures++;console.error('FAIL '+suite, r.error?.message||r.status)}
 else console.log('PASS SUITE '+suite);
}
console.log((suites.length-failures)+'/'+suites.length+' suites passed');
process.exitCode=failures?1:0;
