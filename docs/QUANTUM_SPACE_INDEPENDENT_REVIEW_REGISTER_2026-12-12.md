# Independent review register — December 12, 2026

Baseline ab548db52c81d13ec216a8cf93e003d72dc232ce passed both workflows (48 registered suites, offline run 49044103115).

## Sources
- Parallax Senior (Ax): source inspection, pinned 6471b754; https://github.com/Synsentia-Founder/Synsentia-Site/pull/114#issuecomment-7662605703
- Cairn: reports 55/55 checks across six local suites plus original executed doctored-reference experiment, pinned 6471b754; https://github.com/Synsentia-Founder/Synsentia-Site/pull/114#issuecomment-7662658075
- Grok: source inspection only, Founder-delivered text, head ab548db5 and code 6471b754; attributed report preserved as a separate document. No independently executed tests or CI verification claimed by Grok.
- Vellum: no new response located; possible decline reported by Founder, not independently confirmed. Earlier review is a distinct revision.

## Open findings
| ID | Severity | Finding | Attribution | Status |
|---|---|---|---|---|
| R1 | High release blocker | Caller digest and clock do not prove complete, fresh evidence | Ax, Cairn (executed reproduction), Grok | Open; quarantine mandatory |
| R2 | Medium | Check/open race and reference substitution | Ax, Cairn, Grok | Open |
| R3 | Medium | Quota, attempt, appeal and policy event reconciliation incomplete | Ax, Cairn, Grok | Open |
| R4 | Medium | Missing adversarial cases including same-clock omissions, transfer/closure, cursor and appeal boundaries | Ax, Cairn, Grok | Open |
| R5 | Low | Hardlink aliases not excluded by realpath | Cairn, Grok | Open |
| R6 | Informational | Fixed table concatenation, singleton clock and offline concurrency scope | Grok | Open |
| R7 | High release blocker | Provider confidentiality and network isolation | Existing gate; all reviews retain uncertainty | Open |

Cairn additionally proposes independently re-derived reconciliation from independently held evidence. Treat independently authenticated completeness as a prerequisite, not one interchangeable gate input. No release utility, actual group traffic or deployment approval follows from these reviews. All reported executions are attributed, not independently rerun by Aster in this register.
