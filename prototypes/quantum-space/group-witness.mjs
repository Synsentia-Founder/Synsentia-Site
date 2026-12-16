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
