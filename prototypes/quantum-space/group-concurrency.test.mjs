// Real concurrent SQLite connections using only throwaway local credentials.
import assert from 'node:assert/strict';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { DatabaseSync } from 'node:sqlite';
import { generateKeyPairSync, randomBytes, sign, createHash } from 'node:crypto';
import { mkdtempSync, rmSync, copyFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { openGroupSession, groupBinding } from './group-session.mjs';

const open = (path, journalOptions) =>
  openGroupSession(path, {
    clock: () => 1000000,
    journalOptions,
    sessionOptions: { principalLimit: 1000 },
  });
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
function runWorker() {
  const { path, options, gate, action } = workerData;
  const api = open(path, options);
  try {
    const request = prepare(api, ...action);
    // Exit only this disposable worker, without close() or a reply to the sender.
    if (workerData.interrupt === 'before') process.exit(31);
    if (workerData.interrupt === 'after') {
      assert(api.public.execute(request).ok);
      process.exit(32);
    }
    // Neither execution starts until both connections have independent signed challenges.
    if (Atomics.add(gate, 0, 1) === 0) {
      assert.notEqual(Atomics.wait(gate, 0, 1, 10000), 'timed-out');
    } else Atomics.notify(gate, 0);
    parentPort.postMessage(api.public.execute(request));
  } finally {
    api.close();
  }
}
async function race(path, options, actions) {
  const gate = new Int32Array(new SharedArrayBuffer(4));
  const results = await Promise.allSettled(
    actions.map(
      (action) =>
        new Promise((resolve, reject) => {
          const worker = new Worker(new URL(import.meta.url), {
            workerData: { gate, path, options, action },
          });
          let result;
          worker.once('message', (r) => {
            result = r;
          });
          worker.once('error', reject);
          worker.once('exit', (code) =>
            code || !result ? reject(Error('worker failed')) : resolve(result),
          );
        }),
    ),
  );
  return results.map((r) => {
    if (r.status === 'rejected') throw r.reason;
    return r.value;
  });
}
function inspect(path, fn, readOnly = true) {
  const db = new DatabaseSync(path, { readOnly });
  try {
    return fn(db);
  } finally {
    db.close();
  }
}
function state(path) {
  return inspect(path, (db) => ({
    members: db
      .prepare('SELECT principal FROM chat_members ORDER BY principal')
      .all()
      .map((x) => x.principal),
    posts: db
      .prepare(
        'SELECT m.body,r.ticket,m.author FROM chat_messages m LEFT JOIN chat_receipts r ON r.message=m.id ORDER BY m.seq',
      )
      .all(),
    cancelled: db
      .prepare('SELECT ticket FROM chat_cancelled_sends')
      .all()
      .map((x) => x.ticket),
    events: db
      .prepare('SELECT event FROM group_journal_events ORDER BY seq')
      .all()
      .map((x) => JSON.parse(x.event)),
  }));
}
function pin(events) {
  return { count: events.length, head: events.at(-1).hash };
}
async function exercise() {
  const dir = mkdtempSync(join(tmpdir(), 'qs-race-')),
    path = join(dir, 'store');
  const options = { stream: 'parallel', writerKey: generateKeyPairSync('ed25519').privateKey };
  let api;
  try {
    api = open(path, options);
    const act = (...action) => api.public.execute(prepare(api, ...action));
    const a = enroll(api, 'alice'),
      b = enroll(api, 'bob');
    const room = act(a, 'create', ['Synthetic']).room;
    assert(act(b, 'accept', [act(a, 'invite', [room, 'bob']).invitation]).ok);
    const ticket = (actor) => act(actor, 'overview', []).ticket;
    const send = (actor, body, ref) => [actor, 'postOnce', [room, body, true, ref]];
    const ta = ticket(a),
      tb = ticket(b),
      minimumCheckpoint = pin(api.admin.journalEvents());
    const concurrent = async (actions, count) => {
      const before = state(path).events;
      const results = await race(path, { ...options, minimumCheckpoint }, actions);
      const after = state(path).events;
      assert.deepEqual(after.slice(0, before.length), before);
      assert.deepEqual(
        after.slice(before.length).map((e) => e.kind),
        count === 2
          ? ['session', 'session', 'policy', 'session', 'policy', 'session']
          : ['session', 'session', 'policy', 'session', 'session'],
      );
      assert.deepEqual(api.admin.journalEvents(), after);
      return results;
    };
    const both = await concurrent([send(a, 'one', ta), send(b, 'two', tb)], 2);
    assert(both.every((r) => r.ok));
    const pair = state(path).posts;
    assert.equal(pair.length, 2);
    assert.equal(pair.find((p) => p.ticket === ta).body, 'one');
    assert.equal(pair.find((p) => p.ticket === tb).body, 'two');
    const single = ticket(b);
    const duplicate = await concurrent([send(b, 'left', single), send(b, 'right', single)], 1);
    assert.equal(duplicate.filter((r) => r.ok).length, 1);
    assert.equal(duplicate.find((r) => !r.ok).code, 'ticket-mismatch');
    const unique = state(path).posts.filter((p) => p.ticket === single);
    assert.equal(unique.length, 1);
    assert.equal(unique[0].body, duplicate[0].ok ? 'left' : 'right');
    const disputed = ticket(a);
    const [posted, cancel] = await concurrent(
      [send(a, 'contested', disputed), [a, 'resolvePost', [disputed]]],
      1,
    );
    assert.equal(cancel.state, posted.ok ? 'accepted' : 'cancelled');
    assert.equal(state(path).posts.filter((p) => p.ticket === disputed).length, Number(posted.ok));
    assert.equal(state(path).cancelled.includes(disputed), !posted.ok);
    console.log('PASS simultaneous independent sends, same-ticket race and cancellation race');
    const stale = prepare(api, b, ...send(b, 'too late', ticket(b)).slice(1));
    const other = open(path, options);
    try {
      assert(other.public.execute(prepare(other, a, 'remove', [room, 'bob'])).ok);
    } finally {
      other.close();
    }
    assert(!api.public.execute(stale).ok);
    const pending = prepare(api, a, 'rooms', []);
    const saved = state(path);
    assert.deepEqual(saved.members, ['alice']);
    assert(!saved.posts.some((p) => p.body === 'too late'));
    api.close();
    api = null;
    api = open(path, { ...options, minimumCheckpoint });
    assert.deepEqual(state(path), saved);
    assert(!api.public.execute(pending).ok);
    assert(!act(b, 'read', [room, null, 50]).ok);
    assert.equal(act(a, 'read', [room, null, 50]).items.length, saved.posts.length);
    assert.equal(act(a, 'checkPost', [disputed]).state, cancel.state);
    assert.equal(act(b, 'checkPost', [single]).state, 'accepted');
    assert.equal(act(a, 'checkPost', [single]).state, 'unknown');
    api.close();
    api = null;
    console.log(
      'PASS unchanged restart state, stale challenge denied, membership and receipts retained',
    );
    const latest = pin(state(path).events);
    for (const [name, sql, anchor, pattern] of [
      [
        'signature',
        "UPDATE group_journal_events SET event=json_set(event,'$.signature','invalid') WHERE seq=2",
        undefined,
        /event chain/,
      ],
      ['gap', 'DELETE FROM group_journal_events WHERE seq=2', undefined, /sequence mismatch/],
      [
        'truncated',
        'DELETE FROM group_journal_events WHERE seq=(SELECT max(seq) FROM group_journal_events)',
        latest,
        /checkpoint mismatch/,
      ],
      ['wrong-pin', null, { ...latest, head: '0'.repeat(64) }, /checkpoint mismatch/],
    ]) {
      const copy = join(dir, name);
      copyFileSync(path, copy);
      if (sql) inspect(copy, (db) => db.exec(sql), false);
      const original = readFileSync(copy);
      assert.throws(() => open(copy, { ...options, minimumCheckpoint: anchor }), pattern);
      assert.deepEqual(readFileSync(copy), original);
    }
    open(path, { ...options, minimumCheckpoint: latest }).close();
    console.log(
      'PASS damaged signature, sequence gap, rollback below checkpoint and incorrect head rejected',
    );
  } finally {
    api?.close();
    rmSync(dir, { recursive: true, force: true });
  }
}
// Optional longer rehearsal. Use only isolated synthetic rooms and disposable keys.
async function rehearse() {
  const dir = mkdtempSync(join(tmpdir(), 'qs-rehearsal-'));
  const path = join(dir, 'store');
  const options = { stream: 'rehearsal', writerKey: generateKeyPairSync('ed25519').privateKey };
  let api;
  try {
    api = open(path, options);
    const act = (...args) => api.public.execute(prepare(api, ...args));
    const actors = ['alice', 'bob', 'carol'].map(name => enroll(api, name));
    const [owner] = actors;
    const room = act(owner, 'create', ['Rehearsal']).room;
    for (const [i, name] of ['bob', 'carol'].entries()) {
      const invite = act(owner, 'invite', [room, name]);
      assert(act(actors[i + 1], 'accept', [invite.invitation]).ok);
    }
    const expected = new Map();
    const elapsed = [];
    // Six reopens. At 120 rounds the rotating pairs produce 80 posts per author
    // before recovery, below the 100-per-rolling-day cap. The fixed clock and
    // higher attempt budget do not exercise expiry or live rate-window changes.
    const rounds = process.env.QS_LOAD === '1' ? 120 : 30;
    for (let round = 0; round < rounds; round++) {
      const actions = [0, 1].map(offset => {
        const actor = actors[(round + offset) % actors.length];
        const ticket = act(actor, 'overview', []).ticket;
        const body = 'round-' + round + '-' + offset;
        assert(ticket && !expected.has(ticket));
        expected.set(ticket, body);
        return [actor, 'postOnce', [room, body, true, ticket]];
      });
      const start = performance.now();
      const results = await race(path, options, actions);
      elapsed.push(performance.now() - start);
      assert(results.every(r => r.ok));
      if ((round + 1) % (rounds / 6) === 0) {
        // Interrupt one prepared operation and discard the next send's acknowledgement.
        const pending = prepare(api, owner, 'rooms', []);
        const ticket = act(owner, 'overview', []).ticket;
        const args = [room, 'lost-ack-' + round, true, ticket];
        const anchor = pin(api.admin.journalEvents());
        act(owner, 'postOnce', args);
        api.close();
        api = null;
        api = open(path, { ...options, minimumCheckpoint: anchor });
        assert(!api.public.execute(pending).ok);
        assert.equal(act(owner, 'checkPost', [ticket]).state, 'accepted');
        assert(!act(owner, 'postOnce', args).ok);
        expected.set(ticket, args[1]);
        const saved = state(path);
        assert.equal(saved.posts.length, expected.size);
        assert.deepEqual(new Map(saved.posts.map(p => [p.ticket, p.body])), expected);
        assert.deepEqual(api.admin.journalEvents(), saved.events);
      }
    }
    assert.equal(expected.size, 2 * rounds + 6);
    for (const interrupt of ['before', 'after']) {
      const ticket = act(owner, 'overview', []).ticket;
      const args = [room, 'interrupted-' + interrupt, true, ticket];
      const anchor = pin(api.admin.journalEvents());
      api.close();
      api = null;
      const code = await new Promise((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), {
          workerData: { path, options, interrupt, action: [owner, 'postOnce', args] },
        });
        worker.once('error', reject);
        worker.once('exit', resolve);
      });
      assert.equal(code, interrupt === 'before' ? 31 : 32);
      api = open(path, { ...options, minimumCheckpoint: anchor });
      const present = interrupt === 'after';
      assert.equal(state(path).posts.filter(p => p.ticket === ticket).length, Number(present));
      if (present) assert.equal(act(owner, 'checkPost', [ticket]).state, 'accepted');
      assert.equal(act(owner, 'postOnce', args).ok, !present);
      assert.equal(act(owner, 'checkPost', [ticket]).state, 'accepted');
      assert.equal(state(path).posts.filter(p => p.ticket === ticket).length, 1);
      expected.set(ticket, args[1]);
    }
    const final = state(path);
    assert.equal(final.posts.length, 2 * rounds + 8);
    assert.deepEqual(new Map(final.posts.map(p => [p.ticket, p.body])), expected);
    assert.deepEqual(api.admin.journalEvents(), final.events);
    for (const actor of actors) {
      let cursor = null;
      const seen = [];
      do {
        const page = act(actor, 'read', [room, cursor, 13]);
        assert(page.ok && page.items.length);
        seen.push(...page.items.map(item => item.body));
        assert(seen.length <= expected.size);
        cursor = page.next;
      } while (cursor);
      assert.deepEqual(seen, state(path).posts.map(p => p.body));
    }
    elapsed.sort((a,b) => a-b);
    console.log('PASS', rounds, 'paired rounds, 6 orderly restarts, 2 worker exits,', final.posts.length, 'posts, 3 matching views',
      'paired worker ms median/p95/max', ...[rounds/2-1, Math.ceil(rounds*0.95)-1, rounds-1].map(i => Math.round(elapsed[i])));
  } finally {
    api?.close();
    rmSync(dir, { recursive: true, force: true });
  }
}
if (isMainThread) {
  await exercise();
  if (process.env.QS_REHEARSE === '1') await rehearse();
}
else runWorker();
