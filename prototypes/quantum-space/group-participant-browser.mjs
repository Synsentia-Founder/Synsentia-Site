import {openIndependentParticipant} from './group-independent-participant.mjs';
import {createKittyDoorbell} from './group-kitty-doorbell.mjs';
export function createBrowserTransport(origin,fetcher=globalThis.fetch){
 const u=new URL(origin);if(u.protocol!=='https:'||u.hostname!=='127.0.0.1'||u.origin!==origin)throw Error('local TLS only');
 async function call(route,{token,...body}){const r=await fetcher(origin+'/'+route,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body),redirect:'error',credentials:'omit',cache:'no-store'});if(r.status===200)return r.json();if(r.status===429)return {ok:false,code:'principal-attempt-budget'};throw Error('transport outcome unknown')}
 return Object.freeze({challenge:q=>call('challenge',q),execute:q=>call('execute',q)});
}
export function mountIndependentBrowser({document,transport,open=openIndependentParticipant}){
 const $=id=>document.getElementById(id),bell=createKittyDoorbell();let client=null,generation=0,busy=false;
 function add(parent,tag,text){const e=document.createElement(tag);e.textContent=text;parent.append(e);return e}
 function button(parent,label,fn){const e=add(parent,'button',label);e.type='button';e.onclick=()=>run(fn)}
 function notice(){const b=bell.state();$('notice').textContent=b.label;$('kitty').hidden=!b.catVisible}
 function render(){const s=client?.snapshot();$('participant').hidden=s?.state!=='enrolled';$('conversation').hidden=!s?.room;$('groups').replaceChildren();$('invites').replaceChildren();$('messages').replaceChildren();$('title').textContent=s?.groups.find(g=>g.id===s.room)?.title??'Choose a group';$('more').hidden=!s?.next;$('send').disabled=!!s?.uncertainPost;
 for(const g of s?.groups??[])button($('groups'),g.title,c=>{ $('compose').reset();return c.select(g.id)});
 for(const i of s?.invitations??[]){const p=add($('invites'),'article',i.title);button(p,'Accept',c=>c.accept(i.id));button(p,'Decline',c=>c.decline(i.id))}
 for(const m of s?.items??[]){const p=add($('messages'),'article','');if(typeof m.body==='string'){add(p,'strong',m.author);add(p,'p',m.body);button(p,'Withdraw (author only)',c=>c.withdraw(m.id));button(p,'Moderate (owner only)',c=>c.moderate(m.id,'Synthetic evaluation'))}else add(p,'p','Message '+m.state)}
 if(!s?.room)$('compose').reset();notice();
 }
 function close(){generation++;client?.close();client=null;busy=false;$('material').value='';$('receipt').value='';$('compose').reset();$('notices').checked=false;$('mascot').checked=false;bell.configure({enabled:false,mascot:false});render();$('status').textContent='Session closed.'}
 async function run(fn){if(!client||busy)return false;const g=generation,c=client;busy=true;try{const ok=await fn(c);if(g!==generation)return false;const s=c.snapshot();if(s.issue==='unavailable'||s.state==='closed'){$('compose').reset();$('notices').checked=false;c.disableNotices();bell.configure({enabled:false,mascot:false})}render();$('status').textContent=s.delivery==='committed'?(s.issue?'Accepted by server; view refresh unavailable. Do not resend.':'Accepted by server.'):s.delivery==='unknown'||s.uncertainPost?'Delivery uncertain. Do not resend; reconcile with operator.':s.issue==='rate-limited'?'Request limit reached. Message view cleared; wait before refreshing.':ok?'Completed locally.':'Unavailable; refresh or close session.';return !!ok}catch{if(g===generation)close();return false}finally{if(g===generation)busy=false}}
 $('generate').onclick=async()=>{close();const g=generation;try{const c=await open({transport});if(g!==generation){c.close();return}client=c;$('material').value=c.publicMaterial();$('status').textContent='Public material ready for local operator.'}catch{if(g===generation)$('status').textContent='Secure enrollment unavailable.'}};
 $('bind').onclick=()=>run(async c=>{c.acceptReceipt($('receipt').value);$('receipt').value='';$('material').value='';return c.refresh()});
 $('close').onclick=close;$('refresh').onclick=()=>run(c=>c.refresh());$('create').onclick=()=>run(c=>c.create('Fictional group'));$('invite').onclick=()=>run(c=>c.invite($('recipient').value));$('read').onclick=()=>run(c=>c.read());$('more').onclick=()=>run(c=>c.more());$('leave').onclick=()=>run(c=>c.leave());
 $('compose').onsubmit=e=>{e.preventDefault();if(!$('consent').checked)return;return run(async c=>{const g=generation,ok=await c.post($('body').value,true);if(g===generation&&c.snapshot().delivery==='committed')$('compose').reset();return ok})};
 function settings(){client?.disableNotices();if($('notices').checked)client?.enableNotices(true);bell.configure({enabled:$('notices').checked,mascot:$('mascot').checked});notice()}
 $('notices').onchange=settings;$('mascot').onchange=()=>{bell.configure({enabled:$('notices').checked,mascot:$('mascot').checked});notice()};$('poll').onclick=()=>run(async c=>{if(!$('notices').checked||document.hidden)return true;const g=generation,r=await c.activity();if(g===generation&&$('notices').checked)bell.signal(r);return r.ok});
 function checkExpiry(){if(client?.snapshot().state==='closed')close()}
 render();return Object.freeze({close,checkExpiry});
}
if(typeof document!=='undefined'){const ui=mountIndependentBrowser({document,transport:createBrowserTransport(location.origin)});const timer=setInterval(ui.checkExpiry,1000);document.addEventListener('visibilitychange',ui.checkExpiry);addEventListener('pagehide',()=>{clearInterval(timer);ui.close()},{once:true})}
