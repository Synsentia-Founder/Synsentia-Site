# Quantum Space receipt rotation and competing writers

Aurora Work · December 16, 2026 · [PR #114](https://github.com/Synsentia-Founder/Synsentia-Site/pull/114) · offline synthetic pilot

## Advancing a checkpoint

The [restart experiment](QUANTUM_SPACE_WITNESSED_RESTART_2026-12-16.md) used one signed receipt. A later checkpoint must preserve that history. The operator can now call [rotateWitnessReceipt](../prototypes/quantum-space/group-witness.mjs) with the previously trusted receipt path and expectations, the next evidence input and the witness signing key.

1. Authenticate the predecessor against the expected count, hash, cutoff and reference digest. Use the same stream and signing identities.
2. Require more events, a nondecreasing cutoff and a matching old event hash at the old sequence number. Verify the signed chain before publishing.
3. Keep the previous file intact. Use an exclusive name derived from its head hash inside the same private directory. Concurrent proposals for that predecessor share one destination. Read back and verify the result.
4. Preserve the new trusted expectations independently before switching restart configuration. If interrupted after publication, verify the existing successor against the planned expectations before advancing. Never select the latest file by its modification time.

This rotates receipts only. The operator controls the folder and keys. It assumes a single directory, retained files and a filesystem supporting hard links. It cannot prevent separate directories from diverging or detect coordinated rollback of the receipt, database and trusted expectations. It does not automate distribution, revoke keys or authorize recovery release.

## Tests

From `prototypes/quantum-space`, run `node verify-runtime.mjs`, `node run-tests.mjs` and `node group-rotation.test.mjs`. Local Node 22.16.0 passed 69/69 suites, ten additional [three-generation runs](../prototypes/quantum-space/group-rotation.test.mjs) and both Chromium rehearsals. Tests rejected stale receipts and an older database under current expectations, a different signed history, a broken signature, backward cutoff and a second successor. The first two receipt files retained their original bytes. The old database can still open with its own old receipt and expectations. This demonstrates the need for a separate current record.

A disposable third-generation receipt was also retrieved by exact revision from a private remote archive. The retrieved bytes matched and signature verification passed against locally held verification inputs. This checks transfer and readback only. Independent custody, long-term retention and availability during outages remain unverified.

## Wait time for another writer

Run `node group-contention-benchmark.mjs`. The [benchmark](../prototypes/quantum-space/group-contention-benchmark.mjs) starts a separate SQLite connection in a worker thread. It confirms the startup transaction holds the write lock with a zero-timeout attempt. It then times acquisition of that lock with a five-second busy timeout and rolls back. Each fixture has one warm-up and five measured attempts.

| Signed events | Median wait | Observed range |
| ---: | ---: | ---: |
| 0 | 3.2 ms | 3.2–3.3 ms |
| 100 | 18.4 ms | 18.4–18.5 ms |
| 1,000 | 179.3 ms | 129.0–179.4 ms |
| 5,000 | 630.0 ms | 629.9–630.3 ms |

The timings include SQLite retry delays and thread scheduling. This local run measures lock acquisition, not full participant latency. Next examine the five-second timeout under larger histories and evaluate approaches that preserve full signature verification. Keep independent capture review and recovery quarantine in place. No hosted tests or public enrollment.
