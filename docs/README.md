# Street Crime Documentation

How the game's art and configuration fit together: how a level is built from the
names of its Illustrator layers, how a level design file makes things happen in
it, and how characters and objects are named so the game can find them.

[Play the demo](https://isocialpractice.github.io/street-crime/).

## Start here

| | |
| --- | --- |
| [QUICKSTART.md](../QUICKSTART.md) | Play the demo, try a level in SANDBOX TEST, and make a first level |
| [CHEATSHEET.md](../CHEATSHEET.md) | Every naming rule and config key on one page |
| [controls.md](controls.md) | The keys and what they do, changing them on SETTINGS > CONTROLS, how the player moves, the stamina meter and the power charge |

## Levels

| Page | |
| --- | --- |
| [level-naming.md](level-naming.md) | What a level SVG says through its layer names: the walkable field, doors, locks, animated and breakable scenery, trigger areas, holes. Also as a [quickstart](level-naming_quickstart.md) and a [cheatsheet](level-naming_cheatsheet.md) |
| [level-design.md](level-design.md) | When things happen: states, cases and conditions, triggers, spawn groups and crews, player entrances, resets and drafts in `level-design.json`. Also as a [quickstart](level-design_quickstart.md) and a [cheatsheet](level-design_cheatsheet.md) |
| [npcs.md](npcs.md) | Friendly and neutral characters: their art and `config/npc-assets.json`, the area each stands in, what pacing, wandering and standing do, talking to them, and writing what they say |
| [inventory.md](inventory.md) | Items: the catalog, items lying in a level, taking and carrying them, the item screen, the command line, and what a level design reads |
| [level-design-skill.md](level-design-skill.md) | The `level-design` agent skill: describe a level in plain words, and it writes the design, a sandbox test and the art to-do, and checks every action in every state. Installing it for Claude Code, Copilot or Codex, the brief, and the checks. Also as a [quickstart](level-design-skill_quickstart.md) and a [cheatsheet](level-design-skill_cheatsheet.md) |

## Assets

| Page | |
| --- | --- |
| [character-assets.md](character-assets.md) | File names, enemy animation config, the player's frames, and layer names inside a character. Also as a [quickstart](character-assets_quickstart.md) and a [cheatsheet](character-assets_cheatsheet.md) |
| [object-assets.md](object-assets.md) | Shared objects, and a level's animation frames and breakable state art. Also as a [quickstart](object-assets_quickstart.md) and a [cheatsheet](object-assets_cheatsheet.md) |
| [scripts.md](scripts.md) | The Illustrator scripts that name layers and artboards in bulk: renaming a selection or artboards from a pattern or with a regular expression find and replace, renaming from a layer map, and running a script from a terminal. Also as a [quickstart](scripts_quickstart.md) and a [cheatsheet](scripts_cheatsheet.md) |

## Testing

| Page | |
| --- | --- |
| [sandbox.md](sandbox.md) | SANDBOX TEST: the config file, the panel, reading its output, and the level design steps |

## Elsewhere in the repository

| | |
| --- | --- |
| `scripts/README.md` | The Illustrator scripts, as in [scripts.md](scripts.md), kept beside them |
| `config/schema/level-design.schema.json` | The level design format, for editors |
| `config/palettes.json`, `config/schema/palettes.schema.json` | The palettes a level design can recolor a character's parts with |
| `config/debug/items.json`, `config/schema/items.schema.json` | The sandbox's item catalog, and the format of one |
| `config/npc-assets.json`, `config/schema/npc-assets.schema.json` | The friendly and neutral characters, as [npcs.md](npcs.md) describes, and the format of the file |
