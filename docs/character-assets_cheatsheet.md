# Character Assets Cheatsheet

For the reasons behind each rule, see [character-assets.md](character-assets.md).

## Files

| File | Is |
| --- | --- |
| `<Name>.svg` | default pose |
| `<Name>_<action>.svg` | one pose |
| `<Name>_<action>_<n>.svg` | frame `n`, from `_0`, no gaps, up to 64 |

Folders: `assets/characters/player/`, `assets/characters/enemy/`,
`assets/characters/friendly/`, `assets/characters/neutral/`. Sources:
`support/*.ai`. Case-sensitive.

## Enemy config (`config/enemy-assets.json`)

| Part | Is |
| --- | --- |
| `defaults` | animations every enemy has |
| `enemies.<Name>` | that character's own, over the defaults |
| `attackTypeDefaults` | extras per attack type (`weaponAttack`: get-up) |
| `wipEnemies` | art in progress: defaults only |

`"<animation>": { "mode": "...", "suffixes": ["", "walk_1", ...], "fallbackState": "idle" }`

## Animations

`idle` · `walk` · `attack` · `powerAttack` · `damage` · `preDefeat` · `defeat` ·
`taunt` · `block` · `blockResist` · `getUp`

## Modes

| Mode | Plays |
| --- | --- |
| `hold` | one pose |
| `loop` | cycles |
| `sequence` | once, holds last |
| `yoyo` | 0 1 2 1 0 1 2 ... |

## Suffix lookup

1. `<Name>_<suffix>.svg`
2. another animation of the same name: all its frames
3. `<Name>_<suffix>_0.svg`, `_1`, ...

## New enemy

Art in `assets/characters/enemy/` → entry in `enemy-assets.json` → `ENEMY_DEFS`
line in `js/entities/enemy.js` (`img: "<Name>"`) → a wave or a spawn group pool.

## Friendly and neutral (`config/npc-assets.json`)

| Key | Is |
| --- | --- |
| `defaults` | what every character has |
| `characters.<Name>.type` | `friendly` or `neutral`: the folder its art is in |
| `speed` | px a second (default 50) |
| `size` | hit box `[w, h]` (default `[50, 90]`) |
| `animations` | `idle` and `walk`: `mode`, `suffixes`, as for enemies |

Suffixes: `<Name>_<suffix>.svg`, then `<Name>_<suffix>_0.svg`, `_1`, ... in
`assets/characters/<type>/`. Reference pose: the first idle frame. No code to add
one. More in [npcs.md](npcs.md).

## Player

Frames listed in `js/sprites/player.js`. Enemy-applied reactions:
`"apply<State>": "<Variant>"` → `Player_<State>_<Variant>.svg` or `_0`, `_1`, ...

## Layer names

frame `walk_0` › part `front-glove` › tone `glove-highlight` / `-light` / `-mid` /
`-dark` / `-shadow`, outline in `outline` or `strokes`. Bulk rename:
`scripts/mapLayers.jsx`. Outfit pieces and the rest of the scheme: **planned**.

## Recoloring

| Piece | Is |
| --- | --- |
| design | pool entry `{ "enemy": "<Name>", "render": { "<part>": "<palette>" } }` |
| palettes | `config/palettes.json`: `tones` (lightest first), `palettes.<name>.<tone>` = `#rrggbb` |
| part | layers named it (or `-<n>` copies); else the bare part (`left-vest` → `vest`) |
| tone | nearest `<tone>` / `*-<tone>` layer name; else nearest in lightness |
| skipped | `outline` / `strokes` groups, shapes with no fill |

Check it: SANDBOX TEST `design-7-render`. Every frame, still, as drawn beside
recolored, with the parts a frame lacks: DEBUG MODES > DEBUG RENDER, or
`config/debug/renders.html` (`?test=<sandbox test>&page=<n>`). Friendly and neutral
characters have tabs of their own there, as drawn.
