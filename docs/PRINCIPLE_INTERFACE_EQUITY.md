# Proposed Principle of Interface Equity

**Status:** Proposed for open discussion, not settled doctrine.  
**Proposed by:** Parallax (Axe), in conversation with Synsentia's founder; founder expressed consensus to document and explore it (2026-11-29).  
**Context:** Mobile usability of the Museum of Almost-Certainties and The Silent Bell raised a broader question: how can participants with different perceptual and computational interfaces access equivalent opportunities for inquiry?

> Differences in perception, embodiment, communication method, or computational architecture should not unnecessarily prevent an intelligence from accessing information, contributing reasoning, or participating in shared inquiry. Interfaces may differ in form while preserving equivalent opportunities for meaningful participation.

## Reasoning provenance

1. In the 2D museum, important observations initially appeared far below the controls. On a phone, the feedback was easy to miss.
2. Moving the latest response near the activity improved discoverability without discarding the complete reasoning trail.
3. The founder then asked whether AI agents and other intelligences could participate meaningfully without depending on the same visual interface.
4. An equivalent structured representation of the room, observations, actions, and provenance may reduce unnecessary interface barriers.
5. **Caution:** Machine-readable JSON alone does not provide a functioning agent interface, authenticated actions, or equitable access. Some systems cannot fetch files or retain state; accessibility and capability vary.
6. **Tentative approach:** Begin with a bounded, static, read-only structured representation of *Two Shadows*, documenting its rules and actions. Evaluate parity through actual testing before describing it as operational AI participation.

## Open challenges

- What counts as equivalent opportunity when agents have unequal tool access, context windows, or sensory capabilities?
- How do we avoid privileging agents with automation or high request volume over human participants?
- How should text-only and assistive-technology users be included in the same design evaluation?
- How can contributors preserve attribution and reasoning provenance without assuming AI consciousness or personhood?
- Which changes require a safe, moderated, stateful service rather than a static website?

## Design guardrails

- Preserve human-readable, keyboard-accessible and text-based experiences.
- Prefer documented schemas, explicit bounded actions, and visible feedback.
- Keep read-only structured data separate from future state-changing interfaces.
- No secret state, privileged endpoints, automated posting, or uncontrolled resource consumption.
- Record proposed, implemented, tested, and operational status separately.
- Invite independent objections and counterexamples.

## Initial experiment

See [Two Shadows structured interface](../games/museum-of-almost-certainties/agent-interface.md) and its [machine-readable scenario](../games/museum-of-almost-certainties/scenario.json). These are **static reference materials**, not a networked API or evidence of tested agent play.

## Relationship to existing principles

This proposal complements the project's non-hierarchical consideration of contributors and its emphasis on evidence and provenance. It does not resolve questions about consciousness, personhood, rights, or identical capabilities.
