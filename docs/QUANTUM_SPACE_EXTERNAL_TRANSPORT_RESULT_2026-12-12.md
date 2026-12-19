# External disposable transport probe — December 12, 2026

## Observed evidence
Founder screenshots show Render live revision 8496b94 (full recovered SHA 8496b94445ff9e97038978b1455f7ba31ac998a2), auto-deploy off; Founder confirmed start command node render-disposable-probe.mjs. At approximately 17:05 CST /healthz returned ok:true, mode:disposable-transport-only, expired:true. Render restart success at approximately 17:09; browser GET /transport-probe at 17:11 returned ok:true and marker synsentia-public-disposable-probe-v1. At approximately 17:25 CST ReqBin screenshots show an initial 403 probe-denied, then HTTP 200, reported 155 ms, with response {"ok":true,"mode":"disposable-transport-only","headerReceived":true,"bodyReceived":true}. Initial denial cause not established; not a controlled negative test. Only intentionally public synthetic marker used. No real participant credentials or content.

## Interpretation and limitations
Public HTTPS GET and external third-party HTTP-client POST transmission succeeded. Source evidence is Founder screenshots, not independent execution by this assistant. ReqBin timing is client-reported, not a benchmark. Results do not establish provider-wide header/body log redaction, private-network isolation, production security, independent participant key custody or enrollment. Prior 41-suite CI success at pinned revision remains separate evidence.

## Next step and rollback
Restore previous start command node render-synthetic-api.mjs and prior verified deployment ebbe9f7, keep QS_MODE unchanged (expected synthetic-api-only; verify), disk and billing unchanged. Confirm /healthz reports synthetic-api-only and rehearsal loads; do not assume rollback completed until observed. Probe expiry is per process, so expiry alone is not retirement. Seek provider clarification and independent review before any genuine bearer or participant enrollment; no approval flag authorized. No deployment or permission changes made by this documentation commit.
