// Offline IPC harness, one client process per identity. No listener or external enrollment.
// Parent operator brokers messages but does not receive private signing keys.
import {fork} from 'node:child_process';
import {fileURLToPath} from 'node:url';
export function startSyntheticPeer(api){
 const child=fork(fileURLToPath(new URL('./group-peer-worker.mjs',import.meta.url)),[],{stdio:['ignore','ignore','ignore','ipc'],execArgv:[]});
 let seq=0,closed=false;const pending=new Map();
 function fail(){closed=true;for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error('peer unavailable'))}pending.clear()}
 child.on('exit',fail);child.on('error',fail);
 child.on('message',m=>{
  if(closed||!m)return;
  if(m.type==='transport'){
   let value;try{if(!['challenge','execute'].includes(m.method))throw Error();value=api.public[m.method](m.args)}catch{value={ok:false,code:'unavailable'}}
   if(child.connected)child.send({type:'transport-result',id:m.id,value},()=>{});return;
  }
  if(m.type==='result'){const p=pending.get(m.id);if(!p)return;pending.delete(m.id);clearTimeout(p.timer);if(m.error)p.reject(Error('peer operation failed'));else p.resolve(m.value)}
 });
 function command(op,args=[]){
  if(closed||!child.connected||pending.size>=1)return Promise.reject(Error('peer unavailable'));
  return new Promise((resolve,reject)=>{const id=++seq;const timer=setTimeout(()=>{fail();child.kill()},10000);pending.set(id,{resolve,reject,timer});child.send({type:'command',id,op,args},e=>{if(e){fail();child.kill()}})});
 }
 return Object.freeze({material:()=>command('material'),bind:receipt=>command('bind',[receipt]),act:(op,args)=>command('act',[op,args]),close:()=>{fail();child.kill()}});
}
