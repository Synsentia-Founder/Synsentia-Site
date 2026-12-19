// Two disposable signed sessions share a principal and database. No live traffic.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { openGroupSession } from './group-session.mjs';
import { openChatGroups } from './chat-groups.mjs';
import { createSyntheticEnrollmentDesk } from './group-enrollment-desk.mjs';
import { openIndependentParticipant } from './group-independent-participant.mjs';
let now = 1000000;
const clock = () => now,
  engine = openGroupSession(':memory:', { clock }),
  desk = createSyntheticEnrollmentDesk(engine.admin, { clock });
const clients = [];
let drop = false,
  delayed,
  offline = false;
async function open() {
  const transport = {
    challenge: (q) => engine.public.challenge(q),
    execute: (q) => {
      if (offline && q.op === 'read') throw Object.assign(Error('interrupted'), { code: 'transient' });
      if (drop === 'before' && q.op === 'postOnce') {
        delayed = () => engine.public.execute(q);
        throw Error('no response');
      }
      const result = engine.public.execute(q);
      if (drop === 'after' && q.op === 'postOnce') throw Error('no response');
      return result;
    },
  };
  const c = await openIndependentParticipant({ transport, secureContext: true, clock });
  clients.push(c);
  const slot = desk.offer('fictional-alice');
  assert(desk.submit(slot, JSON.parse(c.publicMaterial())));
  const receipt = desk.approve(slot, true);
  c.acceptReceipt(JSON.stringify(receipt));
  assert(await c.refresh());
  return c;
}
try {
  const a = await open();
  assert(await a.create('Two sessions'));
  const room = a.snapshot().groups[0].id;
  assert(await a.select(room));
  const key = a.snapshot().receiptCode;
  const b = await open();
  assert(await b.select(room));
  const other = b.snapshot().receiptCode;
  assert.notEqual(other, key);
  assert(await b.refresh());
  assert.equal(b.snapshot().receiptCode, other);
  assert(await a.post('one', true));
  assert(await b.post('two', true));
  assert.equal(b.snapshot().items.length, 2);
  now += 60000;
  drop = 'before';
  const delayedKey = a.snapshot().receiptCode;
  assert(!(await a.post('late', true)));
  drop = false;
  assert(await a.refresh());
  assert(await a.resolve());
  assert.equal(a.snapshot().resolution, 'pending');
  assert(await a.cancelPending());
  assert.equal(a.snapshot().resolution, 'cancelled');
  assert.equal(delayed().code, 'ticket-mismatch');
  assert(await b.read());
  assert.equal(b.snapshot().items.length, 2);
  assert(await b.resolve(delayedKey));
  assert.equal(b.snapshot().resolution, 'cancelled');
  now += 60000;
  // Cancellation from another authorized session must not wipe this tab's room.
  const stale = b.snapshot().receiptCode;
  assert(await a.resolve(stale));
  assert(await a.cancelPending());
  assert(b.enableNotices(true));
  assert(!(await b.post('stale', true)));
  assert.equal(b.snapshot().issue, 'ticket-mismatch');
  assert.equal(b.snapshot().room, room);
  assert((await b.activity()).ok);
  assert(await b.refresh());
  assert.notEqual(b.snapshot().receiptCode, stale);
  assert(!b.snapshot().stale);
  offline = true;
  assert(!(await b.read()));
  offline = false;
  assert.equal(b.snapshot().issue, 'transient');
  assert.equal(b.snapshot().items.length, 0);
  assert((await b.activity()).ok);
  assert(await b.refresh());
  now += 60000;
  assert(await b.select(room));
  const missing = b.snapshot().receiptCode;
  drop = 'after';
  assert(!(await b.post('confirmed after reload', true)));
  drop = false;
  // Free a synthetic enrollment slot before binding a fresh key.
  b.close();
  a.close();
  now += 1800001;
  const reopened = await open();
  assert.equal(reopened.snapshot().recent[0].ticket, missing);
  assert(await reopened.resolve(missing));
  assert.equal(reopened.snapshot().resolution, 'accepted');
  assert(await reopened.resolve(randomUUID()));
  assert.equal(reopened.snapshot().resolution, 'unknown');
  assert(await reopened.select(room));
  assert.equal(reopened.snapshot().items.length, 3);
  const fresh = openChatGroups(':memory:', { clock });
  try {
    assert.equal(fresh.checkPost('fictional-alice', missing).state, 'unknown');
    const r = fresh.create('fictional-alice', 'Only here').room,
      t = fresh.overview('fictional-alice').ticket;
    assert.equal(fresh.checkPost('fictional-alice', t).state, 'pending');
    assert(fresh.postOnce('fictional-alice', r, 'won race', true, t).ok);
    assert.equal(fresh.resolvePost('fictional-alice', t).state, 'accepted');
    assert.equal(fresh.checkPost('fictional-bob', t).state, 'unknown');
  } finally {
    fresh.close();
  }
  console.log(
    'PASS independent tabs, delayed admission and cancellation, transient recovery, lost confirmation, replacement database',
  );
} finally {
  for (const c of clients) c.close();
  engine.close();
}
