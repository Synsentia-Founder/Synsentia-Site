// Offline independent checkpoint receipt. Witness is a distinct operator/key custody boundary.
// Never send message contents, participant keys or bearer tokens.
import { verifyEvidence, attestEvidence, verifyCheckpoint } from './group-evidence.mjs';
import {
  openSync,
  writeFileSync,
  fsyncSync,
  closeSync,
  constants,
  fstatSync,
  readSync,
  linkSync,
  mkdtempSync,
  rmSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
export function preserveWitnessReceipt(path, input, witnessPrivateKey) {
  const checkpoint = attestEvidence(
    {
      stream: input.stream,
      count: input.expectedCount,
      head: input.expectedHead,
      cutoff: input.requiredCutoff,
      referenceHash: input.referenceHash,
    },
    witnessPrivateKey,
  );
  verifyEvidence({ ...input, checkpoint });
  // Publish only the completed file. The operator owns the private parent directory.
  const work = mkdtempSync(join(dirname(path), '.witness-'));
  try {
    const temp = join(work, 'receipt');
    const fd = openSync(
      temp,
      constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW,
      0o600,
    );
    try {
      writeFileSync(fd, JSON.stringify(checkpoint) + '\n');
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    linkSync(temp, path);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  return checkpoint;
}
function loadReceipt(path) {
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const st = fstatSync(fd);
    if (!st.isFile() || (st.mode & 0o077) !== 0 || st.size < 1 || st.size > 4096)
      throw Error('invalid private receipt');
    const data = Buffer.alloc(4097);
    const n = readSync(fd, data, 0, data.length, 0);
    if (n !== st.size) throw Error('incomplete receipt');
    return JSON.parse(data.toString('utf8', 0, n));
  } finally {
    closeSync(fd);
  }
}
export function readWitnessReceipt(path, anchors) {
  return verifyEvidence({ ...anchors, checkpoint: loadReceipt(path) });
}
// The journal separately verifies every writer signature and matches the prefix.
// Require independently selected expected values, including the reference digest.
export function readRestartCheckpoint(path, anchors) {
  return verifyCheckpoint({ ...anchors, checkpoint: loadReceipt(path) });
}

// Advance a single operator-controlled receipt directory. The previous receipt
// stays intact. Each predecessor permits a single successor in this directory.
export function rotateWitnessReceipt(previous, input, witnessPrivateKey) {
  if (!previous?.path || !previous.anchors || !Array.isArray(input.events))
    throw Error('previous receipt and history required');
  const prior = readRestartCheckpoint(previous.path, {
    ...previous.anchors,
    stream: input.stream,
    writerKey: input.writerKey,
    witnessKey: input.witnessKey,
  });
  if (prior.count < 1 || input.expectedCount <= prior.count || input.requiredCutoff < prior.cutoff)
    throw Error('checkpoint must advance');
  const prefix = input.events[prior.count - 1];
  if (prefix?.hash !== prior.head || prefix.at > prior.cutoff)
    throw Error('checkpoint history diverged');
  // The prospective history (including the prefix) must pass full signature
  // verification before publication. Never infer the latest record by mtime.
  const path = join(dirname(previous.path), 'after-' + prior.head + '.json');
  const checkpoint = preserveWitnessReceipt(path, input, witnessPrivateKey);
  readWitnessReceipt(path, input);
  return Object.freeze({ path, checkpoint });
}
