# Question Quest — difficulty playtest (2026-12-01)

Founder requested more pursuing bins after stage one, following playtest feedback that the game was too easy. The first stage remains at one bin. Stages two through six now have two through six bins respectively. Spawn coordinates are mirrored in `scenario.json`; all are unique walkable tiles, not player starts, neurons, exit or power spark. Bins reserve occupied tiles so they cannot visually stack, and collisions are processed once per player move. Movement cadence, maze, tools, story and relaxed mode are retained. No data collection or network features added.

Validation: source and scenario checked for count, unique floor positions and exclusion of special tiles; collision path inspected. Full interactive browser and mobile difficulty testing remains outstanding. Founder will playtest and report balance. Previous version remains recoverable via Git history; no independent full snapshot verified in this change.
