# Level Naming Cheatsheet

For the reasons behind each rule, see [level-naming.md](level-naming.md).

## Export

Illustrator SVG export, **Object IDs: Layer Names**. Prefixes are upper case;
`-` or `_` after them. `-2`, `-3` copies keep their type. Codes are read back:
`_x2C_` a comma, `_x28_` `(`, `_x29_` `)`; `x2C` without its underscores is read as
`x,` and warned about.

## Scene

| id | Is |
| --- | --- |
| `field` | walkable area (rect, polygon, polyline) |
| `section_<n>` | one screen, in order from `section_1` |
| `border` | rect in a section: that screen's slice. A wide interior without them is squeezed into one screen (warned) |
| `negative-space` | hole inside `field` |

## Map ids

| id | Inside | Does | Reports |
| --- | --- | --- | --- |
| `ENTERABLE-<name>` | any | enterable; interior `enterables/<name>.svg` or camelCase | `enter:` / `exit:<name>` |
| `RESTRICTED-<name>` | any | enterable, locked | `locked:` / `unlock:<name>` |
| `ENTERABLE(animate)-<name>` | any | a door that opens: its own box is the way in; `require()` inside; plays its timeline, then goes through | `enter:` / `exit:<name>` |
| `RESTRICTED(animate)-<name>` | any | the same, locked until its `REQUIRE-` or the design's `restricted` | `locked:` / `unlock:<name>` |
| `REQUIRE-case-<c>` | `RESTRICTED` | unlock when case is true | |
| `REQUIRE-state-<s>` | `RESTRICTED` | unlock once state entered | |
| `REQUIRE-item-<i>` | `RESTRICTED` | unlock while the player carries it | |
| `ENTER-building` | enterable | door to the interior | |
| `ENTER-exit` | interior | way back out (else: left edge) | |
| `OBJECT-<name>` | any | area; empty one: E reports; with a `triggered()`: a trigger | `interact:<name>`; `trigger:<name>` |
| `ANIMATE-<asset>` | `OBJECT` | frames `objects/<asset>_0.svg`... | `animate:<asset>` |
| `BREAKABLE-<name>` | `OBJECT` | cut out, breaks; `_damaged`, `_broken` art | `break:<name>` |
| `INVENTORY-<item>` | `OBJECT` | an item to take (E: CHECK); empty layer: the catalog's art | `take:<item>` |
| `EVENT-<name>` | any | trigger area | `event:<name>` |
| `DEPTH-<name>` | any | stands on the ground: drawn behind whoever is below its bottom edge, over whoever is above it | |

**Planned:** `ENTER-vehicle`, `MISSING-`, `SWITCH-`, `USABLE-`. Items: [inventory.md](inventory.md).

## Names with arguments

On any layer. Read from `data-name` (as typed, trimmed), else from the id
(`_ANIMATE.opacity_range:_-20_`). `key: value`, `,` or `;` between, any case; a
value with no key adds to the key before it.

| Name | Does | Reports |
| --- | --- | --- |
| `ANIMATE.opacity(range: <n>)` | blinks: own opacity, then `<n>` points off it | `animate:<name>` |
| `ANIMATE.opacity(range: <a>, <b>)` | flickers: changes between `<a>` and `<b>`, uneven beats | `animate:<name>` |
| `ANIMATE.rotate(x:, y:, direction:, degrees:)` | swings (or spins, 360+) about that point of its box | `animate:<name>` |
| `ANIMATE.scale(type:, percent: or divider:, duration:)` | grows or shrinks once about that point, then holds | `animate:<name>` at its end size |
| `ANIMATE.zoom(type:, percent: or divider:, duration:)` | the view closes in on that point; in an animated door or a cut-scene only | |
| `field-npc(<who>)` | area only those characters stand in: names, `friendly`, `neutral` | |

| Key | Values | Left out |
| --- | --- | --- |
| `range` | -100 to 100, one or two | required |
| `fps` | frames a second | `levelMap.animate` by name, `default`, then 6 |
| `x` / `y` | `left` `middle` `right` / `top` `center` `bottom` | `middle` / `center` |
| `direction` | `both` (either side), `clock`, `counter` | `both` |
| `degrees` | how far; 360+ spins | required |
| `duration` | seconds a swing or turn; a scale's or zoom's length | swing: `levelMap.animate`, `default`, then 2.4; scale, zoom: required, here or `duration()` |
| `type` | scale: `2d`, `1d`; zoom: `in`, `out` | `2d` / `in` |
| `orientation` | `x` (width), `y` (height), with `1d` | required with `1d` |
| `percent` / `divider` | end size as a percent / drawn size divided by it | one required; both: `percent` |
| `delay` | seconds before a scale or zoom starts | 0, or `delay()` |
| `ease` | `linear`, `ease-in`, `ease-out`, `ease-in-out` (scale) | `linear` |
| `name` | what it reports as | the id of the art inside it |

Positive raises, but lowers a layer at 100; negative lowers. A beat is 2/5 of
the fps in frames, never under 1/6 s. Wall clock; still under reduced motion (a
scale shows its end, no zoom). `field-npc`: rect, polygon, polyline; where it
overlaps `#field`, a hole for everyone it does not name. A character's area:
the first naming it, else its type, else `#field` ([npcs.md](npcs.md)).

## Modifier layers

Empty layers (an empty group, a rect with no fill), named like a call.

| Name | In | Means |
| --- | --- | --- |
| `require(keypress)` | animated door | the interact key opens it |
| `require(inventory-item: <item>)` | animated door | walking in (Up) carrying it; without it `LOCKED` |
| `require(keypress, inventory-item: <item>)` | animated door | the key while carrying it |
| `type(cut-scene)` / `type(level)` | door, trigger | how its timeline plays; `level` default |
| `delay(<s>)` | beside a timed layer | wait before the next timed layer below |
| `duration(<s>)` | beside a timed layer | how long the next one takes |
| `mode(loop / yoyo / sequence / hold)` | beside a timed layer | how the next one plays |
| `triggered(<who>, pass / fail)` | `OBJECT-` | makes it a trigger |
| `spawn(enemy / friendly / neutral, <group>)` | trigger, or anywhere | that design group comes out at the layer's foot |
| `spawn(item, <item>)` | trigger, or anywhere | that item lies at the layer's foot |

**Timed layers:** `ANIMATE-` frames, `ANIMATE.scale`, `ANIMATE.zoom`, the start of
`ANIMATE.opacity` and `ANIMATE.rotate`, `spawn()`, an `INVENTORY-` in a trigger.
**Order:** Layers panel, top to bottom; a modifier is for the next timed layer below
it in its group; a name's own argument wins. **Timeline** (door or trigger): one
after another, each `delay` from the end of the one before.

## Doors, cut-scenes, triggers

| | |
| --- | --- |
| use | E, or hold Up 0.25 s; keys as SETTINGS > CONTROLS sets them |
| reach | body over the door, feet within 16 px; runs down to ground below a raised door |
| fade | 0.35 s out, 0.35 s in |
| animated door | timeline, fade, swap; effects at rest again, shut on coming back |
| cut-scene | bars 12% top and bottom (0.3 s), HUD out, camera to the door (0.4 s), timeline, fade; nothing else moves |
| skip | after 0.3 s: interact, punch, Enter or Escape |
| reduced motion | bars without sliding, no zoom, scale at its end, then the fade |
| trigger | contents wait (frames unseen, effects at rest, items absent, spawns not started); fires once its who passes or fails, with the player in its scene; stays fired for the run |
| `spawn()` | in a trigger: when its timeline reaches it; else on entering the scene; one run per layer's scene |

**Who passes and fails:** a character asked in order, or out of order
([npcs.md](npcs.md#questions-in-order)); `OBJECT-` by `interact:`, `BREAKABLE-` by `break:`, an
enterable by `unlock:` or entering (fails by `locked:`), an `INVENTORY-` by `take:`.
Reported as `pass:<who>` and `fail:<who>`, once per run.

## Files

| Put | In |
| --- | --- |
| level | `assets/levels/<level>/level-<level>.svg` |
| animation frames | `assets/levels/<level>/objects/<asset>_0.svg`, `_1`, ... (or `assets/objects/`) |
| breakable state art | `assets/levels/<level>/objects/<name>_damaged.svg`, `<name>_broken.svg` |
| interior | `assets/levels/<level>/enterables/<name>.svg` |
| an interior's own frames | `assets/levels/<level>/enterables/objects/` (then the level's) |
| an interior inside it | `assets/levels/<level>/enterables/enterables/<name>.svg` |
| level design | `config/levels/<level>/level-design.json` |

## Paths

`PARENT/CHILD`, by mapped parents: `RESTRICTED-storage-room/ENTER-building`.

## Check it

Debug mode, **Show Hitboxes**: every map id outlined; effects in magenta with
their sweep dashed and pivot crossed, `field-npc` areas in teal, triggers in
orange (dashed until they fire), modifier layers, scale and zoom in grey. SANDBOX
TEST: console table plus warnings for typos and missing pieces.
`node scripts/checkLevelDesign.js <test> --layers` lists doors and their
timelines, triggers, `spawn()` layers, effects and character areas, interiors and
the interiors inside them included.
