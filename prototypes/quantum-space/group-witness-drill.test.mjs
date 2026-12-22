import assert from 'node:assert/strict';
import { openGroupSession, groupBinding } from './group-session.mjs';
import { snapshot } from './backup-restore.mjs';
import { encryptSessionSnapshot, recoverEncryptedSession } from './encrypted-backup.mjs';
import { generateKeyPairSync, randomBytes, createHash, sign } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
function credential(api, p) {
  const pair = generateKeyPairSync('ed25519'),
    token = randomBytes(32).toString('hex');
  const e = api.admin.enroll({
    principal: p,
    pem: pair.publicKey.export({ type: 'spki', format: 'pem' }),
    digest: createHash('sha256').update(token).digest('hex'),
    lifetimeMs: 3600000,
  });
  assert(e.ok);
  return { ...e, token, key: pair.privateKey };
}
function call(api, e, op, args) {
  const c = api.public.challenge({
    id: e.id,
    token: e.token,
    binding: groupBinding(op, args),
  });
  assert(c.ok);
  return api.public.execute({
    id: e.id,
    token: e.token,
    nonce: c.nonce,
    signature: sign(null, Buffer.from(c.message), e.key).toString('base64'),
    op,
    args,
  });
}
import { spawnSync } from 'node:child_process';
import { createPublicKey } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { readWitnessReceipt } from './group-witness.mjs';
import { reconcileWitnessedGroupRecovery } from './group-reconcile.mjs';
// Synthetic drill only. Worker isolation is not independent operator custody.
const dir = mkdtempSync(join(tmpdir(), 'qs-drill-')),
  file = (n) => join(dir, n);
const writer = generateKeyPairSync('ed25519'),
  key = randomBytes(32),
  stream = 'test-drill';
let t = 100000000,
  api;
const options = { profile: 'group', clock: () => t, scratchParent: dir };
const pub = (k) => k.export({ type: 'spki', format: 'pem' });
try {
  api = openGroupSession(file('source'), {
    clock: options.clock,
    journalOptions: { stream, writerKey: writer.privateKey },
  });
  const alice = credential(api, 'alice'),
    bob = credential(api, 'bob');
  function act(who, op, ...args) {
    const r = call(api, who, op, args);
    assert(r.ok, op);
    return r;
  }
  const room = act(alice, 'create', 'One').room,
    other = act(alice, 'create', 'Two').room;
  act(bob, 'accept', act(alice, 'invite', room, 'bob').invitation);
  act(alice, 'invite', other, 'eve');
  const msg = act(alice, 'post', other, 'withdraw later', true).id;
  act(alice, 'post', other, 'visible', true);
  snapshot(file('source'), file('old'), options);
  const enc = encryptSessionSnapshot(file('old'), file('sealed'), key, options);
  t += 1000;
  act(alice, 'withdraw', other, msg);
  act(alice, 'remove', room, 'bob');
  const events = api.admin.journalEvents();
  api.close();
  api = null;
  const ref = snapshot(file('source'), file('reference'), options);
  const anchors = {
    stream,
    events,
    expectedHead: events.at(-1).hash,
    expectedCount: events.length,
    requiredCutoff: t,
    referenceHash: ref.sha256,
    writerKey: pub(writer.publicKey),
  };
  // Only public verification material and opaque events cross stdin.
  const input = JSON.stringify(anchors);
  for (const secret of [
    alice.token,
    bob.token,
    'withdraw later',
    'visible',
    'alice',
    'bob',
    'PRIVATE KEY',
  ])
    assert(!input.includes(secret));
  let reply;
  if (process.argv[2] === '--operator') {
    const { exchange } = await import('./group-handoff.mjs');
    reply = await exchange(process.argv[3], process.argv[4], input, file('receipt'));
  } else {
    const worker = spawnSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `
  import {readFileSync} from 'node:fs'
  import {generateKeyPairSync} from 'node:crypto'
  import {preserveWitnessReceipt} from './group-witness.mjs'
  const pair=generateKeyPairSync('ed25519')
  const witnessKey=pair.publicKey.export({type:'spki',format:'pem'})
  const checkpoint=preserveWitnessReceipt(process.argv[1],{...JSON.parse(readFileSync(0,'utf8')),witnessKey},pair.privateKey)
  console.log(JSON.stringify({witnessKey,checkpoint}))
  `,
        file('receipt'),
      ],
      {
        cwd: new URL('.', import.meta.url),
        encoding: 'utf8',
        env: {},
        input,
        timeout: 10000,
      },
    );
    assert.equal(worker.status, 0, worker.stderr);
    reply = JSON.parse(worker.stdout);
  }
  const { witnessKey, checkpoint } = reply;
  const evidence = {
    ...anchors,
    writerKey: writer.publicKey,
    witnessKey: createPublicKey(witnessKey),
    checkpoint,
  };
  assert(readWitnessReceipt(file('receipt'), evidence).verified);
  assert.throws(
    () =>
      readWitnessReceipt(file('receipt'), {
        ...evidence,
        expectedCount: events.length - 1,
      }),
    /checkpoint mismatch/,
  );
  console.log('PASS separate witness process, receipt readback, stale count rejected');
  rmSync(file('source'));
  rmSync(file('old'));
  const dst = file('candidate');
  const staged = recoverEncryptedSession(file('sealed'), dst, key, enc.ciphertextSha256, options);
  assert.equal(staged.revoked, 2);
  const result = reconcileWitnessedGroupRecovery(dst, file('reference'), {
    privateDir: dir,
    evidence,
    expectedCandidateHash: staged.recovered.sha256,
    expectedReferenceHash: ref.sha256,
  });
  assert(
    result.journalBound &&
      result.evidenceAuthenticated &&
      result.quarantined &&
      result.requiresCaptureAudit,
  );
  assert.equal(result.readyForLive, false);
  assert.equal(result.affectedRooms, 1);
  assert.equal(result.suppressedMessages, 1);
  const db = new DatabaseSync(dst, { readOnly: true });
  try {
    assert.deepEqual(
      db
        .prepare('SELECT body FROM chat_messages ORDER BY seq')
        .all()
        .map((x) => x.body),
      ['', 'visible'],
    );
    assert.equal(db.prepare('SELECT count(*) n FROM chat_invites').get().n, 0);
    assert.equal(db.prepare('SELECT count(*) n FROM chat_members WHERE room=?').get(room).n, 0);
    assert(db.prepare('SELECT 1 FROM chat_closed WHERE room=?').get(room));
  } finally {
    db.close();
  }
  assert.throws(() => openGroupSession(dst), /quarantined/);
  console.log(
    'PASS encrypted recovery, later withdrawal, membership closure, invitation cleanup and startup quarantine',
  );
} finally {
  api?.close();
  key.fill(0);
  rmSync(dir, { recursive: true, force: true });
}
