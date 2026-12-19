// Disposable child process only. Never accept a database path from the CLI.
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { DatabaseSync, StatementSync } from 'node:sqlite';
import { generateKeyPairSync, randomBytes, sign, createHash, createPrivateKey } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { openGroupSession, groupBinding } from './group-session.mjs';

function enroll(api, principal) {
  const pair = generateKeyPairSync('ed25519'),
    token = randomBytes(32).toString('hex');
  const e = api.admin.enroll({
    principal,
    pem: pair.publicKey.export({ type: 'spki', format: 'pem' }),
    digest: createHash('sha256').update(token).digest('hex'),
    lifetimeMs: 60000,
  });
  assert(e.ok);
  return { id: e.id, token, key: pair.privateKey };
}
function prepare(api, { id, token, key }, op, args) {
  const q = api.public.challenge({ id, token, binding: groupBinding(op, args) });
  assert(q.ok);
  return {
    id,
    token,
    op,
    args,
    nonce: q.nonce,
    signature: sign(null, Buffer.from(q.message), key).toString('base64'),
  };
}

const open = (path, writerKey) => openGroupSession(path, {
  journalOptions: {stream:'crash', writerKey},
});

if (process.send && process.argv[2] === '--fixture') {
  process.once('message', ({path, writer, actor, args, table}) => {
    const api = open(path, createPrivateKey(writer));
    actor.key = createPrivateKey(actor.key);
    const request = prepare(api, actor, 'postOnce', args);
    // Stop inside the real transaction, immediately after the specified insert.
    const run = StatementSync.prototype.run;
    StatementSync.prototype.run = function (...values) {
      const result = run.apply(this, values);
      if (this.sourceSQL.startsWith('INSERT INTO ' + table)) {
        assert.equal(result.changes, 1);
        process.kill(process.pid, 'SIGKILL');
      }
      return result;
    };
    api.public.execute(request);
    throw Error('missed interruption point');
  });
} else {
  const dir = mkdtempSync(join(tmpdir(), 'qs-crash-'));
  const path = join(dir, 'fixture');
  const writerKey = generateKeyPairSync('ed25519').privateKey;
  const pem = key => key.export({type:'pkcs8',format:'pem'});
  let api;
  try {
    api = openGroupSession(':memory:', {ttlMs:1000});
    {
      const actor = enroll(api, 'alice');
      const act = (op,args) => api.public.execute(prepare(api,actor,op,args));
      const room = act('create',['Expiry']).room;
      // Exercise wall-clock expiry without modifying the host clock.
      const ref = act('overview',[]).ticket;
      const timed = [room,'expired',true,ref];
      const late = prepare(api,actor,'postOnce',timed);
      await new Promise(resolve => setTimeout(resolve, 1200));
      assert.equal(api.public.execute(late).ok, false);
      assert.equal(act('read',[room,null,50]).items.length, 0);
      assert.equal(act('checkPost',[ref]).state, 'pending');
      console.log('PASS expired challenge left no post');
    }
    api.close();
    api = open(path, writerKey);
    const actor = enroll(api, 'alice');
    const act = (op,args) => api.public.execute(prepare(api,actor,op,args));
    const room = act('create',['Recovery']).room;
    let count = 0;
    for (const table of ['chat_messages','chat_receipts']) {
      const ticket = act('overview',[]).ticket;
      const args = [room,table,true,ticket];
      api.close();
      api = null;
      await new Promise((resolve,reject) => {
        const child = fork(new URL(import.meta.url), ['--fixture'], {timeout:15000});
        child.once('error',reject);
        child.once('exit',(code,signal) => signal === 'SIGKILL' ? resolve() :
          reject(Error('unexpected exit ' + code + '/' + signal)));
        child.send({path,writer:pem(writerKey),actor:{...actor,key:pem(actor.key)},args,table});
      });
      api = open(path, writerKey);
      const db = new DatabaseSync(path, {readOnly:true});
      try {
        assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
        for (const name of ['chat_messages','chat_receipts'])
          assert.equal(db.prepare('SELECT count(*) AS n FROM ' + name).get().n,count);
      } finally { db.close(); }
      assert(act('postOnce',args).ok);
      assert(!act('postOnce',args).ok);
      assert.equal(act('checkPost',[ticket]).state,'accepted');
      assert.equal(act('read',[room,null,50]).items.length,++count);
      console.log('PASS interrupted after',table,'and recovered exactly once');
    }
  } finally {
    api?.close();
    rmSync(dir,{recursive:true,force:true});
  }
}
