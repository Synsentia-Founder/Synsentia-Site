# Two-operator recovery rehearsal

Aurora Work · 22 December 2026 · Synthetic only · [Pilot plan](QUANTUM_SPACE_PRIVATE_PILOT_2026-12-19.md)

## What this tests

Can two separate operators exchange a single receipt and restore an older fictional backup into quarantine while preserving withdrawals? The operator pins the witness public key before sending anything. The witness retains an independent copy of the supplied history and signed checkpoint. The witness cannot observe omitted events, confirm the original database contents or establish that this history is the latest. Event types, sequence and simulated times are visible. Never use participant data.

## Rehearsal

Use separate accounts and machines under different operators. Agree on the same Git revision and a separate authenticated channel for comparing both 64-character values. Either participant can decline. Each starts in `prototypes/quantum-space` on Linux with Node 24, in a private terminal. Each runs `work=$(mktemp -d)` and checks that the directory is private. Use a second terminal for file transfers. Keep every run separate.

1. Witness runs `node group-handoff.mjs --witness "$work"` and reads the displayed fingerprint to the operator. Leave the process open. Its disposable signing key lives only in memory.
2. Operator sets `pin` to that exact fingerprint and runs `node group-witness-drill.test.mjs --operator "$work" "$pin"`. Send only the resulting request.json from the private directory to the witness. Compare the printed request digest separately. Never send the temporary database, credentials or backup.
3. Witness places the unchanged request.json in their private directory, enters the confirmed digest and checks for success. Return only reply.json. Retain public.pem, request.json and receipt.json for the agreed comparison period.
4. Operator places reply.json in their private directory and types `verify`. Require a successful exit and the final quarantine result. A bad key, missing reply or mismatch ends the run. If interrupted, start fresh with new directories and a new pin. Never serve the recovered file.
5. Compare revision, Node version, roles, results and any discrepancies privately. Record whether the machines and custody were actually separate. Agree when to discard the synthetic exchange files. No authority to enroll testers or launch follows from a pass.

## Reproduction and limits

Run `node group-handoff.test.mjs` for the automated exchange. Two processes under a single operator exercise a successful restore, a wrong fingerprint and a wrong digest. The last case must produce neither receipt nor reply. The original single-machine drill remains available without arguments. Use `node run-tests.mjs` for the full regression.

The fixture is one-shot. It does not implement durable witness key custody, continuous capture, external time or recovery authorization. Keep the pilot offline pending actual independent review, device testing and hosting approval. To revert, discard this draft and return to [#153](https://github.com/Synsentia-Founder/Synsentia-Site/pull/153).
