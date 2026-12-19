# Render dashboard verification — December 11, 2026 Central

Founder supplied dashboard screenshots at approximately 22:15–22:23 Central. Observed: service synsentia-quantum-space, live revision ebbe9f7, manual deployments, development branch, Virginia US East, 0.5 CPU/512MB $7 compute, 1GB disk mounted /var/data, scaling unavailable with disk, snapshots dated Dec 10 and 11, auto-deploy off, PR previews off, edge cache None, no custom domains shown, Render subdomain enabled, /healthz, maintenance disabled, request logs unavailable and no recent application logs. No secrets exposed in deploy hook field. No configuration changes requested or made.

Both CI workflows passed at 2b24e867bec0a9a9704a8df6d941fb76249be99c (40 suites), runs 48929523251 and 48929523216.

Official documentation https://render.com/docs/logging describes public request logs for Pro workspaces and above; unavailable dashboard option is consistent with that restriction. Absence of logs is not evidence of provider-wide redaction. https://render.com/docs/private-network and https://render.com/docs/projects describe same-region private access; exact workspace isolation remains unverified. No claim that all paths traverse public TLS. No approval flag or participant secret may be supplied on this evidence alone.

Decision: do not purchase a plan upgrade merely for observability. Keep existing service unchanged and seek provider clarification on authorization/body logging and private network access. Consider disposable, explicitly nonsecret synthetic transport rehearsal as a separate step, not a real bearer custody test; no actual participant credentials until agreed boundary. Independent review of latest startup still pending. Do not infer live readiness from offline CI.

Remaining gates: confirm actual startup health check Host behavior and safe rollback, provider boundary, disposable external rehearsal, voluntary independent participant trial. Public launch separate.
