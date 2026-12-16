// Independent expected categories for signed group actions. Local disposable data only.
import assert from 'node:assert/strict';
import { generateKeyPairSync, createHash, randomBytes, sign } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { openGroupSession, groupBinding } from './group-session.mjs';
import { watchGroupWrites } from './group-write-watch.mjs';
const dir = mkdtempSync(join(tmpdir(), 'qs-capture-')),
  path = join(dir, 'db');
let t = 1000000;
const journalOptions = { stream: 'capture', writerKey: generateKeyPairSync('ed25519').privateKey };
const opts = { clock: () => t, journalOptions, sessionOptions: { principalLimit: 1000 } };
const api = openGroupSession(path, opts),
  db = new DatabaseSync(path),
  { admin } = api;
function enroll(principal) {
  const pair = generateKeyPairSync('ed25519'),
    token = randomBytes(32).toString('hex');
  const e = admin.enroll({
    principal,
    pem: pair.publicKey.export({ type: 'spki', format: 'pem' }),
    digest: createHash('sha256').update(token).digest('hex'),
    lifetimeMs: 60000,
  });
  assert(e.ok);
  return { id: e.id, token, key: pair.privateKey };
}
const events = () => admin.journalEvents();
function act({ id, token, key }, op, args, kind) {
  const before = events().length;
  const q = api.public.challenge({ id, token, binding: groupBinding(op, args) });
  assert(q.ok);
  const signature = sign(null, Buffer.from(q.message), key).toString('base64');
  const result = api.public.execute({ id, token, nonce: q.nonce, op, args, signature });
  assert.deepEqual(
    events()
      .slice(before)
      .map((e) => e.kind),
    kind ? ['session', kind, 'session'] : ['session', 'session'],
    op,
  );
  if (kind) assert(result.ok, op);
  return result;
}
try {
  const a = enroll('alice'),
    b = enroll('bob');
  const room = act(a, 'create', ['Synthetic'], 'membership').room;
  const invite = () => act(a, 'invite', [room, 'bob'], 'invitation').invitation;
  const first = invite();
  assert.equal(act(a, 'invite', [room, 'bob']).invitation, first);
  act(b, 'decline', [first], 'invitation');
  const joinRoom = () => act(b, 'accept', [invite()], 'membership');
  joinRoom();
  const offer = () => act(a, 'offerTransfer', [room, 'bob'], 'ownership').offer;
  act(b, 'declineTransfer', [offer()], 'ownership');
  offer();
  act(a, 'cancelTransfer', [room], 'ownership');
  act(b, 'leave', [room], 'membership');
  joinRoom();
  act(a, 'remove', [room, 'bob'], 'membership');
  assert(!act(b, 'post', [room, 'denied', true]).ok);
  joinRoom();
  const m = act(b, 'post', [room, 'Synthetic message', true], 'policy').id;
  act(a, 'moderate', [room, m, 'Synthetic reason'], 'moderation');
  act(b, 'appeal', [room, m, 'Synthetic statement'], 'appeal');
  const before = events().length;
  assert(!admin.decideAppeal('alice', m, 'upheld').ok);
  assert(admin.decideAppeal('reviewer', m, 'upheld').ok);
  assert(!admin.decideAppeal('reviewer', m, 'upheld').ok);
  assert.deepEqual(
    events()
      .slice(before)
      .map((e) => e.kind),
    ['appeal'],
  );
  const ticket = act(b, 'overview', [], 'policy').ticket;
  assert.equal(act(b, 'overview', []).ticket, ticket);
  assert.equal(act(b, 'checkPost', [ticket]).state, 'pending');
  act(b, 'resolvePost', [ticket], 'policy');
  assert.equal(act(b, 'resolvePost', [ticket]).state, 'cancelled');
  const next = act(b, 'overview', [], 'policy').ticket;
  const args = [room, 'Synthetic body', true, next];
  // Simulate failure writing the final session event after the group event.
  db.exec(`CREATE TRIGGER fail_session BEFORE INSERT ON group_journal_events
 WHEN json_extract(NEW.event,'$.kind')='session' AND
 (SELECT json_extract(event,'$.kind') FROM group_journal_events ORDER BY seq DESC LIMIT 1)='policy'
 BEGIN SELECT RAISE(ABORT,'synthetic failure'); END`);
  const marker = events().length;
  assert.throws(() => act(b, 'postOnce', args, 'policy'), /synthetic failure/);
  db.exec('DROP TRIGGER fail_session');
  assert.deepEqual(
    events()
      .slice(marker)
      .map((e) => e.kind),
    ['session'],
  );
  assert.equal(db.prepare('SELECT count(*) n FROM chat_receipts').get().n, 0);
  assert.equal(db.prepare("SELECT count(*) n FROM chat_messages WHERE body<>''").get().n, 0);
  assert.equal(act(b, 'checkPost', [next]).state, 'pending');
  const sent = act(b, 'postOnce', args, 'policy');
  assert(!act(b, 'postOnce', args).ok);
  act(b, 'withdraw', [room, sent.id], 'withdrawal');
  act(b, 'acceptTransfer', [offer()], 'ownership');
  act(b, 'closeRoom', [room, true], 'closure');
  assert(admin.revoke(a.id));
  console.log(
    'PASS signed membership, invitations, ownership, appeals, delivery rollback and closure',
  );
  t += 60000;
  const returning = enroll('bob');
  assert.equal(act(returning, 'checkPost', [sent.ticket]).state, 'unknown');
  assert.equal(act(returning, 'resolvePost', [sent.ticket]).state, 'unknown');
  assert.equal(act(returning, 'checkPost', [next]).state, 'accepted');
  t += 31 * 86400000;
  const start = events().length;
  admin.expireContent();
  admin.expireContent();
  assert.deepEqual(
    events()
      .slice(start)
      .map((e) => e.kind),
    ['expiry'],
  );
  assert(!JSON.stringify(events()).includes('Synthetic'));
  db.exec("UPDATE group_journal_config SET stream='changed'");
  assert.throws(() => admin.expireContent(), /identity mismatch/);
  db.exec('DROP TABLE group_journal_config');
  assert.throws(() => openGroupSession(path, opts), /partial journal/);
  assert.throws(() => openGroupSession(path), /configuration required/);
  console.log('PASS single maintenance event, changed identity and partial journal blocked');
  const isolated = new DatabaseSync(':memory:');
  try {
    isolated.exec('CREATE TABLE chat_fixture(i INTEGER)');
    const observe = watchGroupWrites(isolated, {
      capture() {
        assert.fail('unexpected event');
      },
    });
    const write = () => isolated.exec('INSERT INTO chat_fixture VALUES(1)');
    isolated.exec('BEGIN');
    observe('policy', () => {
      write();
      return { ok: false };
    });
    assert.equal(isolated.prepare('SELECT count(*) n FROM chat_fixture').get().n, 0);
    assert.throws(() => observe(undefined, write), /unclassified/);
    isolated.exec('ROLLBACK');
    assert.equal(isolated.prepare('SELECT count(*) n FROM chat_fixture').get().n, 0);
  } finally {
    isolated.close();
  }
  console.log('PASS denied and unclassified group writes rolled back');
} finally {
  db.close();
  api.close();
  rmSync(dir, { recursive: true, force: true });
}
