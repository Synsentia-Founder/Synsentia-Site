import assert from 'node:assert/strict';
import {createGroupLoopback} from './group-loopback.mjs';
import {mountGroupInterface} from './group-loopback-browser.mjs';
function mockDocument(){
 const nodes=new Map();
 function node(tag='div'){return {tag,textContent:'',value:'',checked:false,hidden:false,disabled:false,children:[],append(e){this.children.push(e)},replaceChildren(){this.children=[]},reset(){doc.getElementById('body').value='';doc.getElementById('consent').checked=false}}}
 const doc={hidden:false,createElement:node,getElementById(id){if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)}};
 return doc;
}
const h=createGroupLoopback(':memory:'),url=await h.start(),doc=mockDocument(),$=id=>doc.getElementById(id);let timer=null,pauseRead=false,releaseRead,enteredRead,failRead=false;
const transport=async(path,options)=>{
 const request=JSON.parse(options.body);
 if(failRead&&request.op==='read')return {ok:false,json:async()=>({ok:false})};
 const response=await fetch(url+path,{...options,headers:{...options.headers,origin:url}});
 if(pauseRead&&request.op==='read'){pauseRead=false;enteredRead();await new Promise(resolve=>{releaseRead=resolve})}
 return response;
};
const raw=async(actor,op,args)=>(await fetch(url+'/act',{method:'POST',headers:{origin:url,'content-type':'application/json','x-rehearsal-ticket':h.ticket},body:JSON.stringify({actor,op,args})})).json();
const ui=mountGroupInterface({document:doc,fetch:transport,interval:fn=>{timer=fn;return 1},clearInterval:()=>{timer=null}});
const alice='fictional-alice',bob='fictional-bob',eve='fictional-eve';
const find=(node,label)=>node.children.flatMap(x=>[x,...flatten(x)]).find(x=>x.textContent===label&&x.onclick);
function flatten(node){return node.children.flatMap(x=>[x,...flatten(x)])}
const text=id=>flatten($(id)).map(x=>x.textContent).join(' ');
const choose=async actor=>{$('actor').value=actor;$('actor').onchange();await ui.refresh()};
try{
 $('ticket').value=h.ticket;await choose(alice);
 await $('create').onclick();const groups=await raw(alice,'rooms',[]),room=groups[0].id;
 await find($('rooms'),'Example group').onclick();
 $('body').value='Before Bob joins';$('consent').checked=true;await $('compose').onsubmit({preventDefault(){}});
 $('recipient').value=bob;await $('invite').onclick();
 await choose(bob);assert.equal($('messages').children.length,0);await find($('invites'),'Accept').onclick();
 await find($('rooms'),'Example group').onclick();assert(!text('messages').includes('Before Bob joins'));
 $('notices').checked=true;$('mascot').checked=true;await $('notices').onchange();assert(timer);assert.equal($('notice').textContent,'');
 await raw(alice,'post',[room,'Fictional new activity',true]);await ui.checkActivity();assert.equal($('notice').textContent,'New conversation activity.');assert.equal($('kitty').hidden,false);assert(!text('messages').includes('Fictional new activity'));
 $('dismiss-notice').onclick();assert.equal($('kitty').hidden,true);
 await $('read').onclick();assert(text('messages').includes('Fictional new activity'));
 $('body').value='Bob synthetic reply';$('consent').checked=true;await $('compose').onsubmit({preventDefault(){}});assert(text('messages').includes('Bob synthetic reply'));await find($('messages'),'Withdraw own message').onclick();assert(!text('messages').includes('Bob synthetic reply'));assert(text('messages').includes('withdrawn'));
 failRead=true;await $('read').onclick();assert.equal($('messages').children.length,0);failRead=false;
 await $('read').onclick();pauseRead=true;const entered=new Promise(resolve=>{enteredRead=resolve});const pending=$('read').onclick();await entered;$('actor').value=eve;$('actor').onchange();releaseRead();await pending;
 assert.equal($('messages').children.length,0);assert.equal($('compose').hidden,true);assert.equal($('notices').checked,false);assert.equal(timer,null);assert.match($('status').textContent,/Actor changed/);await ui.refresh();assert(text('rooms').includes('No joined groups'));
 await choose(bob);await find($('rooms'),'Example group').onclick();await $('leave').onclick();assert.equal($('compose').hidden,true);assert.equal($('messages').children.length,0);
 ui.close();assert.equal($('ticket').value,'');
 console.log('PASS connected interface: invitation consent, no prejoin history, actual post/read/withdraw, metadata-only opt-in notice, stale read fencing, failure clearing, departure and shutdown (mock DOM over real loopback HTTP)');
}finally{ui.close();await h.close()}
