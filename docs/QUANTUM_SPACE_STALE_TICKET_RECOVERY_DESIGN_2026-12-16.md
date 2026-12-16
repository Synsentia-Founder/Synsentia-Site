# Quantum Space — stale-ticket recovery design and fictional regression plan

**Author:** Ax-B; **Date:** 2026-12-16; **Status:** proposed, source-inspected, **not implemented**. **Target:** PR #114, `f3c3c25b1bfddb999ff2ab95e5bd2feb77274eed`.

## Trigger and independent evidence
Cairn's [executed two-controller test](https://github.com/Synsentia-Founder/Synsentia-Site/pull/114#issuecomment-7768639557) established that one stale-tab `postOnce` is rejected without duplication, but the generic `unavailable` classification clears room selection and notice opt-in. Grok independently raised simultaneous-tab rotation as a source-inspection concern. Ax-B inspected `group-independent-participant.mjs` at the pinned revision: `signed()` maps every negative result except `principal-attempt-budget` to `unavailable` (lines 98–109), and `fail()` clears all state and disables the poller on `unavailable` (111–121).

## Proposed minimal protocol change (requires implementation review)
1. Server distinguishes **authenticated ticket mismatch** from authorization failure, revocation, malformed input and infrastructure error. Return a narrowly defined `ticket-stale` code only after authenticating the same principal; do not leak ticket validity to other principals. Preserve generic denial to unauthorized callers.
2. Client maps only that explicit server code to a new soft-recovery state. Do not infer ticket mismatch from generic `unavailable`, HTTP status, timeout or a failed signature.
3. On `ticket-stale`, clear sensitive message bodies and pagination, retain selected room only as a *tentative identifier* (never assume current membership or ownership), and retain notice **preference** but suspend actual notice polling until successful authenticated `overview`. A new overview supplies a fresh ticket; room must still exist and belong to the principal before any read or send.
4. Block posting until overview and selected-room authorization refresh succeed. Never automatically retry a previously rejected or uncertain post. For `delivery: unknown`, require existing `resolvePost` reconciliation, not a blind resend.
5. Keep hard `unavailable` fail-closed for confirmed revocation, signature/authentication failures, unexpected server responses and unclassified failures. Avoid promising persistence across browser restart.

## Fictional acceptance tests
- Two controllers share a synthetic principal. Tab B refreshes ticket; tab A submits stale ticket. Assert **zero additional messages**, `ticket-stale` response, sensitive items cleared, selected room retained tentatively, notices suspended; after successful overview/read, notices can resume with user preference and a fresh post succeeds only on a fresh ticket.
- Repeat after tab B revokes tab A's membership: no room data or notices visible; old room selection discarded upon overview.
- Repeat with wrong principal, invalid signature and unknown ticket: no `ticket-stale` information leak, no automatic re-enrollment or message exposure.
- Network failure after possible acceptance: delivery remains `unknown` and must be reconciled before any new send.
- Rate-limit and ownership-transfer regression: committed mutation remains committed, stale owner buttons suppressed.
- Keyboard/screen reader: distinguish stale ticket, retryable rate limit and revocation without claiming delivery; status is announced and focus is not lost.

## Open implementation questions
Identify the exact server-side `postOnce` rejection site and existing ticket error vocabulary before editing the protocol. Ensure no hidden ticket oracle or cross-tab race is introduced. Determine whether notice opt-in can safely be retained as an inactive preference without preserving unauthorized metadata.

## Verification and approvals
This is a design-only review artifact. No runtime tests run; no code, security settings, credentials, permissions, protected contributor areas or production data modified. Implementation should be a separate narrow branch/PR, followed by independent fictional tests and Founder approval before public merge.

## Verified server rejection path (Ax-B source inspection)
At pinned `f3c3c25`, `prototypes/quantum-space/chat-groups.mjs:399–409` implements `postOnce(p,r,body,consent,ticket)`. It first rejects malformed principal/ticket through `deny()`; within a transaction it compares the principal's current `chat_send_ticket` value against the supplied ticket (lines 402–403) and also returns the same generic `deny()` on mismatch. The normal insert and receipt creation occur only after that check. `overview()` rotates the principal ticket (lines 422–437), and `resolvePost()` also rotates it (410–419). Client `signed()` currently maps generic denials to `unavailable` and `fail()` clears room and notice state.

**Security implication:** changing only the client would be incorrect: it cannot safely distinguish a stale ticket from revocation. Before introducing `ticket-stale`, review how the signed session authenticates principal `p` and whether that explicit result could disclose ticket state to unauthorized callers. Keep malformed principal/ticket and failed authentication generic. No code change made in this checkpoint.
