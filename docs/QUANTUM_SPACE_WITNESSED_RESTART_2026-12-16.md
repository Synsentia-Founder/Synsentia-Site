# Quantum Space witnessed restart and interruption tests

Aurora Work · December 16, 2026 · [PR #114](https://github.com/Synsentia-Founder/Synsentia-Site/pull/114) · offline synthetic pilot

## Restart from a signed record

The [clean restart checks](QUANTUM_SPACE_CONCURRENT_RESTART_2026-12-16.md) held a minimum event count and hash in memory. This revision also accepts a separate signed [witness receipt](../prototypes/quantum-space/group-witness.mjs) through the operator's journal options. A witness verifies the writer history before publishing a completed private receipt with an exclusive hard link. Use a private operator-controlled directory with hard-link support. Keep the witness signing key outside the participant service. Retain the expected checkpoint values independently of the database and receipt.

```js
const journalOptions = {
  stream, writerKey,
  witnessReceipt: {
    path: receiptPath,
    anchors: { witnessKey, expectedCount, expectedHead, requiredCutoff, referenceHash }
  }
};
```

Here the writer key is private and the witness key is public. With this option configured, a missing or invalid receipt stops startup. Startup verifies the witness signature, distinct key identities and supplied expectations, then checks the complete writer chain and the witnessed prefix. The prefix must end by the signed cutoff. A later valid extension is allowed. Choose either this option or a raw minimum checkpoint. Without either option a valid older chain can pass. The reference digest identifies the earlier snapshot. It does not certify the current database contents.

The fixture uses separate keys and a separate directory on the same host. It simulates custody. An independent operator, external storage, trusted distribution of the latest expectations and automatic checkpoint rotation remain open. Recovery quarantine stays in force.

## What survived interruption

In [the Linux test](../prototypes/quantum-space/group-interruption.test.mjs), a disposable child process signs a send. A test-only wrapper checks that both rows exist in the transaction and terminates the child immediately before or after SQLite commits. The parent reopens the database with the receipt and checks the journal, message and delivery state.

| Interruption | State on restart | Result of retry with the same reference |
| --- | --- | --- |
| Before commit | Pending, zero messages | One message and one receipt |
| After commit, before reply | Accepted, one message | Duplicate refused, one receipt retained |

SQLite integrity checks passed. An earlier database history, missing receipt, altered signature, changed expectations, reused writer key, symlink and overly broad file permissions were rejected. Existing receipts survived attempted replacement. The test covers process death on either side of commit. Power failure, disk faults and failure during the commit itself are untested.

## Local measurement

From `prototypes/quantum-space`, run `node verify-runtime.mjs`, `node run-tests.mjs`, `node group-interruption.test.mjs` and `node group-restart-benchmark.mjs`. Node 22.16.0 passed 68/68 suites. Ten additional runs passed each interruption case. Both Chromium rehearsals passed.

The [benchmark](../prototypes/quantum-space/group-restart-benchmark.mjs) measures full session opening with local writer verification, excluding fixture creation, external receipt I/O and close. Each size has one warm-up and five timed opens on the same host.

| Signed events | Median | Observed range |
| ---: | ---: | ---: |
| 0 | 1.2 ms | 1.2–1.3 ms |
| 100 | 14.4 ms | 13.4–16.0 ms |
| 1,000 | 134.9 ms | 127.5–141.5 ms |
| 5,000 | 643.1 ms | 626.9–657.9 ms |

The startup transaction holds a write lock during verification. These observations cannot predict hosted performance. Next measure competing writer wait time and exercise receipt rotation with an independently retained latest checkpoint. Preserve signature checks. Independent capture review, physical TalkBack and hosting privacy remain open.
