# Street Crime Cheatsheet

Every naming rule and config key on one page. Each section has a full page in
[docs/](docs/README.md).

## Controls ([controls](docs/controls.md))

| Action | Default keys | Action | Default keys |
| --- | --- | --- | --- |
| move | arrows, WASD | run | Shift + direction |
| punch (+ up: uppercut) | J, Z | block | hold C |
| kick (running, PWR full: running kick) | K, X | interact (doors, items, talk) | E |
| jump | Space | items | I, Tab |
| pause | P, Esc | command line | Ctrl+I (fixed) |

SETTINGS > CONTROLS: **KEYS** (up to two an action; Enter waits for a key, Backspace or
Delete clears it, a key another action has moves over; Esc, Enter, Backspace, Delete
and Ctrl+I fixed), **MOVEMENT** (`playerSpeed`, `playerRunSpeed`, `jumpSpeed`,
`playerAirControl`, `playerAccel`), **STAMINA** (`staminaOn`, the costs, `staminaRefill`,
what being empty blocks, `staminaEmptyDamageX`, `staminaImprove`), each with a RESET.
Keys apply at once everywhere; MOVEMENT and STAMINA from the next GAME. Saved in
`sc-settings`.

| HUD | Is |
| --- | --- |
| PWR | power charge: a running kick needs it full; `powerDelay`, `powerRecharge`, `powerLimitMode` (0, 1 a stage, 2 a game), `powerLimitCount` |
| STA | stamina, 0 to 100: attack 15, run 20 a second, jump 25; full `staminaRefill` (2 s) after the last spend; at 0 exhausted until full, 3x damage |

## Level layers ([level-naming](docs/level-naming.md))

Illustrator SVG export, **Object IDs: Layer Names**. Upper-case prefixes, then `-`
or `_`. `-2` copies keep their type.

| id | Inside | Does | Reports |
| --- | --- | --- | --- |
| `field` | | walkable area | |
| `section_<n>`, `border` | | screens, in order | |
| `negative-space` | `field` | hole | |
| `ENTERABLE-<name>` | any | interior `enterables/<name>.svg` | `enter:`, `exit:<name>` |
| `RESTRICTED-<name>` | any | enterable, locked | `locked:`, `unlock:<name>` |
| `REQUIRE-case-<c>`, `REQUIRE-state-<s>`, `REQUIRE-item-<i>` | `RESTRICTED` | unlock condition | |
| `ENTER-building`, `ENTER-exit` | enterable | door in, way out | |
| `OBJECT-<name>` | any | area; empty: E | `interact:<name>` |
| `ANIMATE-<asset>` | `OBJECT` | frames `objects/<asset>_0.svg`... | `animate:<asset>` |
| `BREAKABLE-<name>` | `OBJECT` | breaks; `_damaged`, `_broken` art | `break:<name>` |
| `INVENTORY-<item>` | `OBJECT` | an item to take, E: CHECK | `take:<item>` |
| `EVENT-<name>` | any | trigger area | `event:<name>` |
| `DEPTH-<name>` | any | stands on the ground, depth-sorted by its bottom edge | |
| `ANIMATE.opacity(range: -20)`, `(range: 10, 15)` | any | blinks to 20 lower; flickers by 10 to 15 (points of opacity) | `animate:<art inside>` |
| `ANIMATE.rotate(x: middle, y: top, direction: both, degrees: 30)` | any | swings (`both`, `clock`, `counter`) or, at 360, spins about that point of its box | `animate:<art inside>` |
| `field-npc(<who>)` | outside `field` | where only those characters stand: names (`BarGuy, BarGirl`) or a type (`friendly`, `neutral`) | |

Names with brackets are read from the name as typed (`data-name`), then from the id
Illustrator made of it (`_ANIMATE.opacity_range:_-20_`). Arguments are `key: value`,
split by `,` or `;`. Effects also take `fps:` or `duration:`, and `name:`.

**Planned:** `ENTER-vehicle`, `MISSING-`, `SWITCH-`, `USABLE-`.
Paths: `PARENT/CHILD`, such as `RESTRICTED-storage-room/ENTER-building`.

## Level design ([level-design](docs/level-design.md))

`config/levels/<level>/level-design.json`:
`{ "version": 1, "start", "groups", "cases", "restricted": { "<name>": { "until", "type" } }, "look", "talk", "states" }`

| State key | Value |
| --- | --- |
| `svg` | `loads`, `none`, `layer-state-change`, `fade-out` |
| `set` | `{ "<case>": true or false }` |
| `cases` | `{ "<case>": { "condition": "alive = 0" } }`, followed from this state on |
| `reset` | `"level"`, or `["break:<n>", "animate:<layer>", "unlock:<n>", "case:<n>"]` |
| `player` | `spawn` (`left`, `right`, path), `after`, `animation` (`walk`, `idle`), `health` (`full`, `inherit`, `store`), `inventory` (`empty`, `inherit`, `store`) |
| `spawn` | `[{ group, type (enemy, friendly, neutral), from (path or edges), in (an enterable), count, pick (random, in-order), pool, order, animation, after, every, then, inherit }]`; a pool entry is a name or `{ "enemy", "count", "re-render", "render": { "<part>": "<palette>" }, "name" }` (`"character"` for friendly and neutral) |
| `animate-layers` | `[{ layer, position-x, position-y (SVG units from the art's place), type (linear, ease-in, ease-out, ease-in-out), duration, after }]` |
| `next` | `[{ "on": "<trigger>", "when": { "<case>": true }, "to": "<state>" }]` |

`groups.enemy.<name>` (or `friendly`, `neutral`): a group written once; a state's spawn of it wins key by key.
`then`: an enemy group `fight` or `flee`; a friendly or neutral group `pace` (friendly's
default), `wander` (neutral's) or `stand`. Friendly and neutral groups are people, never
counted by `alive`, `defeated:` or `fled:`: with no `from` they are already where the art
puts them, they wait for `in`'s interior, and they stay there for the run.
`talk`: `{ "<group, character or type>": ["<line>", ...] }` or
`{ "greet", "ask": [{ "say", "reply", "set": { "<case>": true } }] (1 to 3), "bye": { "say", "reply" } }`.
`order`: `random`, `sequence`, `reverse`, `same` (`load`), or a list of names; left
out, all at once after a door. Conditions: `alive`, `alive:<group>`, `fled:<group>`,
`inventory:<item>`, `case:`, `state:`, with `=` `!=` `<` `<=` `>` `>=` and a number.
`restricted` `type`: `once` (default) or `condition` (open while it holds).

| Trigger | Is |
| --- | --- |
| `break:` `enter:` `exit:` `interact:` `animate:` `event:` `locked:` `unlock:` `lock:` | level events |
| `spawn:<group>` `defeated:<group>` `fled:<group>` `arrive:<state>` | design events |
| `take:` `use:` `drop:` `combine:` `look:` `talk:` | player events, every time |
| `case:<name>`, `state:<name>` | conditions |

Reports: `state:`, `case:` (turns true), `spawn:`, `defeated:`, `fled:`, `arrive:`,
`unlock:`, `lock:`, and `animate:<layer>` when a moving layer arrives or an effect has played
a cycle. `talk:<group>` every time the player talks to someone.
No `version`: a draft, converted with notes.

## Level design skill ([level-design-skill](docs/level-design-skill.md))

| Command | Does |
| --- | --- |
| `npm run skills -- claude` (`copilot`, `codex`, `all`) | install the `level-design` skill for that agent; `npm run skills:check` says if a copy is current |
| `/level-design <what should happen>` (Codex: `$level-design`) | writes the brief, the design, a sandbox test and the art to-do |
| `node scripts/checkLevelDesign.js <level> --matrix` | the sandbox's status line, then what every action does in every state, and the gaps |
| `node scripts/checkLevelDesign.js <level> --layers` | the art's layers by kind, with the paths a design writes |

## Items ([inventory](docs/inventory.md))

Catalog (a test's `"items"`, such as `config/debug/items.json`):
`{ "slots": 8, "items": { "<id>": { name, art, look, stack, use, consume, combine } } }`.
`use`: `{ "heal": 25 }`, `{ "scatter": 1 }`, `{ "say": "..." }`.

| Key | Does |
| --- | --- |
| E at an item | what it is; take it? YES / NO |
| E beside a friendly or neutral character (E: TALK) | their line, or a conversation: Up / Down, E to ask, Esc for bye |
| I or Tab | the item screen: USE, CHECK, COMBINE; Esc back |
| Ctrl+I | the command line: `look`, `talk` (the nearest friendly, neutral or enemy), `use <item>`, `take <item>`, `inventory`, `help` |

## Characters ([character-assets](docs/character-assets.md))

`<Name>.svg` · `<Name>_<action>.svg` · `<Name>_<action>_<n>.svg` (from `_0`, no gaps).
Enemies in `config/enemy-assets.json`: `"<animation>": { "mode", "suffixes" }`.

| Mode | Plays |
| --- | --- |
| `hold` / `loop` / `sequence` / `yoyo` | one pose / cycles / once / 0 1 2 1 0 |

Suffix lookup: literal file, then another animation's frames, then `_0`, `_1`, ...
New enemy: art, config entry, `ENEMY_DEFS` line in `js/entities/enemy.js`.
Friendly and neutral characters: art in `assets/characters/friendly/` or `neutral/`, an entry in
`config/npc-assets.json` (`type`, `speed`, `size`, `idle` and `walk`); see [npcs](docs/npcs.md).
Recolor: a design's pool entry `{ "enemy", "render": { "<part>": "<palette>" } }`, palettes in
`config/palettes.json`; each shape takes its tone (`vest-mid` → `mid`), outlines stay.

## Objects ([object-assets](docs/object-assets.md))

| File | For |
| --- | --- |
| `assets/objects/Object_Box.svg`, `_Damaged`, `_Broken`, `Object_Health.svg` | crates and pickups |
| `assets/levels/<level>/objects/<asset>_0.svg`... | `ANIMATE-<asset>` |
| `assets/levels/<level>/objects/<name>_damaged.svg`, `_broken.svg` | `BREAKABLE-<name>`, artboard the size of the piece |

Playback: sandbox `levelMap.animate`: `{ "<asset>": { "mode": "loop" | "yoyo" | "hold", "fps": 6 } }`.

## Sandbox ([sandbox](docs/sandbox.md))

`config/debug/sandbox.json`: `{ "active", "tests": { "<key>": { level, scene,
design, items, inventory, spawn, cfg, levelMap, enterables, enemies, checklist } } }`.
Read on every RESTART. Console: map table and warnings. **Show Hitboxes**: outlines
and the design's state box. ITEMS block: GIVE, USE, DROP.
