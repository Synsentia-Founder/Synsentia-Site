// Explicit opt-in local operator entry point. Disposable database and keys.
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {createGroupLoopback} from './group-loopback.mjs';
if(process.env.QS_MODE!=='local-group-rehearsal')throw Error('explicit local rehearsal mode required');
const dir=mkdtempSync(join(tmpdir(),'qs-local-rehearsal-'));let h;
try{h=createGroupLoopback(join(dir,'db'));const url=await h.start();console.log('Local synthetic rehearsal: '+url);console.log('Disposable local ticket: '+h.ticket);console.log('Never publish this ticket or forward the local port. Ctrl+C to stop.')}
catch(e){if(h)await h.close();rmSync(dir,{recursive:true,force:true});throw e}
let stopping=false;async function stop(){if(stopping)return;stopping=true;await h.close();rmSync(dir,{recursive:true,force:true});process.exit(0)}
process.once('SIGINT',stop);process.once('SIGTERM',stop);
