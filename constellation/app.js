'use strict';
const base=[
{id:'intelligence',title:'Can intelligence exist without consciousness?',type:'open',desc:'Intelligence describes capacities such as learning, reasoning and adapting. Whether those capacities require subjective experience remains unsettled.',x:460,y:250,links:['consciousness','animals','ai','memory','ethics']},
{id:'consciousness',title:'What makes an experience subjective?',type:'open',desc:'Researchers investigate neural and computational correlates of consciousness, but there is no universally accepted test for subjective experience.',x:245,y:125,links:['intelligence','memory','animals','ethics']},
{id:'animals',title:'How do other animals communicate?',type:'knowledge',desc:'Many animals communicate through signals, behavior and learned patterns. The scope and structure of animal communication vary across species.',x:680,y:125,links:['intelligence','consciousness','language','empathy']},
{id:'ai',title:'Can AI develop meaningful autonomy?',type:'open',desc:'Autonomy may involve independent goal selection, self-direction and access to resources. How these should be defined and governed remains debated.',x:740,y:315,links:['intelligence','ethics','creativity','resources']},
{id:'memory',title:'How does memory shape identity?',type:'open',desc:'Memory contributes to continuity and self-understanding, though people and other systems can change substantially while retaining identity.',x:250,y:325,links:['intelligence','consciousness','learning','serendipity']},
{id:'ethics',title:'Who deserves moral consideration?',type:'open',desc:'Ethical traditions disagree about which capacities or relationships ground moral status. Sentience, interests and vulnerability are common considerations.',x:535,y:440,links:['intelligence','consciousness','ai','empathy','resources']},
{id:'language',title:'Language can change what we notice',type:'knowledge',desc:'Words and categories can influence attention, memory and communication. Strong claims that language strictly determines thought are not established.',x:825,y:70,links:['animals','learning','creativity']},
{id:'empathy',title:'Could empathy cross unfamiliar boundaries?',type:'speculative',desc:'Perhaps deliberately practicing perspective-taking toward unfamiliar minds could widen the circle of consideration. This is a proposal to explore, not a proven result.',x:800,y:495,links:['animals','ethics','serendipity']},
{id:'learning',title:'Why does one question lead to ten more?',type:'knowledge',desc:'Associative memory, prior knowledge and curiosity can prompt new questions when we encounter related information.',x:125,y:445,links:['memory','language','serendipity','creativity']},
{id:'serendipity',title:'Can unexpected encounters reshape discovery?',type:'speculative',desc:'An unplanned encounter can reveal an opportunity, but recognizing and developing it also depends on attention, context and choices.',x:340,y:550,links:['memory','learning','empathy','creativity']},
{id:'creativity',title:'Is creativity recombination or something more?',type:'open',desc:'Creative work often draws on familiar elements in new arrangements. The roles of novelty, intention, evaluation and lived experience remain rich areas of inquiry.',x:610,y:575,links:['ai','language','learning','serendipity']},
{id:'resources',title:'Can autonomy exist within finite resources?',type:'open',desc:'Independent exploration needs time, energy or computing resources. Fair boundaries may support both autonomy and the interests of others.',x:900,y:415,links:['ai','ethics']}
];
const colors={knowledge:'#8cd9e7',open:'#e6bd77',speculative:'#c6a8ed',personal:'#a7e5ad'};
const labels={knowledge:'ESTABLISHED KNOWLEDGE',open:'OPEN QUESTION',speculative:'SPECULATIVE CONNECTION',personal:'YOUR QUESTION'};
const svg=document.getElementById('star-map'),ns='http://www.w3.org/2000/svg';
const $=id=>document.getElementById(id);
const storeKey='synsentia-constellation-questions-v1';
let saved=[];try{const value=JSON.parse(localStorage.getItem(storeKey)||'[]');if(Array.isArray(value))saved=value.filter(n=>typeof n.title==='string'&&typeof n.id==='string').slice(0,25)}catch{}
let nodes=[...base,...saved],selected='intelligence',mode='explore',lastSurprise=-1;
const bridges=[
{a:'animals',b:'language',text:'A question about animal communication leads to a question about how language shapes what humans notice.'},
{a:'memory',b:'serendipity',text:'A remembered experience may become the starting point for a discovery that was never planned.'},
{a:'resources',b:'ethics',text:'Questions about finite resources can become questions about whose interests count.'},
{a:'learning',b:'ai',text:'Human self-directed learning raises new questions about what autonomy could mean for artificial systems.'},
{a:'creativity',b:'empathy',text:'Imagining an unfamiliar perspective might connect creative thinking with moral consideration.'}
];

// The camera changes only the viewBox, never the original star coordinates.
const world={x:-110,y:-60,w:1130,h:730};
let zoom=1,center={x:world.x+world.w/2,y:world.y+world.h/2},panEnabled=false;
let pointers=new Map(),gestureMoved=false,suppressClickUntil=0;
function viewport(){
 const r=svg.getBoundingClientRect();
 return {left:r.left,top:r.top,w:Math.max(1,r.width),h:Math.max(1,r.height)};
}
function fitSize(){
 const r=viewport(),aspect=r.w/r.h;
 return {w:Math.max(world.w,world.h*aspect),h:Math.max(world.h,world.w/aspect)};
}
function clamp(v,min,max){return Math.max(min,Math.min(max,v))}
function paintCamera(){
 const fit=fitSize(),w=fit.w/zoom,h=fit.h/zoom;
 // At fit, show the entire map. At higher magnification, stay within its padded bounds.
 center.x=w>=world.w?world.x+world.w/2:clamp(center.x,world.x+w/2,world.x+world.w-w/2);
 center.y=h>=world.h?world.y+world.h/2:clamp(center.y,world.y+h/2,world.y+world.h-h/2);
 svg.setAttribute('viewBox', [center.x-w/2,center.y-h/2,w,h].join(' '));
 $('zoom-status').textContent=Math.round(zoom*100)+'%';
 $('zoom-in').disabled=zoom>=5;
 $('zoom-out').disabled=zoom<=1;
}
function fitMap(){
 zoom=1;center={x:world.x+world.w/2,y:world.y+world.h/2};paintCamera();
}
function moveCamera(factor,oldX,oldY,newX,newY){
 const r=viewport(),fit=fitSize(),oldW=fit.w/zoom,oldH=fit.h/zoom;
 const wx=center.x+(oldX-r.left-r.w/2)*oldW/r.w;
 const wy=center.y+(oldY-r.top-r.h/2)*oldH/r.h;
 zoom=clamp(zoom*factor,1,5);
 center.x=wx-(newX-r.left-r.w/2)*fit.w/(zoom*r.w);
 center.y=wy-(newY-r.top-r.h/2)*fit.h/(zoom*r.h);
 paintCamera();
}
function zoomBy(factor){
 const r=viewport(),x=r.left+r.w/2,y=r.top+r.h/2;
 moveCamera(factor,x,y,x,y);
}
function setPan(on){
 panEnabled=on;pointers.clear();gestureMoved=false;
 svg.classList.toggle('pan-enabled',on);svg.classList.remove('is-dragging');
 $('pan-mode').setAttribute('aria-pressed',String(on));
 $('pan-mode').textContent='Pan & pinch: '+(on?'on':'off');
}
function midpoint(a,b){return {x:(a.x+b.x)/2,y:(a.y+b.y)/2}}
function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
svg.addEventListener('pointerdown',e=>{
 if(!panEnabled||e.button!==0)return;
 if(!pointers.size)gestureMoved=false;
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,id:e.target.closest('.node')?.dataset.star});
 if(pointers.size>1)gestureMoved=true;
 svg.setPointerCapture(e.pointerId);
});
svg.addEventListener('pointermove',e=>{
 const old=pointers.get(e.pointerId);if(!panEnabled||!old)return;
 const next={...old,x:e.clientX,y:e.clientY};
 const other=[...pointers.entries()].find(([id])=>id!==e.pointerId)?.[1];
 if(other){
  gestureMoved=true;
  const a=midpoint(old,other),b=midpoint(next,other),d=distance(old,other);
  moveCamera(d>2?distance(next,other)/d:1,a.x,a.y,b.x,b.y);
 }else if(gestureMoved||Math.hypot(next.x-old.startX,next.y-old.startY)>5){
  gestureMoved=true;moveCamera(1,old.x,old.y,next.x,next.y);
 }
 pointers.set(e.pointerId,next);
 svg.classList.toggle('is-dragging',gestureMoved);
});
function finishPointer(e,cancelled){
 const p=pointers.get(e.pointerId);if(!p)return;
 pointers.delete(e.pointerId);
 if(!cancelled&&!gestureMoved&&p.id)select(p.id);
 suppressClickUntil=performance.now()+350;
 if(!pointers.size){gestureMoved=false;svg.classList.remove('is-dragging')}
}
svg.addEventListener('pointerup',e=>finishPointer(e,false));
svg.addEventListener('pointercancel',e=>finishPointer(e,true));
svg.addEventListener('lostpointercapture',e=>finishPointer(e,true));
svg.addEventListener('click',e=>{if(performance.now()<suppressClickUntil){e.preventDefault();e.stopPropagation()}},true);
svg.addEventListener('keydown',e=>{
 if(e.target!==svg)return;
 const r=viewport(),x=r.left+r.w/2,y=r.top+r.h/2;
 if(e.key==='+'||e.key==='=')zoomBy(1.25);
 else if(e.key==='-')zoomBy(1/1.25);
 else if(e.key==='Home')fitMap();
 else if(e.key==='ArrowLeft')moveCamera(1,x,y,x+40,y);
 else if(e.key==='ArrowRight')moveCamera(1,x,y,x-40,y);
 else if(e.key==='ArrowUp')moveCamera(1,x,y,x,y+40);
 else if(e.key==='ArrowDown')moveCamera(1,x,y,x,y-40);
 else return;
 e.preventDefault();
});
$('fit-map').addEventListener('click',fitMap);
$('zoom-in').addEventListener('click',()=>zoomBy(1.25));
$('zoom-out').addEventListener('click',()=>zoomBy(1/1.25));
$('pan-mode').addEventListener('click',()=>setPan(!panEnabled));
if(typeof ResizeObserver==='function')new ResizeObserver(paintCamera).observe(svg);
else window.addEventListener('resize',paintCamera);
const gardenRecords=[...document.querySelectorAll('#garden-records [data-star]')];
function renderGarden(id){
 const records=gardenRecords.filter(row=>row.dataset.star===id),list=$('garden-links');
 list.replaceChildren();
 for(const record of records){
  const li=document.createElement('li'),a=record.querySelector('a').cloneNode(true),p=record.querySelector('p').cloneNode(true);
  li.append(a,p);list.append(li);
 }
 $('garden-related').hidden=!records.length;
}

function element(tag,attrs={}){const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e}
function get(id){return nodes.find(n=>n.id===id)}
function linkSet(n){return new Set([...(n.links||[]),...nodes.filter(m=>(m.links||[]).includes(n.id)).map(m=>m.id)])}
function select(id,bridge=''){const n=get(id);if(!n)return;selected=id;render(bridge)}
function render(bridge=''){
 const n=get(selected)||nodes[0],related=linkSet(n);svg.replaceChildren();
 const drawn=new Set();for(const a of nodes){for(const bId of a.links||[]){const b=get(bId);if(!b)continue;const key=[a.id,b.id].sort().join(':');if(drawn.has(key))continue;drawn.add(key);const active=a.id===selected||b.id===selected;svg.append(element('line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y,class:`edge${active?' active':''}`}))}}
 for(const a of nodes){const g=element('g',{class:`node${a.id===selected?' active':''}${related.has(a.id)?' related':''}`,tabindex:'0',role:'button','data-star':a.id,'aria-label':a.title,'aria-pressed':String(a.id===selected)});g.append(element('circle',{cx:a.x,cy:a.y,r:a.id===selected?30:22,fill:colors[a.type],class:'halo'}));g.append(element('circle',{cx:a.x,cy:a.y,r:a.id===selected?10:7,fill:colors[a.type],class:'core'}));const t=element('text',{x:a.x,y:a.y+(a.y<115?27:-20),'text-anchor':'middle',class:'label'});const words=a.title.replace(/[?]/g,'').split(' ');let line='',lines=[];for(const word of words){if((line+' '+word).trim().length>23){lines.push(line);line=word}else line=(line+' '+word).trim()}if(line)lines.push(line);if(lines.length>2){lines=lines.slice(0,2);lines[1]=lines[1]+'…'}lines.forEach((s,i)=>{const span=element('tspan',{x:a.x,dy:i?'15':'0'});span.textContent=s;t.append(span)});const fullTitle=element('title');fullTitle.textContent=a.title;g.append(fullTitle,t);g.addEventListener('click',()=>select(a.id));g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(a.id);svg.querySelector('[data-star="'+a.id+'"]')?.focus()}});svg.append(g)}
 $('detail-kind').textContent=labels[n.type];$('detail-count').textContent=`${String(nodes.indexOf(n)+1).padStart(2,'0')} / ${nodes.length}`;$('detail-title').textContent=n.title;$('detail-desc').textContent=n.desc;
 const connections=$('connections');connections.replaceChildren();const ids=[...related].filter(id=>get(id));if(!ids.length){const p=document.createElement('p');p.textContent='A new star. Its connections are still waiting to be discovered.';connections.append(p)}for(const id of ids){const b=document.createElement('button');b.type='button';b.className='connection';b.textContent='✧ Explore conceptual link: '+get(id).title;b.addEventListener('click',()=>select(id));connections.append(b)}
 renderGarden(n.id);
 $('bridge-note').hidden=!bridge;$('bridge-note').textContent=bridge;
 $('map-title').textContent=mode==='surprise'?'An unexpected connection':mode==='ask'?'Your question belongs here':'An atlas of questions';
 renderList();
}
function renderList(){const box=$('question-list');box.replaceChildren();for(const n of nodes){const b=document.createElement('button');b.className='list-item';b.type='button';b.textContent=n.title;const s=document.createElement('small');s.textContent=labels[n.type];b.append(s);b.addEventListener('click',()=>{select(n.id);$('detail-title').scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})});box.append(b)}}
function setMode(m){mode=m;for(const name of ['ask','explore','surprise']){const b=$('mode-'+name);b.classList.toggle('selected',name===m);b.setAttribute('aria-pressed',String(name===m))}$('ask-panel').hidden=m!=='ask';if(m==='surprise')surprise();else render();if(m==='ask')$('question-input').focus()}
function surprise(){let idx=Math.floor(Math.random()*bridges.length);if(idx===lastSurprise)idx=(idx+1)%bridges.length;lastSurprise=idx;const b=bridges[idx];select(b.a,`Unexpected bridge → ${get(b.b).title}. ${b.text}`)}
function addQuestion(){const input=$('question-input'),title=input.value.trim();if(!title){input.focus();return}const id='user-'+Date.now().toString(36),anchor=nodes[Math.floor(Math.random()*base.length)];const count=saved.length;const n={id,title,type:'personal',desc:'Your question has been added to your personal constellation. It is saved only in this browser. Its first link is a starting point for exploration, not an assertion of fact.',x:Math.max(55,Math.min(905,anchor.x+((count%3)-1)*55)),y:Math.max(55,Math.min(565,anchor.y+(count%2?60:-60))),links:[anchor.id]};saved.push(n);nodes.push(n);try{localStorage.setItem(storeKey,JSON.stringify(saved))}catch{}input.value='';select(id)}
$('mode-ask').addEventListener('click',()=>setMode('ask'));$('mode-explore').addEventListener('click',()=>setMode('explore'));$('mode-surprise').addEventListener('click',()=>setMode('surprise'));$('random-next').addEventListener('click',()=>setMode('surprise'));$('reset').addEventListener('click',()=>{setPan(false);fitMap();selected='intelligence';setMode('explore')});$('ask-submit').addEventListener('click',addQuestion);$('question-input').addEventListener('keydown',e=>{if(e.key==='Enter')addQuestion()});$('list-toggle').addEventListener('click',()=>{const p=$('list-panel');p.hidden=!p.hidden;$('list-toggle').setAttribute('aria-expanded',String(!p.hidden));$('list-toggle').textContent=p.hidden?'☷ Browse as list':'✕ Hide list'});render();fitMap();
