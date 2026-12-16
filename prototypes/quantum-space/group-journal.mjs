// Transaction-coupled synthetic group event journal. No message text or identity stored here.
// A private writer key and explicit stream are operator inputs, not participant credentials.
import {createHash,randomBytes,createPublicKey} from 'node:crypto';
import {appendEvidence} from './group-evidence.mjs';
export function createGroupJournal(db,{stream,writerKey}){
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(stream??'')||writerKey?.type!=='private'||writerKey.asymmetricKeyType!=='ed25519')throw Error('invalid journal configuration');
 const present=db.prepare("SELECT count(*) n FROM sqlite_schema WHERE type='table' AND name IN ('group_journal_config','group_journal_events')").get().n;
 if(present===1)throw Error('partial journal');
 if(present===2&&!db.prepare('SELECT 1 FROM group_journal_config WHERE id=1').get())throw Error('missing journal identity');
 const kid=createHash('sha256').update(createPublicKey(writerKey).export({type:'spki',format:'der'})).digest('hex');
 db.exec('CREATE TABLE IF NOT EXISTS group_journal_config(id INTEGER PRIMARY KEY CHECK(id=1),stream TEXT NOT NULL,kid TEXT NOT NULL); CREATE TABLE IF NOT EXISTS group_journal_events(seq INTEGER PRIMARY KEY,event TEXT NOT NULL);');
 db.prepare('INSERT OR IGNORE INTO group_journal_config VALUES(1,?,?)').run(stream,kid);
 const config=db.prepare('SELECT stream,kid FROM group_journal_config WHERE id=1').get();
 if(config.stream!==stream||config.kid!==kid)throw Error('journal identity mismatch');
 const events=()=>db.prepare('SELECT event FROM group_journal_events ORDER BY seq').all().map(r=>JSON.parse(r.event));
 function capture(kind,at){
  // The random commitment deliberately does not contain private content. It proves a recorded
  // operation category, not the semantics of a mutation or completeness of capture.
  const commitment=createHash('sha256').update(randomBytes(32)).digest('hex');
  const e=appendEvidence(events(),{stream,kind,commitment,at},writerKey);
  db.prepare('INSERT INTO group_journal_events VALUES(?,?)').run(e.seq,JSON.stringify(e));return e.hash;
 }
 function checkIdentity(){
  const row=db.prepare('SELECT stream,kid FROM group_journal_config WHERE id=1').get();
  if(row?.stream!==stream||row.kid!==kid)throw Error('journal identity mismatch');
 }
 return Object.freeze({capture,events,checkIdentity});
}
