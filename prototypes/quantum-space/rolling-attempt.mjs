// Durable rolling-window limiter, separate schema for explicit migration.
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
export function openRollingBudget(path,{clock=Date.now,windowMs=60000,sourceLimit=12,globalLimit=240,namespace='session_ingress'}={}){
 if(!['session_ingress','session_withdrawal_ingress'].includes(namespace)||![windowMs,sourceLimit,globalLimit].every(x=>Number.isSafeInteger(x)&&x>0)||sourceLimit>globalLimit)throw Error('invalid rolling budget configuration');
 const db=new DatabaseSync(path);
 try{
 db.exec(`PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS ${namespace}_config(id INTEGER PRIMARY KEY CHECK(id=1),window_ms INTEGER NOT NULL,source_limit INTEGER NOT NULL,global_limit INTEGER NOT NULL,last_ms INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS ${namespace}_events(id INTEGER PRIMARY KEY,bucket TEXT NOT NULL,at_ms INTEGER NOT NULL); CREATE INDEX IF NOT EXISTS ${namespace}_time ON ${namespace}_events(at_ms); CREATE INDEX IF NOT EXISTS ${namespace}_bucket ON ${namespace}_events(bucket,at_ms);`);
 db.prepare(`INSERT OR IGNORE INTO ${namespace}_config VALUES(1,?,?,?,-1)`).run(windowMs,sourceLimit,globalLimit);
 const config=db.prepare(`SELECT * FROM ${namespace}_config WHERE id=1`);
 const c=config.get();if(c.window_ms!==windowMs||c.source_limit!==sourceLimit||c.global_limit!==globalLimit)throw Error('rolling budget configuration mismatch');
 return Object.freeze({allow(source){
  if(typeof source!=='string'||!source||source.length>128)return false;
  const t=clock();if(!Number.isSafeInteger(t)||t<0)return false;
  const bucket=createHash('sha256').update(source).digest('hex');
  db.exec('BEGIN IMMEDIATE');try{
   const s=config.get();let allowed=false;
   if(t>=s.last_ms){
    db.prepare(`DELETE FROM ${namespace}_events WHERE at_ms<=?`).run(t-windowMs);
    const total=db.prepare(`SELECT count(*) n FROM ${namespace}_events`).get().n;
    const count=db.prepare(`SELECT count(*) n FROM ${namespace}_events WHERE bucket=?`).get(bucket).n;
    if(total<globalLimit&&count<sourceLimit){db.prepare(`INSERT INTO ${namespace}_events(bucket,at_ms) VALUES(?,?)`).run(bucket,t);allowed=true}
    db.prepare(`UPDATE ${namespace}_config SET last_ms=? WHERE id=1`).run(t);
   }
   db.exec('COMMIT');return allowed;
  }catch(e){db.exec('ROLLBACK');throw e}
 },close:()=>db.close()});
 }catch(e){db.close();throw e}
}
