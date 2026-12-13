// Local disposable rehearsal only. No persistent browser storage.
const $=id=>document.getElementById(id);let room=null,version=0,busy=false;
const actor=()=>$('actor').value;
function status(t){$('status').textContent=t}
function clear(){room=null;version++;$('selection').textContent='None';$('messages').replaceChildren();$('rooms').replaceChildren();$('invites').replaceChildren();$('compose').reset()}
async function act(op,args){const v=version;const r=await fetch('/act',{method:'POST',headers:{'content-type':'application/json','x-rehearsal-ticket':$('ticket').value},body:JSON.stringify({actor:actor(),op,args}),cache:'no-store',credentials:'omit'});const x=await r.json();if(v!==version)throw Error('Selection changed');if(!r.ok||x?.ok===false)throw Error('Operation unavailable');return x}
function button(parent,label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>run(fn);parent.append(b)}
async function run(fn){if(busy)return;busy=true;try{await fn();status('Completed in synthetic backend')}catch{status('Operation unavailable or selection changed');$('messages').replaceChildren()}finally{busy=false}}
async function refresh(){const groups=await act('rooms',[]),invites=await act('invitations',[]);$('rooms').replaceChildren();$('invites').replaceChildren();if(room&&!groups.some(x=>x.id===room)){room=null;$('selection').textContent='None';$('messages').replaceChildren();$('compose').reset()}for(const g of groups)button($('rooms'),g.title,async()=>{room=g.id;$('selection').textContent=g.title;$('messages').replaceChildren();$('compose').reset()});for(const i of invites)button($('invites'),'Accept '+i.title,async()=>{await act('accept',[i.id]);await refresh()})}
$('actor').onchange=()=>{clear();status('Actor changed; refresh groups')};$('ticket').oninput=()=>{clear();status('Ticket changed')};
$('refresh').onclick=()=>run(refresh);$('create').onclick=()=>run(async()=>{await act('create',['Example group']);await refresh()});
$('invite').onclick=()=>run(async()=>{if(!room)throw Error();await act('invite',[room,'fictional-bob'])});
$('read').onclick=()=>run(async()=>{if(!room)throw Error();const x=await act('read',[room,null,50]);$('messages').replaceChildren();for(const m of x.items){const p=document.createElement('p');p.textContent=m.body??m.state;$('messages').append(p)}});
$('leave').onclick=()=>run(async()=>{if(!room)throw Error();await act('leave',[room]);clear();await refresh()});
$('compose').onsubmit=e=>{e.preventDefault();run(async()=>{if(!room||!$('consent').checked)throw Error();await act('post',[room,$('body').value,true]);$('compose').reset()})};
