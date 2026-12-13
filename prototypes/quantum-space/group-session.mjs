// Offline signed room operations. No HTTP listener or external enrollment.
// Separate database recommended for rehearsal. Trusted operator owns enrollment.
import {DatabaseSync} from 'node:sqlite';
import {createHash,randomBytes,verify} from 'node:crypto';
import {createSessionRegistry} from './session-registry.mjs';
import {createChatGroupStore} from './chat-groups.mjs';
import {createGroupJournal} from './group-journal.mjs';
const mutationKinds=Object.freeze({create:'membership',invite:'invitation',accept:'membership',decline:'invitation',remove:'membership',leave:'membership',post:'policy',offerTransfer:'ownership',acceptTransfer:'ownership',cancelTransfer:'ownership',declineTransfer:'ownership',withdraw:'withdrawal',moderate:'moderation',closeRoom:'closure',appeal:'appeal'});
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const operations=Object.freeze({create:1,invite:2,invitations:0,accept:1,decline:1,remove:2,leave:1,rooms:0,post:3,read:3,offerTransfer:2,transferOffers:0,acceptTransfer:1,cancelTransfer:1,declineTransfer:1,withdraw:2,moderate:3,closeRoom:2,appeal:3,ownAppeals:0});
const valid=(op,args)=>typeof op==='string'&&Object.hasOwn(operations,op)&&Array.isArray(args)&&args.length===operations[op];
export function groupBinding(op,args){
 if(!valid(op,args))throw Error('invalid operation');
 // Only JSON primitives and an exact cursor object are accepted; no implicit coercion.
 const normalized=args.map((v,i)=>{
  if(v===null||typeof v==='string'||typeof v==='boolean'||Number.isSafeInteger(v))return v;
  if(op==='read'&&i===1&&v&&Object.getPrototypeOf(v)===Object.prototype&&Object.keys(v).sort().join(',')==='epoch,last,room'&&['epoch','last','room'].every(k=>typeof v[k]==='string'))return {room:v.room,epoch:v.epoch,last:v.last};
  throw Error('invalid argument');
 });
 const body=JSON.stringify([op,normalized]);if(Buffer.byteLength(body)>20000)throw Error('oversize');
 return createHash('sha256').update(body).digest('hex');
}
export function openGroupSession(path,{clock=Date.now,sessionOptions={},ttlMs=60000,journalOptions=null}={}){
 if(!Number.isSafeInteger(ttlMs)||ttlMs<1||ttlMs>120000)throw Error('invalid ttl');
 const db=new DatabaseSync(path);let store,registry,journal;
 try{if(db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name='group_recovery_gate'").get())throw Error('group recovery quarantined');store=createChatGroupStore(db,{clock,inTransaction:true});if(journalOptions)journal=createGroupJournal(db,journalOptions);else fence();registry=createSessionRegistry(db,{...sessionOptions,clock,beforeTransaction:fence,onTransaction:()=>{if(journal)journal.capture('session',db.prepare('SELECT last FROM session_clock WHERE id=1').get().last)}})}catch(e){db.close();throw e}
 function fence(){if(!journal&&db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name='group_journal_config'").get())throw Error('journal configuration required');if(db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name='group_recovery_gate'").get())throw Error('group recovery quarantined')}
 const audience='synsentia-group',scope='chat',pending=new Map(),deny=()=>({ok:false,code:'unavailable'});
 const credentials=(id,token)=>({id,token,audience,scope});
 function challenge({id,token,binding}={}){
  if(!hex(binding))return deny();
  return registry.withActive(credentials(id,token),(identity,t)=>{
   for(const [k,v] of pending)if(v.expires<=t)pending.delete(k);
   if(pending.size>=1000||[...pending.values()].filter(v=>v.principal===identity.principal).length>=8)return deny();
   const nonce=randomBytes(32).toString('hex'),expires=Math.min(identity.expires,t+ttlMs);
   const message=JSON.stringify(['synsentia-group-auth-v1',audience,scope,id,identity.kid,nonce,expires,binding]);
   pending.set(nonce,{id,kid:identity.kid,principal:identity.principal,expires,binding,message});
   return {ok:true,nonce,expires,message};
  });
 }
 function execute({id,token,nonce,signature,op,args}={}){
  if(!hex(nonce)||typeof signature!=='string'||!/^[A-Za-z0-9+/]{86}==$/.test(signature))return deny();
  let binding;try{binding=groupBinding(op,args)}catch{return deny()}
  return registry.withActive(credentials(id,token),(identity,t)=>{
   const c=pending.get(nonce);if(!c||c.id!==id||c.kid!==identity.kid)return deny();
   pending.delete(nonce);
   if(c.expires<=t||c.binding!==binding||!verify(null,Buffer.from(c.message),identity.key,Buffer.from(signature,'base64')))return deny();
   const result=store[op](identity.principal,...args);
   if(journal&&result?.ok===true&&Object.hasOwn(mutationKinds,op))journal.capture(mutationKinds[op],t);
   return result;
  });
 }
 return Object.freeze({public:Object.freeze({challenge,execute}),admin:Object.freeze({decideAppeal:(reviewer,message,outcome)=>{db.exec('BEGIN IMMEDIATE');try{fence();const r=store.decideAppeal(reviewer,message,outcome);if(journal&&r.ok)journal.capture('appeal',db.prepare('SELECT t FROM chat_clock WHERE singleton=1').get().t);db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}},journalEvents:()=>journal?.events()??[],enroll:options=>registry.enroll({...options,audience,scope}),revoke:registry.revoke,expireContent:()=>{db.exec('BEGIN IMMEDIATE');try{fence();const r=store.expireContent();if(journal)journal.capture('expiry',db.prepare('SELECT t FROM chat_clock WHERE singleton=1').get().t);db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}}),close:()=>{pending.clear();db.close()}});
}
