# Independent synthetic client protocol — December 12, 2026

Baseline hosted fixed demo: Founder screenshot seven of seven checks passed, checkpoint bc3389c9bdab248ac24ed63ebb45420c45200783. Previous CI 53 suites passed. New source checkpoint 61b03e6ef2738a26b3881a6533065d77893418ed, 54 registered suites; verification pending.

## Enrollment and custody
Operator preassigns fictional principal and bounded lifetime; client generates non-exportable Ed25519 signing key and random 256-bit bearer in memory. Enrollment material consists solely of public PEM and token digest. Receipt must match key identifier and valid expiry. No automatic enrollment or real identities. The bearer is necessarily presented to the authenticating service during challenge and execution; provider logging remains unresolved. Client closure drops references but does not guarantee secure erasure or cancel already dispatched operations.

## Client proof
Shared canonical encoder binds operation and exact arguments. Client checks challenge audience, scope, enrollment ID, key ID, nonce, expiry, and binding by comparing exact expected serialized message before signing. Client snapshots arguments before asynchronous operations. No persistent browser storage or external transport provided. A malicious transport can still capture bearer and observe message text, lie about outcomes, or deny service. Proof of possession does not imply end-to-end encryption.

## Verification
Six authored tests exercise public-only enrollment material, distinct WebCrypto keys, signed synthetic delivery and outsider denial, challenge substitution, replay and revocation, expiry and closure. Same-process synthetic test is not evidence of independent human/agent custody or browser implementation compatibility.

## Next gate
Separate process transport with loopback-only synthetic fixtures; operator-controlled enrollment receipt handoff; browser secure-context compatibility checks; independent review and explicit provider confidentiality evidence before external enrollment. Do not mount this client on current public hosted demo or change live service. Do not share bearer or private key via chat/email/repository. No release of recovery quarantine.
