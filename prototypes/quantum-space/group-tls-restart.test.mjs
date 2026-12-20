import { generateKeyPairSync } from 'node:crypto';
import { inspectSnapshot } from './backup-restore.mjs';
import { preserveWitnessReceipt, rotateWitnessReceipt } from './group-witness.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:https';
import { createDiskRehearsal, createGroupTlsTransport } from './group-independent-tls.mjs';
import { createIndependentGroupClient } from './group-independent-client.mjs';
const dir = mkdtempSync(join(tmpdir(), 'qs-group-tls-'));
let server;
const clients = [];
try {
  const keyPath = join(dir, 'key'),
    certPath = join(dir, 'cert');
  const gen = spawnSync(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-keyout',
      keyPath,
      '-out',
      certPath,
      '-days',
      '1',
      '-subj',
      '/CN=127.0.0.1',
      '-addext',
      'subjectAltName=IP:127.0.0.1',
    ],
    { stdio: 'ignore', timeout: 15000 },
  );
  assert.equal(gen.status, 0);
  const cert = readFileSync(certPath);
  const writer = generateKeyPairSync('ed25519'),
    witness = generateKeyPairSync('ed25519');
  const config = {
    mode: 'synthetic-group-disk-tls',
    directory: dir,
    writerKey: writer.privateKey,
    tls: { key: readFileSync(keyPath), cert },
  };
  server = createDiskRehearsal(config);
  const origin = await server.start();
  const fetcher = (url, opts, trust = true) =>
    new Promise((resolve, reject) => {
      const req = request(
        url,
        {
          method: opts.method,
          headers: opts.headers,
          ca: trust ? cert : undefined,
          rejectUnauthorized: true,
          timeout: 5000,
        },
        (res) => {
          let data = '';
          res.setEncoding('utf8');
          res.on('data', (b) => (data += b));
          res.on('end', () =>
            resolve({ status: res.statusCode, json: async () => JSON.parse(data) }),
          );
          res.on('error', reject);
        },
      );
      req.on('error', reject);
      req.on('timeout', () => req.destroy(Error('timeout')));
      req.end(opts.body);
    });
  assert.throws(() => createGroupTlsTransport('http://127.0.0.1:1234'));
  assert.throws(() => createGroupTlsTransport('https://example.com'));
  const transport = createGroupTlsTransport(origin, fetcher);
  async function enroll(principal) {
    const c = await createIndependentGroupClient();
    clients.push(c);
    const r = server.operator.enroll({ principal, ...c.enrollmentMaterial, lifetimeMs: 1800000 });
    assert(r.ok);
    c.bind(r);
    return { c, r };
  }
  const a = await enroll('fictional-alice'),
    b = await enroll('fictional-bob');
  await assert.rejects(() =>
    a.c.act(
      createGroupTlsTransport(origin, (u, o) => fetcher(u, o, false)),
      'rooms',
      [],
    ),
  );
  const act = (x, op, args) => x.c.act(transport, op, args);
  const r = (await act(a, 'create', ['Synthetic room'])).room;
  assert(r);
  assert(!(await act(b, 'read', [r, null, 10])).ok);
  const i = (await act(a, 'invite', [r, 'fictional-bob'])).invitation;
  assert((await act(b, 'accept', [i])).ok);
  assert((await act(a, 'post', [r, 'Synthetic TLS message', true])).ok);
  assert.equal((await act(b, 'read', [r, null, 10])).items[0].body, 'Synthetic TLS message');
  assert(server.operator.revoke(b.r.id));
  assert(!(await act(b, 'rooms', [])).ok);

  const events = server.journalEvents();
  await server.close();
  server = null;
  const referenceHash = inspectSnapshot(join(dir, 'synthetic-group.sqlite'), {
    profile: 'group',
  }).sha256;
  const anchors = {
    stream: 'group-disk',
    writerKey: writer.publicKey,
    witnessKey: witness.publicKey,
    expectedCount: events.length,
    expectedHead: events.at(-1).hash,
    requiredCutoff: Date.now(),
    referenceHash,
  };
  const receipt = { path: join(dir, 'receipt'), anchors };
  preserveWitnessReceipt(receipt.path, { ...anchors, events }, witness.privateKey);
  assert.throws(() => createDiskRehearsal(config), /EEXIST/);
  assert.throws(
    () =>
      createDiskRehearsal({
        ...config,
        receipt: { ...receipt, anchors: { ...anchors, referenceHash: '0'.repeat(64) } },
      }),
    /closed image mismatch/,
  );
  assert.throws(
    () =>
      createDiskRehearsal({
        ...config,
        receipt: { ...receipt, anchors: { ...anchors, expectedCount: events.length - 1 } },
      }),
    /checkpoint mismatch/,
  );
  server = createDiskRehearsal({ ...config, receipt });
  const next = createGroupTlsTransport(await server.start(), fetcher);
  const page = await a.c.act(next, 'read', [r, null, 10]);
  assert.deepEqual(
    page.items.map((x) => x.body),
    ['Synthetic TLS message'],
  );
  assert(!(await b.c.act(next, 'read', [r, null, 10])).ok);
  assert((await a.c.act(next, 'post', [r, 'After restart', true])).ok);
  assert.deepEqual(
    (await a.c.act(next, 'read', [r, null, 10])).items.map((x) => x.body),
    ['Synthetic TLS message', 'After restart'],
  );
  // A receipt from yesterday's clean close must not reopen today's changed image.
  // Rotate only after closing the sole writer, then reconnect both original clients.
  const laterEvents = server.journalEvents();
  await server.close();
  server = null;
  const laterAnchors = {
    ...anchors,
    expectedCount: laterEvents.length,
    expectedHead: laterEvents.at(-1).hash,
    requiredCutoff: Date.now(),
    referenceHash: inspectSnapshot(join(dir, 'synthetic-group.sqlite'), {
      profile: 'group',
    }).sha256,
  };
  assert.throws(() => createDiskRehearsal({ ...config, receipt }), /closed image mismatch/);
  const rotated = rotateWitnessReceipt(
    receipt,
    { ...laterAnchors, events: laterEvents },
    witness.privateKey,
  );
  assert.throws(
    () => createDiskRehearsal({ ...config, receipt: { path: receipt.path, anchors: laterAnchors } }),
    /checkpoint mismatch/,
  );
  server = createDiskRehearsal({
    ...config,
    receipt: { path: rotated.path, anchors: laterAnchors },
  });
  const finalTransport = createGroupTlsTransport(await server.start(), fetcher);
  assert(!(await b.c.act(finalTransport, 'read', [r, null, 10])).ok);
  assert((await a.c.act(finalTransport, 'post', [r, 'After rotation', true])).ok);
  assert.deepEqual(
    (await a.c.act(finalTransport, 'read', [r, null, 10])).items.map((x) => x.body),
    ['Synthetic TLS message', 'After restart', 'After rotation'],
  );
  console.log('PASS second TLS restart, stale image expectations and stale receipt rejected');
  console.log(
    'PASS clean local TLS restart, verified history, continued posting and persistent revocation',
  );
} finally {
  for (const c of clients) c.close();
  await server?.close();
  rmSync(dir, { recursive: true, force: true });
}
