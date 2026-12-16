// Transaction-coupled synthetic group event journal. No message text or identity stored here.
// A private writer key and explicit stream are operator inputs, not participant credentials.
import { createHash, randomBytes, createPublicKey } from 'node:crypto';
import { readRestartCheckpoint } from './group-witness.mjs';
import { appendEvidence, verifyWriterChain } from './group-evidence.mjs';
export function createGroupJournal(db, { stream, writerKey, minimumCheckpoint, witnessReceipt }) {
  if (
    !/^[A-Za-z0-9_-]{1,128}$/.test(stream ?? '') ||
    writerKey?.type !== 'private' ||
    writerKey.asymmetricKeyType !== 'ed25519'
  )
    throw Error('invalid journal configuration');
  if (witnessReceipt !== undefined) {
    if (minimumCheckpoint !== undefined || !witnessReceipt?.path)
      throw Error('ambiguous journal checkpoint');
    minimumCheckpoint = readRestartCheckpoint(witnessReceipt.path, {
      ...witnessReceipt.anchors,
      stream,
      writerKey: createPublicKey(writerKey),
    });
  }
  // The caller supplies an independently retained prefix, never a value from the file being checked.
  if (
    minimumCheckpoint !== undefined &&
    (!Number.isSafeInteger(minimumCheckpoint?.count) ||
      minimumCheckpoint.count < 1 ||
      minimumCheckpoint.count > 100000 ||
      typeof minimumCheckpoint.head !== 'string' ||
      !/^[0-9a-f]{64}$/.test(minimumCheckpoint.head))
  )
    throw Error('invalid journal checkpoint');
  const present = db
    .prepare(
      "SELECT count(*) n FROM sqlite_schema WHERE type='table' AND name IN ('group_journal_config','group_journal_events')",
    )
    .get().n;
  if (!present && minimumCheckpoint) throw Error('missing journal checkpoint');
  if (present === 1) throw Error('partial journal');
  if (present === 2 && !db.prepare('SELECT 1 FROM group_journal_config WHERE id=1').get())
    throw Error('missing journal identity');
  const kid = createHash('sha256')
    .update(createPublicKey(writerKey).export({ type: 'spki', format: 'der' }))
    .digest('hex');
  db.exec(
    'CREATE TABLE IF NOT EXISTS group_journal_config(id INTEGER PRIMARY KEY CHECK(id=1),stream TEXT NOT NULL,kid TEXT NOT NULL); CREATE TABLE IF NOT EXISTS group_journal_events(seq INTEGER PRIMARY KEY,event TEXT NOT NULL);',
  );
  db.prepare('INSERT OR IGNORE INTO group_journal_config VALUES(1,?,?)').run(stream, kid);
  const config = db.prepare('SELECT stream,kid FROM group_journal_config WHERE id=1').get();
  if (config.stream !== stream || config.kid !== kid) throw Error('journal identity mismatch');
  const events = () => {
    const rows = [];
    for (const row of db
      .prepare('SELECT seq,event FROM group_journal_events ORDER BY seq')
      .iterate()) {
      if (row.seq !== rows.length + 1 || rows.length >= 100000)
        throw Error('journal sequence mismatch');
      rows.push(JSON.parse(row.event));
    }
    return rows;
  };
  const history = events();
  verifyWriterChain(history, stream, createPublicKey(writerKey));
  if (minimumCheckpoint && history[minimumCheckpoint.count - 1]?.hash !== minimumCheckpoint.head)
    throw Error('journal checkpoint mismatch');
  if (
    witnessReceipt !== undefined &&
    history[minimumCheckpoint.count - 1].at > minimumCheckpoint.cutoff
  )
    throw Error('journal beyond witnessed cutoff');
  function capture(kind, at) {
    // The random commitment deliberately does not contain private content. It proves a recorded
    // operation category, not the semantics of a mutation or completeness of capture.
    const commitment = createHash('sha256').update(randomBytes(32)).digest('hex');
    const e = appendEvidence(events(), { stream, kind, commitment, at }, writerKey);
    db.prepare('INSERT INTO group_journal_events VALUES(?,?)').run(e.seq, JSON.stringify(e));
    return e.hash;
  }
  function checkIdentity() {
    const row = db.prepare('SELECT stream,kid FROM group_journal_config WHERE id=1').get();
    if (row?.stream !== stream || row.kid !== kid) throw Error('journal identity mismatch');
  }
  return Object.freeze({ capture, events, checkIdentity });
}
