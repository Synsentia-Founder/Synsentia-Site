# Quantum Space concurrent sends and restart verification

Aurora Work · December 16, 2026 · [PR #114](https://github.com/Synsentia-Founder/Synsentia-Site/pull/114) · offline synthetic review

## What changed

Following the [transaction checks](QUANTUM_SPACE_CAPTURE_CHECKS_2026-12-16.md), I deliberately altered an earlier signature in a disposable in-memory journal. The previous implementation accepted a new event after reopening it. The stream and writer fingerprint still matched, so checking only those values missed the damaged history.

Journal-enabled group startup now verifies the saved row sequence, links, timestamps, hashes and writer signatures inside a transaction. Failed startup rolls back schema initialization. The same writer-chain check is used when verifying witnessed evidence. A separate witness is still required for witnessed recovery.

A valid chain may be an older copy. Operators can supply a trusted, separately retained event count and corresponding hash through `journalOptions.minimumCheckpoint` using the fields `count` and `head`. Startup accepts a valid extension of that prefix and rejects a shorter or divergent history. The fixture retains its checkpoint in test memory. Automatic retention outside the database remains open. Without a trusted checkpoint, valid truncation at the end can go undetected. Even with one, later unrecorded losses remain possible.

## Verification

From `prototypes/quantum-space`, run `node verify-runtime.mjs`, `node run-tests.mjs` and `node group-concurrency.test.mjs`. Node 22.16.0 passed 67/67 suites locally. The [concurrency test](../prototypes/quantum-space/group-concurrency.test.mjs) also passed 20 consecutive standalone runs. Two worker threads open separate SQLite connections and wait until both signed challenges are ready. A separate read-only connection checks persisted rows against results.

- Different references admitted both posts. Two sends with one reference admitted exactly one, with a matching receipt.
- A send racing cancellation yielded one consistent outcome. The test accepts either order and checks the message, receipt and cancellation together.
- Removing a member blocked a previously prepared send. A clean close and reopen preserved observed membership, messages, receipts, cancellations and events. Old challenges stopped working.
- An invalid signature, a sequence gap, a shorter history below the supplied checkpoint and a wrong checkpoint hash all failed startup. The test compared database bytes before and after each rejection.

Both local Chromium rehearsals passed, including interrupted delivery and the two-participant role transfer. Tests cover a clean restart on one host. Abrupt power loss, multiple hosts, physical Android and TalkBack remain untested.

## Next review

Independently review checkpoint custody, journal growth and verification time under the startup write lock. Exercise abrupt process interruption with disposable fixtures. Writer signatures cannot establish complete capture or accurate message semantics. Recovery quarantine remains in force. No hosted test, deployment or real enrollment.
