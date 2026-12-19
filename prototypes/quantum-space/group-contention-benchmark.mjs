// Local measurement only. A second connection verifies contention before timing.
import assert from 'node:assert/strict';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { DatabaseSync } from 'node:sqlite';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { appendEvidence } from './group-evidence.mjs';
import { openGroupSession } from './group-session.mjs';
function signal(gate, value) {
  Atomics.store(gate, 0, value);
  Atomics.notify(gate, 0);
}
function wait(gate, previous) {
  assert.notEqual(Atomics.wait(gate, 0, previous, 10000), 'timed-out');
  assert.equal(Atomics.load(gate, 0), previous + 1);
}
function compete() {
  const { path, gate } = workerData,
    db = new DatabaseSync(path);
  try {
    db.exec('PRAGMA busy_timeout=0');
    signal(gate, 1);
    wait(gate, 1);
    assert.throws(
      () => db.exec('BEGIN IMMEDIATE'),
      (e) => e.errcode === 5,
    );
    db.exec('PRAGMA busy_timeout=5000');
    const start = performance.now();
    signal(gate, 3);
    db.exec('BEGIN IMMEDIATE');
    const elapsed = performance.now() - start;
    db.exec('ROLLBACK');
    parentPort.postMessage(elapsed);
  } finally {
    db.close();
  }
}
async function sample(path, open) {
  const gate = new Int32Array(new SharedArrayBuffer(4));
  const worker = new Worker(new URL(import.meta.url), { workerData: { path, gate } });
  const done = new Promise((resolve, reject) => {
    let ms;
    worker.on('message', (v) => {
      ms = v;
    });
    worker.on('error', reject);
    worker.on('exit', (code) =>
      code || ms === undefined ? reject(Error('writer failed')) : resolve(ms),
    );
  });
  const exec = DatabaseSync.prototype.exec;
  try {
    wait(gate, 0);
    // Instrument only this benchmark process, after the real startup lock is held.
    DatabaseSync.prototype.exec = function (sql) {
      const result = exec.call(this, sql);
      if (sql.endsWith('BEGIN IMMEDIATE') && Atomics.load(gate, 0) === 1) {
        signal(gate, 2);
        wait(gate, 2);
      }
      return result;
    };
    open().close();
  } finally {
    DatabaseSync.prototype.exec = exec;
    if (Atomics.load(gate, 0) !== 3) {
      await worker.terminate();
      await done.catch(() => {});
    }
  }
  return done;
}
async function measure() {
  const dir = mkdtempSync(join(tmpdir(), 'qs-contention-')),
    path = join(dir, 'group');
  const stream = 'contention',
    writerKey = generateKeyPairSync('ed25519').privateKey;
  const open = () => openGroupSession(path, { journalOptions: { stream, writerKey } });
  const events = [];
  try {
    open().close();
    for (const count of [0, 100, 1000, 5000]) {
      const db = new DatabaseSync(path);
      try {
        db.exec('BEGIN IMMEDIATE');
        const insert = db.prepare('INSERT INTO group_journal_events VALUES(?,?)');
        while (events.length < count) {
          const e = appendEvidence(
            events,
            { stream, kind: 'session', at: 1, commitment: randomBytes(32).toString('hex') },
            writerKey,
          );
          events.push(e);
          insert.run(e.seq, JSON.stringify(e));
        }
        db.exec('COMMIT');
      } finally {
        db.close();
      }
      await sample(path, open);
      const times = [];
      for (let i = 0; i < 5; i++) times.push(await sample(path, open));
      times.sort((a, b) => a - b);
      console.log(JSON.stringify({ count, writerWaitMs: times.map((x) => +x.toFixed(1)) }));
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
if (isMainThread) await measure();
else compete();
