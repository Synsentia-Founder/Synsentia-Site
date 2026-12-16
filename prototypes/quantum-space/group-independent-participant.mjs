// Participant controller for independently held local synthetic credentials.
// No actor selector, no shared ticket, no enrollment via transport, no persistence.
import {openBrowserEnrollment} from './group-browser-enrollment.mjs';
import {createMetadataNoticePoller} from './group-metadata-notices.mjs';
export async function openIndependentParticipant({transport,crypto=globalThis.crypto,secureContext=globalThis.isSecureContext,clock=Date.now}={}){
 if(typeof transport?.challenge!=='function'||typeof transport?.execute!=='function')throw Error('explicit transport required');
 const enrollment=await openBrowserEnrollment({crypto,secureContext,clock});
 let generation=0,closed=false,busy=false,room=null,groups=[],invitations=[],items=[],next=null;
 const snapshot=()=>structuredClone({state:enrollment.state(),room,groups,invitations,items,next:next!==null});
 function clearRoom(){room=null;items=[];next=null}
 function clear(){clearRoom();groups=[];invitations=[]}
 async function signed(op,args){const g=generation;if(closed)throw Error('closed');const result=await enrollment.act(transport,op,args);if(closed||g!==generation)throw Error('stale operation');if(result?.ok===false)throw Error('operation unavailable');return result}
 const poller=createMetadataNoticePoller(signed);
 async function exclusive(fn){if(closed||busy||enrollment.state()!=='enrolled')return false;busy=true;const g=generation;try{await fn();return !closed&&g===generation}catch{if(!closed&&g===generation){clear();poller.disable()}return false}finally{busy=false}}
 async function refresh(){const g=await signed('rooms',[]),i=await signed('invitations',[]);if(!Array.isArray(g)||!Array.isArray(i))throw Error('invalid response');groups=g;invitations=i;if(room&&!groups.some(x=>x.id===room))clearRoom()}
 async function read(append=false){if(!room)throw Error('no room');const r=await signed('read',[room,append?next:null,50]);if(!Array.isArray(r.items))throw Error('invalid response');items=append?[...items,...r.items]:r.items;next=r.next??null}
 return Object.freeze({
  snapshot,publicMaterial:()=>enrollment.publicMaterial(),acceptReceipt:text=>enrollment.acceptReceipt(text),
  refresh:()=>exclusive(refresh),
  create:title=>exclusive(async()=>{await signed('create',[title]);await refresh()}),
  invite:recipient=>exclusive(async()=>{if(!room)throw Error();await signed('invite',[room,recipient])}),
  accept:id=>exclusive(async()=>{await signed('accept',[id]);await refresh()}),
  decline:id=>exclusive(async()=>{await signed('decline',[id]);await refresh()}),
  select:id=>exclusive(async()=>{if(!groups.some(x=>x.id===id))throw Error();clearRoom();room=id;await read()}),
  read:()=>exclusive(()=>read()),more:()=>exclusive(async()=>{if(!next)throw Error();await read(true)}),
  post:(body,consent)=>exclusive(async()=>{if(!room||consent!==true)throw Error();await signed('post',[room,body,true]);await read()}),
  withdraw:id=>exclusive(async()=>{if(!room)throw Error();await signed('withdraw',[room,id]);await read()}),
  moderate:(id,reason)=>exclusive(async()=>{if(!room)throw Error();await signed('moderate',[room,id,reason]);await read()}),
  leave:()=>exclusive(async()=>{if(!room)throw Error();await signed('leave',[room]);clearRoom();await refresh()}),
  enableNotices:consent=>!closed&&enrollment.state()==='enrolled'&&poller.enable(consent),
  disableNotices:()=>poller.disable(),
  async activity(){if(closed||busy)return {ok:false,code:'unavailable'};busy=true;const g=generation;try{const r=await poller.poll();if(closed||g!==generation)return {ok:false,code:'unavailable'};if(!r.ok){clear();poller.disable()}else await refresh();return r}catch{clear();poller.disable();return {ok:false,code:'unavailable'}}finally{busy=false}},
  close(){closed=true;generation++;poller.disable();clear();enrollment.close()}
 });
}
