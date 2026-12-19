import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { generateKeyPairSync } from 'node:crypto';
import { existsSync, mkdtempSync, rmSync, readdirSync, copyFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { openGroupSession } from './group-session.mjs';
import { openChatGroups } from './chat-groups.mjs';
import { createGroupJournal } from './group-journal.mjs';
import { attestEvidence } from './group-evidence.mjs';
import { reconcileWitnessedGroupRecovery } from './group-reconcile.mjs';
import { snapshot, stageSessionRecovery, inspectSnapshot } from './backup-restore.mjs';
const dir = mkdtempSync(join(tmpdir(), 'qs-integrity-')),
  path = (name) => join(dir, name);
const src = path('source'),
  old = path('old'),
  ref = path('reference'),
  dst = path('candidate');
const t = 100000,
  opts = { profile: 'group', clock: () => t };
function use(file, fn) {
  const db = new DatabaseSync(file);
  try {
    return fn(db);
  } finally {
    db.close();
  }
}
try {
  openGroupSession(src, opts).close();
  const direct = openChatGroups(src, opts),
    alice = 'alice';
  const room = direct.create(alice, 'Synthetic').room;
  const first = direct.overview(alice).ticket;
  const sent = direct.postOnce(alice, room, 'example', true, first);
  assert(sent.ok);
  assert.equal(direct.resolvePost(alice, sent.ticket).state, 'cancelled');
  direct.overview(alice);
  const writer = generateKeyPairSync('ed25519'),
    witness = generateKeyPairSync('ed25519'),
    stream = 'synthetic';
  const journal = (db) => createGroupJournal(db, { stream, writerKey: writer.privateKey });
  use(src, (db) => journal(db).capture('policy', t));
  assert.throws(() => direct.overview(alice), /journal-aware/);
  direct.close();
  assert.throws(() => openChatGroups(src), /journal-aware/);
  const original = snapshot(src, old, opts);
  const events = use(src, (db) => {
    const j = journal(db);
    j.capture('session', t);
    return j.events();
  });
  const current = snapshot(src, ref, opts);
  const stage = () => stageSessionRecovery(old, dst, original.sha256, opts);
  assert.throws(
    () => stageSessionRecovery(old, dst, original.sha256, { ...opts, clock: () => t - 1 }),
    /clock/,
  );
  assert(!existsSync(dst));
  assert(!readdirSync(dir).some((name) => name.startsWith('.qs-recovery-')));
  const staged = stage();
  assert.equal(staged.discardedDeliveryRows, 3);
  assert.equal(statSync(dst).mode & 0o077, 0);
  assert.throws(stage, /EEXIST/);
  assert.equal(inspectSnapshot(old, opts).sha256, original.sha256);
  assert.throws(() => openChatGroups(dst), /quarantined/);
  assert.throws(() => openGroupSession(dst), /quarantined/);
  use(dst, (db) => {
    for (const name of ['chat_send_slots', 'chat_receipts', 'chat_cancelled_sends'])
      assert.equal(db.prepare('SELECT count(*) n FROM ' + name).get().n, 0);
  });
  console.log('PASS private staging, no clobber, delivery reset, direct and signed fences');
  const reconcile = (list, file = dst, hash = staged.recovered.sha256) => {
    const count = list.length,
      head = list.at(-1).hash;
    const checkpoint = attestEvidence(
      { stream, count, head, cutoff: t, referenceHash: current.sha256 },
      witness.privateKey,
    );
    const evidence = {
      events: list,
      checkpoint,
      stream,
      writerKey: writer.publicKey,
      witnessKey: witness.publicKey,
      expectedCount: count,
      expectedHead: head,
      requiredCutoff: t,
    };
    return reconcileWitnessedGroupRecovery(file, ref, {
      privateDir: dir,
      evidence,
      expectedCandidateHash: hash,
      expectedReferenceHash: current.sha256,
    });
  };
  assert.throws(() => reconcile(events.slice(0, 1)), /journal sequence/);
  assert.equal(inspectSnapshot(dst, opts).sha256, staged.recovered.sha256);
  const changed = path('changed');
  copyFileSync(dst, changed);
  use(changed, (db) =>
    db.prepare('UPDATE group_journal_events SET event=?').run(JSON.stringify(events[1])),
  );
  assert.throws(
    () => reconcile(events, changed, inspectSnapshot(changed, opts).sha256),
    /journal sequence/,
  );
  const result = reconcile(events);
  assert(result.journalBound && result.requiresCaptureAudit && result.quarantined);
  assert.equal(result.readyForLive, false);
  assert.throws(() => openChatGroups(dst), /quarantined/);
  assert.equal(inspectSnapshot(ref, opts).sha256, current.sha256);
  console.log('PASS witnessed reference and candidate prefix, quarantine retained');
  const live = path('live'),
    handle = openChatGroups(live, opts);
  use(live, (db) => db.exec('CREATE TABLE group_recovery_gate(id INTEGER PRIMARY KEY)'));
  assert.throws(() => handle.pendingAppeals('reviewer'), /quarantined/);
  assert.throws(() => handle.create(alice, 'Blocked'), /quarantined/);
  handle.close();
  console.log('PASS existing direct handle blocked after quarantine');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
