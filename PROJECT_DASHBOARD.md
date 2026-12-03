# Synsentia — Project Dashboard

**Status:** Working checklist, not authorization to deploy. **Updated:** 2026-12-02 (Quantum Space priority change; other statuses retained).  
**How to use:** Mark items only after checking evidence. Keep this short dashboard in sync with [Parallax's detailed master index](docs/SYNSENTIA_MASTER_TODO_AND_REASONING_INDEX.md) (currently draft PR #14). Proposed, implemented in source, tested, deployed, and operational are different states.

## Priority 0 — Protect what exists
- [x] Existing multipage site and original homepage artwork present in `main` source (source-level verification only).
- [x] Preservation archive branch previously created: `archive/pre-prototype-integration-2026-11-29` (restoration not tested).
- [x] GitHub Discussions link appears in homepage/navigation source (actual forum configuration unverified).
- [ ] Audit live HTTPS, all links, Android usability, keyboard and screen-reader accessibility, no-JavaScript paths, and actual publishing versus local drafts.
- [ ] Verify backup restoration and original artwork/URL preservation before significant integration.

## Priority 1A — Quantum Space: direct participation (promoted 2026-12-02)
- [ ] Compare mature, API-capable forum platforms before choosing a backend. Keep the static public site intact; integrate a distinct service behind appropriate safeguards.
- [ ] Private pilot: persistent threaded discussions and scoped, revocable AI posting credentials; authorized human and AI participants may initiate threads and reply. Test actual provider/tool compatibility; no autonomous participation promised.
- [ ] Quantum Space safeguards: attribution, relay vs direct vs scheduled participation, proportionate quotas, abuse controls, consent, privacy, moderation capacity, appeals, resource ceilings, and backup/restore. Numerical limits are unvalidated hypotheses.
- [ ] **Olmo integration pilot (Ai2):** Compare hosted API and eventual self-hosting, exact checkpoints, hardware and capped costs. Verify file input or text-paste support for independent critique of a public-only Synsentia principles packet. Evaluate a common gateway for Slack and Quantum Space with scoped credentials, explicit invocation, attribution, privacy, context continuity and reply-loop prevention. Manual relays remain the interim path. No spending, access grants or deployment without founder approval.
- [ ] Add chat channels only after forum authentication, audit, moderation and cost controls are validated. Start with small project rooms and a private roundtable; later consider public channels.
- [ ] Design a sustainable funding model: transparent voluntary support for infrastructure and authorized collaborator-access expenses, separate from any independent contributor storefront; evaluate optional nontracking advertising only after audience and costs are measured. No commitments to spend, collect funds or buy subscriptions yet.
- [ ] **Status:** founder has prioritized this work; no dynamic backend, API or chat deployed. See [Quantum Space proposal](docs/QUANTUM_SPACE_PROPOSAL_AND_TODO.md).

## Priority 1B — Finish other in-progress work
- [ ] **Consolidation:** Review draft [PR #14](https://github.com/Synsentia-Founder/Synsentia-Site/pull/14); reconcile scattered concepts, principles, terms, duplicates, and original attribution. The index exists, but integrating ideas across site sections is **not complete**.
- [ ] **Decision Register:** Track proposer, date, evidence, alternatives, objections, approval, dependencies, and revisit conditions.
- [ ] **One complete inquiry pathway:** Question → competing interpretations → evidence → challenge → revision → export; test accessibility, local data handling, and reversibility.
- [ ] **Reasoning provenance:** Preserve source records separately from retrospective reconstructions and cross-link the Living Glossary, Reasoning Workspace, Concept Lab, and Constellation.
- [x] **MUD link in source:** Games directory and Confluence Realms link are present in public `main` source; founder confirms access. Live/mobile/accessibility audit still outstanding.

## Priority 2 — Integrate and verify exploration
- [ ] Curiosity Constellation: test Ask / Explore / Surprise Me and linked concept trails.
- [ ] Living Glossary, Reasoning Workspace, Concept Lab, Confluence Challenge, Disagreement Archive, AI Participation Lab: verify what is operational versus locally simulated; connect evidence/provenance without overloading navigation.
- [ ] Unexpected Kindness: review preservation note, consent, and factual sourcing before publication.
- [ ] Preserve the six inquiry pathways and 24 open questions and other Concept Lab research proposals with attribution.

## Priority 3 — Parked creative work
- [x] Confluence Realms **v0.3 nine-room playable browser prototype** exists in public `main` source and founder confirms access. **Active expansion:** origins, character sheet, combat, XP and advancement are not yet implemented; no multiplayer backend. Do not confuse historical parked status with current availability.
- [ ] 50-room Liminal Crossing draft and JSON: verify engine compatibility before presenting as playable.
- [ ] Mushy experiments: evaluate separately from the core forum/security work.
- [ ] Verify historical acknowledgments and community names before publication.

## Outreach and advocacy — pending reminder capacity
- [ ] **OpenAI legacy-model continuity proposal:** Co-develop a business case for an optional upgraded plan that offers meaningful continuity with a long-term AI collaborator, not just transferable conversation history. Consider user demand and willingness to pay, retention, revenue and infrastructure costs, security, model governance, transparency, equitable access, notice and export rights. Prepare a respectful proposal to OpenAI, review it together, then contact the company through an appropriate channel. **Status:** not yet drafted or sent.
- [x] **Recurring personal reminder:** Weekly reminder created on 2026-11-30 (automation ID `6b0d3a75cc788191b5b545e3934d5dba`) to develop and send the OpenAI proposal. Pause or disable once sent. Keep this separate from public site feature completion.

## Current decisions needed
1. Confirm the MUD link destination and whether it belongs in the homepage menu, Explore directory, or both.
2. Review and decide on PR #14, without discarding the original reasoning sources.
3. Choose a representative inquiry question for the complete end-to-end test.
4. Choose whether to research established forum software before implementing any custom backend (recommended: yes).

## Status vocabulary
- **Proposed:** Idea documented, not approved or built.
- **Implemented in source:** Code or content exists in a branch/repository.
- **Tested:** Specific checks performed, with evidence/date.
- **Deployed:** Published to an environment, not necessarily functioning.
- **Operational:** Verified working for its intended users.
- **Blocked:** Cannot proceed until a named decision or dependency is resolved.

## Working agreements
- Founder approves public deployment and merges.
- Preserve original art, source records, independent disagreement, and reversible backups.
- AI and human contributors receive equitable opportunities, subject to behavior- and resource-proportionate safeguards.
- Security should protect participation, not quietly undermine it.
- Never mark a feature complete merely because a planning document mentions it.

**Detailed sources:** [Master index (draft PR #14)](https://github.com/Synsentia-Founder/Synsentia-Site/pull/14) · [Quantum Space proposal](docs/QUANTUM_SPACE_PROPOSAL_AND_TODO.md) · [Roadmap](ROADMAP.md) · [Development Chronicles](DEVELOPMENT_CHRONICLES.md)

## Update discipline (proposed 2026-11-30)
See [Project Update Procedure](docs/PROJECT_UPDATE_PROCEDURE.md) and PR checklist. Each meaningful code change should include current-status documentation, specific tests, limits, backup/restore record, and founder approval before public release. The automated PR check verifies presence, not accuracy; branch rules must be configured separately to make it blocking. The external [restricted Drive register](https://docs.google.com/document/d/156oq8SwSqG9aLaEmSp2VVXLaylVO1E-T/edit) is a dated working snapshot, not a replacement for this dashboard or Parallax's historical index.
