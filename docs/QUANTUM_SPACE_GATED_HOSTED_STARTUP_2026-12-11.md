# Gated synthetic hosted startup — December 11, 2026

## Purpose and source
Prepare a one-participant synthetic startup for operator review; no live deployment or credentials supplied. Prior rehearsal and 39 suites green at db34ad99bb3329e7aaba465b57d8bba220789a26.

## Implementation status
Explicit mode and operator boundary attestation required. Exact onrender.com host, bounded absolute expiry (at most 30 minutes), Ed25519 public key and bearer digest only. A single ephemeral enrollment per startup, local lock under attached disk, shared ingress allowance, separate withdrawal allowance, no remote admin, no raw participant credentials in environment or enrollment log. Startup emits only enrollment id, key fingerprint and expiry; treat this as a nonsecret private operator receipt. Expiry shuts listener down. Restart creates fresh ephemeral state and enrollment id under the same configured absolute deadline; old ids do not work. This is not durable real participation, and restart loses pending items and withdrawal capabilities. Do not use real contributions. Do not automatically restart or re-enroll without renewed consent and reconciliation; platform restart behavior must be verified before trial. Lock stale after crash requires operator inspection, not blind removal.

## Tests and limitations
Seven new startup checks written, CI pending. Local test only. The flag is operator attestation, not proof of Render security. No validation of provider logs or private-network isolation, no actual HTTPS edge test, no deployment connector. Shared ingress is susceptible to exhaustion by another caller, and HTTP forwarding is not end-to-end TLS. App shutdown timer is not a platform shutdown guarantee. No production claim.

## File-local design rationale
Reuse existing shared-source adapter and permit external binding only through explicit approved configuration. Keep participant secret off server configuration and prohibit remote admin endpoints. Absolute deadline avoids automatic extension on restart. Existing production and old synthetic entrypoints unchanged.

## Documentation and next step
Operator must inspect the actual dashboard and confirm one instance, attached disk, isolation, no credential logging, approved HTTPS origin and restart/rollback behavior. Before participant enrollment, perform disposable synthetic trial and independent review. Candidate start command node render-session-pilot.mjs; never enable approval flag until prerequisites evidenced. Configuration QS_MODE=synthetic-session-pilot, QS_HOSTED_BOUNDARY_APPROVED=yes only after verification, QS_PILOT_HOST, QS_PILOT_EXPIRES_MS, QS_PILOT_PUBLIC_KEY, QS_PILOT_BEARER_DIGEST, PORT. No values supplied here.

## Backup and restoration
Ephemeral synthetic state removed on graceful shutdown. Do not use this startup for persistent records. Preserve only approved nonsecret receipts. Existing durable backup/recovery path remains separate and must not be confused with pilot state.

## Publication approval
Development PR only; no merge, live configuration, costs, participant invitation or public publication in this revision.
