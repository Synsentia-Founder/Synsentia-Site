// A committed send can outlive the credential that submitted it.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openGroupSession, groupBinding } from './group-session.mjs';
import { openIndependentParticipant } from './group-independent-participant.mjs';
import { createSyntheticEnrollmentDesk } from './group-enrollment-desk.mjs';
const dir = mkdtempSync(join(tmpdir(), 'qs-expiry-')),
  path = join(dir, 'group');
let t = 1000000,
  drop = false,
  credential,
  calls = 0;
const clock = () => t,
  engine = openGroupSession(path, { clock }),
  desk = createSyntheticEnrollmentDesk(engine.admin, { clock });
const clients = [];
const transport = {
  challenge(q) {
    calls++;
    return engine.public.challenge(q);
  },
  execute(q) {
    const r = engine.public.execute(q);
    if (drop && q.op === 'postOnce' && r.ok) {
      drop = false;
      credential = { id: q.id, token: q.token };
      throw Error('lost reply');
    }
    return r;
  },
};
async function enroll(name) {
  const c = await openIndependentParticipant({ clock, secureContext: true, transport });
  clients.push(c);
  const slot = desk.offer(name);
  assert(desk.submit(slot, JSON.parse(c.publicMaterial())));
  c.acceptReceipt(JSON.stringify(desk.approve(slot, true)));
  assert(await c.refresh());
  return c;
}
try {
  const a = await enroll('fictional-alice');
  assert(await a.create('Synthetic'));
  const room = a.snapshot().groups[0].id;
  assert(await a.select(room));
  const { receiptCode: key, expires } = a.snapshot();
  t = expires - 1;
  drop = true;
  assert.equal(await a.post('One message', true), false);
  assert(a.snapshot().uncertainPost);
  t = expires;
  const before = calls;
  assert.equal(await a.resolve(key), false);
  assert.equal(calls, before);
  const expired = a.snapshot();
  assert.equal(expired.state, 'closed');
  assert.equal(expired.receiptCode, null);
  assert.equal(expired.room, null);
  assert.deepEqual(expired.recent, []);
  assert.deepEqual(expired.items, []);
  assert.deepEqual(
    engine.public.challenge({ ...credential, binding: groupBinding('checkPost', [key]) }),
    { ok: false, code: 'unavailable' },
  );
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    const row = db
      .prepare(
        'SELECT count(*) n FROM chat_receipts r JOIN chat_messages m ON m.id=r.message WHERE r.ticket=? AND m.author=? AND m.body=?',
      )
      .get(key, 'fictional-alice', 'One message');
    assert.equal(row.n, 1);
  } finally {
    db.close();
  }
  const b = await enroll('fictional-bob');
  assert(await b.resolve(key));
  assert.equal(b.snapshot().resolution, 'unknown');
  const replacement = await enroll('fictional-alice');
  assert(await replacement.resolve(key));
  assert.equal(replacement.snapshot().resolution, 'accepted');
  assert(await replacement.select(room));
  assert.deepEqual(
    replacement.snapshot().items.map((x) => x.body),
    ['One message'],
  );
  console.log(
    'PASS lost acknowledgement at expiry, credential denied, receipt retained, same-principal recovery',
  );
} finally {
  for (const c of clients) c.close();
  engine.close();
  rmSync(dir, { recursive: true, force: true });
}
