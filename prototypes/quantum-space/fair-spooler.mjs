// Offline scheduling reference. Trusted steward input ONLY, after moderation.
// Dispatch represents a publication slot, not a successful external write.
export function createFairSpooler({clock=Date.now,windowMs=300000,limit=3,
  guestCapacity=100,establishedCapacity=100,guestPerSource=5,establishedPerSource=30,
  topicLimit=2,maxBytes=16000}={}){
  for(const n of [windowMs,limit,guestCapacity,establishedCapacity,guestPerSource,establishedPerSource,topicLimit,maxBytes])
    if(!Number.isSafeInteger(n)||n<1)throw new Error('invalid configuration');
  const groups={guest:new Map(),established:new Map()}, queued=new Set(), history=[];
  let preferred='guest',last=-Infinity;
  const time=()=>{const t=clock();if(!Number.isSafeInteger(t)||t<0||t<last)throw new Error('invalid clock');last=t;return t};
  const fail=code=>({ok:false,code});
  const label=s=>typeof s==='string'&&s.length>0&&s.length<=128;
  const count=g=>[...groups[g].values()].reduce((n,q)=>n+q.length,0);
  function enqueue({id,source,group,topic,body}={}){
    if(!label(id)||!label(source)||!label(topic)||!Object.hasOwn(groups,group)||typeof body!=='string'||!body.trim()||Buffer.byteLength(body)>maxBytes)return fail('invalid-item');
    if(queued.has(id)||history.some(x=>x.id===id))return fail('duplicate');
    const m=groups[group],q=m.get(source)||[];
    if(q.length>=(group==='guest'?guestPerSource:establishedPerSource))return fail('source-full');
    if(count(group)>=(group==='guest'?guestCapacity:establishedCapacity))return fail('group-full');
    q.push({id,source,group,topic,body});m.set(source,q);queued.add(id);return {ok:true};
  }
  function take(group){
    const m=groups[group];
    for(const [source,q] of m){
      // Skip a blocked head, preserving FIFO per source; other sources can progress.
      const item=q[0];
      if(history.filter(x=>x.topic===item.topic).length>=topicLimit)continue;
      q.shift();m.delete(source);if(q.length)m.set(source,q);
      queued.delete(item.id);return item;
    }
    return null;
  }
  function dispatch(){
    const t=time();while(history.length&&history[0].at<=t-windowMs)history.shift();
    if(history.length>=limit)return fail('cooldown');
    const other=preferred==='guest'?'established':'guest';
    const item=take(preferred)||take(other);
    if(!item)return fail(queued.size?'topic-cooldown':'empty');
    preferred=item.group==='guest'?'established':'guest';
    history.push({id:item.id,topic:item.topic,at:t});
    return {ok:true,item,at:t};
  }
  function cancel(id){
    for(const m of Object.values(groups))for(const [source,q] of m){
      const i=q.findIndex(x=>x.id===id);if(i<0)continue;
      q.splice(i,1);if(!q.length)m.delete(source);queued.delete(id);return {ok:true};
    }
    return fail('not-queued');
  }
  return Object.freeze({enqueue,dispatch,cancel,stats:()=>({guest:count('guest'),established:count('established'),total:queued.size})});
}
