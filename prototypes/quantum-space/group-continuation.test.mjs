// Disposable fictional sessions only. Exercise delayed sends across database reopen.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { openChatGroups } from './chat-groups.mjs';
import { openGroupSession } from './group-session.mjs';
import { createSyntheticEnrollmentDesk } from './group-enrollment-desk.mjs';
import { openIndependentParticipant } from './group-independent-participant.mjs';
import { encodeGroupOperation } from './group-binding.mjs';
const dir = mkdtempSync(join(tmpdir(), 'qs-resume-')),
  db = join(dir, 'messages');
let now = 1000000;
const clock = () => now;
let store = openChatGroups(db, { clock }),
  engine;
const clients = [];
try {
  const room = store.create('fictional-alice', 'Workshop').room;
  const key = store.overview('fictional-alice').ticket;
  const send = (k, body = 'original') => store.postOnce('fictional-alice', room, body, true, k);
  assert(send(key).ok);
  store.close();
  store = openChatGroups(db, { clock });
  assert(!send(key).ok);
  assert(!send(key, 'different').ok);
  assert.equal(store.read('fictional-alice', room).items.length, 1);
  assert(!store.resolvePost('fictional-bob', key).accepted);
  const resolved = store.resolvePost('fictional-alice', key);
  assert(resolved.accepted);
  assert(!store.resolvePost('fictional-alice', resolved.ticket).accepted);
  assert(!send(resolved.ticket).ok);
  assert.throws(() => encodeGroupOperation('pendingAppeals', []));
  assert.throws(() => encodeGroupOperation('decideAppeal', ['any', 'upheld']));
  store.close();
  store = null;
  engine = openGroupSession(db, { clock });
  const desk = createSyntheticEnrollmentDesk(engine.admin, { clock });
  desk.offer('fictional-alice');
  now += 300000;
  let loss = '',
    calls = 0;
  const transport = {
    challenge: (q) => engine.public.challenge(q),
    execute(q) {
      calls++;
      if (loss === 'budgetRefresh' && q.op === 'overview')
        return { ok: false, code: 'principal-attempt-budget' };
      if (loss === 'before' && q.op === 'postOnce') throw Error('no response');
      if (loss === 'limit' && q.op === 'read') return { ok: false, code: 'principal-attempt-budget' };
      const result = engine.public.execute(q);
      if (loss === q.op) throw Object.assign(Error('lost response'), { code: 'ECONNRESET' });
      return result;
    },
  };
  async function enroll(name) {
    const c = await openIndependentParticipant({ transport, secureContext: true, clock });
    clients.push(c);
    const slot = desk.offer(name);
    assert(desk.submit(slot, JSON.parse(c.publicMaterial())));
    c.acceptReceipt(JSON.stringify(desk.approve(slot, true)));
    assert(await c.refresh());
    return c;
  }
  const a = await enroll('fictional-alice'),
    b = await enroll('fictional-bob');
  assert(await a.select(room));
  assert(a.snapshot().items[0].mine);
  // Same-principal second tab rotates the send ticket without authorizing a stale send.
  const secondTab = await enroll('fictional-alice');
  assert(!(await a.post('stale duplicate must not appear', true)));
  assert.equal(a.snapshot().issue, 'ticket-stale');
  assert.equal(a.snapshot().delivery, 'rejected');
  assert.equal(a.snapshot().room, room);
  assert.equal(a.snapshot().items.length, 0);
  assert.equal(a.snapshot().receiptCode, null);
  assert.equal(store, null); // This fixture uses the session engine after reopen.
  now += 60000;
  assert(await a.refresh());
  assert(await a.select(room));
  assert(!a.snapshot().items.some((x) => x.body === 'stale duplicate must not appear'));
  secondTab.close();
  assert(await a.invite('fictional-bob'));
  assert(await b.refresh());
  assert(await b.accept(b.snapshot().invitations[0].id));
  assert(await b.select(room));
  assert(!b.snapshot().groups[0].isOwner);
  assert(b.enableNotices(true));
  calls = 0;
  await b.activity();
  assert.equal(calls, 1);
  loss = 'postOnce';
  const prior = b.snapshot().receiptCode;
  assert(!(await b.post('held', true)));
  assert(b.snapshot().uncertainPost);
  assert(!(await b.post('duplicate', true)));
  assert.equal(b.snapshot().issue, 'reconcile-required');
  loss = '';
  assert(await b.resolve());
  assert.equal(b.snapshot().resolution, 'accepted');
  now += 60000;
  assert(await b.refresh());
  assert(await b.select(room));
  assert.equal(b.snapshot().items.length, 1);
  assert.equal(b.snapshot().last.ticket, prior);
  loss = 'limit';
  assert(!(await b.read()));
  assert.equal(b.snapshot().issue, 'rate-limited');
  assert.equal(b.snapshot().items.length, 0);
  assert.equal(b.snapshot().room, room);
  loss = 'before';
  assert(!(await b.post('not sent', true)));
  loss = '';
  assert(await b.resolve());
  assert.equal(b.snapshot().resolution, 'cancelled');
  assert(await b.refresh());
  assert(await b.select(room));
  loss = 'read';
  assert(await b.post('second', true));
  assert.equal(b.snapshot().delivery, 'committed');
  assert.equal(b.snapshot().issue, 'unavailable');
  loss = '';
  now += 60000;
  assert(await a.read());
  const row = a.snapshot().items.find((x) => x.body === 'held');
  assert(!row.mine);
  assert(await a.moderate(row.id, 'private reason'));
  assert(await b.refresh());
  assert(await b.select(room));
  const redacted = b.snapshot().items[0];
  assert(redacted.canAppeal);
  assert(!('reason' in redacted));
  assert(await b.appeal(row.id, 'private appeal'));
  assert.equal(b.snapshot().appeals[0].outcome, null);
  for (const p of ['fictional-alice', 'fictional-bob'])
    assert.deepEqual(engine.admin.pendingAppeals(p), []);
  assert.equal(engine.admin.pendingAppeals('fictional-eve')[0].statement, 'private appeal');
  assert(engine.admin.decideAppeal('fictional-eve', row.id, 'reconsider').ok);
  assert(await b.refresh());
  assert.equal(b.snapshot().appeals[0].outcome, 'reconsider');
  assert(await a.offerTransfer('fictional-bob'));
  assert(await b.refresh());
  loss = 'budgetRefresh';
  assert(await b.acceptTransfer(b.snapshot().offers[0].offer));
  assert.equal(b.snapshot().delivery, 'committed');
  assert.equal(b.snapshot().issue, 'rate-limited');
  assert.equal(b.snapshot().offers.length, 0);
  loss = '';
  now += 60000;
  assert(await b.refresh());
  assert(b.snapshot().groups[0].isOwner);
  now += 60000;
  assert(await a.read());
  assert(!a.snapshot().groups[0].isOwner);
  now += 60001;
  assert.deepEqual(a.snapshot().items, []);
  assert(await a.read());
  a.obscure();
  assert(!a.snapshot().room);
  assert.equal(a.snapshot().groups.length, 0);
  assert(await b.closeRoom(true));
  assert.equal(b.snapshot().groups.length, 0);
  b.close();
  const again = await enroll('fictional-bob');
  assert(await again.resolve(prior));
  assert.equal(again.snapshot().resolution, 'accepted');
  now += 1800001;
  assert.equal(a.snapshot().state, 'closed');
  console.log(
    'PASS receipts, uncertain sends, governance, independent decisions, rate limits, expiry and hidden views',
  );
} finally {
  for (const c of clients) c.close();
  engine?.close();
  store?.close();
  rmSync(dir, { recursive: true, force: true });
}
