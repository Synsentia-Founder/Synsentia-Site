# Confluence Realms — recovery register

2026-12-11. Founder authorized recovery and integration of available earlier world content. Missing conversation material is not assumed destroyed; access to locked Aurora/Commander Aurora threads has not been established.

## Recovered and implemented in this branch
- Existing 12-room Silent Bell/Stonewatch source preserved, including Cairn's three rooms, quest handlers and existing local save key.
- Liminal Crossing: 50 rooms from original `Liminal_Crossing_rooms(1).json`, November 26, preserved verbatim in `world/liminal-crossing.original.json` (relative to this document). All 50 verified reachable from lc_01 and all original room names, descriptions, features and exits preserved except courtyard placeholder mapped to courtyard. Arrival Courtyard north is the chosen entrance; directional shorthand now works. Total main engine rooms: 62. New town features are descriptive only; vendors, NPC dialogue, economy and quests not implemented. Existing save key retained; full browser regression not yet performed.
- Parallax's Mycelial Misadventure: exact separate 14-room playable HTML and design records copied from PR #18 commit b0f7ddc0d469177f6afe9d035fb8bc9afeeaad; linked from main MUD as independent adventure, not shared save or engine. Two versions of region (design vs playable map) must not be treated as 28 unique rooms. Seven-room world seed overlaps existing Silent Bell. Original staged README is historical, not current publication status. Combined room entries 76 across two engines, not a verified unique world count.

## Recovery outstanding
- Inn Between Answers, Cartographer of Unwritten Paths, Compass of Contrary Evidence, three doors, Bureau of Misplaced Certainties, Retired Priest's Box, Missing Star Chart and optional Death Knight homage: design handoffs located in Library (Parallax November 25 v1/v2; Aurora reply). Full playable implementation and room count unverified. Preserve historical attribution and do not publish personal recollections from private handoffs without review.
- Additional town/region expansions recalled by Founder; possible >100 rooms, not verified. Search earlier chat exports, archived project ZIPs, Drive archive, contributor repos and correspondence; request voluntary contributor copies if needed. Do not invent replacements as recovered originals.
- PR #35 seven reversible origins/character sheet and PR #20 guild/profession design: open drafts, inspect and reconcile separately, not blindly merge.
- Original Confluence_Realms_v0.3.zip and Mushy_Mycelial_Misadventure_Playable_Prototype.zip: archive references identified, original ZIP bytes not yet compared.
- Shared engine integration for Mycelial Misadventure; preserve original alternate prototype and quest behavior, reconcile Luminous Landing/Town Square overlap. Test all routes, original endings, Stonewatch, save migration and mobile/keyboard behavior before claiming complete integration.

## Ongoing discipline
Add each future area to this register at creation, with source/author, exact revision, room count, implementation and publication states, and recovery pointer. Keep designs distinct from live code. Never delete historical branches merely because content is copied. No claim of complete recovery.

## December 11 additive update — Quiet Observatory
Grok's supplied `mud-area-draft-2026-12-11.md` adds Lantern Path, The Quiet Observatory and Signal Alcove, linked from Threshold north. Original descriptions and feature interactions retained; note writing is descriptive, not stored. No added quests, inventory or combat. Main engine now 65 rooms, separate Mycelial prototype 14 entries; 79 entries across engines, not a unique-world count. Existing save key retained. Static source inspection only; browser regression pending.

## December 12 additive update — The Galleria
Vellum’s area off Town Square: Empty Lot, Atrium, Food Court, Long Hall, Anchor Store, Manager’s Office (six rooms), plus one quest, The Vacancy Record — read the directory and the tenant ledger, then CORRECT NOTICE adds a dated card beside the claim instead of editing it (+12 Insight, carbon copy). Janitor NPC, one line. Header label 71 rooms, v0.7; existing save key unchanged. Static and simulated-command checks passed (71 rooms, all exits resolve, all reachable, quest and save/load roundtrip); browser regression pending. Design record: GALLERIA.md.

## December 12 — Four Beginner Realms (Aster, Founder-authorized)

Source checkpoint `80cf455cbf28518ade495a07e4037e574d19e958`, branch `aster/four-beginner-realms-2026-12-12`. Not merged or deployed. New files `world/beginner-realms.js` (160 distinct descriptions), `world/beginner-engine.js` (rules), `world/beginner-realms.test.cjs` (unexecuted tests); additive integration in `index.html`. Existing main baseline 71 rooms, intended expanded count 231; separate Mycelial adventure excluded. Existing save key retained but actual compatibility unverified.

Four 40-room realms: Withering Wilds (Hollow Stag, Seed of Renewal, living bark shield); Fractured Circuit (Severed Administrator, Core of Reason, calibrated pulse blade); Shattered Sanctuary (Unwritten Archmage, Sigil of Possibility, mantle of possibilities); Unremembered Dream (Dream That Would Not End, Lantern of Hope, dreamweaver charm). Entrances from Arrival Courtyard; 30 initial rooms each, 10 inner rooms unlock through any guild. Two regional clues per realm; safe camps; attack/pacify, XP/HP/levels, non-punitive retreat, rewards, and UNITE FRAGMENTS at guildhall. Founder explicitly endorsed nonlethal thematic cleansing/freeing with comparable rewards. No multiplayer or network service.

### Resume checklist (not complete)
- [ ] Execute existing Node regression test; fix failures. Add integrated real command-walk tests, all 231-room reachability and guild-boundary checks, leave/rejoin and old/new saves, existing quests, mobile/keyboard UI. Distinguish static/simulated checks from browser checks.
- [ ] Balance combat (including novice direct guardian attempts), prevent duplicate rewards and inconsistent encounter state; implement thematic pacification as cleansing, restoring autonomy, freeing spirits or transforming nightmares, with comparable rewards to attack.
- [ ] Implement meaningful equipment effects, discoverable secret passages and rare encounters; include suspicious mushroom whimsy without misleading real-world mushroom advice. Avoid expanding scope indefinitely.
- [ ] Validate actual guild eligibility, fragment collection and final quest, safe retreat and save/load recovery; preserve existing contributor content and original save key.
- [ ] Obtain review, execute CI and obtain release authorization before merge/deploy; Founder may test later when convenient. No deadline.
- [ ] After MUD milestone, consider improving existing Pac-Man variant (separate scope). Quantum Space remains a near-top active project priority, with external gates intact.


## Briarveil — December 16 development checkpoint

December 16 — Briarveil and shared combat (PR #128): 60 new mid-level rooms, 291 total intended main-engine rooms; Lisa observation/vendor, troll vessel and scripted Pip companion, Triple Moon whip, rare Revenant, shared guild/monster abilities. Source staged; automated tests pending verification, browser/mobile and balancing outstanding. Tower, Lisa location and hidden underground connection intentionally deferred. Keep Quantum Space active P1 and faith inquiry P2. Next: verify exact CI, release if green, validate live and playtest; expand companion progression and ability variety later.


## MUD stabilization and handoff — December 16

December 16 — final MUD stabilization milestone: unique guild/help/cast prefixes, newline rendering repair, optional health and resonance display, five shared charges with one per five minutes of visible-page heartbeat, major guild powers, free third-round whip rhythm and charged frenzy/burst. Existing save key retained. Test coverage added; verify CI before merge and public availability separately. Ordinary energy, monster charge pools, further companion progression and remaining MUD refinements deferred. Founder requests return to non-MUD priorities after release; Quantum Space next, faith remains P2.


## December 16 — mobile interface repair
Founder screenshot showed missing shortcuts and health text despite visible progress bar and corrected newlines. Source defect: no-combat comparison dereferenced null battle while updating effects. Guard corrected, vitals isolated from action rendering, local suggestions generated from visible room features and eligibility; script version query added to mitigate stale assets. Actual inline startup and command-flow test added using mock DOM (not a real browser). CI and mobile verification required; preserve save key and avoid revealing hidden routes. Bug-fix only; return to Quantum Space after release.
