# Level Layer Naming

A level is drawn in Adobe Illustrator and exported as one SVG. Illustrator writes
each layer's name out as the `id` of the matching SVG element, and the game reads
those ids. So the way a layer is named decides what it does: a walkable street, a
door into a building, a sign that animates, a gate that breaks.

This page covers everything a level SVG can say through its layer names. What
happens *when* (the gate breaks, then enemies come out of a door) is written in a
separate file, described in [level-design.md](level-design.md).

Also as a [quickstart](level-naming_quickstart.md) and a [cheatsheet](level-naming_cheatsheet.md).

## Files and folders

```text
assets/levels/<level>/
  level-<level>.svg          the level
  objects/                   frames and state art for its ANIMATE and BREAKABLE layers
  enterables/                interiors for its ENTERABLE and RESTRICTED layers
config/levels/<level>/
  level-design.json          when things happen (see level-design.md)
```

`theStreets` is the worked example throughout: `assets/levels/theStreets/level-theStreets.svg`.

## Exporting from Illustrator

Use **File > Export > Export As...**, choose SVG, and in the SVG options set
**Object IDs** to **Layer Names**. Without it the ids are generated and nothing
on this page works. The styling setting can stay on **Internal CSS**: the game
reads the `.cls-N` classes Illustrator writes into the file's `<style>` block.

Two things Illustrator does to names:

- **A space may come out as an underscore.** Every prefix below accepts `-` or `_`
  after it, so `ENTER building` exported as `ENTER_building` still works.
- **A duplicated name is numbered.** Two layers called `ENTER-building` export as
  `ENTER-building` and `ENTER-building-2` (the original name is kept in
  `data-name`). A numbered copy keeps its type, and a copied `ANIMATE-` layer shares
  the original's frames.
- **A name with brackets loses them in its id.** `ANIMATE.opacity(range: -20)`
  cannot be an id, so Illustrator keeps the name as typed in `data-name` and makes
  the id of what is left. The game reads those names from `data-name` first: see
  [Names with arguments](#names-with-arguments).

## Ids the scene is built from

| id | What it does |
| --- | --- |
| `field` | The walkable area: a rect, polygon or polyline. Movement, enemy spawns and object placement all stay inside it |
| `section_<n>` | A group that is one screen of the level, used in order from `section_1` |
| `border` | A rect inside a `section_<n>` group that sets that screen's slice. Without one, the slice comes from the section's own artwork |

A level with no `section_*` groups takes its screens from its `border` rects
instead, ordered left to right.

## Map ids

These ids give a level its behavior. Prefixes are **upper case and matched
exactly as written**, so ordinary art names such as `enter-sign` or
`object-shadow` never turn into behavior. The prefix is followed by `-` or `_`.

| id | Goes inside | What it does | In `theStreets` |
| --- | --- | --- | --- |
| `ENTERABLE-<name>` | anything | Something that can be entered. Its interior is `enterables/<name>.svg` (or the camelCase name) | `ENTERABLE-bad-bar` opens `enterables/badBar.svg` |
| `RESTRICTED-<name>` | anything | An `ENTERABLE` that starts locked. Same interior lookup | `RESTRICTED-import-export-warehouse` |
| `REQUIRE-case-<case>`, `REQUIRE-state-<state>` | `RESTRICTED` | What unlocks it. Can be an empty layer | (the warehouse uses the level design instead) |
| `REQUIRE-item-<item>` | `RESTRICTED` | Unlocks while the player carries that item ([inventory.md](inventory.md)) | |
| `ENTER-<type>` | `ENTERABLE` or `RESTRICTED` | The way in. `building` swaps to the interior, `exit` goes back out, `vehicle` is **planned** | `ENTER-building` |
| `OBJECT-<name>` | anything | An area with something to interact with. On its own, pressing E in it reports `interact:<name>` | `OBJECT-sign-bad-bar`, `OBJECT-parking-gate-box` |
| `ANIMATE-<asset-name>` | `OBJECT` | Drawn from frames `<asset-name>_0.svg`, `_1`, ... placed where the layer was | `ANIMATE-sign-badBar` plays `objects/sign-badBar_0..2.svg` |
| `BREAKABLE-<name>` | `OBJECT` | Cut out of the scenery: blocks movement, takes hits and breaks like a crate | `BREAKABLE-parking-gate-arm` |
| `INVENTORY-<item>` | `OBJECT` | An item lying there, for the player to take: its own art cut out of the scenery, or for an empty layer the item catalog's art | `INVENTORY-key`, in the warehouse interior |
| `EVENT-<name>` | anything | A trigger area. The player walking into it reports `event:<name>` | |
| `DEPTH-<name>` | anything | Art that stands on the ground: cut out of the scenery and drawn in depth order with the characters, so whoever stands above its bottom edge is behind it | `DEPTH-vehicle-red-i`, the parked red car |
| `negative-space` | inside `field` | A hole in the field that neither the player nor enemies can walk into | the parked red car |
| `MISSING-`, `SWITCH-`, `USABLE-` | `OBJECT` | **Planned.** Recognised and listed, with a "not built yet" warning | |
| `ANIMATE.opacity(range: <n>)` | anything | The layer blinks between its own opacity and `<n>` points off it; two values flicker ([ANIMATE.opacity](#animateopacity-blinks-and-flickers)) | `ANIMATE.opacity(range: -20)` around a ceiling bulb in the Bad Bar |
| `ANIMATE.rotate(x: ..., y: ..., direction: ..., degrees: <n>)` | anything | The layer swings, or spins, about a point of its box ([ANIMATE.rotate](#animaterotate-swings-and-spins)) | the Bad Bar's swinging ceiling light |
| `field-npc(<who>)` | anything | An area only the friendly or neutral characters it names stand in ([field-npc](#field-npc-where-characters-stand)) | `field-npc(BadBartender)`, the floor behind the Bad Bar's counter |

An id that looks like a map id but matches no rule, such as `ANIMTE-sign`, is
reported as a likely typo, and so is a name with brackets that matches no rule,
such as `feild-npc(BadBartender)`.

### ENTERABLE: buildings and other interiors

```text
ENTERABLE-corner-shop          the building
  ENTER-building               its door
  shop-front, shop-sign, ...   ordinary art
```

**Using a door.** The prompt `E: ENTER` shows over the player when they stand at
it. Pressing E goes through at once; pushing into the door (holding Up) does too,
after `CFG.enterHoldTime` (0.25 s). The player is in reach when the middle of their
body is over the door and their feet are within `CFG.enterDepthTol` (16 px) of its
depth.

**A door above the walkable area.** A door is drawn on a building's face and often
stops at the sidewalk while `#field` is the street below it, sometimes with a parked
car's `negative-space` in between. The door's reach runs down to the first ground
that can be stood on below it (inside the field, outside holes, at least 12 px
deep, within 200 px), so it can still be used. Coming back out, and anything that
comes out of the door, lands there too. Drawing a notch of `#field` up to the door
works as well: in `theStreets` the bar has one, the warehouse does not.

**Going in** fades to black over `CFG.enterFadeTime` (0.35 s), swaps the scene for
the interior, and fades back in. The scene left behind is kept, with its enemies,
breakables and pickups, and leaving the interior puts all of it back, with the
player just below the door they went in by. Arriving at a door never uses it
straight away: the player has to step out of its reach once first.

**Where the interior comes from**, first found wins:

1. the sandbox test's `"enterables"` entry for the name, a path inside the level folder
2. `enterables/<name>.svg`
3. `enterables/<camelCaseName>.svg` (`corner-shop` becomes `cornerShop.svg`)

An interior is laid out like the level it opens from: the same screen width and
height, and the same `objects/` folder for its own animated pieces. An interior
with no `ENTER-exit` of its own is left by walking into its left edge (a 96 px
strip, holding Left, or E).

An interior saved as a folder (for one with rooms of its own) is **planned**.

### RESTRICTED: locked doors

```text
RESTRICTED-storage-room
  REQUIRE-case-alarm-off       empty layer: unlocks when case "alarm-off" is true
  ENTER-building
```

A door inside a `RESTRICTED` layer is locked. Using it shows `E: LOCKED` and
reports `locked:<name>` on every try. It unlocks when its requirement holds:

| Requirement | Holds when |
| --- | --- |
| `REQUIRE-case-<case>` | that level design case is true |
| `REQUIRE-state-<state>` | that level design state has been entered |
| `REQUIRE-item-<item>` | the player carries that item |
| `"restricted": { "<name>": { "until": ... } }` in the level design | that trigger has held. This takes the place of any `REQUIRE-` layer |

Several `REQUIRE-` layers must all hold. A `RESTRICTED` layer with no requirement
anywhere stays locked, and the level map warns about it. Once unlocked it reports
`unlock:<name>` and stays unlocked for the rest of the run, in every scene.

### OBJECT: interaction areas

An `OBJECT-<name>` layer's box is an area. What sits inside it gives it behavior:
an `ANIMATE-`, `BREAKABLE-` or `INVENTORY-` layer. An `OBJECT` with none is an interaction
spot: standing in it shows `E: INTERACT`, and pressing E reports
`interact:<name>`. A level design can wait on that event.

### ANIMATE: frame animation

```text
OBJECT-neon-sign
  ANIMATE-neon-sign            frames: objects/neon-sign_0.svg, _1.svg, _2.svg
```

**Where the frames come from**, first found wins:

1. a numbered run in the level's own folder: `objects/<asset-name>_0.svg`, `_1`, ...
2. the same run in the shared `assets/objects/`
3. a single `objects/<asset-name>.svg`, then `assets/objects/<asset-name>.svg`

A run starts at `_0` and stops at the first missing number, up to 64 frames, so a
stray `_7.svg` never joins a 0 to 2 animation. A name that finds nothing is tried
again without a trailing `-<n>`, so a duplicated layer shares its frames.

**Placement.** Frame 0's artwork is lined up with the layer's artwork, scaled by
their widths, so frames can be exported on their own artboard with their own
padding. Every frame is drawn the way frame 0 measures: one animation is one
artboard exported several times. If the frame's text is set in a font the browser
lacks, the frame's view is widened so a wider fallback font is not cut off.

**How it plays** is set per level in the sandbox test's `levelMap.animate`, by the
asset name, then `default`, then the game's `CFG.levelAnimateMode` (`loop`) and
`CFG.levelAnimateFPS` (6):

| mode | Plays |
| --- | --- |
| `loop` | 0 1 2 0 1 2 ... |
| `yoyo` | out and back without repeating either end: 0 1 2 1 0 1 2 ... |
| `hold` | frame 0 only |

It reports `animate:<asset-name>` once it has shown a full cycle.

No frames found leaves the layer in the background, still drawn, with a warning.
One frame found draws it live but warns that there is nothing to animate.

### BREAKABLE: scenery that breaks

```text
OBJECT-crate-stack
  BREAKABLE-crate-stack        optional: objects/crate-stack_damaged.svg, _broken.svg
```

The layer is cut out of the background and drawn on its own. It blocks movement,
takes hits, and breaks after `CFG.objBreakHits` blows (3 by default), the way the
game's crates do, in splinters of its own fill colors. It reports
`break:<name>`.

State art is optional and goes in the level's `objects/` folder:

| File | Shown |
| --- | --- |
| `<name>_damaged.svg` | after the first hit. Without it the piece shakes as itself |
| `<name>_broken.svg` | once broken. Without it the piece is simply gone |

Export state art on an artboard the size of the piece it replaces. The cut-out
keeps 6 units of room around the piece's box for strokes, which Illustrator's
measurements leave out.

A tall breakable is drawn in depth order by its bottom edge; better ordering for
tall pieces is **planned**.

### INVENTORY: items to take

```text
OBJECT-tool-crate
  INVENTORY-crowbar            an empty rect where it lies, or the crowbar drawn in place
```

`<item>` is an id in the item catalog ([inventory.md](inventory.md#the-item-catalog));
a numbered copy (`INVENTORY-coin-2`) is the same item, so several can lie about.
Art drawn inside the layer is cut out of the background and drawn as the item
until it is taken. An empty layer, such as a rect with `fill="none"`, only marks
the spot, and the catalog's art stands there, bobbing, with a glint.

Standing at it shows `E: CHECK`; E says what it is and asks whether to take it.
Taking it reports `take:<item>`. An item taken stays taken for the run, in the
level and in every building.

### EVENT: trigger areas

An `EVENT-<name>` layer's box is an area on the ground. The first time the
player's feet are in it (walking or jumping across), it reports `event:<name>`,
once per run. On its own it does nothing else; a level design waits on it, for
example to start an ambush.

### DEPTH: art that stands on the ground

Scenery is painted under the characters, so without a `DEPTH-` name a character
walking behind a parked car is drawn over it, as if walking on its roof. A
`DEPTH-<name>` layer is cut out of the scenery and drawn with the characters, in
order of depth, by the bottom edge of its own box: whoever's feet are above that
edge is drawn behind it, and whoever's are below it is drawn in front.

```text
negative-space               the car's footprint, which nobody can walk into
DEPTH-vehicle-red-i          the car itself, drawn over whoever walks behind it
```

It can go anywhere and needs no `OBJECT`. Art nobody can walk through also needs a
`negative-space` hole, as `theStreets` gives its parked red car; art people walk
past, such as a lamp post, needs only the `DEPTH-` name. Keep `ANIMATE-`,
`BREAKABLE-` and `INVENTORY-` layers out of a `DEPTH-` layer: they are drawn on
their own, so inside it they would be drawn twice, which is warned about. A level
design cannot move a `DEPTH-` layer with `animate-layers`.

### negative-space: holes in the field

A `negative-space` layer (or `negative-space-2`, and so on) is a hole: nobody can
walk into it. Use a rect, polygon or polyline; any other shape is replaced by its
box, with a warning. It must sit inside `#field`, or movement around it breaks
(that is warned about too). Rushing enemies walk around holes; flanking and
holding enemies doing the same is **planned**.

Field left between a hole and the edge of `#field` stays walkable however thin it
is: where it is narrower than the border padding on both sides
(`CFG.fieldBorderPadding`), a character walks along its middle. In `theStreets` the
sidewalk behind the parked red car is such a strip.

## Names with arguments

Three names take arguments in brackets, and go on any layer: they need no
`OBJECT`.

| Name | What it does |
| --- | --- |
| `ANIMATE.opacity(range: -20)` | blinks the layer: its own opacity, then 20 lower, over and over |
| `ANIMATE.opacity(range: 10, 15)` | flickers it: changes of 10 to 15, at uneven beats |
| `ANIMATE.rotate(x: middle, y: top, direction: both, degrees: 30)` | swings it 30 degrees either way about the top middle of its box, like a lamp on its cord |
| `field-npc(BadBartender)` | marks an area only the bartender stands in |

`ANIMATE-<asset>` (frames, inside an `OBJECT`) and `ANIMATE.<effect>(...)` (an
effect, on any layer) are told apart by the character after `ANIMATE`. One layer
takes one effect.

### How Illustrator writes them

A name with brackets cannot be an id. Illustrator keeps the name as typed in
`data-name`, and makes the id of what is left once spaces and brackets go. A
space typed in front of the name is kept in `data-name` and becomes a leading
`_` in the id:

| Layer name, as typed | `data-name` | `id` |
| --- | --- | --- |
| `ANIMATE.opacity(range: -20)`, after a space | as typed, space included | `_ANIMATE.opacity_range:_-20_` |
| `ANIMATE.rotate(x: middle, y: top, direction: both, degrees: 30)` | as typed | `ANIMATE.rotate_x:_middle_y:_top_direction:_both_degrees:_30_` |
| `field-npc(BadBartender)` | as typed | `field-npc_BadBartender_` |
| a copy of `ANIMATE.opacity(range: -20)` | as typed | `_ANIMATE.opacity_range:_-20_-2` |

The game reads the name from `data-name`, trimmed, so the leading space does not
matter. A file saved without `data-name` still works: the same names are read
from the id, with each run of `_` read as a space and a copy's `-<n>` (after the
`_` that was the closing bracket) left off.

**Arguments** are `key: value`, separated by `,` or `;`, in any order. A value with
no `key:` adds to the key before it, so `range: 10, 15` is one key with two values.
Keys and words are read in any case (`Direction: COUNTER` is `direction: counter`);
numbers may be negative. `ANIMATE.` is upper case, as every map prefix is;
`field-npc` may be written in any case.

### ANIMATE.opacity: blinks and flickers

```text
ANIMATE.opacity(range: <n>)            a blink
ANIMATE.opacity(range: <a>, <b>)       a flicker
ANIMATE.opacity(range: <n>, fps: <n>)  at its own rate
```

**Its own opacity** is the named layer's own `opacity` (attribute, inline style or
class), 100 for a group with none. Art inside keeps its own: in the Bad Bar the
glow on the counter is drawn at 30 per cent inside a group at 100, so
`ANIMATE.opacity(range: 10)` on the group blinks it between 30 and 27.

**Amounts** are points of opacity, -100 to 100, from the layer's own. A positive
amount raises it, except on a layer at 100, which cannot go higher, so there it
lowers it. A negative amount always lowers. The result stays between 0 and 100.

| Name | On a layer at | Plays |
| --- | --- | --- |
| `ANIMATE.opacity(range: 10)` | 100 | 100, 90, 100, 90, ... |
| `ANIMATE.opacity(range: -40)` | 100 | 100, 60, 100, 60, ... |
| `ANIMATE.opacity(range: 15)` | 50 | 50, 65, 50, 65, ... |
| `ANIMATE.opacity(range: 10, 15)` | 100 | 100, then between 85 and 90, at uneven beats |
| `ANIMATE.opacity(range: -10, 15)` | 60 | 60, then anywhere between 50 and 75 |

**Beats.** The layer shows its own opacity for a beat, then the changed one for a
beat, in hard steps. A beat is 2/5 of the layer's fps in whole frames, at least 1:
2 frames at the sandbox's 6 fps (0.33 s), 4 at 10 (0.4 s).

**A flicker** draws each change between its two amounts, and each beat lasts from
half to one and a half beats (whole frames, at least 1), so it reads as a failing
bulb rather than a signal. Its beats come in a run of 12, played over and over,
drawn from a random seeded by the layer's id: a restart flickers the same way.

**Never more than three flashes a second.** No beat of a blink or a flicker is
shorter than 1/6 s, whatever the fps (WCAG 2.3.1).

**fps** is the layer's `fps:` argument, else the sandbox test's `levelMap.animate`
entry for the effect's name, then its `default`, then `CFG.levelAnimateFPS` (6),
the way `ANIMATE-` frames read theirs.

### ANIMATE.rotate: swings and spins

```text
ANIMATE.rotate(x: <left | middle | right>, y: <top | center | bottom>,
               direction: <both | clock | counter>, degrees: <n>, duration: <seconds>)
```

| Key | Means | Left out |
| --- | --- | --- |
| `x`, `y` | the point of the layer's box (at rest) it turns about: `x: middle, y: top` is the top middle, where a lamp's cord meets the ceiling | `middle`, `center` |
| `direction` | `both`: `degrees` either side of where the art draws it, out and back like a pendulum, slow at the ends (0, +30, 0, -30, 0). `clock`: out to `degrees` clockwise and back. `counter`: the same the other way | `both` |
| `degrees` | how far it turns. 360 or more turns round and round that way at a steady speed, for a fan or a wheel | required |
| `duration` | seconds of one whole swing, or one turn | the sandbox test's `levelMap.animate` entry for its name, then `default`, then `CFG.levelRotateCycle` (2.4) |

`degrees: 0` warns that nothing moves. A negative `degrees` is read as its size,
with a warning: `direction` says which way.

The layer turns in the art's own units, so it keeps its shape although the game
draws the art wider than it was drawn (an interior's 800 by 600 view of the Bad
Bar's art is about 12 per cent wider than the art).

### How effects play

- **An effect's name** is what it reports as, `animate:<name>`, and the key its
  `levelMap.animate` settings go under: its `name:` argument, else the id of the
  first element inside it with one (the art it wraps), else its own id. The Bad
  Bar's are `lamp-light-3`, `ligt-bulb-light-3`, `ligt-bulb-light-4` and
  `light-bulb-assembly-6`.
- **It is cut out of the background and redrawn in place**, in the same slices as
  a layer a level design moves, in paint order, so art Illustrator draws over it
  stays over it. The area it is redrawn in is its box for an opacity effect, and
  for a rotation the box turned through the whole swing (a full turn takes the
  circle through its farthest corner). It needs no level design, so a building's
  interior has its effects too.
- **On the wall clock**, as `ANIMATE-` frames are: a lamp keeps swinging under the
  pause screen and a conversation.
- **prefers-reduced-motion** holds every effect still, at rest.
- **`animate:<name>`** is reported once a full cycle has had time to play since its
  scene was entered: two beats of a blink, a flicker's run, one swing or turn. It
  is timed whether or not the effect is held still, so what a level design waits
  on never depends on that setting.

In the Bad Bar (`assets/levels/theStreets/enterables/badBar.svg`):

| Layer name | Wraps | Plays |
| --- | --- | --- |
| `ANIMATE.opacity(range: 10)` | `lamp-light-3`, the glow on the counter | blinks to 90 |
| `ANIMATE.opacity(range: -20)` | `ligt-bulb-light-3`, the nearest bulb on the right | blinks to 80 |
| `ANIMATE.opacity(range: -40)` | `ligt-bulb-light-4`, the farthest bulb on the left | blinks to 60 |
| `ANIMATE.rotate(x: middle, y: top, direction: both, degrees: 30)` | `light-bulb-assembly-6`, the nearest bulb on the left, cord and all | swings from the top of its cord |

### field-npc: where characters stand

```text
field-npc(BadBartender)        only the bartender
field-npc(neutral)             any neutral character
field-npc(BarGuy, BarGirl)     those two; field-npc([BarGuy, BarGirl]) reads the same
```

A `field-npc` layer is an area that only the friendly and neutral characters it
names stand in: character names from `config/npc-assets.json` (in any case), or a
type, `friendly` or `neutral`.

- **A shape** as `#field` is: a rect, polygon or polyline. Any other shape is
  replaced by its box, with a warning.
- **A character's own area** is the first `field-npc` that names it, else the first
  that names its type, else `#field`. It stays in it, and `negative-space` holes
  inside it are holes for it too.
- **Draw it outside `#field`.** The player's field never reaching it is what keeps
  the player out; one that overlaps `#field` warns. In the Bad Bar,
  `field-npc(BadBartender)` is the floor behind the counter, to the right of
  `#field`.

What the characters do there, and how they come to be in a level, is in
[npcs.md](npcs.md).

## Naming a layer by path

A level design names places by layer path, not by coordinates:

| Path | Means |
| --- | --- |
| `ENTER-building` | the first `ENTER-building` (or numbered copy) in the level |
| `RESTRICTED-storage-room/ENTER-building` | the `ENTER-building` whose nearest mapped parent is `RESTRICTED-storage-room` |

Each part matches an id exactly or with Illustrator's `-<n>` suffix. Parents are
matched up the chain of mapped layers, nearest first, so ordinary groups in
between do not count. Paths tell two doors of the same name apart; in
`theStreets` they are `RESTRICTED-import-export-warehouse/ENTER-building` and
`ENTERABLE-bad-bar/ENTER-building`.

## Events a level reports

What the layers report, in the form a level design and the sandbox checklist
wait on:

| Event | When |
| --- | --- |
| `animate:<asset-name>` | an `ANIMATE` piece has shown a full cycle |
| `animate:<name>` | an `ANIMATE.opacity` or `ANIMATE.rotate` effect has had time to play a full cycle (its name is the art it wraps, or its `name:`) |
| `animate:<layer>` | a layer the level design moves has got where it was sent ([level-design.md](level-design.md#moving-layers)) |
| `break:<name>` | a `BREAKABLE` piece breaks |
| `enter:<name>` | the player goes in through a door of that `ENTERABLE` or `RESTRICTED` |
| `exit:<name>` | the player comes back out of it |
| `interact:<name>` | E in an `OBJECT` area with nothing inside it |
| `event:<name>` | the player first steps into an `EVENT` area |
| `locked:<name>` | the player tries a locked `RESTRICTED` door (every try) |
| `unlock:<name>` | a `RESTRICTED` layer unlocks |
| `lock:<name>` | a `RESTRICTED` that follows a level design condition locks again ([level-design.md](level-design.md#restricted)) |
| `take:<item>` | the player takes an item lying there |

Each is reported once per run, except going through doors, `interact:`, `locked:`
and `take:`, which report every time. A level design adds reports of its own, and
of what the player does with items and on the command line
([level-design.md](level-design.md#reports)).

## Checking a level

With **Show Hitboxes** on in debug mode, every map id is outlined on the level
with its id: doors in green, objects in orange, animations in magenta,
breakables in yellow, items in cyan, holes in red, trigger areas in blue, locks in
pink, depth-sorted art in purple, planned layers in grey. An effect is outlined in
magenta too, labelled with what it does and the art it wraps (`ANIMATE.rotate
light-bulb-assembly-6`), with the area it can draw in dashed and the point it
turns about crossed. A `field-npc` area is outlined in teal, labelled with who
stands in it (`field-npc BadBartender`). The areas moved layers and effects are
redrawn in are dashed in pale cyan, labelled `MOVES` with what moves there.

SANDBOX TEST also prints the map as a table in the browser console (each id, its
kind, its parent and where it landed in the world), a table of its effects
(arguments, pivot, sweep, own opacity) and one of its `field-npc` areas, and warns
about anything that will not work as its name suggests:

- an id that looks like a map id but matches no rule (`ANIMTE-sign`)
- an `ENTERABLE` or `RESTRICTED` with no `ENTER-` door inside it
- a `RESTRICTED` with no `REQUIRE-` layer (fine when the level design names a condition)
- a `REQUIRE-` layer outside a `RESTRICTED`, or not written as `REQUIRE-<type>-<name>`
- two layers of one kind with the same name, whose events could not be told apart
- an `ENTER-` type that is not `building`, `exit` or `vehicle`
- an `ANIMATE` layer with no frames, or only one
- an `ANIMATE-`, `BREAKABLE-` or `INVENTORY-` layer inside a `DEPTH-` layer
- a hole outside `#field`, or a hole that is not a rect, polygon or polyline
- a layer with nothing to measure, such as an empty group
- a planned prefix (`SWITCH-lever`: recognised, but not built yet)
- an `INVENTORY-` layer naming an item the test's item catalog does not have (said
  when its scene is first entered)
- a name with brackets that matches no rule: `feild-npc(BadBartender)`,
  `ANIMATE_rotate(degrees: 30)` (which is not read as `ANIMATE-` frames either)

And about names with arguments, each under the name as typed:

| Warning | For |
| --- | --- |
| `flicker is not an effect; did you mean opacity?` | `ANIMATE.flicker(...)`: the effects are `opacity` and `rotate`. The layer does nothing |
| `degree is not a key of rotate; did you mean degrees?` | a key the effect does not take |
| `x: midle is not one of left, middle, right; did you mean middle?` | a word `x`, `y` or `direction` does not take; the default is used |
| `degrees: thirty is not a number` | a number that is not one |
| `range is points of opacity, -100 to 100` | a `range` outside that, held to it |
| `range takes one value (a blink) or two (a flicker)` | more than two values; the first two are read |
| `needs a range` / `needs degrees` | no `range` on an opacity effect, no `degrees` on a rotation. It does nothing |
| `degrees: 0, so nothing moves` | a rotation of 0 |
| `it is inside ANIMATE-sign, which is drawn on its own` | an effect inside an `ANIMATE-`, `BREAKABLE-`, `INVENTORY-` or `DEPTH-` layer, or holding one, or inside another effect. It does nothing |
| `reports animate:neon too; give one a name: argument` | two effects reporting the same name |
| `names nobody, so nobody stands in it` | `field-npc()` |
| `BadBartendr is no character in config/npc-assets.json and no type` | a `field-npc` name that is neither, with the nearest one offered |
| `overlaps #field, so the player can walk into it` | a `field-npc` drawn over the player's field |
| `names BarGuy, as ... does; BarGuy stands in ..., the first` | a character named by two areas |

A level design that moves an effect's art, or a layer holding an effect, with
`animate-layers` is told it cannot: the effect is drawn on its own.

`node scripts/checkLevelDesign.js <test> --layers` lists the same map without a
browser, each interior's included, with its effects (`ANIMATE.rotate
light-bulb-assembly-6`, its arguments and what it reports) and its character
areas (`field-npc_BadBartender_  for BadBartender`).

See [sandbox.md](sandbox.md) for setting up a test.

## Planned

- `ENTER-vehicle`: a different way of moving while driving
- `MISSING-`, `SWITCH-` and `USABLE-`
- an interior saved as a folder, with rooms of its own
- levels loaded from `config/levels.json` (today levels are tried in SANDBOX TEST)
- more effects (scale, a sliding loop, color), and an effect inside an effect
- a `field-npc` area inside `#field`, a hole for everyone it does not name
