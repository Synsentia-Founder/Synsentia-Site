import assert from 'node:assert/strict';
import {canonicalJson,contributionBinding} from './offline-api.mjs';
import {openStore} from './durable-store.mjs';
let n=0;const check=(name,fn)=>{fn();n++;console.log('PASS '+name)};
check('object order independent',()=>assert.equal(contributionBinding({topic:'t',consent:true,segments:[{text:'x',link:'https://example.com'}]}),contributionBinding({segments:[{link:'https://example.com',text:'x'}],consent:true,topic:'t'})));
check('array order remains significant',()=>assert.notEqual(contributionBinding({segments:[{text:'x'},{text:'y'}]}),contributionBinding({segments:[{text:'y'},{text:'x'}]})));
check('changed meaning changes binding',()=>assert.notEqual(contributionBinding({consent:true}),contributionBinding({consent:false})));
check('prototype-like keys are serialized',()=>assert.equal(canonicalJson(JSON.parse('{"__proto__":1,"a":2}')),'{"__proto__":1,"a":2}'));
check('excessive depth rejected',()=>{let v=null;for(let i=0;i<40;i++)v=[v];assert.throws(()=>canonicalJson(v),/binding-depth/)});
check('nonfinite number rejected',()=>assert.throws(()=>canonicalJson(Infinity)));
const s=openStore(':memory:',{initialize:true,limit:100,topicLimit:100,guestCapacity:100,guestSourceLimit:100,guestAdmissionLimit:100});
try{
 s.topic('t','Topic');s.topic('u','Other');
 for(let i=0;i<53;i++){const id=String(i).padStart(3,'0');s.admit({id,topicId:i===52?'u':'t',source:'test',body:'example',consent:true});s.approve(id,'steward','synthetic');const r=s.reserve();s.publishNative(r.id,r.lease)}
 check('page bounded to requested topic and limit',()=>{const rows=s.publicPage('t',50);assert.equal(rows.length,50);assert(rows.every(r=>r.topic_id==='t'));assert.equal(rows[0].id,'000')});
 check('cursor reaches remaining rows',()=>assert.deepEqual(s.publicPage('t',50,'049').map(r=>r.id),['050','051']));
 check('invalid page size rejected',()=>assert.throws(()=>s.publicPage('t',51),/invalid-page/));
 console.log(n+' launch contract checks passed');
}finally{s.close()}
