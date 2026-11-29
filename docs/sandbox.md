# Sandbox Test

SANDBOX TEST is the title menu entry for trying one feature at a time: one level,
one player, the debug panels, and a checklist that ticks as the feature reports
in. What it loads is written in `config/debug/sandbox.json`, not in code, so a new
test is a new entry in that file.

## The file

```json
{
  "active": "back-alley",
  "tests": {
    "back-alley": {
      "label": "Back alley",
      "level": "assets/levels/back-alley/",
      "scene": "level-back-alley.svg",
      "design": "config/levels/back-alley/level-design.json",
      "checklist": [
        { "label": "Break the crates", "event": "break:crate-stack" }
      ]
    }
  }
}
```

`"active"` is the test the menu starts. Each entry under `"tests"` takes:

| Key | Default | Is |
| --- | --- | --- |
| `label` | the test's key | shown in the panel |
| `level` | required | the level folder |
| `scene` | required | the level SVG in that folder |
| `design` | none | a level design file ([level-design.md](level-design.md)) |
| `sectionWidth` | 800 | width of one screen, in world px |
| `worldHeight` | 600 | height of the level, in world px |
| `spawn` | `{ "minX": 60, "maxX": 220 }` | where the player starts, and where `"spawn": "left"` walks them to |
| `panels` | `{ "debug": true, "checklist": true }` | which debug panels to show |
| `cfg` | `{}` | game settings to override, such as `{ "showHitboxes": true }` |
| `levelMap` | `{ "enabled": true, "animate": {} }` | read the level's map ids, and how its animations play ([object-assets.md](object-assets.md#animation-frames)) |
| `enterables` | `{}` | an interior for an enterable whose file is not named after it: `{ "bad-bar": "enterables/badBar.svg" }`. A room inside an interior can be named too, its path from the level folder; a path starting `assets/` or `config/` is from the repository root, for a copy of the art |
| `enemies` | `[]` | enemy ids to spawn near the player at the start |
| `items` | none | an item catalog, such as `config/debug/items.json` ([inventory.md](inventory.md#the-item-catalog)) |
| `inventory` | `[]` | items the player starts with, as ids or `{ "item", "count" }`, given after the design's start state |
| `checklist` | `[]` | `{ "label", "event" }` rows, ticked when the event is reported |

A key left out takes its default. An object merges with its default one level
deep, so `"spawn": { "minX": 300 }` keeps the default `maxX`.

The file is read again on every start and on RESTART, so a test can be changed
and rerun without reloading the page. If the file cannot be read, or a test is
missing its `level` or `scene`, the sandbox runs a built-in test of
`assets/levels/theStreets/` and says why on its status line.

## The panel

| Part | Does |
| --- | --- |
| test list | picks another test from the file |
| RESTART | starts the picked test again from the beginning |
| status line | `ready`, how many map ids and warnings the level has, `items: N warnings` with a catalog, and `design: N warnings`; red when something is wrong |
| ITEMS | with a catalog: pick an item, then GIVE it to the player, USE one they carry, or DROP one at their feet (one they carry, else a new one), to take again |
| OUTCOMES | name who passes or fails (a character, a group or a layer; the list offers whoever the triggers of the rooms visited so far wait on), then PASS or FAIL: it is reported as if their reaction were over (`pass:<who>`, a character under its group), so a trigger can be seen to fire without playing up to it |
| checklist | each row ticks when its event is reported |

A test keeps what it has ticked across its RESTARTs, and a game over's restart, so a
row that asks for a RESTART first ("RESTART, then ask out of order") stays ticked
with the rest. Picking another test starts its checklist afresh.

Checklist events are anything the level or its design reports: `break:`,
`enter:`, `state:`, `spawn:`, `defeated:`, `arrive:` and the rest (see
[level-naming.md](level-naming.md#events-a-level-reports) and
[level-design.md](level-design.md#reports)).

## Reading what it says

- **The console table.** On start, every map id in the level is printed with its
  kind, its parent and where it landed in the world. The quickest way to check a
  layer named in Illustrator against where the game placed it.
- **Warnings.** Map warnings (`[level-map]`) and design warnings (`[level-design]`)
  are printed one per line, each saying what will not work and, for a name, the
  closest real one.
- **A draft design** is converted, and the console prints it as version 1, ready to
  save.
- **Show Hitboxes.** Outlines every map id with its name, and shows the level
  design's state box in the bottom-left corner: the current state, the cases (with
  the conditions they follow), what is locked, each spawn group's counts, each
  friendly or neutral group and where it is, what the player carries, the
  player's entrance and what was stored. Effects (`ANIMATE.opacity`,
  `ANIMATE.rotate`) are outlined in magenta with the area they can draw in
  dashed, a `field-npc` area in teal, and a friendly or neutral character's box
  is labelled with what it is doing, such as `BadBartender pace: walking` or
  `SecretiveSecretary stand: standing` (`running`, `shocked` while she reacts). A
  trigger is outlined in orange with `trigger <who> <outcome>`, dashed until it
  fires and solid, `(fired)`, after. The areas moving layers and effects are redrawn
  in are dashed in cyan, labelled `MOVES` and what moves. An endless set's counts in
  the state box are its current set's.
- **A cut-scene** (a door of `type(cut-scene)`) slides black bars in and hides the
  HUD while it plays; after 0.3 s the interact key, punch, Enter or Escape skips to
  its end.

## The level design steps

`config/debug/sandbox.json` holds the tests the level design features were built
with, one feature at a time on `theStreets`. Each step's own design file is in
`config/debug/designs/`.

| Test | Tries |
| --- | --- |
| `level-mapping` | the level map alone: an animated sign, a breakable gate, a bar to go into, and in the bar a ceiling light that swings (`animate:light-bulb-assembly-6`) and lights that blink |
| `design-1-restricted` | a locked warehouse door, from the SVG alone |
| `design-2-states` | states and cases; the gate unlocks the warehouse |
| `design-3-spawn` | three enemies walk out of the warehouse door |
| `design-4-defeat` | beating them fades the screen, the player walks back in, the warehouse opens |
| `design-5-drafts` | the original draft file, converted |
| `design-7-render` | a gold JumpingJunkie, then one with his vest recolored gray, from a pool entry with a `render` |
| `design-8-crews` | crews defined once under `groups`, a count from the pool, two SassyGirls of which one is recolored, `order` (reverse, and all at once after a door) |
| `design-9-conditions` | condition cases, a lock that locks again, `when`, enemies from the edges, a crew coming back with its health, one running off, `reset` |
| `design-10-inventory` | the item catalog, the key in the warehouse, the item screen, the whistle, the command line, and walking out with or without the key |
| `design-11-skill` | a level the [level-design skill](level-design-skill.md) wrote from a paragraph: regulars out of the bar's door, guards brought into the warehouse by taking the key, who come back as hurt as they were when the player walks out and in again |
| `design-12-bar` | the Bad Bar's people (`config/debug/designs/12-bar.json`): a bartender who paces behind the counter and comes over to a player waiting there, two regulars who wander and stand together chatting, E: TALK and TALK, a regular's lines, a two-question conversation whose key question sets a case that moves the design on |
| `design-13-office` | the warehouse's front office (`config/debug/designs/13-office.json`): the secretary standing behind her desk, a conversation asked in order that passes (she fetches the key) or fails (she runs out the private door), the alarm trigger that follows a fail, endless sets of 2 or 3 out of the private door, the double doors' cut-scene (the door folds back, the view closes in), and the warehouse floor inside the office, with sets of its own |
| `level-design` | the real `config/levels/theStreets/level-design.json`, end to end: the key, from the secretary, decides whether the response crew fights or runs; asked wrong, the alarm goes off, sets of 5 to 8 come, and the key turns up on the warehouse floor; the bar's people are there all run |

Step 12's checklist:

| Row | Ticks on |
| --- | --- |
| Walk into the Bad Bar | `enter:bad-bar` |
| The bartender is behind the counter, pacing | `spawn:bar-staff` |
| Two regulars are in the room, wandering | `spawn:bar-regulars` |
| A ceiling light swings | `animate:light-bulb-assembly-6` |
| The lamp on the counter blinks | `animate:lamp-light-3` |
| Talk to a regular (E: TALK): a line, never the same twice running | `talk:bar-regulars` |
| Wait at the counter: the bartender comes over; talk to him | `talk:bar-staff` |
| Ask him about the key: the design moves on | `state:tipped-off` |
| Walk back out | `exit:bad-bar` |

Step 13's checklist, each half from a RESTART:

| Row | Ticks on | Proves |
| --- | --- | --- |
| Walk into the office: the warehouse is open from the start | `enter:import-export-warehouse` | a `restricted` entry open from the start (`until: state:initial`) |
| Talk to the secretary across her desk (E: TALK) | `talk:office-staff` | `stand` at the front of a `field-npc` area, near enough to talk to across the desk |
| RESTART, then ask in order (boss, sent, key): she fetches the key | `pass:office-staff` | `sequence` and `pass`: she runs off the edge of the view and back |
| She hands over the key | `take:key` | `pass.fetch`, handed over as taking an item is |
| RESTART, then ask out of order: she runs out the private door | `fail:office-staff` | `fail`: the `shocked` pose, then `run` to the foot of `fail.flee` |
| The alarm goes off: the trigger fires | `trigger:trigger` | an `OBJECT-` with `triggered()`, its frames in `mode(yoyo)` |
| A set of 2 or 3 comes out of the private door | `spawn:infiniteSet` | a `spawn()` layer in a trigger, and a `count` range |
| Beat a set: another comes | `defeated:infiniteSet` | `"repeat": true` |
| Go through the double doors onto the warehouse floor (E) | `enter:warehouse` | an `ENTERABLE(animate)-` door, its cut-scene (scale, then zoom), a room inside a room |
| Walk back out into the office | `exit:warehouse` | leaving one room at a time, the doors shut again |

The `level-design` test ticks the same people as it goes: the bartender there
(`spawn:bar-staff`), a talk to him (`talk:bar-staff`) and to a regular
(`talk:bar-regulars`), in the bar at any time. In the warehouse's front office it
ticks a talk to the secretary (`talk:office-staff`), her questions asked in order
(`pass:office-staff`), the key handed over (`take:key`) and the double doors onto the
warehouse floor (`enter:warehouse`).

## On the published site

The demo on GitHub Pages runs the same sandbox. Debug mode's export buttons
download the tuned `configuration.json`, `enemies.json` and `objects.json`, there
as anywhere: nothing on the site changes. Copy a downloaded file into `config/` in
the repository to keep it.
