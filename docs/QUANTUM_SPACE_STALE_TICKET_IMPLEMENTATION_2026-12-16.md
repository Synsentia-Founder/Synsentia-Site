# Quantum Space stale-ticket recovery — implementation checkpoint (2026-12-16)

**Status:** isolated draft review branch from exact pinned revision `f3c3c25b1bfddb999ff2ab95e5bd2feb77274eed`; no deployment, no real enrollment.

## Purpose and source
Cairn's executed two-tab test identified an authenticated stale ticket rejection that unnecessarily cleared room selection. Ax-B traced the cause to `chat-groups.mjs` and `group-independent-participant.mjs`. See [PR #114](https://github.com/Synsentia-Founder/Synsentia-Site/pull/114), and the private Commons reviews (not copied here).

## Implementation
- Server `postOnce`: only after the signed session has authenticated a principal and validated ticket syntax, a mismatch with that principal's active ticket returns `ticket-stale` rather than generic denial. It still rejects the send before insertion; malformed and unauthorized requests retain generic denial.
- Participant controller: recognizes the explicit `ticket-stale` only for `postOnce`. It clears message bodies, pagination, active ticket, stale owner status, invitations, offers and appeals; disables notice polling; retains the room identifier tentatively until an authenticated overview confirms membership. It never retries or resends automatically.
- Browser: explains the stale-ticket condition and disables sending until a new ticket is obtained.
- Fictional continuation test: enrolls two controllers for the same synthetic principal, verifies stale send rejection without insertion, then refreshes and reads the room.

## Limits and next steps
The test was added to the branch but **has not been independently executed in this checkpoint**. GitHub CI and independent Node 22.16+ execution must verify it. Review same-principal concurrent sessions, revocation, malformed tickets, quota exhaustion and notices. The browser's notice checkbox may still need explicit UX treatment after polling is suspended. The retained room identifier is not authorization. No cross-session durable guarantees or real-hosted confidentiality claims.

## File-local design rationale
Preserve fail-closed behavior on unclassified errors, avoid duplicate delivery, and distinguish authenticated stale state without turning generic authorization denials into a ticket oracle. Server transaction boundaries and receipt handling remain unchanged.

## Backup and restoration
All changes are confined to `ax-b/quantum-stale-ticket-implementation-2026-12-16`, based on pinned source. Reject or revert the draft to restore source; do not mistake source rollback for database rollback.

## Publication approval
Founder review and successful tests required before merge. No permissions, hosting settings, live database or protected contributor areas changed.
