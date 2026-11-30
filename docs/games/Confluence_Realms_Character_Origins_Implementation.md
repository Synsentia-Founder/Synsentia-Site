# Confluence Realms — Character Sheet and Origins (development branch)

**Status (2026-11-30):** Implemented in branch source; not merged, deployed, or browser-tested. The public v0.3 game remains unchanged.

## First implementation slice
- `CHARACTER`, `SCORE`, `STATS`: readable character sheet with overview, base attributes, guild, profession, Insight, Marks, origin, and a simple choice history.
- `ORIGINS` and `ORIGIN <name>`: select/change among Farmer (Forager's Instinct), Merchant (Appraiser's Eye), Arcane Apprentice (Last Light), Wanderer (Pathfinder), Artisan (Improviser), Performer (Perfect Timing), and Caregiver (Steady Hands).
- Starting attributes use six tentative attributes at 10, with +2 to one focus attribute for the chosen origin. These are provisional balancing values, not a previously approved final ruleset.
- Origin changes recalculate attributes without resetting quests. No origin permanently excludes another ability.
- Origin ability names are **descriptive only**: ability effects, health/stamina, combat, XP and advancement remain unimplemented.
- Existing browser saves use the same key and initialize missing character data on load. No account, multiplayer or network requests added.
- A character summary and touch-friendly Character button appear in the sidebar.

## Reasoning and attribution
The founder and Aurora developed the character/origin roadmap collaboratively; earlier origin names and abilities were preserved from the shared plan. The new code and initial balance defaults are Aurora's implementation proposal, subject to founder and Parallax critique. No exclusive authorship is inferred from Git commit identity.

## Verification and limits
- GitHub connector confirmed file writes and retrieved resulting source.
- Static inspection confirmed origin command, character sheet and button hooks are present.
- **Not run:** JavaScript parser, browser playthrough, keyboard/screen reader checks, Android viewport, save migration/restore test, GitHub Actions workflow on this PR.
- No independent off-repository full backup or restore drill has yet been performed. Git branch/history provides a partial reversible snapshot.

## Next tests before merge
1. Open the branch build in a browser; verify LOOK, movement, mystery solutions, guilds/jobs and character sheet.
2. Test all seven origin names, change origin, save, reload and load an older v0.3 save.
3. Test narrow Android viewport, screen reader announcements and keyboard navigation.
4. Confirm GitHub documentation gate passes; resolve any regressions; record results and update dashboard.

## Future
Implement origin ability mechanics separately, then combat and XP with noncombat advancement. Avoid treating descriptive abilities as operational.
