# Level Naming Cheatsheet

For the reasons behind each rule, see [level-naming.md](level-naming.md).

## Export

Illustrator SVG export, **Object IDs: Layer Names**. Prefixes are upper case;
`-` or `_` after them. `-2`, `-3` copies keep their type.

## Scene

| id | Is |
| --- | --- |
| `field` | walkable area (rect, polygon, polyline) |
| `section_<n>` | one screen, in order from `section_1` |
| `border` | rect in a section: that screen's slice |
| `negative-space` | hole inside `field` |

## Map ids

| id | Inside | Does | Reports |
| --- | --- | --- | --- |
| `ENTERABLE-<name>` | any | enterable; interior `enterables/<name>.svg` or camelCase | `enter:` / `exit:<name>` |
| `RESTRICTED-<name>` | any | enterable, locked | `locked:` / `unlock:<name>` |
| `REQUIRE-case-<c>` | `RESTRICTED` | unlock when case is true | |
| `REQUIRE-state-<s>` | `RESTRICTED` | unlock once state entered | |
| `REQUIRE-item-<i>` | `RESTRICTED` | unlock while the player carries it | |
| `ENTER-building` | enterable | door to the interior | |
| `ENTER-exit` | interior | way back out (else: left edge) | |
| `OBJECT-<name>` | any | area; empty one: E reports | `interact:<name>` |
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
| `field-npc(<who>)` | area only those characters stand in: names, `friendly`, `neutral` | |

| Key | Values | Left out |
| --- | --- | --- |
| `range` | -100 to 100, one or two | required |
| `fps` | frames a second | `levelMap.animate` by name, `default`, then 6 |
| `x` / `y` | `left` `middle` `right` / `top` `center` `bottom` | `middle` / `center` |
| `direction` | `both` (either side), `clock`, `counter` | `both` |
| `degrees` | how far; 360+ spins | required |
| `duration` | seconds a swing or turn | `levelMap.animate` by name, `default`, then 2.4 |
| `name` | what it reports as | the id of the art inside it |

Positive raises, but lowers a layer at 100; negative lowers. A beat is 2/5 of
the fps in frames, never under 1/6 s. Wall clock; still under reduced motion.
`field-npc`: rect, polygon, polyline, drawn outside `#field`. A character's area:
the first naming it, else its type, else `#field` ([npcs.md](npcs.md)).

## Files

| Put | In |
| --- | --- |
| level | `assets/levels/<level>/level-<level>.svg` |
| animation frames | `assets/levels/<level>/objects/<asset>_0.svg`, `_1`, ... (or `assets/objects/`) |
| breakable state art | `assets/levels/<level>/objects/<name>_damaged.svg`, `<name>_broken.svg` |
| interior | `assets/levels/<level>/enterables/<name>.svg` |
| level design | `config/levels/<level>/level-design.json` |

## Paths

`PARENT/CHILD`, by mapped parents: `RESTRICTED-storage-room/ENTER-building`.

## Doors

| | |
| --- | --- |
| use | E, or hold Up 0.25 s |
| reach | body over the door, feet within 16 px; runs down to ground below a raised door |
| fade | 0.35 s out, 0.35 s in |

## Check it

Debug mode, **Show Hitboxes**: every map id outlined; effects in magenta with
their sweep dashed and pivot crossed, `field-npc` areas in teal. SANDBOX TEST:
console table plus warnings for typos and missing pieces.
`node scripts/checkLevelDesign.js <test> --layers` lists effects and character
areas, interiors included.
