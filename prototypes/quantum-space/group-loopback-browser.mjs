// Disposable local rehearsal; never an independent identity boundary.
import {createMetadataNoticePoller} from './group-metadata-notices.mjs';
import {createKittyDoorbell} from './group-kitty-doorbell.mjs';
export function mountGroupInterface({document,fetch,interval=globalThis.setInterval,clearInterval=globalThis.clearInterval}){
 const $=id=>document.getElementById(id),actor=()=>$('actor').value;
 let room=null,version=0,busy=false,next=null,timer=null,closed=false,identityGeneration=0;
 const status=t=>{$('status').textContent=t};
 function add(p,tag,text){const e=document.createElement(tag);e.textContent=text;p.append(e);return e}
 function button(p,label,fn){const b=add(p,'button',label);b.type='button';b.onclick=()=>run(fn);return b}
 function selected(g){version++;room=g?.id??null;next=null;$('selection').textContent=g?.title??'Choose a group';$('messages').replaceChildren();$('compose').reset();$('compose').hidden=!room;$('group-actions').hidden=!room;$('more').hidden=true}
 function bellView(){const x=bell.state();$('notice').textContent=x.label;$('kitty').hidden=!x.catVisible;$('poll').disabled=!x.enabled}
 function stopNotices(){if(timer!==null){clearInterval(timer);timer=null}poller.disable();bell.configure({enabled:false,mascot:false});$('notices').checked=false;$('mascot').checked=false;bellView()}
 function clear(){identityGeneration++;selected(null);$('rooms').replaceChildren();$('invites').replaceChildren();stopNotices()}
 async function act(op,args){const v=version;if(closed)throw Error('Closed');const r=await fetch('/act',{method:'POST',headers:{'content-type':'application/json','x-rehearsal-ticket':$('ticket').value},body:JSON.stringify({actor:actor(),op,args}),cache:'no-store',credentials:'omit'});const x=await r.json();if(closed||v!==version)throw Error('Selection changed');if(!r.ok||x?.ok===false)throw Error('Operation unavailable');return x}
 const poller=createMetadataNoticePoller(act),bell=createKittyDoorbell();
 async function run(fn){if(busy||closed)return false;busy=true;const g=identityGeneration;try{await fn();if(closed||g!==identityGeneration)return false;status('Completed in synthetic backend');return true}catch{if(!closed&&g===identityGeneration){status('Operation unavailable; refresh to recheck access');$('messages').replaceChildren();next=null;$('more').hidden=true;$('compose').reset()}return false}finally{busy=false}}
 async function refresh(){const groups=await act('rooms',[]),invites=await act('invitations',[]);if(!Array.isArray(groups)||!Array.isArray(invites))throw Error();$('rooms').replaceChildren();$('invites').replaceChildren();if(room&&!groups.some(x=>x.id===room))selected(null);if(!groups.length)add($('rooms'),'p','No joined groups.');if(!invites.length)add($('invites'),'p','No invitations.');for(const g of groups)button($('rooms'),g.title,async()=>{selected(g);await read(false)});for(const i of invites){const p=add($('invites'),'article',i.title);button(p,'Accept',async()=>{await act('accept',[i.id]);await refresh()});button(p,'Decline',async()=>{await act('decline',[i.id]);await refresh()})}}
 async function read(more){if(!room)throw Error();const x=await act('read',[room,more?next:null,50]);if(!Array.isArray(x.items))throw Error();if(!more)$('messages').replaceChildren();for(const m of x.items){const p=add($('messages'),'article','');if(typeof m.body==='string'){add(p,'strong',m.author);add(p,'p',m.body);if(m.author===actor()){button(p,'Withdraw own message',async()=>{await act('withdraw',[room,m.id]);await read(false)})}else{button(p,'Moderate (owner only)',async()=>{await act('moderate',[room,m.id,'Synthetic rehearsal moderation']);await read(false)})}}else add(p,'p','Message '+m.state)}next=x.next??null;$('more').hidden=!next}
 async function checkActivity(){if(busy||closed||document.hidden||!$('notices').checked)return;busy=true;const v=version;try{const x=await poller.poll();if(v===version&&!closed){bell.signal(x);bellView();if(x.ok===false){$('messages').replaceChildren();$('compose').reset();next=null;$('more').hidden=true;status('Activity unavailable; refresh to recheck access.')}else if($('notices').checked)await refresh()}}catch{if(v===version&&!closed){$('messages').replaceChildren();$('compose').reset();status('Access could not be rechecked.')}}finally{busy=false}}
 async function settings(){if(timer!==null){clearInterval(timer);timer=null}const enabled=$('notices').checked;poller.enable(enabled);bell.configure({enabled,mascot:$('mascot').checked});bellView();if(enabled){timer=interval(checkActivity,30000);await checkActivity()}}
 $('actor').onchange=()=>{clear();status('Actor changed; refresh groups')};$('ticket').oninput=()=>{clear();status('Ticket changed; refresh groups')};
 $('refresh').onclick=()=>run(refresh);$('create').onclick=()=>run(async()=>{await act('create',['Example group']);await refresh()});
 $('invite').onclick=()=>run(async()=>{if(!room)throw Error();await act('invite',[room,$('recipient').value])});
 $('read').onclick=()=>run(()=>read(false));$('more').onclick=()=>run(()=>read(true));
 $('leave').onclick=()=>run(async()=>{if(!room)throw Error();await act('leave',[room]);selected(null);await refresh()});
 $('compose').onsubmit=e=>{e.preventDefault();return run(async()=>{if(!room||!$('consent').checked)throw Error();await act('post',[room,$('body').value,true]);$('compose').reset();await read(false)})};
 $('notices').onchange=settings;$('mascot').onchange=settings;$('poll').onclick=checkActivity;$('dismiss-notice').onclick=()=>{bell.clear();bellView()};
 clear();return Object.freeze({close(){closed=true;clear();$('ticket').value=''},refresh:()=>run(refresh),checkActivity});
}
if(typeof document!=='undefined'){const ui=mountGroupInterface({document,fetch:globalThis.fetch.bind(globalThis)});globalThis.addEventListener('pagehide',()=>ui.close(),{once:true})}
