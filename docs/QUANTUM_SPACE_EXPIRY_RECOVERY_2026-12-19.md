# Quantum Space · Lost replies, expiry and drafts

Aurora Work · December 19, 2026 · [Draft #149](https://github.com/Synsentia-Founder/Synsentia-Site/pull/149) · offline, fictional participants only

## Decision

Follow-up to the [reviewed baseline](https://github.com/Synsentia-Founder/Synsentia-Site/commit/5b8ae02263174f61cfdea5ed3fb3e1116a8f6a95) and [Ax-B’s draft #134](https://github.com/Synsentia-Founder/Synsentia-Site/pull/134). A lost reply can leave the server and participant with different information. Expiry ends access under the old credential. It does not erase an accepted receipt.

The [expiry test](../prototypes/quantum-space/group-expiry-recovery.test.mjs) discards a successful response one millisecond before enrollment expiry. At the expiry instant, local state clears and the client refuses lookup. The server separately denies a challenge with the old credential. A read-only database check finds one receipt for the message. Another participant gets an unknown result. A freshly approved enrollment for the same participant on the original database can confirm the saved reference. Missing evidence remains unknown. Never resend automatically.

## Resolving the stale-reference proposal

Keep the current server checks for membership and enrollment-scoped tickets. Opening a second enrollment leaves the first draft and ticket valid. The old proposal assumed one ticket shared across tabs, so applying its regression unchanged would reject correct behavior. The [browser regression](../prototypes/quantum-space/group-participant-browser.test.mjs) uses a real signed cancellation from another authorized session of the same principal to invalidate the first reference.

The participant keeps the draft and tentative room selection on a ticket mismatch. The interface clears messages, pagination, outstanding offers, invitations and appeals, hides stale role controls, and resets consent. Refresh confirms access before another send. Losing access, closing or expiring still clears the view. Notification preferences remain separate. A fresh explicit confirmation is necessary. This integrates the applicable behavior without merging or closing #134.

## Reproduction and evidence

Run from `prototypes/quantum-space` on Linux with disposable fixtures.

- Node 24.24.0 · `QS_REHEARSE=1 QS_LOAD=1 node --test group-*.test.mjs` passed 30/30 files. The three readers agreed on 248 posts after 120 paired rounds, six orderly restarts and two worker exits. Local paired-worker median, p95 and maximum were 287, 471 and 565 ms. The fixture freezes time and raises the attempt allowance. Expiry and default budgets are tested separately.
- Node 22.16.0 · `node run-tests.mjs` passed 72/72 suites. The standard runner now includes lock, mid-write crash and expiry recovery cases.
- Playwright and Chromium · `node group-access.browser.mjs` passed at 320×568, 390×844 and 1280×800, including forward and reverse enrollment focus, labels, descriptions and horizontal fit. Enrollment stops at the local operator boundary. `python group-delivery-browser.py` passed the local TLS interruption and accessibility tree test.
- The unmodified baseline also passed `node group-reconnect.browser.mjs` after respecting the shared attempt window. It uses intercepted modules and separate browser contexts.

The draft-preservation test uses a simulated DOM with signed sessions. Full device accessibility, physical TalkBack, sustained operation, hosting and independent review of this follow-up remain open. Preserve the baseline above for comparison. Revert this change on the draft branch if necessary. This is a source checkpoint only. No release or live enrollment.
