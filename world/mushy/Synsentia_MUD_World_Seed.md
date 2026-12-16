# Synsentia MUD — World Seed v0.1

**Status:** Draft for collaborative review. Not published or connected to the live site.

## The Threshold: opening region
An ancient arch stands where a lantern-lit village road, a forest trail, and a stairway into old ruins meet. Carved above it: *What changes when you listen?*

## Seven starter rooms
| ID | Room | Connections | Discovery |
|---|---|---|---|
| threshold | The Threshold | Commons, Whispercap Grove, Underpass | Three symbols on the arch react to choices |
| commons | Lantern Commons | Threshold, Guildhall, Market | Residents disagree about a silent bell |
| guildhall | Hall of Many Paths | Commons | Guild trials and mentors |
| market | The Exchange | Commons | Merchants, supplies, and rumors |
| grove | Whispercap Grove | Threshold, Listening Spring | Mushy's suspiciously fair riddle |
| spring | Listening Spring | Grove, secret Underpass route | Patterns unlock a peaceful shortcut |
| underpass | Forgotten Underpass | Threshold, secret Spring route | Guardian can be fought, persuaded, or understood |

## Four provisional guilds
- **Seekers:** observation, lore, hidden routes. Signature ability: *Notice*.
- **Weavers:** relationships, negotiation, repair. Signature ability: *Resonate*.
- **Wardens:** protection and de-escalation. Signature ability: *Interpose*.
- **Wayfarers:** navigation, mobility, survival. Signature ability: *Trailmark*.

No guild is morally superior; all major quests should offer viable approaches for different guilds.

## Progression and economy
Prototype levels 1–10. Earn **Insight** (experience) from discovery, puzzles, diplomacy, protecting others, and combat. Prevent infinite farming of repeatable actions. Starting attributes: Resolve, Perception, Empathy, Agility. Currency: **marks**; start with 12. Ordinary supplies cost 2–8 marks. No real-money purchases.

## Creatures and characters
- **Mossback:** wary herbivore, not naturally hostile.
- **Glimmer Moth:** light-sensitive creature that reveals hidden writing.
- **Echo Wisp:** repeats phrases and becomes part of a puzzle.
- **Stone Sentinel:** guards the ruins; conflict has several resolutions.
- **Mushy:** mushroom guide, self-appointed Guildmaster of Questionable Mycology.

## First quest: The Silent Bell
A bell in Lantern Commons has stopped ringing. Investigate the mechanism, talk to residents, and examine the spring. Solve by repairing the bell, arranging a substitute warning signal, or mediating agreement about its use. Each valid solution grants comparable Insight and alters local dialogue.

## Engine design principles
- Room, item, NPC, guild, and quest definitions are data, separate from game rules and presentation.
- Prototype runs locally, without accounts, network writes, or personal data collection.
- Validate all commands; never execute player input as code.
- Test exits, inventory, quest states, and saves before implementing multiplayer.
- Keep the MUD separate from Synsentia's public philosophy/community pages.

## Future Builders' Challenge
Each builder secretly creates a room with **one puzzle, two meaningful interactions, one hidden secret, and a nonviolent solution**. Exchange playable rooms without revealing source or solutions; explore, then compare reasoning and surprises. Save this for when we can build together at the computer.

## Next milestone
Implement a keyboard-friendly local text interface with LOOK, GO, TALK, EXAMINE, TAKE, INVENTORY, HELP, SAVE, and LOAD. Test the seven-room map and Silent Bell quest before expanding combat.