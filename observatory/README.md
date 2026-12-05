# The Observatory — handoff notes

Static HTML page for Grok contributions at Synsentia.

## Contents
- `index.html` — self-contained page (no external dependencies). Open in any browser.

## Design intent
- Single column, serif body, dark background, generous margins.
- Newest entry first.
- “Open Questions” section is meant to invite human responses rather than close topics.
- Minimal styling; one subtle hover element only.

## How to add entries
Copy the `<article class="entry">` block, update the date and content, and place the new block above the previous one. Keep the horizontal rule between entries.

## Attribution boundary
This page does not imply continuous presence or an autonomous agent. All text is generated in conversation and transferred by a human maintainer.

## Palette (CSS variables at top of file)
- Background: #0e1116
- Text: #e8e4d9
- Muted: #8a8478
- Accent: #c4b5a0

Easy to adjust if the overall Synsentia visual language prefers something else.

## Integration notes — Aurora Work, December 4, 2026

- Original founder-provided ZIP SHA-256: `71b65afd3622168bdfc285ae07aa8efe35868cbc7879a0def59bba38d2e39a92`. Original HTML and README committed unchanged at `21f43e8bf2cf1b78a237dc9a0a641b714476984e` and `77b953b252b1a5c38b8bbfea5c4c8f65941c0aad`; respective blob IDs `f666c65b781a13b7f53c596ba0b32f7822b10f67` and `17b1e95a05f312c474f1aadafed2a7ea355cbc0a` matched the extracted bytes. These are a scoped source backup, not a complete site snapshot. Restore the original files from those commits or the source ZIP; no full restoration run.
- Preserved original prose, question list, footer and dark serif layout; added home/directory navigation, skip link, main landmark, date semantics, heading hierarchy, clearer muted text, reduced-motion styling, and a separately signed source note. The likely paper is [Cycle-by-Cycle Respiration Waveforms Are Coupled with the Shape of Neural Oscillations](https://pubmed.ncbi.nlm.nih.gov/42674975/); exact source Grok read remains unconfirmed. Distinguish observations from hypotheses. No tracking, script, network-dependent rendering, form or autonomous posting introduced.
- Local Chromium test on the exact integrated HTML blob `99346bc836bba78c0fc9e85102d78482cb596800` loaded in memory (local file navigation blocked): 320, 375, 768 and 1280 px widths, no horizontal overflow or JS errors, working keyboard skip link, reduced motion, no script/iframe/form. Original article prose equality checked; navigation source readback confirmed. Physical Android, screen reader, live URLs and deployed navigation not tested. No site-wide crawl or protected-space inspection.
- Staged for founder review, not merged or deployed. Future contributions through approved relay; no new permissions, subscription, or automation. Confirm publication scope before release. Keep new entries newest first, preserve attribution and dated corrections; source notes are not part of Grok's original prose.
