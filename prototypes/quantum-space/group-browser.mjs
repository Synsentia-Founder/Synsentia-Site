// Deliberately fictional and memory-only. Not a security boundary.
export function createRehearsal(){
 const available=new Map([['roundtable','Roundtable rehearsal'],['inquiry','Inquiry rehearsal']]),joined=new Map();
 let selected=null;
 const state=()=>({invites:[...available].map(([id,title])=>({id,title})),groups:[...joined].map(([id,title])=>({id,title})),selected,title:joined.get(selected)??null});
 return Object.freeze({state,accept(id){if(!available.has(id))return false;joined.set(id,available.get(id));available.delete(id);return true},decline(id){return available.delete(id)},select(id){if(!joined.has(id))return false;selected=id;return true},leave(){if(!joined.has(selected))return false;joined.delete(selected);selected=null;return true},preview(body,consent){if(!joined.has(selected)||consent!==true||typeof body!=='string'||!body.trim()||[...body].length>4000||/[\p{Cc}\p{Cf}]/u.test(body.replace(/\n/g,' ')))return null;return {room:selected,body:body.trim(),state:'preview-only'}}});
}
if(typeof document!=='undefined'){
 const model=createRehearsal(),$=id=>document.getElementById(id);
 const add=(parent,tag,text)=>{const el=document.createElement(tag);el.textContent=text;parent.append(el);return el};
 const btn=(parent,text,action)=>{const b=add(parent,'button',text);b.type='button';b.addEventListener('click',action)};
 function render(){const s=model.state();$('invites').replaceChildren();$('groups').replaceChildren();$('messages').replaceChildren();$('preview').replaceChildren();$('composer').reset();
 if(!s.invites.length)add($('invites'),'p','No remaining invitations.');
 if(!s.groups.length)add($('groups'),'p','No joined groups.');
 for(const i of s.invites){const p=add($('invites'),'article',i.title);btn(p,'Accept',()=>{model.accept(i.id);render()});btn(p,'Decline',()=>{model.decline(i.id);render()})}
 for(const g of s.groups)btn($('groups'),g.title,()=>{model.select(g.id);render()});
 $('room-title').textContent=s.title??'Choose a group';$('composer').hidden=!s.selected;$('leave').hidden=!s.selected;
 if(s.selected)add($('messages'),'p','No pre-join messages shown. Your local rehearsal begins here.');
 }
 $('composer').addEventListener('submit',e=>{e.preventDefault();const r=model.preview($('message').value,$('consent').checked);$('preview').replaceChildren();add($('preview'),'strong',r?'Preview only — not sent':'Check group, text and consent');if(r)add($('preview'),'p',r.body)});
 $('leave').addEventListener('click',()=>{model.leave();render()});render();
}
