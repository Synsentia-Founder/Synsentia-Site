import assert from 'node:assert/strict';
import { generateKeyPairSync, createHash } from 'node:crypto';
import { mkdtempSync, rmSync, readFileSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openGroupSession } from './group-session.mjs';
import {
  preserveWitnessReceipt,
  rotateWitnessReceipt,
  readWitnessReceipt,
} from './group-witness.mjs';
import { appendEvidence } from './group-evidence.mjs';

const dir = mkdtempSync(join(tmpdir(), 'qs-rotation-')),
  path = join(dir, 'group');
const writer = generateKeyPairSync('ed25519'),
  witness = generateKeyPairSync('ed25519'),
  stream = 'rotation';
const hash = (value) => createHash('sha256').update(value).digest('hex');
let t = 1000000;
const open = (file, receipt) =>
  openGroupSession(file, {
    clock: () => t,
    journalOptions: { stream, writerKey: writer.privateKey, witnessReceipt: receipt },
  });
function advance(previous) {
  const api = open(path, previous);
  try {
    // Session maintenance produces one signed event without any participant.
    assert.equal(api.admin.revoke('0'.repeat(64)), false);
    const events = api.admin.journalEvents();
    return {
      events,
      stream,
      writerKey: writer.publicKey,
      witnessKey: witness.publicKey,
      expectedHead: events.at(-1).hash,
      expectedCount: events.length,
      requiredCutoff: t,
      referenceHash: hash(readFileSync(path)),
    };
  } finally {
    api.close();
  }
}
function pin(path, { expectedCount, expectedHead, requiredCutoff, referenceHash, witnessKey }) {
  return {
    path,
    anchors: { expectedCount, expectedHead, requiredCutoff, referenceHash, witnessKey },
  };
}
try {
  const initial = advance(),
    first = pin(join(dir, 'first.json'), initial);
  preserveWitnessReceipt(first.path, initial, witness.privateKey);
  const firstBytes = readFileSync(first.path);
  const old = join(dir, 'old');
  copyFileSync(path, old);
  const rotate = (from, input) => rotateWitnessReceipt(from, input, witness.privateKey);
  assert.throws(() => rotate(first, initial), /must advance/);
  const secondInput = advance(first);
  assert.throws(() => rotate(first, { ...secondInput, requiredCutoff: t - 1 }), /must advance/);
  const fork = [];
  for (let i = 0; i < 2; i++)
    fork.push(
      appendEvidence(
        fork,
        { stream, kind: 'policy', at: t, commitment: hash(String(i)) },
        writer.privateKey,
      ),
    );
  assert.throws(
    () => rotate(first, { ...secondInput, events: fork, expectedHead: fork.at(-1).hash }),
    /diverged/,
  );
  const broken = [initial.events[0], { ...secondInput.events[1], signature: 'invalid' }];
  assert.throws(() => rotate(first, { ...secondInput, events: broken }), /chain mismatch/);
  // Same clock is permitted only when the signed sequence genuinely advances.
  const second = pin(rotate(first, secondInput).path, secondInput);
  const secondBytes = readFileSync(second.path);
  assert.throws(() => rotate(first, secondInput), /EEXIST/);
  assert.throws(() => open(old, second), /checkpoint mismatch/);
  assert.throws(() => open(path, { ...second, path: first.path }), /checkpoint mismatch/);
  t++;
  const thirdInput = advance(second);
  assert.throws(() => rotate(first, thirdInput), /EEXIST/);
  const third = pin(rotate(second, thirdInput).path, thirdInput);
  open(path, third).close();
  assert.throws(() => open(path, { ...third, path: second.path }), /checkpoint mismatch/);
  assert.deepEqual(readFileSync(first.path), firstBytes);
  assert.deepEqual(readFileSync(second.path), secondBytes);
  assert(readWitnessReceipt(third.path, thirdInput).verified);
  // Explicit limitation: rolling the trusted expectations back together with
  // both files is indistinguishable from reopening an authentic earlier state.
  open(old, first).close();
  console.log(
    'PASS three signed generations, stale receipt and old database rejected against current expectations',
  );
  console.log(
    'PASS divergent history, invalid signature, backward cutoff and second successor rejected',
  );
} finally {
  rmSync(dir, { recursive: true, force: true });
}
