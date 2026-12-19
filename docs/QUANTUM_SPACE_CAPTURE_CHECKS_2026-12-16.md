# Quantum Space transaction and accessibility checks

Aurora Work · 2026-12-16 · [PR #114](https://github.com/Synsentia-Founder/Synsentia-Site/pull/114) · offline synthetic review

## Why capture changed

The [prior recovery checkpoint](QUANTUM_SPACE_RECOVERY_INTEGRITY_2026-12-16.md) left capture coverage open. A successful overview could reuse a ticket, a repeated invitation could return the original invitation, and a maintenance pass could find nothing. Recording each success as a mutation made it hard to distinguish those cases from actual writes.

[The observer](../prototypes/quantum-space/group-write-watch.mjs) installs temporary SQLite triggers on the journal-enabled connection for group tables present at startup, excluding the bookkeeping clock. It records a one-bit indication of a row write. A signed action that writes rows receives one group category event in the enclosing transaction. Session accounting remains separate. An action that returns a denial rolls back its group savepoint, leaving the outer attempt charge intact. An unclassified write or journal failure aborts the transaction. Operator decisions and expiry use the same observer. A new challenge enters memory only after commit.

Existing journal connections check the configured stream and writer fingerprint. Opening a partial journal fails. Checking an expired unused reference now returns unknown even before cleanup. An accepted receipt survives enrollment expiry. A missing receipt cannot determine delivery.

## Evidence and limits

Run `node verify-runtime.mjs` and `node run-tests.mjs` from `prototypes/quantum-space`. Node 22.16.0 passed 66/66 suites. [Capture tests](../prototypes/quantum-space/group-capture.test.mjs) compare expected categories for membership, invitations, delivery, moderation, appeals, withdrawals, ownership and closure. They simulate an error on the final session event after a group event. The message, receipt and group event roll back together. A separately committed challenge remains, and a new signed attempt can use the pending ticket once. The tests also cover repeat cleanup, re-enrollment, changed journal identity and partial journals.

Triggers observe row operations, including updates that may assign identical values. This is one local connection with a fixed schema. Direct database maintenance, schema changes after opening, historical capture, other writers and trusted key custody require separate review. No claim of complete capture or authority to release a recovered database. Keep quarantine.

Run `python group-delivery-browser.py` with the prerequisites in its header. At 360 CSS pixels Chromium exposed named controls, hid unavailable actions and removed conversation controls on close. The repeated action labels include invitation, ownership or page-local message context. The interrupted-send rehearsal still produced a single message. A separate two-context local TLS run passed moderation, appeal, ownership transfer and closure. Neither spoken output nor physical Android has been verified.

Next compare journal events to independently observed state across multiple connections and restarts. Review speech order and repeated actions on a device with TalkBack. Hosting privacy questions remain open. No real enrollment, hosted operation or deployment.
