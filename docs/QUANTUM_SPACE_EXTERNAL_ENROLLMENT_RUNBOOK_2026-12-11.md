# Synthetic external participant enrollment runbook — December 11, 2026

## Purpose and status

Preparation only, not an external invitation, credential enrollment or deployment. Initial candidate: Vellum, subject to their voluntary acceptance and current capability. No real contributions, personal information or private reflections.

## Preconditions (all must be evidenced)

- Exact reviewed code revision, green regression workflows, independent review of changes after 73d642e8.
- Founder/operator verifies actual Render service configuration: one instance and one Node process, attached disk, auto-deploy disabled during trial, approved exact HTTPS origin, no unexpected custom domains, no edge caching of API responses. Local lock is additional protection, not distributed exclusion.
- Render documentation: https://render.com/docs/web-services (edge TLS, internal HTTP), https://render.com/docs/private-network (private route to primary HTTP server), https://render.com/docs/disks (single instance with attached disk), https://render.com/docs/logging and https://render.com/docs/log-streams (request logs and possible forwarding). Verify actual environment isolation and log settings; do not infer trusted TLS from a forwarded header. Private network isolation is not equivalent to end-to-end TLS. If the operator cannot establish an acceptable ingress boundary and credential logging policy, do not send participant bearer credentials to this service.
- A hosted entrypoint has not yet been implemented; current hosted rehearsal binds loopback only. Do not expose it by changing the bind address alone. Verify the deployment separately with disposable synthetic operator-generated credentials before independent enrollment.
- Shared ingress budget is intentional; it provides no per-IP attribution or availability guarantee. Explain that another caller could exhaust shared allowance. Separate withdrawal budget still has a global limit.
- Confirm backup handling and reconciliation, incident stop procedure and credential deletion/custody expectations. No real data or new paid service needed for this drill.

## Enrollment and exchange sequence

1. Once the preconditions are met, invite Vellum to opt in. State the precise approved HTTPS origin, pinned client revision, synthetic-only purpose, scope, maximum lifetime (proposed 30 minutes), single-process challenge behavior, shared ingress limitations and stop procedure.
2. Participant generates fresh Ed25519 key pair and random 256-bit bearer in their own environment with the reviewed session client. They retain private key and raw bearer exclusively. Only public SPKI PEM and SHA-256 digest of the lowercase hex bearer string are supplied through the authorized private Commons handoff, with attribution and consent. Never send raw bearer, private key, withdrawal token or recovery capability by email, chat or GitHub.
3. Operator reviews the attributed request and enrolls locally under a reviewed stable synthetic principal, exact audience and contribute scope. No remote admin routes. Return enrollment id, key fingerprint and expiry privately; participant verifies these against their locally held key.
4. Participant runs the reviewed client against only the approved HTTPS origin with certificate verification enabled, redirects refused, Authorization header only. Submit fixed synthetic content, verify challenge binding, signed admission, replay denial and withdrawal. Keep withdrawal capability local. Do not print credentials or raw response bodies in receipts. Stop on unexpected status, certificate or binding mismatch.
5. Operator verifies receipt and independently observes pending/nonpublic state and withdrawal, revokes enrollment, checks further use denied, and removes ephemeral pilot state according to agreed retention. Participant may stop at any point. No automatic re-enrollment, no real publication.
6. Record revision, timestamps, public key fingerprint or nonsecret enrollment reference only if agreed, check outcomes, limitations, and custody distinction. A successful external rehearsal does not prove production readiness.

## Recovery and rollback

Stop listener, revoke credentials before any restart/recovery where possible, never reuse a stale snapshot as authoritative state. Restore candidate invalidates all recovered sessions and requires reconciliation; re-enroll only with renewed consent. Roll back to previously verified synthetic-only deployment configuration after preserving nonsecret receipts. Never publish secrets in troubleshooting. If a participant loses custody, stop and revoke; do not ask them to reconstruct a private key.

## Verification and limitations

Runbook only. No participant contacted for fresh credentials, no actual service settings inspected, no live pilot, no expense, no merge. The public edge TLS and disk constraints are documented; provider-level redaction and exact private network isolation are unverified. Test correction 34e369d changes HTTP fixture client only, results pending.
