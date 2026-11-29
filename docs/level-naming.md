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
    objects/                 frames and state art for those interiors' own layers
    enterables/              interiors that open from those interiors
config/levels/<level>/
  level-design.json          when things happen (see level-design.md)
```

`theStreets` is the worked example throughout: `assets/levels/theStreets/level-theStreets.svg`,
with the Bad Bar and the warehouse's front office in `enterables/`, and the
warehouse floor, which opens from the office, in `enterables/enterables/`.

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
- **Some punctuation comes out as a code.** A comma can be written `_x2C_`, and a
  bracket `_x28_` or `_x29_`. The game reads each code as what it stands for:
  see [Illustrator's codes](#illustrators-codes).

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
| `ENTERABLE(animate)-<name>`, `RESTRICTED(animate)-<name>` | anything | A door that opens: its own box is the way in, it plays the animation inside it, then goes through. No `ENTER-` is needed; a `require()` says what opens it ([ENTERABLE(animate)](#enterableanimate-doors-that-open)) | `ENTERABLE(animate)-warehouse`, the front office's double doors onto the warehouse floor |
| `REQUIRE-case-<case>`, `REQUIRE-state-<state>` | `RESTRICTED` | What unlocks it. Can be an empty layer | (the warehouse uses the level design instead) |
| `REQUIRE-item-<item>` | `RESTRICTED` | Unlocks while the player carries that item ([inventory.md](inventory.md)) | |
| `ENTER-<type>` | `ENTERABLE` or `RESTRICTED` | The way in. `building` swaps to the interior, `exit` goes back out, `vehicle` is **planned** | `ENTER-building` |
| `OBJECT-<name>` | anything | An area with something to interact with. On its own, pressing E in it reports `interact:<name>`. Holding a `triggered()`, it is a trigger ([Triggers](#triggers)) | `OBJECT-sign-bad-bar`, `OBJECT-parking-gate-box`; `OBJECT-trigger`, the office's alarm |
| `ANIMATE-<asset-name>` | `OBJECT` | Drawn from frames `<asset-name>_0.svg`, `_1`, ... placed where the layer was | `ANIMATE-sign-badBar` plays `objects/sign-badBar_0..2.svg` |
| `BREAKABLE-<name>` | `OBJECT` | Cut out of the scenery: blocks movement, takes hits and breaks like a crate | `BREAKABLE-parking-gate-arm` |
| `INVENTORY-<item>` | `OBJECT` | An item lying there, for the player to take: its own art cut out of the scenery, or for an empty layer the item catalog's art | `INVENTORY-key`, in the warehouse interior |
| `EVENT-<name>` | anything | A trigger area. The player walking into it reports `event:<name>` | |
| `DEPTH-<name>` | anything | Art that stands on the ground: cut out of the scenery and drawn in depth order with the characters, so whoever stands above its bottom edge is behind it | `DEPTH-vehicle-red-i`, the parked red car; `DEPTH-desk`, the office desk |
| `negative-space` | inside `field` | A hole in the field that neither the player nor enemies can walk into | the parked red car |
| `MISSING-`, `SWITCH-`, `USABLE-` | `OBJECT` | **Planned.** Recognised and listed, with a "not built yet" warning | |
| `ANIMATE.opacity(range: <n>)` | anything | The layer blinks between its own opacity and `<n>` points off it; two values flicker ([ANIMATE.opacity](#animateopacity-blinks-and-flickers)) | `ANIMATE.opacity(range: -20)` around a ceiling bulb in the Bad Bar |
| `ANIMATE.rotate(x: ..., y: ..., direction: ..., degrees: <n>)` | anything | The layer swings, or spins, about a point of its box ([ANIMATE.rotate](#animaterotate-swings-and-spins)) | the Bad Bar's swinging ceiling light |
| `ANIMATE.scale(type: ..., percent: <n> or divider: <n>, duration: <s>)` | anything | The layer grows or shrinks once, about a point of its box ([ANIMATE.scale](#animatescale-grows-and-shrinks)) | the office's right-hand door folding back to a third |
| `ANIMATE.zoom(type: in, percent: <n>, duration: <s>)` | an animated door or a cut-scene | The view closes in on a point of the layer's box; the layer itself is drawn as it is ([ANIMATE.zoom](#animatezoom-closes-in)) | the view closing in on the office's doorway |
| `field-npc(<who>)` | anything | An area only the friendly or neutral characters it names stand in ([field-npc](#field-npc-where-characters-stand)) | `field-npc(BadBartender)`, the floor behind the Bad Bar's counter; `field-npc(SecretiveSecretary)`, behind the office desk |
| `require()`, `type()`, `delay()`, `duration()`, `mode()`, `triggered()`, `spawn()` | an animated door, a trigger, or beside a timed layer | Empty layers that say how a door opens, how a timeline plays, what a trigger waits for and who comes where ([Modifier layers](#modifier-layers)) | `require(keypress)` and `type(cut-scene)` in the office's double doors |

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
after `CFG.enterHoldTime` (0.25 s). E is the interact key, and Up the move key,
unless SETTINGS > CONTROLS has moved them; every prompt shows the key as it is set. The player is in reach when the middle of their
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

1. the sandbox test's `"enterables"` entry for the name: a path inside the level
   folder, or from the repository's root when it starts with `assets/` or `config/`
2. `enterables/<name>.svg`, in the folder of the scene the door is in
3. `enterables/<camelCaseName>.svg` there (`corner-shop` becomes `cornerShop.svg`)

An interior is laid out like the level it opens from: the same screen width and
height. A wide interior is split into screens by its `border` rects, as a level
is; one about two screens wide or more with none is squeezed into one screen,
which is warned about. An interior with no `ENTER-exit` of its own is left by
walking into its left edge (a 96 px strip, holding Left, or E).

### Interiors inside interiors

An interior can have doors of its own. Its folder is the `enterables/` folder it
lies in, and it uses that folder the way a level uses its own:

| What | Looked for in |
| --- | --- |
| the interiors its doors open | `<its folder>/enterables/` |
| its `ANIMATE-` frames and `BREAKABLE-` state art | `<its folder>/objects/`, then the folder of each scene around it, nearest first, then `assets/objects/` |

```text
assets/levels/museum/
  level-museum.svg                 ENTERABLE-gallery
  enterables/
    gallery.svg                    ENTERABLE(animate)-vault
    objects/alarm-lights_0.svg     frames for the gallery's own ANIMATE-alarm-lights
    enterables/
      vault.svg                    the vault, opened from the gallery
```

In `theStreets`, the front office (`enterables/import-export-warehouse.svg`) has the
double doors onto the warehouse floor (`enterables/enterables/warehouse.svg`), and
its alarm's frames are in `enterables/objects/`.

Going in stacks the scenes: leaving goes back one scene at a time, so walking out
of the vault reports `exit:vault` and arrives in the gallery, and walking out of the
gallery reports `exit:gallery`. A sandbox test's `"enterables"` can name a nested
interior too, by its name.

### ENTERABLE(animate): doors that open

```text
ENTERABLE(animate)-vault               the door, as it is drawn shut
  type(cut-scene)                      how it plays
  require(keypress, inventory-item: keycard)
                                       what opens it
  delay(0.5)                           half a second, then...
  ANIMATE.scale(type: 1d, orientation: x, x: left, y: center, percent: 10, duration: 1.5)
    vault-door                         ...the door slides back to a tenth of its width
  frame, wheel, ...                    ordinary art
```

`ENTERABLE(animate)-<name>` (exported as `ENTERABLE_animate_-<name>`) is an
enterable whose way in is its own box, with no `ENTER-` inside it. Using it plays
the timed layers inside it, then goes through. `RESTRICTED(animate)-<name>` is the
same door, locked until its `REQUIRE-` layer or the level design's `restricted`
entry holds. Its interior is looked up as any enterable's.

**Reaching it** is as for a door: the middle of the player's body over its box, their
feet near its foot, and the gap down to ground below it bridged. The prompt is
`E: ENTER`, or `E: LOCKED`.

**What opens it** is the `require()` inside it:

| `require()` | Opens it |
| --- | --- |
| `require(keypress)` | the interact key, standing at it |
| `require(inventory-item: <item>)` | walking into it (holding Up, as at a door) while carrying that item |
| `require(keypress, inventory-item: <item>)` | the interact key while carrying the item |

Without the item it wants, a door says `E: LOCKED`, and trying it reports
`locked:<name>`. One with no `require()` cannot be entered, and warns. An `ENTER-` left inside one is
not used, and warns too.

**Using it** holds the player facing the door and plays its timeline: every timed
layer inside it, one after another ([Timelines](#timelines)). Then the door's fade
and the swap to the interior, `enter:<name>`, as through an `ENTER-building`. Its
effects go back to rest at the swap, so the door is shut again when the player
comes back out, below it. `ANIMATE-` frames inside it are not drawn until it is
used, and then play from that moment.

**How it plays** is its `type()`: `type(level)`, the default, plays the timeline in
the play view; `type(cut-scene)` plays it as a [cut-scene](#cut-scenes).

In `theStreets`, the front office's double doors are `ENTERABLE(animate)-warehouse`,
with `require(keypress)` and `type(cut-scene)`: half a second, the right-hand door
folds back to a third of its width over a second, half a second more, the view
closes in on the doorway over a second, and after three seconds the warehouse floor
fades in.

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

An `OBJECT` holding a `triggered()` layer is a trigger: what is inside it waits
until someone passes or fails ([Triggers](#triggers)).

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

**How it plays** is a `mode()` layer just above it in the art, when there is one
([Modifier layers](#modifier-layers)). Otherwise it is set per level in the sandbox
test's `levelMap.animate`, by the asset name, then `default`, then the game's
`CFG.levelAnimateMode` (`loop`). Its speed is `levelMap.animate`'s `fps`, else
`CFG.levelAnimateFPS` (6):

| mode | Plays |
| --- | --- |
| `loop` | 0 1 2 0 1 2 ... |
| `yoyo` | out and back without repeating either end: 0 1 2 1 0 1 2 ... |
| `sequence` | once, from when its scene is entered (or its door or trigger plays it), then holds the last frame |
| `hold` | frame 0 only |

It reports `animate:<asset-name>` once it has shown a full cycle.

Under prefers-reduced-motion a piece of more than one frame holds still: a `loop`
or a `yoyo` on its middle frame, a `sequence` on its last.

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

These names take arguments in brackets, and go on any layer: they need no
`OBJECT`.

| Name | What it does |
| --- | --- |
| `ANIMATE.opacity(range: -20)` | blinks the layer: its own opacity, then 20 lower, over and over |
| `ANIMATE.opacity(range: 10, 15)` | flickers it: changes of 10 to 15, at uneven beats |
| `ANIMATE.rotate(x: middle, y: top, direction: both, degrees: 30)` | swings it 30 degrees either way about the top middle of its box, like a lamp on its cord |
| `ANIMATE.scale(type: 1d, orientation: x, x: right, y: center, divider: 3, duration: 1)` | shrinks its width to a third over a second, its right edge held still, and stays so |
| `ANIMATE.zoom(type: in, x: middle, y: center, percent: 150, duration: 1)` | closes the view in on the middle of its box, to one and a half times, over a second |
| `field-npc(BadBartender)` | marks an area only the bartender stands in |

`ANIMATE-<asset>` (frames, inside an `OBJECT`) and `ANIMATE.<effect>(...)` (an
effect, on any layer) are told apart by the character after `ANIMATE`. One layer
takes one effect. The [modifier layers](#modifier-layers), such as `delay(0.5)` or
`require(keypress)`, are read the same way.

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
| `ENTERABLE(animate)-warehouse` | as typed | `ENTERABLE_animate_-warehouse` |
| `delay(0.5)` | as typed | `delay_0.5_` |
| `triggered(SecretiveSecretary, fail)` | as typed | `triggered_SecretiveSecretary_fail_` |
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

### Illustrator's codes

Illustrator sometimes writes punctuation in an exported name as a hex code
between underscores. Every name on this page is read with the codes turned back
into what they stand for:

| Code | Stands for |
| --- | --- |
| `_x2C_` | a comma |
| `_x28_` | `(` |
| `_x29_` | `)` |

A code can also lose its underscores on the way out. A layer typed with a comma
straight after a value, `orientation: x,`, can come out as `orientation:x2C`. That
is read as the letter and a comma, `orientation: x,`, so the layer still works, but
it is warned about (`reads Illustrator's code x2C as "x," (a letter and a comma);
rename the layer so it reads as meant`), since the next export may write it
differently again. Typing the name out again as meant clears it.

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

### ANIMATE.scale: grows and shrinks

```text
ANIMATE.scale(type: <2d | 1d>, orientation: <x | y>, x: <left | middle | right>,
              y: <top | center | bottom>, percent: <n> or divider: <n>,
              duration: <seconds>, delay: <seconds>, ease: <ease>)
```

| Key | Means | Left out |
| --- | --- | --- |
| `type` | `2d`: both ways. `1d`: one way, which `orientation` says | `2d` |
| `orientation` | `x` the width, `y` the height. Needed with `1d`; read only with it | |
| `x`, `y` | the point of the layer's box held still while it changes size | `middle`, `center` |
| `percent` | the end size, as a percent of the drawn size: 90 makes 10 into 9, 110 makes it 11 | one of the two is needed |
| `divider` | the drawn size divided by it: 2 makes 10 into 5, 3 makes it 3.33 | |
| `duration` | seconds it takes | needed: here, or in a `duration()` just above it |
| `delay` | seconds before it starts | 0, or a `delay()` just above it |
| `ease` | `linear`, `ease-in`, `ease-out`, `ease-in-out` | `linear` |
| `name` | what it reports as | the id of the art inside it |

It goes once from the drawn size to the end size and stays there. A `mode()` just
above it says otherwise: `mode(loop)` starts over, `mode(yoyo)` goes back and forth,
`mode(hold)` never moves.

**When it starts**: inside an animated door, when the door is used; inside a
trigger, when the trigger fires; anywhere else, when its scene is entered. It
reports `animate:<name>` once it gets there, its delay and duration after it
starts.

```text
ANIMATE.scale(type: 2d, percent: 120, duration: 0.8)        a display case swelling a fifth
ANIMATE.scale(type: 1d, orientation: y, y: top, divider: 4, duration: 2)
                                                            a shutter rolling up to a quarter
```

With neither `percent` nor `divider`, or `1d` with no `orientation`, or no
`duration` anywhere, it does nothing and warns. With both `percent` and `divider`,
`percent` is used, with a warning.

### ANIMATE.zoom: closes in

```text
ANIMATE.zoom(type: <in | out>, x: <left | middle | right>, y: <top | center | bottom>,
             percent: <n> or divider: <n>, duration: <seconds>, delay: <seconds>)
```

**The view moves, not the layer.** The layer is drawn as it is; it only gives the
point, that point of its box. Everything the scene draws is scaled about where
that point is on screen; the HUD, the prompts, the fade and a cut-scene's bars are
not.

| Key | Means | Left out |
| --- | --- | --- |
| `type` | `in` shows things bigger, `out` smaller | `in` |
| `x`, `y` | the point of the layer's box the view closes in on | `middle`, `center` |
| `percent` | how much bigger: `in, percent: 150` is one and a half times | one of the two is needed |
| `divider` | the same as a multiple: `in, divider: 2` is twice | |
| `duration` | seconds it takes, easing in and out | needed: here, or in a `duration()` just above it |
| `delay` | seconds before it starts | 0, or a `delay()` just above it |

An amount is read the type's way: `in, percent: 80` still closes in (by 1.25), with
a warning saying so.

**Where it plays**: inside an animated door, of either `type()`, as the player goes
through; or in a trigger of `type(cut-scene)`. It holds until its door or cut-scene
is done: the next scene opens at the normal view, and a trigger's cut-scene eases
back to it. Anywhere else it does nothing and warns: zooming the play view is
**planned**. A zoom reports nothing.

A zoom may sit inside another effect, since it draws nothing: in the office, the
zoom is inside the scale, around the right-hand door.

### How effects play

- **An effect's name** is what it reports as, `animate:<name>`, and the key its
  `levelMap.animate` settings go under: its `name:` argument, else the id of the
  first element inside it with one (the art it wraps), else its own id. The Bad
  Bar's are `lamp-light-3`, `ligt-bulb-light-3`, `ligt-bulb-light-4` and
  `light-bulb-assembly-6`.
- **It is cut out of the background and redrawn in place**, in the same slices as
  a layer a level design moves, in paint order, so art Illustrator draws over it
  stays over it. The area it is redrawn in is its box for an opacity effect, for a
  rotation the box turned through the whole swing (a full turn takes the circle
  through its farthest corner), and for a scale its box, grown by the scale when
  it grows. A zoom draws nothing, so it is not cut out. It needs no level design,
  so a building's interior has its effects too.
- **On the wall clock**, as `ANIMATE-` frames are: a lamp keeps swinging under the
  pause screen and a conversation.
- **Inside an animated door or a trigger**, an effect rests until the door is used
  or the trigger fires.
- **prefers-reduced-motion** holds a blink, a flicker and a swing still, at rest;
  a scale that has started shows its end at once; there is no zoom.
- **`animate:<name>`** is reported once a full cycle has had time to play since its
  scene was entered: two beats of a blink, a flicker's run, one swing or turn, and
  for a scale once it has got to its end size. It is timed whether or not the
  effect is held still, so what a level design waits on never depends on that
  setting.

In the Bad Bar (`assets/levels/theStreets/enterables/badBar.svg`):

| Layer name | Wraps | Plays |
| --- | --- | --- |
| `ANIMATE.opacity(range: 10)` | `lamp-light-3`, the glow on the counter | blinks to 90 |
| `ANIMATE.opacity(range: -20)` | `ligt-bulb-light-3`, the nearest bulb on the right | blinks to 80 |
| `ANIMATE.opacity(range: -40)` | `ligt-bulb-light-4`, the farthest bulb on the left | blinks to 60 |
| `ANIMATE.rotate(x: middle, y: top, direction: both, degrees: 5)` | `light-bulb-assembly-6`, the nearest bulb on the left, cord and all | swings 5 degrees either way from the top of its cord |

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
- **Outside `#field`, or overlapping it.** Drawn outside, the player's field never
  reaches it: in the Bad Bar, `field-npc(BadBartender)` is the floor behind the
  counter, to the right of `#field`. Where it overlaps `#field`, the overlap is a
  hole for the player and for every character it does not name, and floor for
  those it does: in the front office, `field-npc(SecretiveSecretary)` takes in the
  front strip of the desk, so the player stops at the desk and the secretary
  stands right behind it, near enough to talk to across it.

What the characters do there, and how they come to be in a level, is in
[npcs.md](npcs.md).

## Modifier layers

A modifier is an empty layer, an empty group or a rect with no fill, named like a
call. It draws nothing; it says something about the door, the trigger or the
timed layer it sits beside. Modifiers are read as the other names with arguments
are, from `data-name` first, then from the id (`require_keypress_`, `delay_0.5_`).
A modifier's id ends in the `_` of its closing bracket, so art named `spawn_point`
is never read as one.

| Name | Goes in | Means |
| --- | --- | --- |
| `require(keypress)`, `require(inventory-item: <item>)`, or both | an animated door | what opens it ([ENTERABLE(animate)](#enterableanimate-doors-that-open)) |
| `type(cut-scene)`, `type(level)` | an animated door or a trigger | how its timeline plays ([Cut-scenes](#cut-scenes)); `level` is the default |
| `delay(<seconds>)` | beside a timed layer | seconds before the next timed layer below it starts |
| `duration(<seconds>)` | beside a timed layer | how long the next timed layer below it takes, when its own name does not say |
| `mode(<loop / yoyo / sequence / hold>)` | beside a timed layer | how the next timed layer below it plays |
| `triggered(<who>, <pass / fail>)` | an `OBJECT-` | makes it a trigger ([Triggers](#triggers)) |
| `spawn(<enemy / friendly / neutral>, <group>)` | a trigger, or anywhere | starts that level design group, coming out here ([spawn() layers](#spawn-layers)) |
| `spawn(item, <item>)` | a trigger, or anywhere | puts that item down here, to take |

A word a modifier does not take is warned about with the nearest one it does
(`type(cutscene)`: did you mean `cut-scene`? `mode(pingpong)`: did you mean `yoyo`?),
and that modifier does nothing.

### Timed layers and their order

**Timed layers** are `ANIMATE-` frames, `ANIMATE.scale`, `ANIMATE.zoom`, the start of
an `ANIMATE.opacity` or an `ANIMATE.rotate`, `spawn()`, and an `INVENTORY-` inside
a trigger.

**Order** is the Layers panel's, top to bottom. (In the SVG that is siblings last
to first, and a group before what is inside it.) A `delay()`, `duration()` or
`mode()` is for the next timed layer below it in the same group. A name's own
argument wins over a modifier beside it: `duration: 1` in a scale's name beats a
`duration(2)` above it. Of two modifiers of one kind above one layer, the nearer
is used, with a warning.

### Timelines

Inside an animated door or a trigger, the timed layers play one after another, in
that order, each `delay` counted from the end of the one before. A scale or a zoom
lasts its duration, and frames in `sequence` their run (or the `duration()` beside
them); the rest only start there, and go on: a looping sign, a blink, a `spawn()`.
A door or a trigger inside another plays its own timeline, not its parent's.

The front office's double doors, as the Layers panel shows them:

```text
ENTERABLE(animate)-warehouse
  type(cut-scene)
  require(keypress)
  delay(0.5)
  ANIMATE.scale(type: 1d, orientation: x, x: right, y: center, divider: 3, duration: 1)
    duration(1)
    delay(0.5)
    ANIMATE.zoom(type: in, x: middle, y: center, percent: 150)
      door-right
  door-left
  mullion, frame, background
```

| Seconds | What plays |
| --- | --- |
| 0 to 0.5 | the first `delay(0.5)` |
| 0.5 to 1.5 | the scale: the right-hand door folds back to a third of its width, its right edge held still |
| 1.5 to 2 | the zoom's `delay(0.5)` |
| 2 to 3 | the zoom, its `duration(1)`: the view closes in on the doorway to one and a half times |
| 3 | the fade, then the warehouse floor |

### Cut-scenes

A door of `type(cut-scene)` plays as one:

1. Black bars slide in at the top and bottom, 12 per cent of the height each, over
   0.3 s; the HUD and the controls panel fade out; the player stands idle.
2. The camera eases, over 0.4 s, to centre the door's box, within the scene.
3. The timeline plays. An `ANIMATE.zoom` scales the view.
4. The fade and the swap. The next scene opens at the normal view, the bars slide
   out and the HUD comes back.

- **Nothing else moves**: enemies and characters hold still, and nobody can be hit.
  Effects on the wall clock, a flicker or a swing, go on.
- **Skipping**: after 0.3 s, the interact key, punch, Enter or Escape jumps to the
  fade.
- **prefers-reduced-motion**: the bars appear without sliding, there is no zoom, a
  scale shows its end at once, and the fade follows half a second later.
- **In a trigger of `type(cut-scene)`**: the camera centres the trigger's box, the
  timeline plays, then the camera and the zoom ease back over 0.4 s and play goes
  on.

`type(level)`, the default, has no bars, no HUD change and no camera move. A door
of `type(level)` holds the player while its timeline plays in the play view, then
fades; a trigger of `type(level)` plays its timeline while play goes on.

### Triggers

```text
OBJECT-alarm                       the trigger: a box over the whole gallery
  triggered(MuseumGuard, fail)     what it waits for
  mode(yoyo)
  ANIMATE-alarm-lights             red washes, frames objects/alarm-lights_0.svg, _1, _2
  spawn(enemy, guard-shift)        and the night shift comes out here
```

An `OBJECT-` holding `triggered(<who>, <pass / fail>)` is a trigger. `<who>` is a
character, by its name in `config/npc-assets.json` or its level design group, or a
layer of the map, by its `OBJECT-`, `BREAKABLE-`, `ENTERABLE-`, `RESTRICTED-` or
`INVENTORY-` name. What passing and failing are:

| Who | Passes | Fails |
| --- | --- | --- |
| a character whose questions are asked in order ([npcs.md](npcs.md#questions-in-order)) | asked in order, once its pass is over (an item handed over) | asked out of order, once it has run off |
| an `OBJECT-` with nothing in it | `interact:` | |
| a `BREAKABLE-` | `break:` | |
| an `ENTERABLE-` or `RESTRICTED-` | `unlock:`, or entered | `locked:` |
| an `INVENTORY-` item | `take:` | |

Each is reported as `pass:<who>` or `fail:<who>`, once per run.

- **Until it fires**, what is in it waits: `ANIMATE-` frames are not drawn (they are
  still cut out of the background), effects rest, `INVENTORY-` items are not there
  to take, and `spawn()` layers do not start.
- **It fires** the first time its outcome has happened while the player is in its
  scene: at once when they are there, else the moment they arrive. It reports
  `trigger:<name>`, the `OBJECT-`'s name, and plays its timeline.
- **It stays fired** for the run: frames go on in their `mode()`, and an item stays
  until it is taken. RESTART, or a level design's `"reset": "level"`, puts it back
  to waiting.

In `theStreets`, the front office's `OBJECT-trigger` holds
`triggered(SecretiveSecretary, fail)`, `mode(yoyo)`, the alarm
(`ANIMATE-alarm_import-export-warehouse`, three red washes the size of the room)
and `spawn(enemy, infiniteSet)` at the foot of the private door. On the warehouse
floor, `OBJECT-trigger-key` holds the same `triggered()` and an empty
`INVENTORY-key`: the key lies there only once the secretary has failed.

### spawn() layers

- **`spawn(enemy, <group>)`** runs that level design group in the layer's scene. Its
  members come out at the layer's foot, as from a door; an empty group, with no box,
  uses the group's own `from`, else the edges of the view. `spawn(friendly, ...)` and
  `spawn(neutral, ...)` bring their people the same way, as residents of the scene
  ([npcs.md](npcs.md)).
- **When**: in a trigger, when its timeline reaches the layer; anywhere else, when
  its scene is entered, unless the group is already running there. Coming back to a
  scene starts it again once it has finished or been let go.
- **One run per layer's scene**: the same group named by layers in two scenes is
  two runs of it, each with its own members and sets.
- **The group** must be under the level design's `"groups"`, under its type. A layer
  naming a group the design does not have warns in the design's checks, and in play
  says on the status line that nobody comes.
- **`spawn(item, <item>)`** puts the item down at the layer's foot, once per run, the
  item catalog's art standing there to take, as at an empty `INVENTORY-` layer.

A group started from a layer reports `spawn:<group>` and `defeated:<group>`, as any
group does ([level-design.md](level-design.md#reports)). In `theStreets`, the
office's `spawn(enemy, infiniteSet)` starts when the alarm goes off, and the floor's
starts whenever the player walks onto the floor: two runs of one endless group.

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
| `animate:<name>` | an `ANIMATE.opacity` or `ANIMATE.rotate` effect has had time to play a full cycle, or an `ANIMATE.scale` has got to its end size (its name is the art it wraps, or its `name:`) |
| `animate:<layer>` | a layer the level design moves has got where it was sent ([level-design.md](level-design.md#moving-layers)) |
| `break:<name>` | a `BREAKABLE` piece breaks |
| `enter:<name>` | the player goes in through a door of that `ENTERABLE` or `RESTRICTED`, in the level or in an interior |
| `exit:<name>` | the player comes back out of it, into the scene its door is in |
| `interact:<name>` | E in an `OBJECT` area with nothing inside it |
| `event:<name>` | the player first steps into an `EVENT` area |
| `locked:<name>` | the player tries a locked `RESTRICTED` door (every try) |
| `unlock:<name>` | a `RESTRICTED` layer unlocks |
| `lock:<name>` | a `RESTRICTED` that follows a level design condition locks again ([level-design.md](level-design.md#restricted)) |
| `take:<item>` | the player takes an item lying there |
| `pass:<who>` | someone passes: a layer by what it reports, a character by its conversation ([Triggers](#triggers)) |
| `fail:<who>` | someone fails |
| `trigger:<name>` | a trigger fires |

Each is reported once per run, except going through doors, `interact:`, `locked:`
and `take:`, which report every time. A level design adds reports of its own, such
as `spawn:<group>` when a group, a `spawn()` layer's among them, starts, and of what
the player does with items and on the command line
([level-design.md](level-design.md#reports)).

## Checking a level

With **Show Hitboxes** on in debug mode, every map id is outlined on the level
with its id: doors in green, objects in orange, animations in magenta,
breakables in yellow, items in cyan, holes in red, trigger areas in blue, locks in
pink, depth-sorted art in purple, planned layers in grey. An effect is outlined in
magenta too, labelled with what it does and the art it wraps (`ANIMATE.rotate
light-bulb-assembly-6`), with the area it can draw in dashed and the point it
turns about crossed. A `field-npc` area is outlined in teal, labelled with who
stands in it (`field-npc BadBartender`). A trigger is outlined in a heavier
orange, labelled with what it waits for (`trigger MuseumGuard fail`), dashed until
it fires and solid after, when the label adds `(fired)`. Modifier layers,
`ANIMATE.scale` and `ANIMATE.zoom` are outlined in grey, labelled with their ids
or what they do (`ANIMATE.scale door-right`). The areas moved layers and effects are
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
- an interior about two screens wide or more with no `border` rects, which is drawn
  squeezed into one screen
- an animated door with no `require()`, with an `ENTER-` inside it (not used), or
  leading to no interior
- a modifier where it does nothing: a `require()` outside an animated door, a
  `triggered()` outside an `OBJECT-`, a `type()` outside a door or a trigger, a
  `delay()`, `duration()` or `mode()` with no timed layer below it
- a trigger with nothing timed in it, a `triggered()` naming nobody the level has,
  and two triggers of one name, whose `trigger:` reports could not be told apart
- a `require(inventory-item: ...)` or a `spawn(item, ...)` naming an item the item
  catalog does not have
- an Illustrator code that lost its underscores (`orientation:x2C`)

And about names with arguments, each under the name as typed:

| Warning | For |
| --- | --- |
| `flicker is not an effect; did you mean opacity?` | `ANIMATE.flicker(...)`: the effects are `opacity`, `rotate`, `scale` and `zoom`. The layer does nothing |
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
| `names BarGuy, as ... does; BarGuy stands in ..., the first` | a character named by two areas |
| `needs percent: or divider:, such as divider: 3 (a third the size) or percent: 110, so it does nothing` | a scale with neither (a zoom's says `such as percent: 150 or divider: 2`). With both: `has both percent: 90 and divider: 2; percent is used` |
| `type: 1d needs orientation: x (the width) or orientation: y (the height), so it does nothing` | a one-way scale that does not say which way |
| `needs a duration, such as duration: 1 in its name or a duration(1) just above it, so it does nothing` | a scale or a zoom with no duration anywhere |
| `a zoom plays in a cut-scene (type(cut-scene)) or as an animated door's way in; ... so it does nothing` | a zoom outside a door, or in a trigger of `type(level)` |
| `reads Illustrator's code x2C as "x," (a letter and a comma); rename the layer so it reads as meant` | a code that lost its underscores ([Illustrator's codes](#illustrators-codes)) |
| `has no require() inside it, so it cannot be entered; add require(keypress), require(inventory-item: <item>) or both` | an animated door with nothing to open it |
| `type(cutscene) is not a type; did you mean cut-scene? ...` | a word a modifier does not take, with the nearest; the modifier does nothing |
| `has no timed layer below it at its level (...), so it does nothing` | a `delay()`, `duration()` or `mode()` with nothing below it to time |
| `MuseumGaurd is nobody this level has: no character in config/npc-assets.json and no OBJECT-, ... name here` | a `triggered()` naming nobody, with the nearest name offered |
| `is a trigger with nothing timed in it (...), so firing it does nothing` | an `OBJECT-` holding only a `triggered()` |
| `spawn(): foes is not a type; did you mean enemy?` | a `spawn()` type that is none of `enemy`, `friendly`, `neutral`, `item` |

A level design that moves an effect's art, or a layer holding an effect, with
`animate-layers` is told it cannot: the effect is drawn on its own.

`node scripts/checkLevelDesign.js <test> --layers` lists the same map without a
browser, each interior's included, and the interiors inside them under the one
they open from. Each lists its doors (an animated one with what opens it, its
`type()` and its timeline), triggers (what each waits for, what it reports, and
its timeline), `spawn()` layers, depth art, effects (`ANIMATE.rotate
light-bulb-assembly-6`, its arguments and what it reports) and character areas
(`field-npc_BadBartender_  for BadBartender`), with its warnings. For the front
office, in part:

```text
Inside import-export-warehouse (assets/levels/theStreets/enterables/import-export-warehouse.svg): 15 regions, 0 warnings
  doors
    ENTERABLE_animate_-warehouse  building, into warehouse, animated: opens on the interact key, a cut-scene, 3 s
      0.5 s to 1.5 s  ANIMATE.scale door-right
      2 s to 3 s  ANIMATE.zoom door-right
  triggers
    OBJECT-trigger  when SecretiveSecretary fails, a level, 0 s  trigger:trigger
      0 s  ANIMATE-alarm_import-export-warehouse, yoyo, starts
      0 s  spawn(enemy, infiniteSet)
  spawn layers
    spawn_enemy_infiniteSet_  enemy infiniteSet, in trigger trigger

  Inside warehouse, inside import-export-warehouse (assets/levels/theStreets/enterables/enterables/warehouse.svg): 4 regions, 0 warnings
    triggers
      OBJECT-trigger-key  when SecretiveSecretary fails, a level, 0 s  trigger:trigger-key
        0 s  INVENTORY-key
```

The level design's own checks then hold each `spawn()` layer's group against the
design's `"groups"` ([level-design.md](level-design.md)).

See [sandbox.md](sandbox.md) for setting up a test.

## Planned

- `ENTER-vehicle`: a different way of moving while driving
- `MISSING-`, `SWITCH-` and `USABLE-`
- levels loaded from `config/levels.json` (today levels are tried in SANDBOX TEST)
- more effects (a sliding loop, color), and an effect inside an effect other than a
  zoom
- an `ANIMATE.zoom` of the play view, outside a door or a cut-scene
- `spawn()` of objects other than items, such as crates
