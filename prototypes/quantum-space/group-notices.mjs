// Voluntary foreground polling; no push, external delivery, or persisted notification metadata.
// Call only with the signed client action for the currently selected identity.
export function createGroupNoticePoller(act){
 let enabled=false,generation=0,busy=false,knownInvites=new Set(),knownMessages=new Map();
 function clear(){generation++;knownInvites=new Set();knownMessages=new Map()}
 return Object.freeze({
  enable(consent){enabled=consent===true;clear();return enabled},
  disable(){enabled=false;clear()},
  async poll(){
   if(!enabled||busy)return {ok:false,code:'unavailable'};
   busy=true;const g=generation;
   try{
    const invites=await act('invitations',[]),rooms=await act('rooms',[]);
    if(!Array.isArray(invites)||!Array.isArray(rooms))throw Error();
    const nextInvites=new Set(invites.map(x=>x.id)),nextMessages=new Map();let newMessages=false;
    for(const room of rooms){
     const previous=knownMessages.get(room.id),seen=new Set(previous??[]);let cursor=null,pages=0;
     do{
      const result=await act('read',[room.id,cursor,100]);if(!result?.ok||!Array.isArray(result.items))throw Error();
      for(const m of result.items){if(previous&&!seen.has(m.id)&&typeof m.body==='string')newMessages=true;seen.add(m.id)}
      cursor=result.next;pages++;
     }while(cursor&&pages<10);
     if(cursor)throw Error('poll budget exceeded');nextMessages.set(room.id,seen);
    }
    if(!enabled||g!==generation)return {ok:false,code:'unavailable'};
    const newInvitations=[...nextInvites].some(i=>!knownInvites.has(i));
    knownInvites=nextInvites;knownMessages=nextMessages;
    return {ok:true,newInvitations,newMessages};
   }catch{return {ok:false,code:'unavailable'}}finally{busy=false}
  }
 });
}
