import assert from 'node:assert/strict';
import {openChatGroups} from './chat-groups.mjs';
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
const dir=mkdtempSync(join(tmpdir(),'qs-closure-'));let t=100000000,n=0;
const a=openChatGroups(join(dir,'db'),{clock:()=>t}),b=openChatGroups(join(dir,'db'),{clock:()=>t});
const check=(name,fn)=>{fn();n++;console.log('PASS '+name)};
try{
 const r=a.create('alice','Room').room;
 assert(b.accept('bob',a.invite('alice',r,'bob').invitation).ok);
 const m=b.post('bob',r,'moderated text',true).id;
 assert(a.moderate('alice',r,m,'reason').ok);
 check('only author can appeal',()=>{assert(!a.appeal('alice',r,m,'wrong').ok);assert(b.appeal('bob',r,m,'review please').ok);assert(!b.appeal('bob',r,m,'duplicate').ok);assert.deepEqual(a.ownAppeals('alice'),[]);assert.equal(b.ownAppeals('bob')[0].message,m)});
 const x=b.post('bob',r,'expiring text',true).id;
 t+=30*86400000;
 check('retention clears content with distinct state',()=>{assert.equal(a.expireContent().cleared,1);const row=b.read('bob',r).items.find(y=>y.id===x);assert.equal(row.state,'expired');assert(!Object.hasOwn(row,'body'));assert(!b.appeal('bob',r,x,'not moderation').ok)});
 const i=a.invite('alice',r,'eve').invitation;
 check('closure requires owner and explicit confirmation',()=>{assert(!b.closeRoom('bob',r,true).ok);assert(!a.closeRoom('alice',r,false).ok);assert(a.closeRoom('alice',r,true).ok)});
 check('closure revokes membership and invitations across connections',()=>{assert.deepEqual(b.rooms('bob'),[]);assert(!b.read('bob',r).ok);assert(!b.post('bob',r,'no',true).ok);assert(!b.accept('eve',i).ok);assert(!a.invite('alice',r,'eve').ok)});
 check('author withdrawal survives closure',()=>assert(b.withdraw('bob',r,x).ok));
 console.log(n+' closure and retention checks passed');
}finally{a.close();b.close();rmSync(dir,{recursive:true,force:true})}
