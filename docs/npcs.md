# Friendly and Neutral Characters

Not everyone in a level fights. A bartender paces behind his counter and answers
a few questions; a bar's regulars wander about and stand together now and then as
if talking. They are characters like the enemies, drawn the same way and named the
same way, but they never join a fight: attacks pass through them, enemies pay them
no mind, and the level's counts never include them.

Three files decide them, each saying one thing:

| Says | Where |
| --- | --- |
| what they look like and how they walk | their art, and `config/npc-assets.json` |
| where they stand | a `field-npc(...)` layer in the level art ([level-naming.md](level-naming.md)) |
| who is there, from when, what they do and what they say | the level design ([level-design.md](level-design.md)) |

The repository's own example is theStreets' Bad Bar: the BadBartender behind the
counter, and BarGuy and BarGirl in the room.

## The art

```text
assets/characters/friendly/    friendly characters: BadBartender_idle_0.svg, ...
assets/characters/neutral/     neutral characters: BarGirl.svg, BarGirl_walk_1.svg, ...
```

Files are named as an enemy's are ([character-assets.md](character-assets.md#file-names)):
`<Name>.svg`, `<Name>_<action>.svg`, `<Name>_<action>_<n>.svg`, matched letter for
letter. Draw them at the enemies' scale and export each artboard with **Object IDs:
Layer Names**.

A character's reference pose, the one its size and anchor are read from, is its
first idle frame. So a character whose idle names a run of its own, as the
bartender's `_idle_0`, `_idle_1` do, needs no plain `<Name>.svg`.

Characters are drawn by the enemies' rule: a standing pose is drawn at the size the
browser gives its SVG, whatever height it was drawn at, so every character stands
as tall as the others on screen.

## `config/npc-assets.json`

The shape of `config/enemy-assets.json`, for characters who do not fight. Editors
complete and explain it through `config/schema/npc-assets.schema.json`.

```json
{
  "$schema": "schema/npc-assets.schema.json",
  "defaults": {
    "speed": 50,
    "size": [50, 90],
    "animations": {
      "idle": { "mode": "loop", "suffixes": [""] },
      "walk": { "mode": "loop", "suffixes": ["walk"] }
    }
  },
  "characters": {
    "BarGirl": {
      "type": "neutral",
      "animations": {
        "idle": { "mode": "yoyo", "suffixes": ["", "ideal"] },
        "walk": { "mode": "loop", "suffixes": ["walk_1", "walk_2", "walk_3", "walk_4"] }
      }
    }
  }
}
```

| Key | Is |
| --- | --- |
| `defaults` | what every character has unless its own entry says otherwise |
| `characters` | each character, keyed by its art name: the start of every file name, as `BarGirl` is of `BarGirl_walk_1.svg`. Designs and layers name them in any case |
| `type` | `friendly` or `neutral`, and so the folder its art is in. Required |
| `speed` | walking speed, in px a second. Enemies walk at 70 to 115; the bar's people at 45 and 50 |
| `size` | the hit box, `[w, h]` in px: what depth sorting, talking and the character's area use. The drawn size comes from the art |
| `animations` | `idle` and `walk`, each a `mode` and `suffixes`, with `optional` and `fallbackState` as for enemies |

| Mode | Plays |
| --- | --- |
| `hold` | one pose |
| `loop` | cycles |
| `yoyo` | out and back without repeating either end: five frames are 0 1 2 3 4 3 2 1 |
| `sequence` | once, holding the last frame |

A suffix finds its files as an enemy's does: the literal file `<Name>_<suffix>.svg`
first, then the numbered run `<Name>_<suffix>_0.svg`, `_1`, ... for as long as they
exist. `""` is `<Name>.svg` itself. So the bar's three are:

| Character | Idle | Walk |
| --- | --- | --- |
| `BadBartender` | `["idle"]`, loop: `_idle_0`, `_idle_1` | `["walk"]`, loop: `_walk_0`, `_walk_1` |
| `BarGuy` | `["", "idle"]`, yoyo: `BarGuy.svg`, `_idle_0` to `_2` | `walk_1` to `walk_5`, loop |
| `BarGirl` | `["", "ideal"]`, yoyo: `BarGirl.svg`, `_ideal_0` to `_3` | `walk_1` to `walk_4`, loop |

They are built by the enemy loader and kept beside the enemies under their art
name, so a name that is also an enemy's would share its sprites, and warns. Keys
the file does not know, a `type` that is neither word, and an animation other than
`idle` or `walk` warn too, in the console as the game loads.

## Where they stand

A character stays in its own area for the run:

1. the first `field-npc(...)` layer that names it, as `field-npc(BadBartender)`,
2. else the first that names its type, as `field-npc(neutral)`,
3. else `#field`, the player's own walkable area.

A `field-npc` area sits outside `#field`, which is what keeps the player out of it:
the floor behind a counter. `negative-space` holes inside it are holes for the
characters too. How the layer is named and drawn is in
[level-naming.md](level-naming.md).

## What they do

A design's `then` says what each member of a group does while nobody is talking
to it. Each decides from a random seeded per character, so a run plays the same
way twice.

### `pace`

Friendly's default: back and forth, the bartender behind his counter.

| Part | Does |
| --- | --- |
| the lane | runs along the longer side of the area. For a tall area, such as the floor behind a counter, it is upright and near the side closest to `#field`, set in by half the character's drawn width past the padding the edge keeps, so the art never stands over the counter. For a wide area it runs across at the middle depth |
| a leg | walks to a point in the last quarter of the lane at the next end, then stops for 1.5 to 3.5 s facing the room |
| a pause | one leg in three stops partway instead, for 3 to 6 s, and the next leg goes on to the same end |
| coming over | when the player stands still across from the lane, within `npcTalkReach` of it, for half a second, the pacer walks along the lane to the player's depth (as near as the lane allows) and stops facing them. It follows them along the counter |
| going back | once the player has been out of reach for a second, it paces again |

### `wander`

Neutral's default: the bar's regulars. When a character is free, it picks what to
do next by weight:

| Weight | Does |
| --- | --- |
| 55 | **walk** to a spot in its area at least 80 px away, kept 40 px clear of the player and out of the way out (an interior's left-edge strip, a door's reach), by a straight walk that stays where feet can stand; then stop for 0.6 to 1.5 s |
| 30 | **idle** where it is for 2 to 5 s, maybe turning round halfway |
| 15 | **meet** another free neutral in the scene the two have not met in the last 10 s: walk to stand beside it at its depth, about 1.3 widths apart on the nearer side, while it waits. Then both face each other and idle for 3 to 6 s, a small `...` bubble over one and then the other, changing every 1.5 s, and both wander again |

### `stand`

Stays where it is, idle, facing the room.

## Talking

**E: TALK** shows over the player beside a friendly or neutral character: their
boxes no more than `npcTalkReach` apart across and their feet no more than
`npcTalkDepth` apart in depth, with the player on the ground and free. It moves
with them, and ranks after doors and items, before plain interact areas. A
pacer coming over brings it to a player who waits at the counter.

On the command line (Ctrl+I), **TALK** takes the nearest friendly, neutral or enemy
character within `CFG.talkRange`: for a friendly or neutral one the line closes
and the conversation opens. **LOOK** names them ("There seems to be a bar guy
here."), and the design's `look` can describe them by group or character name.

Either way the character stops what it is doing, faces the player and idles, and
the player turns to face it. The game stops under the message window, which steps
the speaker's idle each frame, so it keeps breathing in the scene and in the
picture beside the text. Talking to one of two regulars in a meet ends the meet.
Each talk reports `talk:<group>`. Afterwards the character waits a second and goes
back to what it was doing.

## Writing what they say

A level design's top-level `talk` says what they say, keyed by a group name, else
a character name (any case), else a type; the most specific wins. Its keys are in
[level-design.md](level-design.md).

A list of lines is said one at a time, at random, never the same line twice
running for that character:

```json
"talk": {
  "diner-regulars": ["Busy.", "Try the pie.", "Not now."]
}
```

A conversation is a greeting, one to three questions, and a way out:

```json
"talk": {
  "corner-clerk": {
    "greet": "Help you?",
    "ask": [
      { "say": "Seen anything odd tonight?", "reply": "Only you.", "set": { "asked-clerk": true } },
      { "say": "Open late?", "reply": "Till the coffee runs out." }
    ],
    "bye": { "say": "Just looking.", "reply": "Suit yourself." }
  }
}
```

1. The greeting types out, with the speaker's name in words (`BAD BARTENDER`) in
   the accent color above it.
2. The choices, one per line: the questions, then the `bye` line, always there.
   Up and Down (W and S) move, E, Enter, J or Space pick, and Esc, K or Backspace
   pick `bye`. The mouse works too.
3. A question's reply types out with the question dim above it, then the choices
   again. The ones asked are dimmed and still there, and the first not asked yet
   is picked to start with.
4. `bye` types its reply, and confirming closes the window.

A question's `set` gives cases their values when it is picked (the cases are
declared under the top `cases`), so a design can move on from what the player
asked. Keep each choice to 48 characters, or it wraps onto a second line. A
character with nothing under `talk` says a plain line ("They nod and get back to
work." for a friendly one, "They ignore you." for a neutral one), and the
design's checks say so.

## In a level design

A spawn of `"type": "friendly"` or `"neutral"`, often with `"in"`, the interior
they live in:

```json
"groups": {
  "friendly": { "bar-staff":    { "in": "bad-bar", "pool": ["BadBartender"], "then": "pace" } },
  "neutral":  { "bar-regulars": { "in": "bad-bar", "pool": ["BarGuy", "BarGirl"], "then": "wander" } }
}
```

With no `from`, they are already where the art puts them, each at a different
place in its own area, when the player walks in. They stay in their scene for the
run, where they were, while the player comes and goes. A group the start state
spawns comes back once when the level starts over, and never counts toward
`alive`, `defeated:` or `fled:`. The keys are in [level-design.md](level-design.md#spawn-groups).

## The debug view

With **Show Hitboxes** on, each character has its box and a label: its name, its
`then`, and what it is doing now, as `BadBartender pace: walking`, `BarGuy wander:
chatting with BarGirl` or `BadBartender pace: waiting on the player`. Friendly
characters are outlined in green, neutral ones in amber. The design panel in the
bottom-left corner lists each group, as `bar-staff (friendly, pace): 1 of 1 in
bad-bar`, or `waiting for bad-bar` until the player first goes in.

The Renders page (DEBUG MODES > DEBUG RENDER, or `config/debug/renders.html`) has
a Friendly and a Neutral tab: a page for each character in `config/npc-assets.json`,
every frame of its idle and walk as drawn, with the file name under each.

## Settings

In `js/core/config.js` and `config/configuration.json`, with sliders in the debug
panel:

| Setting | Default | Is |
| --- | --- | --- |
| `npcIdleFPS` | 3 | idle frames a second |
| `npcWalkFPS` | 7 | walk frames a second |
| `npcTalkReach` | 100 | px across between the player's box and theirs, to talk, and how close a pacer's lane has to be to come over |
| `npcTalkDepth` | 36 | px of depth between their feet, to talk |

## Checking them

| Check | Says |
| --- | --- |
| the console, as the game loads | what in `config/npc-assets.json` will not work as written |
| `node scripts/checkAssetCase.js` | every suffix in `config/npc-assets.json`, resolved as the loader does, matches its file's case on disk |
| `node scripts/checkLevelDesign.js <target>` | a design's pool names are characters of the group's type, its `then` suits the type, its `in` names an interior, and its `talk` is written right |
| SANDBOX TEST `design-12-bar` | the Bad Bar's people, played: pacing, wandering and meeting, coming over, E: TALK, lines and a conversation whose question moves the design on ([sandbox.md](sandbox.md#the-level-design-steps)) |

## Planned

- Recoloring friendly and neutral characters with a pool entry's `render`, as
  enemies are.
- Friendly characters who follow the player, and neutral ones who flee a fight or
  react to being near one.
- A state removing a group, and more `then` words.
- Questions shown only when cases hold, conversations that change from state to
  state, and items given or taken by talking.
