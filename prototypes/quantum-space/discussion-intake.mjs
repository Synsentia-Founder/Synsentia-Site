// Trusted offline intake; public callers cannot assign identity or tier.
import {DatabaseSync} from 'node:sqlite';
import {randomUUID,createHash} from 'node:crypto';
export function openDiscussionIntake(path,{clock=Date.now}={}){
 const db=new DatabaseSync(path);db.exec("PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS discussion_intake(id TEXT PRIMARY KEY,bucket TEXT NOT NULL,principal TEXT,name TEXT NOT NULL,title TEXT NOT NULL,body TEXT NOT NULL,created_ms INTEGER NOT NULL,state TEXT NOT NULL CHECK(state IN ('pending','approved','rejected','expired')),reason TEXT,actor TEXT); CREATE INDEX IF NOT EXISTS discussion_intake_rate ON discussion_intake(bucket,created_ms); CREATE TABLE IF NOT EXISTS discussion_tiers(principal TEXT PRIMARY KEY); CREATE TABLE IF NOT EXISTS discussion_clock(id INTEGER PRIMARY KEY CHECK(id=1),last_ms INTEGER NOT NULL); INSERT OR IGNORE INTO discussion_clock VALUES(1,0);");
 // Opening text is projected only after approval; private intake metadata stays private.
 const run=(s,...a)=>db.prepare(s).run(...a),get=(s,...a)=>db.prepare(s).get(...a);
 const tx=fn=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}};
 const fail=code=>({ok:false,code});
 function now(){const t=clock();if(!Number.isSafeInteger(t)||t<get('SELECT last_ms FROM discussion_clock WHERE id=1').last_ms)throw Error('invalid clock');run('UPDATE discussion_clock SET last_ms=? WHERE id=1',t);return t}
 const valid=(v,max)=>typeof v==='string'&&v.trim().length>0&&[...v].length<=max&&!/[\p{Cc}\p{Cf}]/u.test(v);
 function submit(source,request,principal=null){
  if(!valid(source,100)||!request||typeof request!=='object'||Array.isArray(request)||Object.keys(request).some(k=>!['title','body','name','consent'].includes(k)))return fail('invalid-intake');
  if(principal!==null&&!/^[A-Za-z0-9_-]{1,128}$/.test(principal))return fail('invalid-principal');
  if(request.consent!==true||!valid(request.title,160)||typeof request.body!=='string'||!valid(request.body.replace(/\n/g,' '),4000)||(request.name!==undefined&&!valid(request.name,80)))return fail('invalid-intake');
  const bucket=createHash('sha256').update(principal?'principal:'+principal:'transport:'+source).digest('hex');
  return tx(()=>{const t=now();run("UPDATE discussion_intake SET state='expired',reason='review deadline elapsed',actor='system' WHERE state='pending' AND created_ms<=?",t-7*86400000);
   const limit=principal===null?2:get('SELECT principal FROM discussion_tiers WHERE principal=?',principal)?10:5;
   const rows=get('SELECT count(*) AS n,min(created_ms) AS oldest FROM discussion_intake WHERE bucket=? AND created_ms>?',bucket,t-86400000);
   if(rows.n>=limit)return {...fail('discussion-limit'),retryAfterMs:Math.max(0,rows.oldest+86400000-t)};
   if(get("SELECT count(*) AS n FROM discussion_intake WHERE state='pending'").n>=100)return fail('intake-full');
   if(get('SELECT count(*) AS n FROM discussion_intake WHERE created_ms>?',t-86400000).n>=100)return fail('intake-daily-cap');
   const id=randomUUID();run("INSERT INTO discussion_intake(id,bucket,principal,name,title,body,created_ms,state) VALUES(?,?,?,?,?,?,?,'pending')",id,bucket,principal,request.name?.trim()||'Guest',request.title.trim(),request.body.trim(),t);return {ok:true,id,state:'pending',remaining:limit-rows.n-1};
  })
 }
 function decide(id,actor,reason,approve){if(!valid(actor,128)||!valid(reason,500))return false;return tx(()=>{const t=now();const row=get("SELECT * FROM discussion_intake WHERE id=? AND state='pending'",id);if(!row)return false;
 if(row.created_ms<=t-7*86400000){run("UPDATE discussion_intake SET state='expired',reason='review deadline elapsed',actor='system' WHERE id=?",id);return false}
 if(approve)run('INSERT INTO topics VALUES(?,?,1)',id,row.title);
 run('UPDATE discussion_intake SET state=?,reason=?,actor=? WHERE id=?',approve?'approved':'rejected',reason,actor,id);return true})}
 return Object.freeze({submit,publicRead:id=>get("SELECT id,title,body,name,principal FROM discussion_intake WHERE id=? AND state='approved'",id)??null,pending:()=>db.prepare("SELECT id,title,body,name,principal,created_ms FROM discussion_intake WHERE state='pending' ORDER BY created_ms,id LIMIT 100").all(),establish(principal,enabled){if(!/^[A-Za-z0-9_-]{1,128}$/.test(principal)||typeof enabled!=='boolean')throw Error('invalid tier');if(enabled)run('INSERT OR IGNORE INTO discussion_tiers VALUES(?)',principal);else run('DELETE FROM discussion_tiers WHERE principal=?',principal)},approve:(id,actor,reason)=>decide(id,actor,reason,true),reject:(id,actor,reason)=>decide(id,actor,reason,false),close:()=>db.close()});
}
