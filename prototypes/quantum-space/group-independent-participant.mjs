// Independent synthetic participant; no persistent credentials or automatic retries.
import {openBrowserEnrollment} from './group-browser-enrollment.mjs';
import {createMetadataNoticePoller} from './group-metadata-notices.mjs';
export async function openIndependentParticipant({transport,crypto=globalThis.crypto,secureContext=globalThis.isSecureContext,clock=Date.now}={}){
 if(typeof transport?.challenge!=='function'||typeof transport?.execute!=='function')throw Error('explicit transport required');
 const enrollment=await openBrowserEnrollment({crypto,secureContext,clock});
 let generation=0,closed=false,busy=false,room=null,groups=[],invitations=[],items=[],next=null,issue=null,delivery=null,expires=null,uncertainPost=false;
 function clearRoom(){room=null;items=[];next=null}
 function clear(){clearRoom();groups=[];invitations=[]}
 function close(){closed=true;generation++;poller.disable();clear();delivery=null;uncertainPost=false;enrollment.close()}
 function expire(){if(!closed&&expires!==null&&clock()>=expires){close();issue='expired'}return closed}
 const snapshot=()=>{expire();return structuredClone({state:enrollment.state(),room,groups,invitations,items,next:next!==null,issue,delivery,expires,uncertainPost})};
 async function signed(op,args){const g=generation;if(expire())throw Error('closed');const result=await enrollment.act(transport,op,args);if(expire()||g!==generation)throw Error('stale operation');if(result?.ok===false)throw Object.assign(Error('operation unavailable'),{code:result.code==='principal-attempt-budget'?'rate-limited':'unavailable'});return result}
 const poller=createMetadataNoticePoller(signed);
 function fail(e){issue=['rate-limited','reconcile-required'].includes(e?.code)?e.code:'unavailable';if(issue==='reconcile-required')return;if(issue==='rate-limited'){items=[];next=null}else{clear();poller.disable()}}
 async function mutate(op,args,after){const g=generation;delivery=null;try{const r=await signed(op,args);if(r?.ok!==true)throw Error('uncertain result');delivery='committed'}catch(e){if(!closed&&g===generation){delivery=e?.code?'rejected':'unknown';if(op==='post'&&delivery==='unknown')uncertainPost=true}throw e}try{await after?.()}catch(e){if(!closed&&g===generation)fail(e)}}
 async function exclusive(fn){if(expire()||busy||enrollment.state()!=='enrolled')return false;busy=true;const g=generation;issue=null;delivery=null;try{await fn();return !closed&&g===generation}catch(e){if(!closed&&g===generation)fail(e);return false}finally{busy=false}}
 async function refresh(){const g=await signed('rooms',[]),i=await signed('invitations',[]);if(!Array.isArray(g)||!Array.isArray(i))throw Error('invalid response');groups=g;invitations=i;if(room&&!groups.some(x=>x.id===room))clearRoom();else{items=[];next=null}}
 async function read(append=false){if(!room)throw Error('no room');const r=await signed('read',[room,append?next:null,50]);if(!Array.isArray(r.items))throw Error('invalid response');items=append?[...items,...r.items]:r.items;next=r.next??null}
 return Object.freeze({
 snapshot,publicMaterial:()=>enrollment.publicMaterial(),acceptReceipt:text=>{enrollment.acceptReceipt(text);expires=JSON.parse(text).expires},
 refresh:()=>exclusive(refresh),create:title=>exclusive(()=>mutate('create',[title],refresh)),
 invite:recipient=>exclusive(async()=>{if(!room)throw Error();await mutate('invite',[room,recipient])}),
 accept:id=>exclusive(()=>mutate('accept',[id],refresh)),decline:id=>exclusive(()=>mutate('decline',[id],refresh)),
 select:id=>exclusive(async()=>{if(!groups.some(x=>x.id===id))throw Error();clearRoom();room=id;await read()}),
 read:()=>exclusive(()=>read()),more:()=>exclusive(async()=>{if(!next)throw Error();await read(true)}),
 post:(body,consent)=>exclusive(async()=>{if(uncertainPost){issue='reconcile-required';throw Object.assign(Error('uncertain earlier post'),{code:'reconcile-required'})}if(!room||consent!==true)throw Error();await mutate('post',[room,body,true],()=>read())}),
 withdraw:id=>exclusive(async()=>{if(!room)throw Error();await mutate('withdraw',[room,id],()=>read())}),
 moderate:(id,reason)=>exclusive(async()=>{if(!room)throw Error();await mutate('moderate',[room,id,reason],()=>read())}),
 leave:()=>exclusive(async()=>{if(!room)throw Error();await mutate('leave',[room],async()=>{clearRoom();await refresh()})}),
 enableNotices:consent=>!expire()&&enrollment.state()==='enrolled'&&poller.enable(consent),disableNotices:()=>poller.disable(),
 async activity(){if(expire()||busy)return {ok:false,code:'unavailable'};busy=true;const g=generation;issue=null;delivery=null;try{const r=await poller.poll();if(expire()||g!==generation)return {ok:false,code:'unavailable'};if(!r.ok)fail({code:r.code});return r}catch(e){if(!closed&&g===generation)fail(e);return {ok:false,code:'unavailable'}}finally{busy=false}},
 close
 });
}
