# Level Design Cheatsheet

`config/levels/<level>/level-design.json`. Words below are `LEVEL_DESIGN_VOCAB` in
`js/level/level-design.js`. For the reasons behind each rule, see
[level-design.md](level-design.md); items are in [inventory.md](inventory.md).

## Shape

```json
{ "$schema": "../../schema/level-design.schema.json", "version": 1, "start": "a",
  "groups": { "enemy": { "<group>": { "pool", "order", "every", ... } },
              "friendly": { "<group>": { "in", "pool", "then" } }, "neutral": { ... } },
  "cases": { "x": false, "y": { "condition": "alive = 0" } },
  "restricted": { "<RESTRICTED name>": { "until": "<trigger>", "type": "once" } },
  "look": { "<layer, group or character name>": "what LOOK says" },
  "talk": { "<group, character or type>": ["a line", ...] or { "greet", "ask", "bye", "sequence", "pass", "fail" } },
  "states": { "a": { "svg", "set", "cases", "reset", "player", "spawn", "animate-layers", "characters", "next" } } }
```

## State keys

Entering a state: report `state:`, `reset`, `set`, `spawn`, `cases`, `animate-layers`, `player`.

| Key | Value |
| --- | --- |
| `svg` | `loads`, `none` (both: nothing), `layer-state-change`, `fade-out` |
| `set` | `{ "<case>": true or false }`; stops a case following a condition |
| `cases` | `{ "<case>": { "condition": "..." } }`: follows it from this state on |
| `reset` | `"level"`, or `["break:<n>", "animate:<layer>", "unlock:<n>", "case:<n>", "pass:<who>", "fail:<who>"]` |
| `player` | `spawn`, `after`, `animation`, `inventory`, `health` |
| `spawn` | `[ { group, type, count, pick, pool, order, from, in, animation, after, every, then, inherit, repeat } ]` |
| `animate-layers` | `[ { layer, position-x, position-y, type, duration, after } ]` |
| `characters` | a draft's `friendly`, `neutral`: write a spawn; `false` is fine |
| `next` | `[ { "on": "<trigger>", "when": { "<case>": true }, "to": "<state>" } ]`, first to fire wins; `on` optional with `when` |

## Player

| Key | Values |
| --- | --- |
| `spawn` | `left`, `right`, layer path |
| `after` | seconds off stage first |
| `animation` | `walk`, `idle` |
| `health` | `full`, `inherit`, `store` |
| `inventory` | `empty`, `inherit`, `store` (what the player carries) |

## Spawn group

| Key | Values | Default |
| --- | --- | --- |
| `group` | name; also the group under `groups` it spawns | required |
| `type` | `enemy`, `friendly`, `neutral` | required, unless under `groups` |
| `from` | layer path, or `edges` (enemies only) | required for enemies, here or in the group |
| `in` | an `ENTERABLE` or `RESTRICTED` name: waits until the player is inside it | the scene the player is in |
| `count` | 1 or more, or `[least, most]`, drawn anew each set | the pool's total, or 1 with no pool |
| `pick` | `random`, `in-order` | `random` |
| `pool` | names (id or art name, any case), or `{ "enemy", "count", "re-render", "render", "name" }`; for friendly and neutral, character names or `{ "character", "count", "name" }` | non-boss enemies with art; every character of the type |
| `order` | `random`, `sequence`, `reverse`, `same` (`load`), or `[names]` | `same` after a door, else as picked |
| `animation` | `walk`, `idle` | `walk` |
| `after`, `every` | seconds (`timeout` read as `every`) | 0 |
| `then` | enemies: `fight`, `flee`. Friendly and neutral: `pace`, `wander`, `stand` (alone in its area: the middle of its front) | `fight`; `pace` (friendly), `wander` (neutral) |
| `inherit` | `true`: the last spawn's members still standing come back (enemies only) | |
| `repeat` | `true`: a new set each time the last falls; a number: that many sets in all (enemies only) | `false` |

**Endless sets** (`repeat`): the next set is drawn anew and comes out after `after`;
`every` is between members. Each set reports `spawn:` and `defeated:`. Leaving the
scene lets the set go; coming back starts a fresh one. `alive` counts only its
members standing where the player is.

**`spawn(<type>, <group>)` layers** in the art start a group under `groups` of that
type: on entering the scene (unless running there), or when its `OBJECT-` trigger
reaches it. Out of the layer's foot; each layer is its own run.

`groups.<type>.<name>` takes every spawn key but `group` and `type`; a state's spawn
wins key by key, lists replaced whole. A pool entry's `render` recolors parts by
tone (`vest-mid` takes the palette's `mid`); palettes are `config/palettes.json`.
Its enemy's id is `<id>~<part>=<palette>,...`.

## Friendly and neutral

Characters from `config/npc-assets.json` ([npcs.md](npcs.md)). No `from`: already
where the art puts them, in their own area (`field-npc`, else `#field`), when the
player walks in. They stay in their scene for the run; `alive`, `defeated:` and
`fled:` never count them; a group started again keeps them. RESTART and
`"reset": "level"` clear them. Reports `spawn:<group>` when they appear.

## Talk

| Value | Is |
| --- | --- |
| `["a", "b"]` | a line at random, never the same twice running |
| `greet` | said first |
| `ask` | 1 to 3 `{ "say", "reply", "set" }`; `say` up to 48 characters; `set` gives declared cases `true`/`false` when picked |
| `bye` | `{ "say", "reply" }`, the last choice (Esc), closes the window |
| `sequence` | questions by `name`, to ask in this order in one conversation; any other question fails; `bye` before the end forgets |
| `pass` | `{ "reply", "fetch": "<item>", "wait": 1, "give", "after" }`: runs off, comes back, hands the item over; `pass:<who>` |
| `fail` | `{ "reply", "flee": "<layer>" }`: shocked, runs to the layer's foot, gone for the run; `fail:<who>` |

A question in a `sequence` has a `name`; the last may leave out `reply`.

Keyed by group, else character name (any case), else type; most specific wins.
None: "They nod and get back to work." (friendly), "They ignore you." (neutral),
with a warning. E: TALK beside them, or TALK on the command line. Reports
`talk:<group>` every time.

## Conditions

`"<case>": { "condition": "<source>[:<name>] [<op> <n>]" }`, read every frame.

| Source | Counts | No op |
| --- | --- | --- |
| `alive` | enemies in play, in every scene, with started groups' members still to come (never friendly or neutral) | at least 1 |
| `alive:<group>` | still to beat (before it starts: all it will bring) | at least 1 |
| `fled:<group>` | ran off | at least 1 |
| `inventory:<item>`, `inventory` | carried | at least 1 |
| `case:<name>`, `state:<name>` | true; entered (no op) | |
| `pass:<who>`, `fail:<who>` | who passed, or failed, this run (no op) | |

Ops: `=` `==` `!=` `<` `<=` `>` `>=`.

## Restricted

`until` + `type`: `once` (default, stays open) or `condition` (open while it holds;
locking again reports `lock:<name>`).

## Moving layer

| Key | Values | Default |
| --- | --- | --- |
| `layer` | any layer's name, or `parent/name` | required |
| `position-x`, `position-y` | level SVG units from where the art draws it; `0` is back | stays put |
| `type` | `linear`, `ease-in`, `ease-out`, `ease-in-out` | `linear` |
| `duration`, `after` | seconds | 0 |

Keeps its stacking order. Reports `animate:<layer>` on arrival. Not an `ANIMATE-` or
`BREAKABLE-` piece, nor inside or around another moving layer.

## Triggers

| Kind | Fires | In `next` |
| --- | --- | --- |
| `animate:` `break:` `enter:` `exit:` `interact:` `event:` `locked:` `unlock:` `lock:` `trigger:` | level reports it (`trigger:<name>`: an `OBJECT-` trigger fired) | event: while state is current |
| `spawn:<group>` `defeated:<group>` `fled:<group>` `arrive:<state>` | design reports it | event: while state is current |
| `take:` `use:` `drop:` `combine:` `<item>`, `look:<name>`, `talk:<name>` | the player does it (`talk:<group>` by E: TALK too) | event: while state is current |
| `pass:<who>` `fail:<who>` | once per run: a character asked in order or out of order; an `OBJECT-` used, a `BREAKABLE-` broken, an item taken, a door unlocked or entered (pass) or found locked (fail) | event: while state is current |
| `case:<name>` | case is true | condition |
| `state:<name>` | state was entered | condition |

`<who>` is a character's group, else its name; either is heard.

`until` holds once its trigger has ever held (unless `"type": "condition"`). Max 16
state moves per frame.

## Reports

`state:<name>` · `case:<name>` (becomes true) · `spawn:<group>` (first out) ·
`defeated:<group>` (the last one falls) · `fled:<group>` (all gone, some ran) · `arrive:<state>`
(player in place) · `unlock:<name>` · `lock:<name>` · `animate:<layer>` (a moving
layer arrived) · `pass:<who>` · `fail:<who>` · `trigger:<name>`. Once per run each,
except what can happen again: a group starting again, an endless set's next set, a
`reset`, a lock locking again, a case turning false. Player events, and
`talk:<group>`: every time.

## Drafts

No `version`: converted in memory, changes noted, v1 printed to the console.
`set-case` → `set`, `characters.player` → `player`, `characters.enemy` → spawn group
`<state>-enemies`, `characters.neutral` (or `friendly`) → spawn group
`<state>-neutral` of that type, `"2 seconds"` → `2`, `"a, b"` → `"a/b"`, `events` → `next` on the
state before, a `pick` list → `pool`, `"Name:render([part.background(palette)])"` →
`{ "enemy", "render" }`, `{ "enemy": { "name" } }` → flat, `timeout` → `every`,
`"x": "condition"` + `"conditional": "length=0"` → `{ "condition": "alive = 0" }`.

## Check it

SANDBOX TEST status line: `design: N warnings`; console lists them with "did you
mean". **Show Hitboxes**: state box bottom-left (cases with their conditions, groups,
friendly and neutral groups, what is carried). `node scripts/checkLevelDesignVocab.js`.
`--matrix`: talking to people says something (never a gap); a question's `set` is
its own action, `ask <group> #<n>`; a `sequence` gives `ask <group> in order` and
`ask <group> out of order`; doors inside interiors are followed, and an item an
`OBJECT-` trigger holds counts once its pass or fail has happened.
