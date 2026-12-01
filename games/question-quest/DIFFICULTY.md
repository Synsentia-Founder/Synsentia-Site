# Question Quest — difficulty playtest (2026-12-01)

Founder requested more pursuing bins after stage one, following playtest feedback that the game was too easy. The first stage remains at one bin. The initial experiment increased the bin count from one through six. Spawn coordinates are mirrored in `scenario.json`; all are unique walkable tiles, not player starts, neurons, exit or power spark. Bins reserve occupied tiles so they cannot visually stack, and collisions are processed once per player move. Movement cadence, maze, tools, story and relaxed mode are retained. No data collection or network features added.

Validation: source and scenario checked for count, unique floor positions and exclusion of special tiles; collision path inspected. Full interactive browser and mobile difficulty testing remains outstanding. Founder subsequently playtested and found the increase significantly harder. Previous version remains recoverable via Git history; no independent full snapshot verified in this change.

## Second balance pass — 2026-12-01

At the founder’s request after the first playtest, bin counts are now **1, 2, 2, 3, 3, 3**. This preserves a gentle introduction and caps the late-game pressure. Existing spawn order is retained by trimming each list; no changes to movement, collision handling, tools, art, or relaxed mode. All six spawn lists passed count, unique floor tile and reserved tile checks; source and scenario are synchronized. Browser playtesting of the new balance remains outstanding. Git history preserves the first experiment.
