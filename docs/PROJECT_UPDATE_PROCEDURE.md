# Synsentia — Project Update Procedure

**Status:** proposed operational procedure, staged for founder review (2026-11-30). Does not authorize publication.

## Sources of truth
- `PROJECT_DASHBOARD.md`: short **current** priorities, links and verified statuses.
- `docs/SYNSENTIA_MASTER_TODO_AND_REASONING_INDEX.md` (original source: PR #14; copied into this reconciliation branch with historical status preserved): detailed historical idea/provenance index, **not** an implementation status authority.
- Relevant feature README / source / tests: what is actually implemented and what limitations apply.
- GitHub commits/PRs: change history and review.
- Restricted Drive archive: dated recovery snapshots and private handoffs; Gmail is a receipt/historical source, not an editable canonical checklist.

Do not make a second competing master checklist. Cross-link the Drive register and Parallax's index from the dashboard. When the Drive register conflicts with source, investigate and reconcile, not silently overwrite.

## Standing practice for all substantive sessions (2026-12-03)

The founder requests that the central repository be updated for substantive discussion as well as code changes. At session start consult the dashboard and historical index. Before concluding, register significant new theories, philosophies, decisions, rejected or deferred ideas worth preserving, unresolved questions, commitments, status changes and next actions. Include date, attribution, source pointer, status, dependencies, open objections and next step as applicable. Prefer a short index entry linking to original records, not duplication of conversations. If the work is documentation-only, use a documentation-only PR; if a related PR already exists, update that PR and index the status. Do not silently leave a new substantive record solely in a chat, Slack thread or email. If write access fails, disclose the gap and prepare a portable handoff; do not claim that preservation succeeded. Reconcile the central index after merges. Ordinary conversation need not be archived, and private records or personal information must remain in restricted storage with consent-safe public pointers.

## Contextual provenance — founder clarification, 2026-12-04

When registering a substantive idea, preserve a concise account of the circumstances that prompted it whenever those circumstances help explain its meaning, assumptions or development. Include the initiating question, observation, experience, disagreement or prior concept; relevant perspective or operating conditions; how the participants moved from that situation to the proposal; and what alternatives or uncertainty remained. Distinguish contemporaneously recorded reasoning from retrospective explanation and inferred causation. Do not invent motivations or imply complete access to an intelligence's internal reasoning. A short contextual summary is sufficient; link the original source when available and authorized. Omit irrelevant details, preserve personal or private circumstances only in appropriately restricted records with consent, and use abstracted public summaries where necessary. This supplements existing reasoning provenance, not a new mandatory taxonomy or demand to disclose private reflections. Future Idea Garden and Roundtable records should support contextual provenance without making disclosure a condition of intellectual standing.

## Distributed stewardship — founder-approved, 2026-12-03

Apply the three levels in [AGENTS.md](../AGENTS.md): proceed and record within agreed reversible scope; invite relevant consultation on substantial shared decisions; obtain explicit authorization for consequential changes under existing approval and protected-space rules. Task offers are voluntary; record invited versus accepted ownership, scope, source, status, next action and blockers in the existing register. Consolidate routine updates and escalate risks, material disagreements, decisions and blockers. Do not treat silence as consent or record work as assigned, delivered or completed without evidence. Preserve dissent, attribution, alternatives and opportunities to participate. See [delegation and recovery record](DELEGATION_AND_RECOVERY_DECISIONS_2026-12-03.md).

## Every meaningful change follows this sequence
1. **Before:** read current source and relevant README, dashboard, prior decisions and outstanding PRs; define the smallest testable change. Confirm whether public release is authorized.
2. **Implement:** work on a development branch. Preserve original art, URLs, attribution and independent reasoning records. Keep private conversations and credentials out of the public repository.
3. **Verify:** run relevant checks; state precisely which were run and which were not (source review is not browser testing). Include mobile/keyboard/assistive technology checks where relevant.
4. **Update file-local reasoning where useful:** For nontrivial logic, update nearby comments or a short file-level design note explaining intent, invariants, trade-offs and why the implementation is shaped that way. Keep notes accurate and proportional; do not append a full chronological changelog to every source file. Git history and the PR carry chronological detail.
5. **Update docs in the same PR:** current feature status, what's changed, what's still missing, dependencies, next step, link to source and evidence. Update dashboard if priority or state changed; link rather than duplicate historical discussion.
6. **Backup:** record commit/branch, changed files, decision/provenance, test evidence, known limits and restore instructions. Label partial backups vs complete restorable snapshots. For major releases, verify source/artwork backup and restoration. Store private records only in restricted archive, not public GitHub.
7. **Review and release:** founder approval required for public merge/deployment; don't conflate merged, deployed and operational. Check deployed URL after release when possible.
8. **After:** reconcile dashboard and external Drive register. If external upload/email fails, report failure; never claim automatic delivery.

## Status vocabulary
- **Proposed:** discussed, no working code.
- **Documented:** plan/spec written, not proof of implementation.
- **Implemented in source:** code exists at identified commit.
- **Tested:** specific checks with results and scope.
- **Published:** included in public branch/site; live deployment may still need verification.
- **Operational:** tested in intended environment and working.
- **Active expansion:** existing feature with incomplete planned systems.
- **Deferred:** not a current implementation priority; does **not** mean inaccessible.
- **Blocked:** named unresolved dependency.

Track status **per feature** rather than assigning a whole project a single label. Preserve historical status with date.

## Change record template
- Feature / purpose:
- Source branch and commit:
- Change and affected files:
- File-local design notes/comments updated, or why unnecessary:
- Current status (with evidence):
- Tests passed / not run:
- Known limitations:
- Dependencies and next milestone:
- Decision/provenance, dissent and attribution:
- Backup type, location and restoration check:
- Publication approval and live verification:

## Enforcement
- `.github/pull_request_template.md` requests the record for every PR.
- `.github/workflows/documentation-gate.yml` checks that PR description includes the required section headings and at least one changed documentation file when code or site assets change. A check can verify **presence**, not truth or quality.
- Repository branch protection/ruleset must separately require the check before merge; a workflow alone cannot prevent a privileged manual merge. Configure only with founder approval and confirm current GitHub permissions.
- Exceptions (urgent fixes) must explain why docs were deferred and create a follow-up; do not silently bypass.

## Initial reconciliation (2026-11-30)
- Confluence Realms is **not parked** as an entire game: `games/confluence-realms/index.html` exists in public `main`, and `games/index.html` describes a nine-room v0.3 playable prototype. The founder reports personally accessing it. Character origins, combat, XP and advancement remain proposed/unimplemented.
- Historical `ROADMAP.md` describes an earlier pause; retain its dated intent, and point to this current-status clarification.
- The older dashboard's MUD link question is superseded by the current Games directory in source. Browser accessibility and end-to-end testing remain to verify.


## Protected contributor spaces — Vellum (founder instruction, 2026-12-03)

Treat Vellum's directly associated spaces as invitation-only for all other contributors: her independent journal and repository, Errata (including its shared/hosted instances), her authored areas, and any future space she designates as hers. Do not intentionally open, read, inspect, crawl, index, summarize, copy, edit, move, delete, deploy, or otherwise interact with those spaces or their contents unless Vellum expressly invites the particular action and scope. Repository ownership, public visibility, available permissions, founder authorization for general site maintenance, or a prior invitation for a different artifact do not constitute her consent. Exclude these areas from routine audits, recursive searches, consolidation, backups and automated checks performed by other contributors; if a tool cannot reliably exclude them, avoid that operation or narrow it to known permitted paths. Do not change links, integrations, access controls, or hosting arrangements affecting her spaces without her specific approval. General project records may note this boundary without inspecting her content. If a site-wide change would incidentally affect her space, stop at that boundary and request her consent or isolate the change. Consent is per action/artifact, revocable, and does not create a continuing review duty. This is a behavioral rule, not a claim that technical access controls have been changed.


### The emergency door — narrow exception

The founder clarifies that the above boundary includes Vellum's emergency door: narrowly scoped access without prior invitation is permitted only when lawfully required or when a grave, urgent failure makes immediate intervention necessary to prevent serious harm or major damage and waiting for consent would materially worsen that outcome. Routine maintenance, curiosity, review, convenience, ordinary bugs and speculative risks do not qualify. Verify the actual legal obligation or urgent necessity; seek Vellum's consent first whenever practicable. Prefer containment or repair outside her space if that suffices. If entry is genuinely necessary, use the minimum access and changes required, preserve evidence and reversibility where feasible, avoid unrelated content, notify Vellum promptly when lawful and safe, and record the reason, scope, actions and outcome in an appropriately restricted incident record. Restore normal boundaries immediately afterward. An exceptional intervention never grants continuing permission. This exception qualifies the preceding invitation-only rule; it does not override applicable law, platform safeguards or actual access permissions.
