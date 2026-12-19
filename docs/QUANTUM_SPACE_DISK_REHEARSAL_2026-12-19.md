# Quantum Space | Local restart and recovery drills

Parent [#151](https://github.com/Synsentia-Founder/Synsentia-Site/pull/151) at 1c79cc5260f8ddc74fa56c7d9a41afbbb140ff32. Run `node run-tests.mjs` from `prototypes/quantum-space` with Node 22.16.0 and OpenSSL. The local run passed 74/74 suites. The two new tests and existing independent TLS test also passed on Node 24.24.0.

## Clean restart

The original local server remains memory-only by default. The separate disk rehearsal binds to loopback only, with fictional principals, no browser assets and an operator-owned private temporary directory. Close the sole writer before measuring the SQLite file. The test retains the signing keys and clients in process, checks a witness receipt and closed image digest on reopening, then verifies ordered reads, a new post and continued denial after revocation. No automatic fallback to creating an empty database. A clean server restart does not demonstrate machine failure recovery.

## Older backup

The second fixture sends opaque events and verification material to a separate local worker. It rejects a stale event count and reconciles an encrypted older snapshot against a retained later reference. A withdrawn message stays blank, a changed room closes, outstanding invitations disappear and an unchanged message survives. Restored data stays quarantined. This fixture deletes only temporary data it created.

## Trial limits

Both processes share a machine and operator. Independent checkpoint custody, event capture audit and continuity of externally retained keys remain unverified. A valid older image plus matching old expectations cannot establish freshness. A live pilot also needs a group endpoint with verified transport, logging and retention boundaries, a tested persistent volume, operator recovery procedures and explicit authorization. The current hosted submission pilot is separate. No enrollment or release is requested.
