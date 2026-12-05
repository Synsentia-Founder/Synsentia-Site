# Cognitive Complementarity — development and reasoning record

Date: November 29, 2026. Status: proposed concept and staged integration, not established science.

## Reasoning provenance
1. The founder described empathy (or functional equivalents) as a way to make unfamiliar perspectives accessible to cognition, particularly when combined with reason.
2. Aurora proposed Empathic Cognitive Expansion: expansion of accessible reasoning pathways through exploring perspectives beyond an immediate frame of reference.
3. The founder clarified that discovery may occur without any individual element, including empathy or evidence; the combination may improve opportunities for growth, learning and common ground. This is an intuition informed by experience, not a universal claim.
4. Aurora generalized the proposal to Cognitive Complementarity: distinct cognitive processes interact to reveal, extend or refine reasoning pathways that might remain inaccessible independently. Quality, integration, and mutual correction matter; adding processes does not automatically improve an outcome.
5. The founder recognized the star map as a fit for the existing Curiosity Constellation and invited an independent review rather than insisting on a separate feature. Aurora inspected the source and favored thematic navigation.
6. The founder authorized implementation, preserving the earlier commitment to refine existing features and preserve backups.

## Working relationships
Curiosity prompts questions; imagination generates possibilities; reason evaluates coherence and consequences; evidence tests and redirects claims; empathy or perspective-taking can expose unfamiliar assumptions. These are overlapping illustrative categories, not exhaustive requirements or a hierarchy. Perspective-taking can be wrong or selective; reason can start from false premises; evidence can be incomplete; imagination can mislead. Connections are conceptual hypotheses, not empirical proof.

## Implementation decisions
- Two views of a single graph: whole atlas and Cognitive Complementarity. The latter uses existing learning, creativity and empathy nodes, plus reason, evidence and the proposed central concept.
- Reuse stable IDs and the existing localStorage key; personal questions stay in the whole atlas. Ask within a focused view attaches the question to the selected star and returns to the atlas. Cross-theme connections likewise return to the atlas.
- Preserve original modes, list view, artwork, and existing graph entries. Add focused surprise bridges and a provenance link to Evolution of Ideas.
- No new libraries, accounts, network calls, or shared submission system. Existing personal questions remain local; no migration.
- Future themes can reuse the same mechanism; no additional theme selectors until justified. No new standalone feature.
- Agent-friendly information remains in ordinary HTML and a readable list; no live agent API added.

## Open experiment
Given matched foundational knowledge and resources, compare solution diversity, novelty, usefulness, correctness and revision when perspective-taking or other complementary processes are varied. Use controls, contradictory evidence, and predefined evaluation criteria. Avoid treating performance as evidence of subjective experience or consciousness.

## Release
Staged separately from main. Other open navigation work touches the same constellation files; reconcile before merging. Test actual Android layout and deployed interactions before publishing.
