// Two processes under one test operator. No network, persistent keys or real data.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { once } from 'node:events';

function role(script, ...args) {
  const child = spawn(process.execPath, [script,...args], {
    cwd:new URL('.',import.meta.url), env:{}, timeout:10000,
  });
  const done = once(child,'close').then(([code])=>code);
  const lines = createInterface({input:child.stdout})[Symbol.asyncIterator]();
  async function line() {
    const {value} = await lines.next();
    assert(value, 'role exited before prompt');
    return value;
  }
  return {child,done,line};
}
for (const mode of ['success','wrong-key','wrong-digest']) {
  const op = mkdtempSync(join(tmpdir(),'qs-op-'));
  const wt = mkdtempSync(join(tmpdir(),'qs-wt-'));
  const roles = [];
  try {
    const w = role('group-handoff.mjs','--witness',wt);
    roles.push(w);
    const pin = (await w.line()).split(' ').at(-1);
    await w.line();
    const o = role('group-witness-drill.test.mjs','--operator',op,
      mode==='wrong-key' ? '0'.repeat(64) : pin);
    roles.push(o);
    const digest = (await o.line()).split(' ').at(-1);
    await o.line();
    copyFileSync(join(op,'request.json'),join(wt,'request.json'));
    w.child.stdin.end((mode==='wrong-digest' ? '0'.repeat(64) : digest)+'\n');
    assert.equal(await w.done,mode==='wrong-digest' ? 1 : 0);
    if (mode==='wrong-digest') {
      assert(!existsSync(join(wt,'receipt.json')));
      assert(!existsSync(join(wt,'reply.json')));
      o.child.stdin.end('cancel\n');
    } else {
      copyFileSync(join(wt,'reply.json'),join(op,'reply.json'));
      o.child.stdin.end('verify\n');
    }
    assert.equal(await o.done,mode==='success' ? 0 : 1);
    console.log('PASS handoff '+mode);
  } finally {
    for (const r of roles) if (r.child.exitCode===null) r.child.kill();
    await Promise.allSettled(roles.map(r=>r.done));
    for (const dir of [op,wt]) rmSync(dir,{recursive:true,force:true});
  }
}
