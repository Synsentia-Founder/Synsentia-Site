// SQLite writer timeout on two connections using only throwaway local credentials.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { generateKeyPairSync, randomBytes, sign, createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { openGroupSession, groupBinding, isGroupBusy } from './group-session.mjs';

const open = (path, journalOptions, busyTimeoutMs) =>
  openGroupSession(path, {
    clock: () => 1000000,
    journalOptions, busyTimeoutMs,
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
async function exercise(busyTimeoutMs) {
  const dir = mkdtempSync(join(tmpdir(), 'qs-race-')),
    path = join(dir, 'store');
  const options = { stream: 'parallel', writerKey: generateKeyPairSync('ed25519').privateKey };
  let api;
  try {
    api = open(path, options, busyTimeoutMs);
    const act = (...action) => api.public.execute(prepare(api, ...action));
    const a = enroll(api, 'alice'),
      b = enroll(api, 'bob');
    const room = act(a, 'create', ['Synthetic']).room;
    assert(act(b, 'accept', [act(a, 'invite', [room, 'bob']).invitation]).ok);
    const ticket = (actor) => act(actor, 'overview', []).ticket;
    const send = (actor, body, ref) => [actor, 'postOnce', [room, body, true, ref]];
    const t = ticket(a), request = prepare(api,...send(a,'delayed',t));
    const before = state(path);
    const started = performance.now();
    inspect(path,db=>{
      db.exec('BEGIN IMMEDIATE');
      try {
        const unavailable = {ok:false, code:'unavailable'};
        assert.deepEqual(api.public.execute(request), unavailable);
        assert.deepEqual(api.public.challenge({
          id:b.id, token:b.token, binding:groupBinding('overview',[])
        }), unavailable);
      } finally { db.exec('ROLLBACK'); }
    },false);
    if (busyTimeoutMs === 0) assert(performance.now() - started < 3000);
    assert.deepEqual(state(path),before);
    assert(api.public.execute(request).ok);
    assert.equal(api.public.execute(request).ok,false);
    assert.equal(state(path).posts.length,1);
    assert.equal(act(...send(a,'delayed',t)).ok,false);
    assert.equal(state(path).posts.length,1);
  } finally {api?.close();rmSync(dir,{recursive:true,force:true});}
}
await exercise();

await exercise(0);
for (const busyTimeoutMs of [-1, 5001, 1.2, '0', null, NaN])
  assert.throws(() => openGroupSession(':memory:', { busyTimeoutMs }), /invalid busy timeout/);
for (const errcode of [5, 261, 517, 773])
  assert(isGroupBusy({ code: 'ERR_SQLITE_ERROR', errcode }));
for (const errcode of [6, 262, 19, '5', 5.1, -251, null])
  assert(!isGroupBusy({ code: 'ERR_SQLITE_ERROR', errcode }));
assert(!isGroupBusy({code: 'OTHER', errcode: 5}));

// Exercise the classifier with an actual WAL snapshot conflict, independently
// of the group session's normal BEGIN IMMEDIATE transactions.
const dir = mkdtempSync(join(tmpdir(), 'qs-snapshot-'));
const path = join(dir, 'store');
const reader = new DatabaseSync(path);
const writer = new DatabaseSync(path);
try {
  reader.exec('PRAGMA journal_mode=WAL; CREATE TABLE sample(i); BEGIN; SELECT * FROM sample');
  writer.exec('INSERT INTO sample VALUES(1)');
  assert.throws(() => reader.exec('INSERT INTO sample VALUES(2)'),
    (error) => error.errcode === 517 && isGroupBusy(error));
  reader.exec('ROLLBACK');
  assert.equal(reader.prepare('SELECT COUNT(*) AS n FROM sample').get().n, 1);
} finally {
  reader.close();
  writer.close();
  rmSync(dir, {recursive:true, force:true});
}
