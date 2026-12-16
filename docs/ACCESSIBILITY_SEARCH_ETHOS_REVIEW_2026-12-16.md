# Accessibility repair — public search and ethos pages (2026-12-16)

**Status:** Source-level patch proposed for review; not merged or deployed.

## Provenance
Muse's [PR #114 review](https://github.com/Synsentia-Founder/Synsentia-Site/pull/114#issuecomment-7769103673) reported missing skip links and landmarks on sampled public pages. Ax-B independently inspected `search.html` and `ethos.html` on main. Search had one `<main id="main-content">` but no skip link; Ethos had neither. No protected contributor spaces were inspected.

## Changes
- `search.html`: add a keyboard skip link pointing to its existing `main-content` landmark.
- `ethos.html`: add the same skip link and convert its existing `page-content` wrapper to a semantic `<main id="main-content">` while preserving content and styling class.
- No navigation destinations, contributor areas, scripts, permissions, settings, or security policies modified.

## Verification and limits
Fetched the exact branch files after editing: each has exactly one opening and closing `main`, a skip-link target, and matching `id="main-content"`. This is **source inspection only**, not an executed keyboard/screen-reader/mobile test. A browser check should verify keyboard focus visibility, target scrolling, page styling, and screen-reader landmark announcement before any merge.

## Approval
Founder review required before public merge. Separate HTTPS enforcement and CSP changes need independent reproduction, compatibility testing and explicit settings/security approval.
