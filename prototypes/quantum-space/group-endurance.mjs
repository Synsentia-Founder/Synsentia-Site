// Opt-in accelerated local endurance run. Use the actual default budgets.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { generateKeyPairSync, randomBytes, createHash, sign } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openGroupSession, groupBinding } from './group-session.mjs';

const root = mkdtempSync(join(tmpdir(), 'qs-endurance-')),
  path = join(root, 'rooms');
let t = 1000000,
  api,
  restarts = 0;
const opts = { stream: 'endurance', writerKey: generateKeyPairSync('ed25519').privateKey };
const names = ['alice', 'bob', 'carol'],
  expected = new Map();
function reopen() {
  const events = api?.admin.journalEvents();
  const minimumCheckpoint = events && { count: events.length, head: events.at(-1).hash };
  api?.close();
  api = null;
  api = openGroupSession(path, { clock: () => t, journalOptions: { ...opts, minimumCheckpoint } });
  if (events) {
    assert.deepEqual(api.admin.journalEvents(), events);
    restarts++;
  }
}
function enroll(principal) {
  const pair = generateKeyPairSync('ed25519'),
    token = randomBytes(32).toString('hex');
  const e = api.admin.enroll({
    principal,
    pem: pair.publicKey.export({ type: 'spki', format: 'pem' }),
    digest: createHash('sha256').update(token).digest('hex'),
    lifetimeMs: 1800000,
  });
  assert(e.ok);
  return { id: e.id, token, key: pair.privateKey };
}
function act({ id, token, key }, op, args = []) {
  const q = api.public.challenge({ id, token, binding: groupBinding(op, args) });
  if (!q.ok) return q;
  return api.public.execute({
    id,
    token,
    nonce: q.nonce,
    signature: sign(null, Buffer.from(q.message), key).toString('base64'),
    op,
    args,
  });
}
function audit() {
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
    const rows = db
      .prepare(
        'SELECT m.body,r.ticket FROM chat_messages m LEFT JOIN chat_receipts r ON r.message=m.id ORDER BY m.seq',
      )
      .all();
    assert.equal(rows.length, expected.size);
    assert.deepEqual(
      rows.map((r) => [r.ticket, r.body]),
      [...expected],
    );
  } finally {
    db.close();
  }
}
try {
  reopen();
  let actors = names.map(enroll);
  const room = act(actors[0], 'create', ['Endurance']).room;
  for (const i of [1, 2]) {
    const invitation = act(actors[0], 'invite', [room, names[i]]).invitation;
    assert(act(actors[i], 'accept', [invitation]).ok);
  }
  for (let day = 0; day < 3; day++) {
    const start = t;
    // Five sends per simulated minute. A rejected 101st post must leave no receipt.
    let tickets = actors.map((a) => act(a, 'overview').ticket);
    for (let round = 0; round < 100; round++) {
      if (round % 5 === 0) t += 60000;
      for (const [i, a] of actors.entries()) {
        const body = 'fixture-' + day + '-' + round + '-' + i,
          ref = tickets[i],
          args = [room, body, true, ref];
        const r = act(a, 'postOnce', args);
        assert(r.ok);
        assert(!expected.has(ref));
        expected.set(ref, body);
        if (round % 20 === 19 && i === day) {
          // Ignore the response ticket and use only the original reference to recover.
          reopen();
          audit();
          assert.equal(act(a, 'checkPost', [ref]).state, 'accepted');
          assert.equal(act(a, 'postOnce', args).code, 'ticket-mismatch');
          tickets[i] = act(a, 'overview').ticket;
        } else tickets[i] = r.ticket;
      }
    }
    t += 60000;
    for (const [i, a] of actors.entries()) {
      assert.equal(act(a, 'postOnce', [room, 'over limit', true, tickets[i]]).ok, false);
      assert.equal(act(a, 'checkPost', [tickets[i]]).state, 'pending');
    }
    audit();
    t = start + 1800000;
    for (const a of actors) assert.equal(act(a, 'overview').code, 'unavailable');
    t = start + 86400000;
    reopen();
    actors = names.map(enroll);
    for (const [i, a] of actors.entries())
      assert.equal(act(a, 'checkPost', [tickets[i]]).state, 'unknown');
    console.log('PASS simulated day', day + 1, 'posts', expected.size, 'restarts', restarts);
  }
  for (const a of actors) {
    let cursor = null;
    const bodies = [];
    do {
      if (bodies.length % 250 === 0) t += 60000;
      const page = act(a, 'read', [room, cursor, 50]);
      assert(page.ok);
      bodies.push(...page.items.map((m) => m.body));
      cursor = page.next;
      assert(bodies.length <= expected.size);
    } while (cursor);
    assert.deepEqual(bodies, [...expected.values()]);
  }
  audit();
  assert.equal(expected.size, 900);
  assert.equal(restarts, 18);
  console.log(
    'PASS three matching paged histories, 900 receipts, 18 restarts, 9 expiry and daily quota boundaries',
  );
} finally {
  api?.close();
  rmSync(root, { recursive: true, force: true });
}
