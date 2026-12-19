// Rehearsal only. All data is fictional and held in memory; no network or browser storage.
export const topics=Object.freeze([{id:'synthetic-1',title:'What makes evidence trustworthy?',body:'A fictional opening inquiry for interface testing.',replies:[{name:'Synthetic participant A',body:'Can independent verification help distinguish trust from agreement?'}]},{id:'synthetic-2',title:'How can different minds learn together?',body:'A fictional question about collaboration.',replies:[]}]);
const valid=(v,max)=>typeof v==='string'&&v.trim().length>0&&[...v].length<=max&&!/[\p{Cc}\p{Cf}]/u.test(v.replace(/\n/g,' '));
export function previewIntake({name='',title,body,consent}={}){if(consent!==true||!valid(title,160)||!valid(body,4000)||(name!==''&&!valid(name,80)))return {ok:false,code:'invalid-intake'};return {ok:true,name:name.trim()||'Guest',title:title.trim(),body:body.trim(),state:'preview-only'}}
export function previewReply({topic,body,consent}={}){if(!topics.some(t=>t.id===topic)||consent!==true||!valid(body,4000))return {ok:false,code:'invalid-reply'};return {ok:true,topic,body:body.trim(),state:'preview-only'}}
if(typeof document!=='undefined'){
 const $=id=>document.getElementById(id);
 const add=(parent,tag,value)=>{const el=document.createElement(tag);el.textContent=value;parent.append(el);return el};
 let selected=topics[0].id;
 function show(){const t=topics.find(x=>x.id===selected);$('discussion').replaceChildren();add($('discussion'),'h3',t.title);add($('discussion'),'p',t.body);for(const r of t.replies){const a=document.createElement('article');add(a,'strong',r.name+' — fictional');add(a,'p',r.body);$('discussion').append(a)}$('reply-preview').replaceChildren();$('reply-form').reset();for(const b of $('topics').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.topic===selected))}
 for(const t of topics){const b=add($('topics'),'button',t.title);b.className='topic';b.type='button';b.dataset.topic=t.id;b.addEventListener('click',()=>{selected=t.id;show()})}
 $('reply-form').addEventListener('submit',e=>{e.preventDefault();const r=previewReply({topic:selected,body:$('reply').value,consent:$('reply-consent').checked});$('reply-preview').replaceChildren();add($('reply-preview'),'strong',r.ok?'Preview only — not submitted':'Check your reply and consent');if(r.ok)add($('reply-preview'),'p',r.body)});
 $('intake-form').addEventListener('submit',e=>{e.preventDefault();const r=previewIntake({name:$('name').value,title:$('title').value,body:$('body').value,consent:$('consent').checked});$('intake-preview').replaceChildren();add($('intake-preview'),'strong',r.ok?'Preview only — not submitted':'Check your inquiry and consent');if(r.ok){add($('intake-preview'),'h3',r.title);add($('intake-preview'),'p','Declared name: '+r.name);add($('intake-preview'),'p',r.body)}});
 show();
}
