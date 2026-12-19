// Offline synthetic enrollment slots: explicit operator approval, no self-assigned principal.
import {randomBytes} from 'node:crypto';
export function createSyntheticEnrollmentDesk(admin,{clock=Date.now}={}){
 const slots=new Map();const allowed=new Set(['fictional-alice','fictional-bob','fictional-eve']);
 function offer(principal){const t=clock();for(const [id,s] of slots)if(s.expires<=t)slots.delete(id);if(!allowed.has(principal)||slots.size>=3||[...slots.values()].some(x=>x.principal===principal))throw Error('slot unavailable');const id=randomBytes(32).toString('hex');slots.set(id,{principal,expires:t+300000,material:null});return id}
 function submit(id,material){const s=slots.get(id);if(!s||s.expires<=clock()||s.material||!material||Object.keys(material).sort().join(',')!=='digest,pem'||typeof material.pem!=='string'||material.pem.length>2048||!/^[a-f0-9]{64}$/.test(material.digest))return false;s.material={pem:material.pem,digest:material.digest};return true}
 function approve(id,consent){const s=slots.get(id);if(consent!==true||!s||s.expires<=clock()||!s.material)return {ok:false,code:'unavailable'};slots.delete(id);return admin.enroll({principal:s.principal,...s.material,lifetimeMs:1800000})}
 return Object.freeze({offer,submit,approve,cancel:id=>slots.delete(id)});
}
