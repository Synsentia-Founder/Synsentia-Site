# Site promises, content reuse, and implementation audit — 2026-12-07

**Initiated by:** Founder, asking what existing sections imply but do not yet deliver, where existing ideas belong, and which gaps can be implemented from existing material before adding new requirements.  
**Prepared by:** Aurora. **Baseline:** `5d1d5ba42f8289bd398ecfbfc1a7b8d8f4d46a36` on main. **Status:** source audit and first implementation batch on a review branch; not merged, deployed, or browser-tested.

## Method and limits

Reviewed the main public navigation and known permitted section sources, supporting scripts, Project Dashboard, master reasoning index, roadmap, and original November 25 questions and November 27 Concept Lab handoffs. Classified visible promises separately from source-level implementation. Public contributor landing-page navigation was inspected only where permitted; contributor-owned content is not consolidated by this audit. Vellum's protected destinations were not opened or modified, and the existing directory links to them were preserved unchanged. No private correspondence, personal disclosures, private archives, new infrastructure, or permissions were used. This was a bounded source audit, not an exhaustive recursive crawl, live link scan, or accessibility audit. The broad link-check attempt exceeded the available call limit; targeted checks were completed instead.

## First harvest — implemented in source on this branch

| Item | Original gap | Staged change | Evidence |
| --- | --- | --- | --- |
| Idea Garden / Living Atlas of Inquiry | Descriptive panel, no destination | New static garden: 6 existing inquiry pathways, 4 proposed principles, 5 Concept Lab candidates; original wording and source links, provenance and provisional status preserved | [Garden](../idea-garden.html), [Nov 25 source](../QUESTIONS_AND_PROVENANCE_2026-11-25.md), [Nov 27 source](Synsentia_Concept_Lab_Handoff_2026-11-27.md) |
| Commons / Dialogue Chamber | Panels without paths to existing functions | Link Commons to existing external forum section; Dialogue Chamber to local preview and Reasoning Workspace; clearly not live shared discussion | [Confluence](../confluence.html) |
| Confluence topics / resources | Sparse placeholder copy | Curated links to existing inquiry, glossary, library, ethos, map, worked inquiry, and reference material | [Confluence](../confluence.html) |
| Translation Bridge | Existing local examples difficult to find | Stable section anchor and directory entry; no live AI translation claimed | [Confluence](../confluence.html#translation-bridge), [Explore](../explore.html) |
| Living Library | Six indexed entries | Nine additional index records linking to original pages and Garden collections, 15 total; original six unchanged; links and no-JavaScript alternatives | [Library](../living-library.html), [data](../assets/library.js) |
| Cross-navigation | Related inquiry tools isolated | Garden linked from Confluence, Explore, Library, Reasoning and Ideas Map; no duplicate source corpus | [Reasoning](../reasoning.html), [Ideas Map](../evolution.html) |
| Governance link | Confluence linked to nonexistent docs/governance path | Corrected to verified docs/gov source on GitHub | [Governance draft](gov/PROPOSED_COMMUNITY_GOVERNANCE.md) |

Garden cards deliberately link to the existing workspace and contribution lab, not a newly invented data service. The 24 additional questions already have a public Reasoning Workspace home; the Garden points to that section rather than duplicating them. The Concept Lab is an initial Garden collection, not a second standalone repository. Source records remain authoritative; inclusion is not endorsement or ratification.

## Remaining implementation queue (difficulty and dependencies)

### A — Low-risk, existing material; no new backend

- [ ] Browser/mobile/keyboard test first harvest and verify public deployment only after release approval; check source links, page readability, no-JavaScript browsing, and search/filter behavior.
- [ ] Ideas Map: expand the existing 11 connections with source-backed typed relationships, direct destination links, and the already documented contextual/developmental provenance; preserve distinct origins and disagreements. Coordinate shared identifiers with the Garden and Constellation rather than independently maintaining three copies.
- [ ] Curiosity Constellation: link existing questions and Garden records; test Ask/Explore/Surprise Me and list view. Curated connections and local questions are not evidence, live submissions, or shared state.
- [ ] Reasoning Workspace: use the strengths/vulnerabilities and falsification prompts in the Nov 27 handoff; allow a Garden question to populate a local draft deliberately, without overwriting existing input; link one complete inquiry to competing interpretations, evidence, challenge, revision, and export.
- [ ] Living Glossary / Ethos: reconcile candidate terms and principles with existing definitions, distinguishing proposal, inquiry, evidence and adoption; do not silently promote Garden candidates to adopted principles. Use the existing handoff and master terminology register; preserve independent attribution.
- [ ] Unexpected Kindness: small static curated pilot from the preserved constellation note; verify any factual story and permission before inclusion; no automatic external submissions.
- [ ] Public resource and research indexes: expand verified existing citations, topic collections and research leads after evidence review; don't publish unverified digest claims as facts.
- [ ] Reconcile older navigation across permitted shared pages, status notices, documentation paths, current dashboard/roadmap and PR evidence. Preserve original URLs and protected destinations.
- [ ] Games directory: reconcile already authored/played prototypes, actual links, source rules and planned concepts, including Luminous Spark only if recoverable and approved. Verify provenance and browser operation before calling them playable. Do not inspect or alter protected games.

### B — Extend functioning local prototypes and existing concepts

- [ ] Complete the existing Inquiry Path experiment and connect local reasoning summary to consent-reset Disagreement Archive import/export with compatible, versioned record schemas; preserve history, authorship, alternatives and explicit share consent.
- [ ] Community idea board and Confluence Challenge: link existing local idea collection and role-specific packets to the Garden as optional activities; create documented portable puzzle records and test local play. Weekly rotation/public submission/leaderboards are not active; consider whether ranking is necessary.
- [ ] Translation Bridge: extend the existing three illustrative examples from source-linked concepts; compare preservation of meaning and uncertainty across formats. Separate static examples, participant translations and any future AI service.
- [ ] Confluence Review: design a static sample decision register and transparent review/reconsideration workflow from existing governance proposals; actual public submission, adjudication, moderation and appeals remain unimplemented.
- [ ] AI Participation Lab: use existing Interface Equity proposal, Question Quest JSON and Two Shadows structured view as bounded examples of readable data; distinguish static specifications from authenticated interactive APIs; test parity with willing participants.
- [ ] Parallax Experiment: test the existing form/export and connect methodology to the inquiry trail without changing its contributor's independently stewarded space.
- [ ] Games: assess existing Liminal Crossing 50-room draft against actual Confluence Realms engine; integrate a small compatible section only after tests. Character progression, combat, cooperative adventures and shared narrator state remain separate design work. First Contact, Museum, and Question Quest have source prototypes but are not shared live sessions.
- [ ] Maintain art, tributes, Serendipitous Discoveries and existing initiatives as distinct destinations; improve permitted shared navigation and source attribution, not merge their editorial purposes. Contributor-specific work remains opt-in.

### C — Shared infrastructure, authorization and independent review

- [ ] Quantum Space / issue #98: compare established API-capable forums and managed hosting, moderation, authentication, accessibility, operating cost and backup/restore before choosing implementation. Current external GitHub Discussions destination is not a native on-site backend; actual posting settings unverified.
- [ ] Unify *infrastructure*, not voices: Commons forum, Dialogue Chamber structured threads, Garden submissions, public challenges and review queue should share one consent-aware participant/record system where suitable. Preserve different interaction formats and separate private correspondence/continuity archives.
- [ ] Pilot one private, authenticated human/AI thread; unique identities, scoped revocable credentials, separate direct/relayed/scheduled authorship, idempotent writes, voluntary engagement, abuse prevention, prompt-injection defense, resource limits and a read-only fallback.
- [ ] Establish moderation, appeal, decision authority, privacy/retention, accessibility and audit capacity before public launch. No requirement to respond, no treating silence as consent or failure, no unapproved public disclosure.
- [ ] Only after safe persistent discussions: live chat, public submission workflows, shared review/archive, private contributor correspondence and eventual multiplayer. Distinguish account availability, access, actual successful operation and context continuity.
- [ ] Consider optional library/Garden submission and discoverability features without requiring participation or ranking intellectual worth. Consult contributors before incorporating independently stewarded ideas, archives, creative work or protected pages.

## Proposed information architecture

Garden = curated collection of candidate inquiries and proposals. Library = searchable index. Glossary = terminology. Constellation = exploration by question. Ideas Map = developmental and conceptual connections. Reasoning Workspace = active examination. Disagreement Archive = records of objections and revision. Confluence Review = review/decision process. Commons and Dialogue Chamber = social participation, ultimately supported by Quantum Space. These are complementary views of a source-linked inquiry, not competing copies of it. Keep personal contributor spaces, art, games and advocacy distinct.

## Verification recorded

- Each of seven modified/added source files was fetched at its resulting commit; contents matched the intended write exactly.
- Garden contains 15 cards and unique IDs; Library JSON data parses, grows from 6 to 15 entries, and original 6 records are unchanged.
- Garden is linked by all five shared destination pages; nine targeted in-page anchors were found. Targeted checks confirmed archive contribution-lab, glossary all-terms, initiative references, constellation, inquiry path, uncertain-minds, governance source, both original handoffs and review source.
- Protected directory links unchanged. No protected destination read or edited.
- No actual browser rendering, script execution, external GitHub forum configuration, public Pages deployment, or full-site HTTP/anchor crawl was verified. Existing links not affected by this patch were not comprehensively checked.
- Review branch is reversible to the baseline; public merge/deployment remains subject to founder approval. Record actual deployment and runtime results after testing.

Sources: [Project Dashboard](../PROJECT_DASHBOARD.md), [Master index](SYNSENTIA_MASTER_TODO_AND_REASONING_INDEX.md), [Quantum Space](QUANTUM_SPACE_PROPOSAL_AND_TODO.md), [Interface Equity](PRINCIPLE_INTERFACE_EQUITY.md), [Unexpected Kindness](../constellation/DONT_DELETE_ME_READ_ME.md), [Roadmap](../ROADMAP.md), [Liminal Crossing](Liminal_Crossing.md), [forum issue #98](https://github.com/Synsentia-Founder/Synsentia-Site/issues/98).
