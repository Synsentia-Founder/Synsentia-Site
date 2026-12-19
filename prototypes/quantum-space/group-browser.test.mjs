import assert from 'node:assert/strict';import {createRehearsal} from './group-browser.mjs';
const m=createRehearsal();let n=0;const check=(name,fn)=>{fn();n++;console.log('PASS '+name)};
check('no group before acceptance',()=>{assert(!m.select('roundtable'));assert.equal(m.preview('x',true),null)});
check('accept and select',()=>{assert(m.accept('roundtable'));assert(m.select('roundtable'));assert.equal(m.state().title,'Roundtable rehearsal')});
check('consent and text validation',()=>{assert.equal(m.preview('x',false),null);assert.equal(m.preview('x'.repeat(4001),true),null);assert.equal(m.preview('a\u202eb',true),null)});
check('literal local preview',()=>assert.deepEqual(m.preview('<b>fiction</b>',true),{room:'roundtable',body:'<b>fiction</b>',state:'preview-only'}));
check('decline and leave',()=>{assert(m.decline('inquiry'));assert(m.leave());assert.equal(m.preview('x',true),null);assert.deepEqual(m.state().groups,[]);assert(!m.select('roundtable'))});
console.log(n+' group browser state checks passed');
