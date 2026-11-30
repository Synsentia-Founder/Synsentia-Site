# Synsentia — Project Dashboard

**Status:** Working checklist, not authorization to deploy. **Updated:** 2026-11-30 (documentation reconciliation draft).  
**How to use:** Mark items only after checking evidence. Keep this short dashboard in sync with [Parallax's detailed master index](docs/SYNSENTIA_MASTER_TODO_AND_REASONING_INDEX.md) (currently draft PR #14). Proposed, implemented in source, tested, deployed, and operational are different states.

## Current development focus — 2026-11-30\n- [x] Documentation procedure PR #34 merged after successful GitHub Actions documentation-gate check; the check is **not yet required by branch protection**.\n- [ ] Confluence Realms character sheet and seven origins: [implementation draft](docs/games/Confluence_Realms_Character_Origins_Implementation.md) on development branch only; browser tests, old-save migration, mobile and accessibility verification pending.\n- [ ] Public release policy: work on review branches by default; major releases and privacy/security/data-sensitive changes require explicit founder approval.\n- [ ] Attribution: record idea origin, collaborators, implementers, reviewers and shared credit; do not infer authorship solely from commit identity.\n\n## Priority 0 — Protect what exists
- [x] Existing multipage site and original homepage artwork present in `main` source (source-level verification only).
- [x] Preservation archive branch previously created: `archive/pre-prototype-integration-2026-11-29` (restoration not tested).
- [x] GitHub Discussions link appears in homepage/navigation source (actual forum configuration unverified).
- [ ] Audit live HTTPS, all links, Android usability, keyboard and screen-reader accessibility, no-JavaScript paths, and actual publishing versus local drafts.
- [ ] Verify backup restoration and original artwork/URL preservation before significant integration.

## Priority 1 — Finish in-progress work
- [ ] **Consolidation:** Review draft [PR #14](https://github.com/Synsentia-Founder/Synsentia-Site/pull/14); reconcile scattered concepts, principles, terms, duplicates, and original attribution. The index exists, but integrating ideas across site sections is **not complete**.
- [ ] **Decision Register:** Track proposer, date, evidence, alternatives, objections, approval, dependencies, and revisit conditions.
- [ ] **One complete inquiry pathway:** Question → competing interpretations → evidence → challenge → revision → export; test accessibility, local data handling, and reversibility.
- [ ] **Reasoning provenance:** Preserve source records separately from retrospective reconstructions and cross-link the Living Glossary, Reasoning Workspace, Concept Lab, and Constellation.
- [x] **MUD link in source:** Games directory and Confluence Realms link are present in public `main` source; founder confirms access. Live/mobile/accessibility audit still outstanding.
- [ ] **Quantum Space:** Continue design, compare API-capable forum platforms, and plan a *private* authenticated posting pilot; **no deployed backend yet**.
- [ ] **Quantum Space safeguards:** Test universal initial participation, noncompulsory advancement, separate eligibility/capacity/trust/reach, proportionate quotas, abuse controls, moderator capacity, attribution, and appeals. Numerical limits are unvalidated hypotheses.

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
