// Only a disposable child process is interrupted. No application failure hooks.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { generateKeyPairSync, randomBytes, sign, createHash, createPrivateKey } from 'node:crypto';
import {
  mkdtempSync,
  rmSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
  mkdirSync,
  chmodSync,
  symlinkSync,
} from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { openGroupSession, groupBinding } from './group-session.mjs';
import { preserveWitnessReceipt } from './group-witness.mjs';

const clock = () => 1000000,
  stream = 'interruption-test';
const pem = (k) => k.export({ type: 'pkcs8', format: 'pem' });
function connect(path, writer, witnessReceipt) {
  return openGroupSession(path, {
    clock,
    journalOptions: { stream, writerKey: createPrivateKey(writer), witnessReceipt },
    sessionOptions: { principalLimit: 1000 },
  });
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
function interrupt() {
  const { phase, path, writer, receipt, actor, args } = JSON.parse(readFileSync(0, 'utf8'));
  const api = connect(path, writer, receipt);
  const request = prepare(api, actor, 'postOnce', args);
  const exec = DatabaseSync.prototype.exec;
  DatabaseSync.prototype.exec = function (sql) {
    if (sql !== 'COMMIT') return exec.call(this, sql);
    // Ensure the transaction already contains the exact message and receipt.
    assert.equal(
      this.prepare('SELECT count(*) n FROM chat_receipts WHERE ticket=?').get(args[3]).n,
      1,
    );
    assert.equal(
      this.prepare('SELECT count(*) n FROM chat_messages WHERE body=?').get(args[1]).n,
      1,
    );
    if (phase === 'after') exec.call(this, sql);
    process.kill(process.pid, 'SIGKILL');
  };
  api.public.execute(request);
  assert.fail('did not interrupt');
}
function exercise(phase) {
  const dir = mkdtempSync(join(tmpdir(), 'qs-interrupt-'));
  const path = join(dir, 'group'),
    outside = join(dir, 'witness');
  mkdirSync(outside, { mode: 0o700 });
  const receiptPath = join(outside, 'receipt.json');
  const writer = generateKeyPairSync('ed25519'),
    witness = generateKeyPairSync('ed25519'),
    actorKey = generateKeyPairSync('ed25519');
  const secret = pem(writer.privateKey);
  let api;
  try {
    api = connect(path, secret);
    const token = randomBytes(32).toString('hex');
    const enrollment = api.admin.enroll({
      principal: 'fictional-alice',
      pem: actorKey.publicKey.export({ type: 'spki', format: 'pem' }),
      digest: createHash('sha256').update(token).digest('hex'),
      lifetimeMs: 60000,
    });
    assert(enrollment.ok);
    const actor = { token, id: enrollment.id, key: pem(actorKey.privateKey) };
    const act = (op, args) => api.public.execute(prepare(api, actor, op, args));
    const room = act('create', ['Synthetic']).room,
      ticket = act('overview', []).ticket;
    const args = [room, 'Fictional post', true, ticket];
    const events = api.admin.journalEvents();
    api.close();
    api = null;
    const anchors = {
      witnessKey: witness.publicKey.export({ type: 'spki', format: 'pem' }),
      expectedCount: events.length,
      expectedHead: events.at(-1).hash,
      requiredCutoff: clock(),
      referenceHash: createHash('sha256').update(readFileSync(path)).digest('hex'),
    };
    const evidence = { ...anchors, stream, writerKey: writer.publicKey, events };
    const receipt = { path: receiptPath, anchors };
    const signed = preserveWitnessReceipt(receiptPath, evidence, witness.privateKey);
    const original = readFileSync(receiptPath);
    assert.throws(
      () => preserveWitnessReceipt(receiptPath, evidence, witness.privateKey),
      /EEXIST/,
    );
    assert.deepEqual(readFileSync(receiptPath), original);
    const reject = (file, overrides = {}) =>
      assert.throws(() =>
        connect(path, secret, { path: file, anchors: { ...anchors, ...overrides } }),
      );
    const bad = join(outside, 'bad');
    reject(bad);
    writeFileSync(bad, JSON.stringify({ ...signed, signature: 'invalid' }), { mode: 0o600 });
    reject(bad);
    reject(receiptPath, { expectedCount: anchors.expectedCount + 1 });
    reject(receiptPath, { referenceHash: '0'.repeat(64) });
    reject(receiptPath, { witnessKey: writer.publicKey });
    const alias = join(outside, 'alias');
    symlinkSync(receiptPath, alias);
    reject(alias);
    chmodSync(receiptPath, 0o644);
    reject(receiptPath);
    chmodSync(receiptPath, 0o600);
    const older = join(dir, 'older');
    copyFileSync(path, older);
    const late = new DatabaseSync(older);
    late.exec(
      'DELETE FROM group_journal_events WHERE seq=(SELECT max(seq) FROM group_journal_events)',
    );
    late.close();
    assert.throws(() => connect(older, secret, receipt), /journal checkpoint mismatch/);
    const run = spawnSync(
      process.execPath,
      [fileURLToPath(import.meta.url), '--interrupt-fixture'],
      {
        input: JSON.stringify({ phase, path, writer: secret, receipt, actor, args }),
        encoding: 'utf8',
        timeout: 10000,
      },
    );
    assert.ifError(run.error);
    assert.equal(run.signal, 'SIGKILL', run.stderr);
    api = connect(path, secret, receipt);
    const committed = phase === 'after';
    const tail = api.admin
      .journalEvents()
      .slice(events.length)
      .map((e) => e.kind);
    assert.deepEqual(tail, committed ? ['session', 'policy', 'session'] : ['session']);
    assert.equal(act('checkPost', [ticket]).state, committed ? 'accepted' : 'pending');
    assert.equal(act('read', [room, null, 50]).items.length, Number(committed));
    const retry = act('postOnce', args);
    if (committed) assert.equal(retry.code, 'ticket-mismatch');
    else assert(retry.ok);
    assert.equal(act('checkPost', [ticket]).state, 'accepted');
    assert.equal(act('read', [room, null, 50]).items.length, 1);
    api.close();
    api = null;
    const db = new DatabaseSync(path, { readOnly: true });
    try {
      assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
      assert.equal(db.prepare('SELECT count(*) n FROM chat_receipts').get().n, 1);
      assert.equal(db.prepare('SELECT count(*) n FROM chat_messages').get().n, 1);
    } finally {
      db.close();
    }
    assert.deepEqual(readFileSync(receiptPath), original);
    console.log(
      'PASS witnessed restart after process interruption ' +
        phase +
        ' commit, one message and receipt',
    );
  } finally {
    api?.close();
    rmSync(dir, { recursive: true, force: true });
  }
}
if (process.argv[2] === '--interrupt-fixture') interrupt();
else {
  exercise('before');
  exercise('after');
}
