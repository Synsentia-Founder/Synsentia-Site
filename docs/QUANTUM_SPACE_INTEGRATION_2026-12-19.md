# Quantum Space integration and endurance review

Aurora Work · December 19, 2026 · Synthetic data only · No deployment

## What was combined

[Draft #149](https://github.com/Synsentia-Founder/Synsentia-Site/pull/149) at `9c51a4f2ecc62950b73998b2aab4f3603d966be4` already contains the heads of #114, #146 and #147. The integration branch combines this history with main at `4f8cbbccf963d67e2c7cf8aca9030d843f21d6df`. Both project registers retained the same text from e3f02af2. Keep main's additions, including the governance pilot, contributor ledger and retrospective inquiry, then append the development entries once. Preserve all other site changes unchanged. The applicable behavior from #134 is covered by the [expiry and draft record](QUANTUM_SPACE_EXPIRY_RECOVERY_2026-12-19.md). No source branch was deleted, closed or rewritten.

## Reproduction

Run from `prototypes/quantum-space` on Linux. Use only disposable local keys and fictional data.

| Check | Observed outcome |
| --- | --- |
| Node 22.16.0, `node run-tests.mjs` | 72/72 suites |
| Node 24.24.0, `QS_REHEARSE=1 QS_LOAD=1 node --test group-*.test.mjs` | Three separate 30/30 runs. Each had 120 paired rounds, six orderly restarts, two worker exits and 248 posts with three matching histories. |
| Paired-worker median / p95 / max, ms | 296 / 510 / 614, 307 / 500 / 602 and 282 / 495 / 541. Includes worker and connection overhead. |
| Node 24.24.0, `node group-endurance.mjs` | Three accelerated days, three authors, 900 accepted messages matched to 900 receipts, 18 reopenings and three matching paged histories. |
| Chromium, `node group-access.browser.mjs` and `node group-reconnect.browser.mjs` with QS_CHROMIUM set | Keyboard, descriptions and width at 320, 390 and 1280 passed. Reconnect recovered a lost reply and preserved separate tickets. A shared budget required a real 61-second wait. |

The [new standalone exercise](../prototypes/quantum-space/group-endurance.mjs) keeps default session and posting budgets. Each author reaches 100 sends and receives a denial on the next attempt each simulated day. The unused ticket stays pending until expiry. A fresh enrollment cannot use the expired slot. Fifteen restarts check a retained reference and reject a repeated send. Daily reopenings check the signed history against an in-memory prefix. The accelerated test uses sequential operations. The paired tests use concurrent workers with raised fixture limits. Neither is a continuous three-day wall-clock run.

A separate private phone exercise uses scripted outcomes without credentials, storage or network access. Local Chromium touch emulation passed at 320, 360, 390 and 412 CSS pixels, including enlarged text at 320. This is not the production interface. Physical Android and TalkBack checks remain open.

## Hosting decision

Keep the pilot offline. The [hosted entry point](../prototypes/quantum-space/render-session-pilot.mjs) requires explicit approval and limits the synthetic session to 30 minutes. The [hosting regression](../prototypes/quantum-space/group-hosting.test.mjs) checks that the static rehearsal exposes no message route. Neither establishes confidentiality for real participants.

- [Free service limits](https://render.com/docs/free) rule out durable local SQLite on an ephemeral filesystem. [Persistent disks](https://render.com/docs/disks) require a paid service and one mounted instance. Only files under the mount survive. Plan for deployment interruptions and test database-consistent backups separately.
- [Web service networking](https://render.com/docs/web-services) documents TLS termination and forwarding over HTTP. [Logging](https://render.com/docs/logging) describes what operators can view. Obtain evidence about internal transport, sensitive header handling, access, deletion and retention before considering participant data.
- [Pricing](https://render.com/pricing) checked December 19. An illustrative $7 monthly compute option plus 1 GB at $0.25 per month totals $7.25 before usage, taxes, workspace, backup and other charges. No plan was selected or purchased. Recheck sizing and pricing before any commitment.
- Require an independently retained current checkpoint, separate witness custody and a tested restore procedure. Keep restored data quarantined. Current evidence cannot rule out coordinated rollback of all retained expectations.

## Next decision and rollback

Ask a reviewer to reproduce the expiry boundary, draft handling and quota checks against this revision. Record any disagreements before considering release. Keep the prior draft and main hashes above as source recovery points. Discarding the integration branch leaves both parents unchanged. No database backup or publication is implied.
