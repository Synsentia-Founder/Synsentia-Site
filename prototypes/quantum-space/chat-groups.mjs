// Offline restricted-room prototype. Trusted local caller ONLY; no HTTP or session adapter.
// Principal arguments must originate from verified authentication in future integration.
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
const principal=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const id=v=>typeof v==='string'&&/^[a-f0-9-]{36}$/.test(v);
const clean=(v,max)=>typeof v==='string'&&v.trim().length>0&&[...v].length<=max&&!/[\p{Cc}\p{Cf}]/u.test(v.replace(/\n/g,' '));
export function openChatGroups(path,{clock=Date.now}={}){
 const db=new DatabaseSync(path);
 const engine=createChatGroupStore(db,{clock});
 return Object.freeze({...engine,close:()=>db.close()});
}
// Trusted composition only: caller owns transaction when inTransaction is true.
export function createChatGroupStore(db,{clock=Date.now,inTransaction=false}={}){
 db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS chat_clock(singleton INTEGER PRIMARY KEY CHECK(singleton=1),t INTEGER NOT NULL);
 INSERT OR IGNORE INTO chat_clock VALUES(1,0);
 CREATE TABLE IF NOT EXISTS chat_rooms(id TEXT PRIMARY KEY,title TEXT NOT NULL,owner TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS chat_members(room TEXT NOT NULL REFERENCES chat_rooms(id),principal TEXT NOT NULL,epoch TEXT NOT NULL,after_seq INTEGER NOT NULL,PRIMARY KEY(room,principal));
 CREATE TABLE IF NOT EXISTS chat_invites(id TEXT PRIMARY KEY,room TEXT NOT NULL REFERENCES chat_rooms(id),recipient TEXT NOT NULL,expires INTEGER NOT NULL);
 CREATE UNIQUE INDEX IF NOT EXISTS chat_invite_recipient ON chat_invites(room,recipient);
 CREATE TABLE IF NOT EXISTS chat_messages(seq INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT UNIQUE NOT NULL,room TEXT NOT NULL REFERENCES chat_rooms(id),author TEXT NOT NULL,body TEXT NOT NULL,created INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS chat_room_seq ON chat_messages(room,seq);
 CREATE INDEX IF NOT EXISTS chat_author_time ON chat_messages(author,created);
 `);
 const run=(q,...a)=>db.prepare(q).run(...a),get=(q,...a)=>db.prepare(q).get(...a),all=(q,...a)=>db.prepare(q).all(...a);
 const tx=f=>{if(inTransaction)return f();db.exec('BEGIN IMMEDIATE');try{const r=f();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}};
 const deny=()=>({ok:false,code:'unavailable'});
 const now=()=>{const t=clock();if(!Number.isSafeInteger(t)||t<get('SELECT t FROM chat_clock WHERE singleton=1').t)throw Error('invalid clock');run('UPDATE chat_clock SET t=? WHERE singleton=1',t);return t};
 const member=(r,p)=>id(r)&&principal(p)?get('SELECT epoch,after_seq FROM chat_members WHERE room=? AND principal=?',r,p):null;
 const owner=(r,p)=>member(r,p)&&get('SELECT owner FROM chat_rooms WHERE id=?',r)?.owner===p;
 const latest=r=>get('SELECT coalesce(max(seq),0) AS n FROM chat_messages WHERE room=?',r).n;
 function create(p,title){if(!principal(p)||!clean(title,120))return deny();return tx(()=>{if(get('SELECT count(*) AS n FROM chat_rooms WHERE owner=?',p).n>=10||get('SELECT count(*) AS n FROM chat_rooms').n>=100)return deny();const r=randomUUID();run('INSERT INTO chat_rooms VALUES(?,?,?)',r,title.trim(),p);run('INSERT INTO chat_members VALUES(?,?,?,?)',r,p,randomUUID(),0);return {ok:true,room:r}})}
 function invite(p,r,to){if(!principal(to)||to===p)return deny();return tx(()=>{if(!owner(r,p)||member(r,to))return deny();const t=now();run('DELETE FROM chat_invites WHERE expires<=?',t);if(get('SELECT count(*) AS n FROM chat_invites WHERE room=?',r).n>=50)return deny();const old=get('SELECT id FROM chat_invites WHERE room=? AND recipient=?',r,to);if(old)return {ok:true,invitation:old.id};const i=randomUUID();run('INSERT INTO chat_invites VALUES(?,?,?,?)',i,r,to,t+86400000);return {ok:true,invitation:i}})}
 function invitations(p){if(!principal(p))return [];return tx(()=>{const t=now();return all('SELECT i.id,i.room,r.title,i.expires FROM chat_invites i JOIN chat_rooms r ON r.id=i.room WHERE i.recipient=? AND i.expires>? ORDER BY i.expires,i.id LIMIT 100',p,t)})}
 function accept(p,i){if(!principal(p)||!id(i))return deny();return tx(()=>{const t=now(),v=get('SELECT room FROM chat_invites WHERE id=? AND recipient=? AND expires>?',i,p,t);if(!v||member(v.room,p)||get('SELECT count(*) AS n FROM chat_members WHERE room=?',v.room).n>=50)return deny();run('INSERT INTO chat_members VALUES(?,?,?,?)',v.room,p,randomUUID(),latest(v.room));run('DELETE FROM chat_invites WHERE id=?',i);return {ok:true,room:v.room}})}
 function decline(p,i){if(!principal(p)||!id(i))return deny();return tx(()=>run('DELETE FROM chat_invites WHERE id=? AND recipient=?',i,p).changes===1?{ok:true}:deny())}
 function remove(p,r,target){if(!principal(target))return deny();return tx(()=>{if(!owner(r,p)||target===p)return deny();const a=run('DELETE FROM chat_members WHERE room=? AND principal=?',r,target).changes,b=run('DELETE FROM chat_invites WHERE room=? AND recipient=?',r,target).changes;return a||b?{ok:true}:deny()})}
 function leave(p,r){return tx(()=>{if(!member(r,p)||owner(r,p))return deny();run('DELETE FROM chat_members WHERE room=? AND principal=?',r,p);run('DELETE FROM chat_invites WHERE room=? AND recipient=?',r,p);return {ok:true}})}
 function rooms(p){if(!principal(p))return [];return tx(()=>all('SELECT r.id,r.title FROM chat_rooms r JOIN chat_members m ON m.room=r.id WHERE m.principal=? ORDER BY r.id LIMIT 100',p))}
 function post(p,r,body,consent){if(consent!==true||!clean(body,4000))return deny();return tx(()=>{if(!member(r,p))return deny();const t=now();if(get('SELECT count(*) AS n FROM chat_messages WHERE author=? AND created>?',p,t-86400000).n>=100||get('SELECT count(*) AS n FROM chat_messages WHERE room=?',r).n>=10000)return deny();const m=randomUUID();run('INSERT INTO chat_messages(id,room,author,body,created) VALUES(?,?,?,?,?)',m,r,p,body.trim(),t);return {ok:true,id:m}})}
 function read(p,r,cursor=null,limit=50){if(!Number.isInteger(limit)||limit<1||limit>100)return deny();return tx(()=>{const m=member(r,p);if(!m)return deny();let after=m.after_seq;if(cursor!==null){if(typeof cursor!=='object'||cursor.room!==r||cursor.epoch!==m.epoch||!id(cursor.last))return deny();const row=get('SELECT seq FROM chat_messages WHERE room=? AND id=? AND seq>?',r,cursor.last,m.after_seq);if(!row)return deny();after=row.seq}const rows=all('SELECT seq,id,author,body,created FROM chat_messages WHERE room=? AND seq>? ORDER BY seq LIMIT ?',r,after,limit+1);const more=rows.length>limit,items=rows.slice(0,limit).map(({seq,...v})=>v);return {ok:true,items,next:more?{room:r,epoch:m.epoch,last:items.at(-1).id}:null}})}
 return Object.freeze({create,invite,invitations,accept,decline,remove,leave,rooms,post,read,close:()=>db.close()});
}
