import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { openGroupSession } from './group-session.mjs';
import { createSyntheticEnrollmentDesk } from './group-enrollment-desk.mjs';
import { openIndependentParticipant } from './group-independent-participant.mjs';
import { mountIndependentBrowser, createBrowserTransport } from './group-participant-browser.mjs';
const engine = openGroupSession(':memory:', {
    journalOptions: {
      stream: 'browser-controls-test',
      writerKey: generateKeyPairSync('ed25519').privateKey,
    },
  }),
  desk = createSyntheticEnrollmentDesk(engine.admin);
const transport = {
  challenge: (q) => engine.public.challenge(q),
  execute: (q) => engine.public.execute(q),
};
function mock() {
  const nodes = new Map();
  const doc = {
    hidden: false,
    getElementById(id) {
      if (!nodes.has(id)) nodes.set(id, node());
      return nodes.get(id);
    },
    createElement: node,
  };
  function node() {
    return {
      children: [],
      attributes: new Map(),
      setAttribute(key, value) { this.attributes.set(key, value); },
      getAttribute(key) { return this.attributes.get(key) ?? null; },
      value: '',
      checked: false,
      hidden: false,
      textContent: '',
      append(x) {
        this.children.push(x);
      },
      replaceChildren() {
        this.children = [];
      },
      reset() {
        doc.getElementById('body').value = '';
        doc.getElementById('consent').checked = false;
      },
    };
  }
  return doc;
}
function panel() {
  const doc = mock(),
    $ = (id) => doc.getElementById(id);
  const ui = mountIndependentBrowser({
    document: doc,
    transport,
    open: (opts) => openIndependentParticipant({ ...opts, secureContext: true }),
  });
  return { doc, $, ui };
}
const a = panel(),
  b = panel();
const panels = [a, b];
const flatten = (n) => n.children.flatMap((x) => [x, ...flatten(x)]);
const click = (p, id, label) =>
  flatten(p.$(id))
    .find((x) => x.textContent === label && x.onclick)
    .onclick();
const contentOf = (p, id) =>
  flatten(p.$(id))
    .map((x) => x.textContent)
    .join(' ');
async function enroll(p, name) {
  await p.$('generate').onclick();
  const slot = desk.offer(name);
  assert(desk.submit(slot, JSON.parse(p.$('material').value)));
  const receipt = desk.approve(slot, true);
  assert(receipt.ok);
  p.$('receipt').value = JSON.stringify(receipt);
  await p.$('bind').onclick();
  assert(!p.$('participant').hidden);
  return receipt;
}
try {
  assert.throws(() => createBrowserTransport('https://example.com'));
  assert.throws(() => createBrowserTransport('http://127.0.0.1:1234'));
  await enroll(a, 'fictional-alice');
  const br = await enroll(b, 'fictional-bob');
  await a.$('create').onclick();
  await click(a, 'groups', 'Fictional group');
  assert(!a.$('owner').hidden);
  assert(a.$('endRoom').disabled);
  a.$('recipient').value = 'fictional-bob';
  await a.$('invite').onclick();
  await b.$('refresh').onclick();
  await click(b, 'invites', 'Accept');
  await click(b, 'groups', 'Fictional group');
  assert(b.$('owner').hidden);
  assert(!b.$('leave').hidden);
  b.$('notices').checked = true;
  b.$('mascot').checked = true;
  b.$('notices').onchange();
  await b.$('poll').onclick();
  a.$('body').value = 'Synthetic browser message';
  a.$('consent').checked = true;
  await a.$('compose').onsubmit({ preventDefault() {} });
  assert(contentOf(a, 'messages').includes('Withdraw'));
  b.$('mascot').checked = false;
  b.$('mascot').onchange();
  b.$('mascot').checked = true;
  b.$('mascot').onchange();
  await b.$('poll').onclick();
  assert.equal(b.$('notice').textContent, 'New conversation activity.');
  assert.equal(b.$('kitty').hidden, false);
  assert(!contentOf(b, 'messages').includes('Synthetic browser message'));
  await b.$('read').onclick();
  assert(contentOf(b, 'messages').includes('Synthetic browser message'));
  assert(!contentOf(b, 'messages').includes('Withdraw'));
  assert(!contentOf(b, 'messages').includes('Moderate'));
  assert(engine.admin.revoke(br.id));
  await b.$('read').onclick();
  assert(b.$('conversation').hidden);
  assert.equal(b.$('messages').children.length, 0);
  assert.equal(b.$('notices').checked, false);
  // Two valid enrollments coexist. Explicit cancellation, not enrollment,
  // makes the first tab's reference stale. No raised budget or automatic retry.
  const first = panel(), second = panel();
  panels.push(first, second);
  await enroll(first, 'fictional-eve');
  await first.$('create').onclick();
  await click(first, 'groups', 'Fictional group');
  first.$('body').value = 'Draft retained';
  first.$('consent').checked = true;
  await enroll(second, 'fictional-eve');
  first.$('reveal').onclick();
  second.$('lookup').value = first.$('reference').textContent.split(' · ')[1];
  await second.$('recover').onclick();
  assert(!second.$('cancelPending').hidden);
  await second.$('cancelPending').onclick();
  await first.$('compose').onsubmit({ preventDefault() {} });
  assert.match(first.$('status').textContent,/reference is no longer active/);
  assert(first.$('owner').hidden && first.$('leave').hidden && first.$('send').disabled);
  assert(!first.$('consent').checked);
  assert.equal(first.$('body').value, 'Draft retained');
  await first.$('refresh').onclick();
  assert(!first.$('owner').hidden && !first.$('send').disabled);
  assert.equal(first.$('body').value, 'Draft retained');
  assert(!first.$('consent').checked);
  assert(!contentOf(first,'messages').includes('Draft retained'));
  first.$('consent').checked = true;
  await first.$('compose').onsubmit({ preventDefault() {} });
  assert.equal(first.$('body').value,'');
  assert.equal(first.$('messages').children.length,1);
  console.log('PASS cancellation hides stale controls and preserves the draft through refresh until reconfirmed');
  a.$('close').onclick();
  assert(a.$('participant').hidden);
  assert(a.$('conversation').hidden);
  assert.equal(a.$('material').value, '');
  console.log(
    'PASS independent browser controls over signed synthetic session: enrollment, invitation, message, opt-in notice, revocation and close (mock DOM, in-process transport)',
  );
} finally {
  for (const p of panels) p.ui.close();
  engine.close();
}
