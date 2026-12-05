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
