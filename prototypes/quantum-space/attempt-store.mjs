// Shared SQLite attempt budget, bounded to one fixed window. Trusted source labels only.
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
export function openAttemptBudget(path,{clock=Date.now,windowMs=60000,sourceLimit=12,globalLimit=240,namespace='attempt'}={}){
 if(![windowMs,sourceLimit,globalLimit].every(n=>Number.isSafeInteger(n)&&n>0))throw new Error('invalid budget configuration');
 if(!['attempt','session_attempt','session_withdrawal'].includes(namespace))throw Error('invalid namespace');
 const db=new DatabaseSync(path);db.exec(`PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS ${namespace}_state(singleton INTEGER PRIMARY KEY CHECK(singleton=1),epoch INTEGER NOT NULL,last_ms INTEGER NOT NULL,total INTEGER NOT NULL); INSERT OR IGNORE INTO ${namespace}_state VALUES(1,-1,-1,0); CREATE TABLE IF NOT EXISTS ${namespace}_sources(bucket TEXT PRIMARY KEY,n INTEGER NOT NULL);`);
 const state=db.prepare(`SELECT * FROM ${namespace}_state WHERE singleton=1`);
 return Object.freeze({allow(source){
  if(typeof source!=='string'||!source||source.length>100)return false;
  const t=clock();if(!Number.isSafeInteger(t)||t<0)return false;
  const key=createHash('sha256').update(source).digest('hex');
  db.exec('BEGIN IMMEDIATE');try{
   const s=state.get(),epoch=Math.floor(t/windowMs);
   let allowed=false;
   if(t>=s.last_ms){
    if(epoch!==s.epoch){db.exec(`DELETE FROM ${namespace}_sources`);db.prepare(`UPDATE ${namespace}_state SET epoch=?,total=0 WHERE singleton=1`).run(epoch)}
    const total=state.get().total,n=db.prepare(`SELECT n FROM ${namespace}_sources WHERE bucket=?`).get(key)?.n??0;
    if(total<globalLimit&&n<sourceLimit){db.prepare(`INSERT INTO ${namespace}_sources VALUES(?,1) ON CONFLICT(bucket) DO UPDATE SET n=n+1`).run(key);db.exec(`UPDATE ${namespace}_state SET total=total+1 WHERE singleton=1`);allowed=true}
    db.prepare(`UPDATE ${namespace}_state SET last_ms=? WHERE singleton=1`).run(t);
   }
   db.exec('COMMIT');return allowed;
  }catch(e){db.exec('ROLLBACK');throw e}
 },close:()=>db.close()});
}
