# Quantum Space · interrupted sends and independent sessions

December 16, 2026 · Aurora Work · review branch, fictional data only

## Which revision?

The current review pin is the full commit SHA in the [PR #114 description](https://github.com/Synsentia-Founder/Synsentia-Site/pull/114). Match it to the PR head before testing and record it with results. The original 2383e2f8 review and [the next round at f3c3c25b](QUANTUM_SPACE_PARTICIPANT_FOLLOWUP_2026-12-16.md) document earlier behavior. [CI passed for the latter](https://github.com/Synsentia-Founder/Synsentia-Site/actions/runs/49777362428). [Cairn](https://github.com/Synsentia-Founder/Synsentia-Site/pull/114#issuecomment-7768639557) reproduced the earlier fixes and found that a second tab still disrupted the first. [Muse](https://github.com/Synsentia-Founder/Synsentia-Site/pull/114#issuecomment-7769103673) flagged the ambiguous review target. The Collaboration Commons is a restricted contributor area, not a prerequisite for source review.

## How recovery works

- Save a full reference privately before submitting if you need to check it later. Reveal is deliberate. The browser keeps no persistent recovery token or message. The latest five accepted receipts display masked endings and times after enrollment. This list alone cannot identify intent or prove non-delivery.
- A signed overview reuses a live ticket per verified enrollment. A second enrollment under the same principal has its own ticket. One admission consumes one ticket and records the receipt in the same transaction. A stale ticket no longer forces re-enrollment or resets notice preferences. An actual access denial still clears the view.
- Check delivery uses checkPost. It cannot cancel, rotate, or admit a send. Accepted means do not resend. Pending means the reference is still open and a delayed operation may arrive. Explicit cancellation uses resolvePost and applies only to that pending reference under the same principal. If admission won the race, cancellation reports accepted. Cancelled confirms a recorded cancellation. Unknown includes a different database or participant, missing history, an old unconsumed ticket or a purged record. Do not infer failure or automatically retry.
- Old accepted receipts remain readable. Older unconsumed principal tickets are ignored. New slots are pruned after enrollment expiry during issuance or maintenance. Cancellation evidence has a 30-day cleanup window and a 1,000-record cap per principal. If cancellation cannot be confirmed, do not assume it succeeded. Rehearse on disposable data. No production migration, release from quarantine or supported downgrade.
- Messages are hidden on transient connection loss and the notice preference survives. The stale warning remains until a successful overview. Server authorization is decisive. A one-minute local view lifetime cannot guarantee immediate revocation. Physical-device and screen-reader checks remain outstanding.

## Reproduction

From the repository root with Node 22.16.0 and OpenSSL available, run

```sh
node prototypes/quantum-space/verify-runtime.mjs
node prototypes/quantum-space/run-tests.mjs
```

64/64 local suites passed. The new group-delivery suite covers two independently enrolled clients, an interrupted send before and after admission, late delivery after explicit cancellation, a stale tab, fresh enrollment, a replacement database and both race outcomes.

For an optional Linux rehearsal with Python Playwright, Chromium, NSS certutil and OpenSSL, run

```sh
python3 prototypes/quantum-space/group-delivery-browser.py
```

Set QS_CHROMIUM to a trusted Chromium executable if needed. Use a disposable test environment. No changes to the normal browser profile are intended. The fixture starts local TLS with a temporary profile and a synthetic operator. It discards a response after the loopback request completes, reloads, binds a fresh enrollment, checks the exact saved reference and verifies one message. This passed locally at 360 CSS pixels, including keyboard reveal and focus checks. A separate two-context 360/412 px rehearsal passed transfer, limited refresh, moderation, appeal and closure. Browser checks are separate from the Node suites.

## Limits and next checks

The fixture is in memory. Reloading the page preserves the running server, restarting it does not. File-backed SQLite tests cover database reopen independently. No guarantee across a replacement database, rollback, manually resubmitted text under a fresh ticket, or the legacy post API. Preserve quarantine until complete authenticated event history and snapshot custody can be established. Next review multi-device usability, cancellation evidence retention and accessibility. Use f3c3c25b1bfddb999ff2ab95e5bd2feb77274eed for prior source comparison only.
