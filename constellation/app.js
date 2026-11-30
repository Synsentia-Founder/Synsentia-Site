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
// A thematic lens reuses the same node identities, descriptions and links.
base.push(
{id:'cognitive-complementarity',title:'Cognitive Complementarity',type:'speculative',desc:'Proposed working concept: different cognitive processes may interact to reveal, extend or refine reasoning pathways that might remain inaccessible independently. No single process is required for every discovery; adding more processes does not guarantee improvement. Their quality, integration and mutual correction matter. This is a hypothesis, not an established model.',x:475,y:63,links:['learning','creativity','empathy','reason','evidence','intelligence','serendipity']},
{id:'reason',title:'How can reasoning refine possibilities?',type:'open',desc:'Reason can evaluate coherence, assumptions and consequences, but can also reinforce flawed premises. How might reasoning and perspective-taking correct one another?',x:385,y:390,links:['cognitive-complementarity','evidence','empathy','creativity','learning']},
{id:'evidence',title:'What observations challenge our ideas?',type:'open',desc:'Evidence can support, challenge or redirect a hypothesis. What observations distinguish understanding another perspective from projecting our own assumptions onto it?',x:100,y:225,links:['cognitive-complementarity','reason','learning','creativity','empathy']}
);
const cognitiveLayout={
'cognitive-complementarity':{x:480,y:310,label:'Cognitive Complementarity'},
learning:{x:480,y:95,label:'Curiosity & learning'},
creativity:{x:790,y:230,label:'Imagination & creativity'},
reason:{x:680,y:500,label:'Reason'},
evidence:{x:280,y:500,label:'Evidence'},
empathy:{x:170,y:230,label:'Empathy'}
};
let lens=location.hash==='#cognitive-complementarity'?'cognitive':'atlas';
const inLens=id=>lens==='atlas'||Object.prototype.hasOwnProperty.call(cognitiveLayout,id);
const visibleNodes=()=>nodes.filter(n=>inLens(n.id));
const position=n=>lens==='cognitive'?cognitiveLayout[n.id]:n;
const colors={knowledge:'#8cd9e7',open:'#e6bd77',speculative:'#c6a8ed',personal:'#a7e5ad'};
const labels={knowledge:'ESTABLISHED KNOWLEDGE',open:'OPEN QUESTION',speculative:'SPECULATIVE CONNECTION',personal:'YOUR QUESTION'};
const svg=document.getElementById('star-map'),ns='http://www.w3.org/2000/svg';
const $=id=>document.getElementById(id);
const storeKey='synsentia-constellation-questions-v1';
let saved=[];try{const value=JSON.parse(localStorage.getItem(storeKey)||'[]');if(Array.isArray(value))saved=value.filter(n=>typeof n.title==='string'&&typeof n.id==='string').slice(0,25)}catch{}
let nodes=[...base,...saved],selected=lens==='cognitive'?'cognitive-complementarity':'intelligence',mode='explore',lastSurprise=-1;
const bridges=[
{a:'animals',b:'language',text:'A question about animal communication leads to a question about how language shapes what humans notice.'},
{a:'memory',b:'serendipity',text:'A remembered experience may become the starting point for a discovery that was never planned.'},
{a:'resources',b:'ethics',text:'Questions about finite resources can become questions about whose interests count.'},
{a:'learning',b:'ai',text:'Human self-directed learning raises new questions about what autonomy could mean for artificial systems.'},
{a:'creativity',b:'empathy',text:'Imagining an unfamiliar perspective might connect creative thinking with moral consideration.'},
{a:'empathy',b:'evidence',text:'Perspective-taking may suggest hypotheses; observation can test whether we understood or merely projected.'},
{a:'reason',b:'creativity',text:'Imagination generates possibilities; reasoning evaluates coherence and can reveal new possibilities in return.'},
{a:'learning',b:'cognitive-complementarity',text:'Curiosity can lead us to seek unfamiliar perspectives, while feedback may refine the questions we ask.'}
];
function element(tag,attrs={}){const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e}
function get(id){return nodes.find(n=>n.id===id)}
function linkSet(n){return new Set([...(n.links||[]),...nodes.filter(m=>(m.links||[]).includes(n.id)).map(m=>m.id)])}
function select(id,bridge=''){const n=get(id);if(!n)return;if(!inLens(id))lens='atlas';selected=id;render(bridge)}
function render(bridge=''){
 const shown=visibleNodes(),n=get(selected)||shown[0],related=linkSet(n);svg.replaceChildren();
 $('lens-atlas').setAttribute('aria-pressed',String(lens==='atlas'));$('lens-cognitive').setAttribute('aria-pressed',String(lens==='cognitive'));$('lens-note').hidden=lens!=='cognitive';
 const drawn=new Set();for(const a of shown){for(const bId of a.links||[]){const b=get(bId);if(!b||!inLens(bId))continue;const ap=position(a),bp=position(b);const key=[a.id,b.id].sort().join(':');if(drawn.has(key))continue;drawn.add(key);const active=a.id===selected||b.id===selected;svg.append(element('line',{x1:ap.x,y1:ap.y,x2:bp.x,y2:bp.y,class:`edge${active?' active':''}`}))}}
 for(const a of shown){const {x,y,label}=position(a);const g=element('g',{class:`node${a.id===selected?' active':''}${related.has(a.id)?' related':''}`,tabindex:'0',role:'button','aria-label':a.title,'aria-pressed':String(a.id===selected)});g.append(element('circle',{cx:x,cy:y,r:a.id===selected?30:22,fill:colors[a.type],class:'halo'}));g.append(element('circle',{cx:x,cy:y,r:a.id===selected?10:7,fill:colors[a.type],class:'core'}));const t=element('text',{x:x,y:y+(lens==='cognitive'||y<115?30:-20),'text-anchor':'middle',class:'label'});const words=(label||a.title).replace(/[?]/g,'').split(' ');let line='',lines=[];for(const word of words){if((line+' '+word).trim().length>23){lines.push(line);line=word}else line=(line+' '+word).trim()}if(line)lines.push(line);lines=lines.slice(0,2);lines.forEach((s,i)=>{const span=element('tspan',{x:x,dy:i?'15':'0'});span.textContent=s;t.append(span)});g.append(t);g.addEventListener('click',()=>select(a.id));g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(a.id)}});svg.append(g)}
 $('detail-kind').textContent=labels[n.type];$('detail-count').textContent=`${String(shown.indexOf(n)+1).padStart(2,'0')} / ${shown.length}`;$('detail-title').textContent=n.title;$('detail-desc').textContent=n.desc;
 const connections=$('connections');connections.replaceChildren();const ids=[...related].filter(id=>get(id));if(!ids.length){const p=document.createElement('p');p.textContent='A new star. Its connections are still waiting to be discovered.';connections.append(p)}for(const id of ids.sort((a,b)=>Number(inLens(b))-Number(inLens(a)))){const b=document.createElement('button');b.type='button';b.className='connection';b.textContent='✧ Explore conceptual link: '+get(id).title+(inLens(id)?'':' (whole atlas)');b.addEventListener('click',()=>select(id));connections.append(b)}
 $('bridge-note').hidden=!bridge;$('bridge-note').textContent=bridge;
 $('map-title').textContent=mode==='surprise'?'An unexpected connection':mode==='ask'?'Your question belongs here':lens==='cognitive'?'Cognitive Complementarity':'An atlas of questions';
 renderList();
}
function renderList(){const box=$('question-list');box.replaceChildren();for(const n of visibleNodes()){const b=document.createElement('button');b.className='list-item';b.type='button';b.textContent=n.title;const s=document.createElement('small');s.textContent=labels[n.type];b.append(s);b.addEventListener('click',()=>{select(n.id);$('explorer').scrollIntoView({behavior:'smooth',block:'start'})});box.append(b)}}
function setMode(m){mode=m;for(const name of ['ask','explore','surprise']){const b=$('mode-'+name);b.classList.toggle('selected',name===m);b.setAttribute('aria-pressed',String(name===m))}$('ask-panel').hidden=m!=='ask';if(m==='surprise')surprise();else render();if(m==='ask')$('question-input').focus()}
function surprise(){const pool=bridges.filter(b=>inLens(b.a)&&inLens(b.b));let candidates=pool.filter(b=>bridges.indexOf(b)!==lastSurprise);if(!candidates.length)candidates=pool;const b=candidates[Math.floor(Math.random()*candidates.length)];lastSurprise=bridges.indexOf(b);select(b.a,`Unexpected bridge → ${get(b.b).title}. ${b.text}`)}
function addQuestion(){const input=$('question-input'),title=input.value.trim();if(!title){input.focus();return}const id='user-'+Date.now().toString(36),anchor=lens==='cognitive'?get(selected):base[Math.floor(Math.random()*base.length)];const count=saved.length;const n={id,title,type:'personal',desc:'Your question has been added to your personal constellation. It is saved only in this browser. Its first link is a starting point for exploration, not an assertion of fact.',x:Math.max(55,Math.min(905,anchor.x+((count%3)-1)*55)),y:Math.max(55,Math.min(565,anchor.y+(count%2?60:-60))),links:[anchor.id]};saved.push(n);nodes.push(n);try{localStorage.setItem(storeKey,JSON.stringify(saved))}catch{}input.value='';select(id)}
$('mode-ask').addEventListener('click',()=>setMode('ask'));$('mode-explore').addEventListener('click',()=>setMode('explore'));$('mode-surprise').addEventListener('click',()=>setMode('surprise'));$('random-next').addEventListener('click',()=>setMode('surprise'));$('reset').addEventListener('click',()=>{lens='atlas';selected='intelligence';setMode('explore')});$('lens-atlas').addEventListener('click',()=>{lens='atlas';setMode('explore')});$('lens-cognitive').addEventListener('click',()=>{lens='cognitive';selected='cognitive-complementarity';setMode('explore')});$('ask-submit').addEventListener('click',addQuestion);$('question-input').addEventListener('keydown',e=>{if(e.key==='Enter')addQuestion()});$('list-toggle').addEventListener('click',()=>{const p=$('list-panel');p.hidden=!p.hidden;$('list-toggle').setAttribute('aria-expanded',String(!p.hidden));$('list-toggle').textContent=p.hidden?'☷ Browse as list':'✕ Hide list'});render();
