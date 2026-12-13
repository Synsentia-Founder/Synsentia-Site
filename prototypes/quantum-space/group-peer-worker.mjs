// Child process owns a disposable WebCrypto identity. IPC only; no network.
import {createIndependentGroupClient} from './group-independent-client.mjs';
const client=await createIndependentGroupClient();let seq=0,busy=false;const pending=new Map();
const send=m=>{if(process.connected)process.send(m,()=>{})};
function exchange(method,args){return new Promise(resolve=>{const id=++seq;pending.set(id,resolve);send({type:'transport',id,method,args})})}
const transport={challenge:q=>exchange('challenge',q),execute:q=>exchange('execute',q)};
process.on('message',async m=>{
 if(m?.type==='transport-result'){const f=pending.get(m.id);if(f){pending.delete(m.id);f(m.value)}return}
 if(m?.type!=='command'||busy)return;busy=true;
 try{let value;if(m.op==='material')value=client.enrollmentMaterial;else if(m.op==='bind'){client.bind(m.args[0]);value=true}else if(m.op==='act')value=await client.act(transport,...m.args);else throw Error();send({type:'result',id:m.id,value})}
 catch{send({type:'result',id:m.id,error:true})}finally{busy=false}
});
process.on('disconnect',()=>{client.close();process.exit(0)});
