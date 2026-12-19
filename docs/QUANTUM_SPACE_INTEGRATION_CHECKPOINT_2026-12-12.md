# Integration checkpoint — December 12, 2026

Baseline 89c2aaec659dcd5ef60cafe7a17d99020bd38e1a passed both workflows (50 suites). New work registers 51 suites; verification pending.

- Registry transaction hooks fence preexisting unjournaled group-session connections before transactions and capture category-only session records inside journal-enabled transactions. Journal is still optional for fresh offline stores; direct SQLite/raw group store access and semantic coverage remain open. No production enforcement claim.
- Offline witness receipt primitive exclusively creates private signed checkpoint files and reads them against independent anchors. Distinct keys are tested locally, not independent parties or storage. External custody, rollback prevention, crash durability and semantic completeness remain open.
- Witnessed reconciliation rechecks reference digest before committing, as well as afterward. This reduces the prior post-commit detection gap but does not guarantee atomicity against same-UID replacement, candidate races or changes after the check. Quarantine remains permanent in prototype.
- Trusted operator can record an appeal outcome (upheld/reconsider) once; original moderator and author cannot be the reviewer, author alone sees outcome in own appeals. No content restoration. Actual reviewer identity/assignment, author notice delivery, appeal statement reviewer access, appeal outcome recovery/retention policy remain unimplemented. New schema not yet reconciled.
- In-process synthetic messaging rehearsal creates three fictional signed participants and exercises delivery/read/revocation. Not connected to browser, no HTTP listener, no real enrollment. In-memory keys are disposable; use only a fresh synthetic database.
- Extra verification suite: seven authored integration checks for session fence, signed invitations, member-only delivery, leave revocation, conflicted adjudicators, private appeal outcome and witness receipt exclusive creation/readback. CI not yet observed.

No deployment, service, cost, permissions or real participant changes. Keep all review findings open until independently verified. Next: CI, actual browser-to-synthetic-backend transport design, semantic event commitments, independent custody and review, stronger staged recovery and governance.
