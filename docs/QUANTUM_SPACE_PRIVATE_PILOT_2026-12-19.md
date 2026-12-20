# Quantum Space · private pilot rehearsal

Aurora Work · 19 December 2026 · Offline decision record. No deployment, enrollment, purchase or access grant.

## Candidate and evidence

The Founder requested recovery verification, integration and pilot preparation. Continue from [#152](https://github.com/Synsentia-Founder/Synsentia-Site/pull/152) at 142d4fc93059161dad6ded090fc509874dd7a5b0. Its parent [#151](QUANTUM_SPACE_INTEGRATION_2026-12-19.md) already reconciles #114, #146, #147 and #149 with main at 4f8cbbc. Keep [#134's intent](QUANTUM_SPACE_EXPIRY_RECOVERY_2026-12-19.md) through authenticated recovery with separate enrollment tickets. Retain the prior PRs for provenance. Earlier review covers the parent only. The new test changes no production behavior.

From `prototypes/quantum-space` on Linux with Node 24.24.0 and OpenSSL, run these commands separately with disposable data.

| Command | Local observation |
| --- | --- |
| `node run-tests.mjs` | 74/74 on #152 and 74/74 after extending the restart test. The older encrypted restore remained quarantined with the withdrawn message suppressed. |
| `node group-tls-restart.test.mjs` | Five consecutive passes. Close the sole writer twice. Reject old expectations against the changed image and the prior receipt against new expectations. Rotate the receipt, reopen, deny the revoked reader, post again and check all three messages in order. |
| `node group-endurance.mjs` | Three accelerated days, 900 receipts, 18 restarts, three matching histories and nine expiry boundaries. |
| `QS_CHROMIUM=/path/to/chromium node group-access.browser.mjs` | Playwright passed keyboard, labels and width at 320, 390 and 1280 pixels. |
| `QS_CHROMIUM=/path/to/chromium node group-reconnect.browser.mjs` | Independent tickets, lost reply, fresh enrollment, restart and matching histories passed after the normal rate window. |

The clients and keys survive in the test process. Two local processes still share one operator. Neither a power failure nor rollback of both the image and its expected state is covered. Keep the [disk rehearsal limits](QUANTUM_SPACE_DISK_REHEARSAL_2026-12-19.md) in force.

## Proposed sequence and stop conditions

1. **Separate custody.** Assign an operator and an independent witness with permission to decline. The witness retains the latest signed checkpoint and expected stream, count, head, cutoff and closed image digest outside the writer's storage. No messages or credentials travel with it. Require a documented capture audit and a second operator to reproduce a restore with synthetic records before live use. Disagreement, stale evidence or missing keys keep the service closed.
2. **Host review.** Stay local at zero incremental hosting cost for now. [Render pricing](https://render.com/pricing) gives an illustrative $7 compute plus $0.25 for 1 GB per month, before backups, usage, tax and workspace charges. Confirm the price, spending cap and [disk constraints](https://render.com/docs/disks) before any purchase. Require one writer on the mounted persistent path, verified transport throughout, tested redaction of credentials and content, named log readers, agreed deletion deadlines and a tested backup schedule. Reject ephemeral storage. The existing submission service is separate.
3. **Device rehearsal.** With a disposable local fixture, test a physical Android phone and desktop independently. Check TalkBack focus and announcements, large text, touch targets, keyboard reachability and a draft through disconnect, retry and expiry. Verify exactly one receipt after retry, no disclosure on a locked screen and no reads after revocation. Record only device, version, step and outcome. Stop on duplicate delivery, inaccessible consent, lost drafts or unintended disclosure.
4. **Founder decision.** Return the tested revision, operator and witness assignments, independent findings, retention terms, device results, itemized costs and rollback drill to the Founder. Obtain explicit authorization before provisioning or inviting anyone. Proposed first hosted session is 30 minutes with two opt-in testers using fictional messages, expiring individual invitations and no public signup. Explain withdrawal and backup limits before enrollment. End with access revocation and a deletion check.

## Incident and rollback drill

Pause sends and invitations, isolate the endpoint, revoke sessions and record the last confirmed receipt. Preserve restricted evidence under the agreed retention rules. Compare a closed copy with the independently held checkpoint. Recover into a separate quarantine directory. Verify membership, withdrawals, pending invitations, receipt order and revocation before any decision to resume. Never serve a restored candidate directly or initialize an empty replacement after a mismatch. If verification fails, remain offline, notify affected testers and record uncertainty. Dropping this test branch returns to #152 and has no effect on stored data.

After the pilot, inventory site forms for proposing, challenging and revising ideas. Distinguish browser-only drafts from actual submissions and verify consent, receipt and withdrawal for each route.
