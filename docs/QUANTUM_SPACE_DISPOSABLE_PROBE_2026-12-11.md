# Disposable public transport probe — December 11, 2026

## Purpose and source
Test Render routing and public HTTPS transport without accepting real credentials or enabling session enrollment. This is not an authenticated participant trial.

## Implementation status
Separate startup command node render-disposable-probe.mjs. No database, disk writes, real bearer, private key, enrollment or publication. GET /healthz and /transport-probe, POST /transport-probe with exact intentionally public marker in header and JSON. No arbitrary data echoed. Exact public Host except health, cross-origin rejection, 256-byte body cap, bounded concurrency, 30-minute probe availability per process. Platform restart resets timer, so manual rollback required. Health remains available after expiry.

## Tests and limitations
Seven local checks written; CI pending. Public GET can demonstrate routing and HTTPS reachability only. POST requires an external HTTP client; no claim of provider log redaction or private network isolation. No live test yet. Do not transmit real credentials.

## File-local design rationale
Standalone probe deliberately does not import session or storage modules. Dedicated command is explicit opt-in without falsely attesting approved participant ingress.

## Documentation and next step
After CI green, operator confirms existing branch and start command, changes only start command to node render-disposable-probe.mjs, deploys exact reviewed revision, checks /healthz and /transport-probe externally. Restore prior command node render-synthetic-api.mjs and prior verified deployment afterward; keep QS_MODE unchanged. Record exact deployed commit and results. Do not change billing, disk or environment secrets.

## Backup and restoration
No stored data touched. Existing disk remains attached and unchanged by this code. Restore prior deployment configuration after trial.

## Publication approval
Development PR only; founder controls manual deployment. No participant consent assumed.
