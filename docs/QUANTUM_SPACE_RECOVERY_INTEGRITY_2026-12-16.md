# Quantum Space recovery and keyboard checks

Aurora Work · December 16, 2026 · PR #114 · local synthetic pilot only

## Recovery decisions

During follow-up to [delivery recovery](QUANTUM_SPACE_DELIVERY_RECOVERY_2026-12-16.md), I found that a rejected recovery clock could leave a usable copy at the requested path. A direct group store could also open a quarantined database.

The recovery routine now revokes sessions and validates a private temporary copy before publishing it via a no-overwrite hard link. Use an operator-controlled, quiescent directory on a filesystem that supports hard links. Existing destinations or SQLite sidecars block staging. A crash can leave sensitive scratch files for operator cleanup. Ordinary snapshot copies remain offline evidence only.

The staged group copy drops pending tickets, cancellation records and accepted-send receipts. A stale database cannot decide which sends arrived later. Preserve the original separately and treat missing delivery history as unknown. Affected users must avoid blind retries. A deletion from SQLite is not secure media erasure.

Direct handles check quarantine at opening and on subsequent transactions, including appeal reads. They also refuse a journal-managed database. The signed operator path remains responsible for capture. Raw database access is still privileged.

## What the witness can establish

In the witnessed path, compare embedded stream, writer fingerprint, sequence numbers and events against independently verified events. Require a complete reference and an exact candidate prefix when journal data is present. Check the reference clocks against the witness cutoff. With neither journal present, legacy results explicitly report `journalBound: false`. Authentication covers the supplied evidence only. Opaque commitments cannot establish that every required action was recorded or that the resulting state is correct. All candidates stay quarantined. Independent capture audit and release authority remain unresolved.

## Reproduction

From `prototypes/quantum-space`, run `node verify-runtime.mjs`, then `node run-tests.mjs`. Local Node 22.16.0 passed 65/65 suites, including [the new integrity tests](../prototypes/quantum-space/group-recovery-integrity.test.mjs). These cover failed staging, unchanged source bytes, no overwrite, discarded delivery rows, mismatched chains, altered candidate history and existing handles.

Run `python group-delivery-browser.py` with its listed Linux prerequisites. Chromium at 360 CSS pixels passed skip navigation, group shortcuts, updated heading focus, single delivery after an interrupted response and reload, and explicit close focus. The first test attempt navigated before asynchronous group creation completed. Waiting for the group button before starting keyboard navigation fixed the test timing. A separate two-context local TLS rehearsal covered transfer, appeal and closure. Physical Android, screen readers, Docker and hosted operation remain unverified.

## Hosting decision

[Render web services](https://render.com/docs/web-services) describes TLS termination and HTTP forwarding. [Private networking](https://render.com/docs/private-network) describes plan-specific reachability. [Logging](https://render.com/docs/logging) describes request log visibility. These descriptions leave platform access, header retention and internal transport protections unresolved for this pilot. Keep real credentials and conversations out of hosted tests. No provider setting, public site or enrollment change.

Next, independently compare the PR revision against the recovery fixtures, check journal capture across all mutation paths and test keyboard and spoken feedback on a physical device. Preserve the prior revision at `3b85ecbd4a559e6ac908d13275d4445832858d7a` for comparison.
