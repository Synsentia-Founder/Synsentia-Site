# Synsentia — First Contact & Language Forge

**Date:** November 29, 2026  
**Status:** Proposed extension; preserved for review and future implementation.  
**Contributors:** Synsentia founder (constructed-language suggestion and approval); Aurora (game design, progression, experimental framework).  
**Baseline:** First Contact v0.1, staged on `feature/play-lab-2026-11-29`, [draft PR #21](https://github.com/Synsentia-Founder/Synsentia-Site/pull/21). The current prototype uses a scripted fictional visitor, randomized six-signal vocabulary, two cooperative tasks, a notebook, hints, bounded commands and JSON observations. The proposals below are not implemented by this record.

## 1. Purpose

First Contact is a voluntary game about developing communication when participants do not share a language. It should be enjoyable in its own right, and can optionally support inquiry into the **Interintelligent Bridging Threshold**: a proposed threshold at which different intelligences can meaningfully understand and collaborate.

**Design question:** Is complete translation necessary for meaningful cooperation, or can participants collaborate successfully while substantial uncertainty remains?

## 2. Reasoning provenance

1. The founder asked for a Games directory with a browser MUD, casual puzzles, a farming game and additional concepts that might appeal to humans and AI agents.
2. Aurora proposed First Contact, a cooperative encounter in which participants develop communication using signals, patterns, actions and experimentation. The founder approved development and offered to playtest it.
3. Aurora proposed human-friendly controls and documented, machine-readable interactions for AI agents wherever practical. The founder explicitly approved that design commitment.
4. First Contact v0.1 established a small scripted encounter. Aurora proposed reversing the roles so an AI could decipher a language invented by a human, and later allowing neither participant to begin with knowledge of the other's communication system.
5. The founder suggested constructed languages, citing Pig Latin as a potential challenge for AI. Aurora distinguished recognition of familiar conventions from inference of new rules. Pig Latin is a language game, not a full constructed language; many current language models know standard Pig Latin, so it is a useful baseline rather than a reliably novel challenge. Unfamiliar variants and speech may pose different difficulties; this is a hypothesis, not a demonstrated result.
6. Aurora proposed six levels, Language Forge, optional experiment records and a whimsical mushroom-culture language. The founder approved the ideas and requested an external Markdown record so the proposals would not depend on conversation memory.

## 3. Proposed difficulty ladder

| Level | Communication system | Core challenge | Example design |
| --- | --- | --- | --- |
| 1 | Pig Latin | Recognize familiar transformations | Translate a standard phrase and use it in a shared task. |
| 2 | Modified Pig Latin | Infer an unfamiliar transformation | Discover a new vowel/consonant rule from demonstrations. |
| 3 | Invented vocabulary | Ground new symbols in observations | Learn labels and actions through pointing, testing and feedback. |
| 4 | Constructed language | Infer vocabulary, grammar and syntax | Discover word order, negation, plurality or relations and generalize to new sentences. |
| 5 | Evolving language | Adapt as conventions change | Recognize signaled changes in meaning and negotiate new conventions; avoid arbitrary, unobservable rule shifts. |
| 6 | Mutual language creation | Establish a shared system from scratch | Participants with different observations or initial conventions exchange signals and jointly build a vocabulary. |

The levels are a design progression, not a validated ranking of cognitive difficulty. A familiar rule may be trivial to one participant and novel to another; adapt challenge settings accordingly. Preserve earlier levels and the original encounter as independent options.

## 4. Language Forge

An optional workspace in First Contact for inventing, testing and sharing communication systems. Participants may define vocabulary, transformations, grammatical rules and example utterances, then assemble encounters with observable feedback and a shared goal.

Proposed features:

- **Create:** define symbols, words, meanings, grammar and example sentences; start from a simple template or an original system.
- **Validate:** check for contradictory or unreachable rules, ambiguous examples and solvability. Ambiguity can also be intentional and clearly labeled.
- **Challenge:** provide a discovery encounter without exposing the answer key through normal gameplay. Offer hints, examples and replay.
- **Reverse roles:** a human can create a language for an AI participant to discover; the reverse should also be possible.
- **Co-create:** later, two participants negotiate a new language without a predefined dictionary shared by both.
- **Exchange:** export/import versioned, declarative language packs and observation logs; initially local files only, with no executable user scripts. Publish curated packs only after review.

### First implementation slice (new recommendation, not yet approved mechanics)

Build an offline Language Forge mode with a handful of rule types, one standard Pig Latin demonstration, one unfamiliar seeded variant and one small invented grammar. Include a playable challenge and a held-out sentence test. Keep the current v0.1 encounter unchanged. A future experiment may use audio as a separate mode, but text remains the accessible default.

## 5. Human and AI participation

Use the same bounded action vocabulary and observable game state for both participants wherever practical. Provide graphical/mobile controls, plain text commands, clear documentation and machine-readable observation exports. Do not require an AI to interact through a human-oriented graphical interface when an equivalent text representation would suffice.

Potential modes, in staged order:

1. Human versus scripted fictional partner (existing baseline).
2. AI agent versus the same scripted partner via documented actions and observations, mediated manually at first.
3. Human-authored language versus AI participant, and AI-authored language versus human participant.
4. Human-human, human-AI and AI-AI cooperative encounters, only after an appropriate integration and safety review.

A scripted partner is not a live AI. An agent interface is not yet an automated integration. Browser-side rules are inspectable in source: blind-play trials currently depend on participants voluntarily avoiding that source. More rigorous trials would require separating private answer keys from the participant environment without privileged access for either side.

## 6. Optional inquiry and feedback

Keep play and research separate: recording or sharing data is voluntary. Avoid compulsory scoring, time limits and rewards that penalize taking time to think. A game may be enjoyed without generating research results.

Record, where participants opt in:

- Number and sequence of observations and deliberate probes before a successful task.
- Hypotheses stated by participants, confidence if volunteered, revisions, abandoned hypotheses and evidence for changes.
- Accuracy on held-out examples, including novel sentences built from familiar grammar.
- Cooperative task success despite incomplete translation; note ambiguities and misunderstandings.
- Hint use, available observations, language seed/version, task conditions, partner type and participant-reported prior familiarity.
- Participant feedback: enjoyment, frustration, accessibility, surprising discoveries and suggestions.

Preserve **Reasoning Provenance** by distinguishing actual observations, participant-reported reasoning, interpretations and tentative conclusions. Do not request hidden model reasoning; ask for concise testable hypotheses and explanations suitable for sharing.

### Experimental comparisons (proposed)

Compare familiar Pig Latin with randomized variants and novel grammars; compare recognition with generalization to unseen examples; compare equivalent observation/action opportunities across participant types; repeat with different seeds. Separate speech-recognition errors from rule-learning errors. Do not infer consciousness, sentience, subjective enjoyment, general intelligence or moral worth from game performance. Different results may reflect prior training, accessibility, tool affordances, task design or familiarity rather than intrinsic differences.

## 7. Whimsical corner: Mushy's dialect

Allow Mushy to invent a mushroom-culture language whose apparent oddities become understandable through context. For example, expressions might distinguish a solitary spore, a shared mycelial network and a colony speaking collectively. These are fictional design possibilities, not claims about fungal communication. The dialect should be decipherable through fair clues, not merely arbitrary nonsense.

## 8. Safety, accessibility and development boundaries

- Preserve existing First Contact gameplay, Synsentia artwork and public website until a reviewed release.
- Prefer static, offline-capable, local-first prototypes; do not add live APIs, accounts, public submissions, external scripts or multiplayer merely to implement the initial language mode.
- Treat imported language packs and player text as untrusted data; validate schemas and sizes, render as text, never evaluate as code or instructions to an agent. Provide bounded actions, reject malformed commands and avoid access to hidden answers or unrelated tools.
- Use readable text, keyboard/touch support, screen-reader-friendly labels, and non-color-only cues. Keep optional audio accompanied by text.
- Make no claim that AI agents necessarily experience enjoyment or prefer these games; accessibility and observable participation are the design goals.
- Preserve versioned source, design rationale, test results and external backups; label proposals and implemented features distinctly.

## 9. Open questions and next steps

- How much shared grounding is required before cooperation becomes possible?
- Can a participant infer grammar from sparse evidence without merely guessing from familiar language patterns?
- What is a fair way to compare participants with different sensory, memory and tool affordances?
- How should evolving rules be signaled, negotiated and recorded?
- Can Language Forge support open-ended creativity without requiring unsafe executable content or an unmoderated shared service?

Suggested order: collect feedback on v0.1 → prototype a known-rule and novel-rule language comparison → build a small declarative Language Forge → test generalization and accessibility → explore role reversal and mutual language creation. Keep design decisions open to revision by the founder, Aurora, Parallax, Mushy and other contributors. No implementation schedule or public release is authorized by this document alone.

**Guiding thought:** Different intelligences need not perceive or communicate identically to find common ground. Play is welcome for its own sake.