// Fixed synthetic scenario, isolated in memory per invocation. No user-controlled content.
// Not a participant API, no persistent storage, no external credentials.
import {openGroupMessagingRehearsal} from './group-messaging-rehearsal.mjs';
export function runFixedGroupDemo(){
 const engine=openGroupMessagingRehearsal(':memory:');
 const alice='fictional-alice',bob='fictional-bob',eve='fictional-eve';
 try{
  const room=engine.act(alice,'create',['Example']).room;
  if(!room)throw Error('scenario failed');
  const invitation=engine.act(alice,'invite',[room,bob]).invitation;
  const before=engine.act(bob,'read',[room,null,10]);
  const joined=engine.act(bob,'accept',[invitation]);
  const posted=engine.act(alice,'post',[room,'Hello from the synthetic rehearsal!',true]);
  const member=engine.act(bob,'read',[room,null,10]);
  const outsider=engine.act(eve,'read',[room,null,10]);
  const left=engine.act(bob,'leave',[room]);
  const after=engine.act(bob,'read',[room,null,10]);
  const checks={beforeJoinDenied:before.ok===false,invitationAccepted:joined.ok===true,messagePosted:posted.ok===true,memberRead:member.ok===true&&member.items.length===1&&member.items[0].body==='Hello from the synthetic rehearsal!',outsiderDenied:outsider.ok===false,departureAccepted:left.ok===true,afterLeaveDenied:after.ok===false};
  return {mode:'fixed-synthetic-only',ok:Object.values(checks).every(Boolean),checks};
 }finally{engine.close()}
}
