# Level design vocabulary

Every name the engine reads, and nothing else: written from `LEVEL_DESIGN_VOCAB`
(`js/level/level-design.js`) and `LEVEL_MAP_RULES` (`js/level/level-map.js`) by

```sh
node scripts/checkLevelDesign.js --vocabulary skills/level-design/references/vocabulary.md
```

Do not edit it by hand: `node scripts/checkLevelDesignVocab.js` fails while it is out
of date. A name that is not here is either planned (see `patterns.md`) or a typo.

## Layer names (the art)

Matched case-sensitively, with `-` or `_` after the prefix. Illustrator's `-<n>`
copies (`ENTER-building-2`) match their base name in a layer path.

| Layer | Kind |
| --- | --- |
| `ENTERABLE(animate)-<name>` | enterable |
| `RESTRICTED(animate)-<name>` | enterable, locked at first |
| `ENTERABLE-<name>` | enterable |
| `RESTRICTED-<name>` | enterable, locked at first |
| `REQUIRE-<type>-<name>` | require |
| `ENTER-<type>` | door (hotspot) |
| `OBJECT-<name>` | object |
| `ANIMATE-<asset>` | animate |
| `BREAKABLE-<name>` | breakable |
| `EVENT-<name>` | event |
| `INVENTORY-<item>` | item |
| `DEPTH-<name>` | depth |
| `MISSING-<name>` | reserved: recognised, warned about, planned |
| `SWITCH-<name>` | reserved: recognised, warned about, planned |
| `USABLE-<name>` | reserved: recognised, warned about, planned |
| `negative-space` | hole |
| `ANIMATE.<effect>(<key>: <value>, ...)` | effect, on any layer |
| `field-npc(<who>)` | an area only the characters it names stand in |
| `<modifier>(<words>)` | modifier, an empty layer: `require`, `type`, `delay`, `duration`, `mode`, `triggered`, `spawn` |

Modifier words: `type()` `level`, `cut-scene`; `mode()` `loop`, `yoyo`, `sequence`, `hold`; `triggered(<who>, <outcome>)` `pass`, `fail`; `spawn(<type>, <name>)` `enemy`, `friendly`, `neutral`, `item`; `require()` `keypress`, `inventory-item: <item>`; `delay()` and `duration()` seconds.

`REQUIRE-<type>` types: `case`, `state`, `item`. `ENTER-<type>` types: `building`, `vehicle`, `exit`.

Names with arguments are read from the name as typed (`data-name`), then from the id
Illustrator made of it. Arguments are `key: value`, separated by `,` or `;`; a value
with no key adds to the key before it.

| Effect | Keys | Words |
| --- | --- | --- |
| `ANIMATE.opacity` | `range`, `fps`, `name` (needs `range`) | - |
| `ANIMATE.rotate` | `x`, `y`, `direction`, `degrees`, `duration`, `name` (needs `degrees`) | x: left, middle, right; y: top, center, bottom; direction: both, clock, counter |
| `ANIMATE.scale` | `type`, `orientation`, `x`, `y`, `percent`, `divider`, `duration`, `delay`, `ease`, `name` (needs percent or divider; duration (here or in a duration() above it); orientation with type: 1d) | type: 2d, 1d; orientation: x, y; x: left, middle, right; y: top, center, bottom; ease: linear, ease-in, ease-out, ease-in-out |
| `ANIMATE.zoom` | `type`, `x`, `y`, `percent`, `divider`, `duration`, `delay`, `name` (needs percent or divider; duration (here or in a duration() above it)) | type: in, out; x: left, middle, right; y: top, center, bottom |

`field-npc(<who>)` names characters from `config/npc-assets.json`, or a type: `friendly`, `neutral`.

## Design file keys

| Object | Keys |
| --- | --- |
| the file | `$schema`, `version`, `start`, `groups`, `cases`, `restricted`, `look`, `talk`, `states` |
| a state | `svg`, `set`, `cases`, `reset`, `player`, `spawn`, `animate-layers`, `characters`, `next` |
| a state's `player` | `spawn`, `after`, `animation`, `inventory`, `health` |
| a spawn (a state's `spawn` entry) | `group`, `type`, `count`, `pick`, `pool`, `order`, `from`, `in`, `animation`, `after`, `every`, `then`, `inherit`, `repeat` |
| a group under `groups` > `<type>` | `count`, `pick`, `pool`, `order`, `from`, `in`, `animation`, `after`, `every`, `then`, `inherit`, `repeat` |
| a `pool` entry written as an object | `enemy`, `character`, `render`, `count`, `re-render`, `name` |
| a `next` step | `on`, `when`, `to` |
| a `restricted` entry | `until`, `type` |
| a case that follows a condition | `condition` |
| an `animate-layers` move | `layer`, `position-x`, `position-y`, `type`, `duration`, `after` |
| a state's `characters` (a draft's form: write a spawn) | `friendly`, `neutral` |
| a `talk` conversation | `greet`, `ask`, `bye`, `sequence`, `pass`, `fail` |
| a conversation's `ask` question | `say`, `reply`, `set`, `name` |
| a conversation's `pass` (asked in order) | `reply`, `fetch`, `wait`, `give`, `after` |
| a conversation's `fail` (asked out of order) | `reply`, `flee` |

Also read: `timeout` as `every`.

## Values

| Key | Values |
| --- | --- |
| `svg` | `loads`, `layer-state-change`, `fade-out`, `none` |
| `player.spawn` | `left`, `right`, or a layer path |
| `player.animation`, a spawn's `animation` | `walk`, `idle` |
| `player.inventory` | `empty`, `inherit`, `store` |
| `player.health` | `full`, `inherit`, `store` |
| a spawn's `type`, a group's type | `enemy`, `friendly`, `neutral` |
| `pick` | `random`, `in-order` |
| `order` | `random`, `sequence`, `reverse`, `same`, `load`, or a list of pool entry names |
| `then` (an enemy group) | `fight`, `flee` |
| `then` (a friendly or neutral group) | `pace`, `wander`, `stand` |
| `from` (besides a layer path) | `edges` |
| a `restricted` entry's `type` | `once`, `condition` |
| `reset` list kinds | `break`, `animate`, `unlock`, `case`, `pass`, `fail` (as `<kind>:<name>`) |
| `reset` (all of it) | `level` |
| an `animate-layers` move's `type` | `linear`, `ease-in`, `ease-out`, `ease-in-out` |

## Conditions

A case can follow a condition: `{ "condition": "<source>[:<name>] [<op> <whole number>]" }`.

| | |
| --- | --- |
| sources that count | `alive`, `fled`, `inventory` (no op: at least 1) |
| sources that are true or false | `case`, `state`, `pass`, `fail` |
| ops | `=`, `==`, `!=`, `<`, `<=`, `>`, `>=` |

## Triggers

What `on` and `until` name, as `<kind>:<key>`.

| Reported by | Kinds |
| --- | --- |
| the level map | `animate`, `break`, `enter`, `exit`, `interact`, `event`, `locked`, `unlock`, `lock`, `trigger` |
| the director | `spawn`, `defeated`, `fled`, `arrive` |
| the player | `take`, `use`, `drop`, `combine`, `look`, `talk` |
| who passes or fails, once per run | `pass`, `fail` |
| conditions (true while they hold) | `case`, `state` |

Kinds whose key is an item in the catalog: `take`, `use`, `drop`, `combine`.

## Reports

What the director reports, for checklists: `state`, `case`, `spawn`, `defeated`, `fled`, `arrive`, `unlock`, `lock`.

Format version: `1`.
