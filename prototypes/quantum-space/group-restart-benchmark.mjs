// Optional local benchmark. Timings are observations, never a pass/fail threshold.
import { DatabaseSync } from 'node:sqlite';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { performance } from 'node:perf_hooks';
import { openGroupSession } from './group-session.mjs';
import { appendEvidence } from './group-evidence.mjs';
const dir = mkdtempSync(join(tmpdir(), 'qs-startup-')),
  path = join(dir, 'group');
const stream = 'benchmark',
  writerKey = generateKeyPairSync('ed25519').privateKey;
const open = () => openGroupSession(path, { journalOptions: { stream, writerKey } });
const events = [];
try {
  open().close();
  for (const count of [0, 100, 1000, 5000]) {
    // Generate a signed fixture outside the measured interval.
    const db = new DatabaseSync(path);
    try {
      const put = db.prepare('INSERT INTO group_journal_events VALUES(?,?)');
      db.exec('BEGIN IMMEDIATE');
      while (events.length < count) {
        const e = appendEvidence(
          events,
          { stream, kind: 'session', at: 1, commitment: randomBytes(32).toString('hex') },
          writerKey,
        );
        events.push(e);
        put.run(e.seq, JSON.stringify(e));
      }
      db.exec('COMMIT');
    } finally {
      db.close();
    }
    open().close();
    const times = [];
    for (let i = 0; i < 5; i++) {
      const start = performance.now();
      const api = open();
      times.push(performance.now() - start);
      api.close();
    }
    times.sort((a, b) => a - b);
    console.log(
      JSON.stringify({
        node: process.version,
        count,
        medianMs: +times[2].toFixed(1),
        sortedMs: times.map((x) => +x.toFixed(1)),
      }),
    );
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
