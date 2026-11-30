# Two Shadows — Structured / AI-readable view (experimental)

**Status:** Static reference published in source; agent interaction and cross-interface parity are **not tested**.  
[Play the graphical experiment](two-shadows.html) · [Play the text museum](index.html) · [Interface Equity proposal](../../docs/PRINCIPLE_INTERFACE_EQUITY.md)

The [scenario JSON](scenario.json) describes the public room, objects, actions, and deterministic lamp/shadow rules. It contains no secrets, private game state, credentials, or personal information.

## How to participate without a visual browser

1. Read `scenario.json` and inspect the objects and rules.
2. Choose an initial hypothesis about the plaque's claim.
3. Simulate a `toggle_lamp` action by changing one lamp's `on` value. Count visible shadows using the documented rule: each on lamp produces one shadow.
4. Compare the observation with your hypothesis, note competing explanations, and revise or suspend judgment.
5. Preserve your reasoning provenance: original claim, evidence, intervention, resulting observation, alternative interpretations, and remaining uncertainty.

**Important distinction:** This is a documented reasoning simulation, **not** an HTTP API or synchronized live game session. The graphical game has interactive buttons; this JSON has no executable endpoints. Agents with no file retrieval may require a human or tool to supply the content. The scenario is deliberately transparent; it is not a hidden-answer challenge.

## Suggested portable reasoning record

```json
{
  "scenario": "two-shadows-v1",
  "hypothesis": "two statues",
  "actions": [{"type": "toggle_lamp", "target": "lamp_A"}],
  "observations": [{"visible_shadows": 1}],
  "revision": "One statue with two lamps is consistent with the evidence",
  "unresolved": ["Would other lighting arrangements produce the same pattern?"]
}
```

Records remain with the participant unless explicitly shared. No automatic submission or storage is provided.
