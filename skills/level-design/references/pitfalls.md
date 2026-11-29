# Level design pitfalls

What went wrong in this repository's levels before, why, and how to see it coming.
"The matrix" is `node scripts/checkLevelDesign.js <level> --matrix`.

## A step in one state only

**What happens.** theStreets' response crew came the first time the player walked out
of the warehouse and never again: the state it led to had no step for walking out.

**Why.** A step on an event counts only while its state is current. An event heard in
any other state is not kept for later.

**Fix.** Give the state a step leads to the same step when the player can do the same
thing there, or list it under the brief's **Nothing on purpose**. The matrix reports
it as `does nothing, but in <state> it led here`.

## Two moments for "beaten"

**What happened.** A door opened as the last enemy fell (its case followed
`alive = 0`), but the state change waited on `defeated:<group>`, which once waited for
the body to fade. Going in at once, the way out was heard in the old state.

**Now.** `defeated:<group>` is reported as the last member falls, the moment `alive`
says nobody is left, and a state with `"svg": "fade-out"` clears the bodies while the
screen is black. Keep a lock and the step that goes with it on the same moment: the
matrix notes a locked door that opens in one state while only the next state has a
step for it.

## Once per run, or every time

| Reported | Kinds |
| --- | --- |
| once per run | `break:`, `event:`, `animate:`, `state:`, `arrive:`, `pass:`, `fail:`, `trigger:`, and `spawn:`, `defeated:`, `fled:` until the group starts again (an endless set's next set is a start) |
| each time it becomes true again | `case:` (turning false lets it be reported again), `unlock:` and `lock:` (each after the other) |
| every time | `enter:`, `exit:`, `interact:`, `locked:`, `take:`, `use:`, `drop:`, `combine:`, `look:`, `talk:` |

A step waiting on a once-per-run report that already went out waits for ever, unless a
`reset` lets it go out again (`reset` with `break:<name>` mends the piece too). A
checklist row on `state:<name>` ticks once, however often the state is entered.

## The street stops while the player is inside

Enemies out in the street are not moved while the player is in a building: nobody
there is beaten, runs off or heals until the player comes out. A crew from
`"from": "edges"` comes in at the edges of the scene the player is in when the state
starts, so a state entered on `take:` inside a building brings the crew inside.

## A crew inside a building is lost when the player walks out

**What happens.** Only the street keeps its enemies while the player is elsewhere.
Walking out of a building drops whoever was fighting in there, and the interior is
empty the next time in. The crew's group still counts them, so `defeated:<group>`
never comes and `alive:<group>` never reaches 0, while plain `alive` (enemies in
play) drops at once, which can open a lock that follows it.

**Fix.** Give walking out a step to a state that waits, and walking back in a step
that brings the crew again with `"inherit": true`; `inherit` finds them on the
group's list, with the health they had. The pattern "Ambush when you take it" is
written that way. The action matrix reports a design without it as
`can get stuck: after walking out of <building> while <group> were in there`.

## A lock that should close again

A case that follows a condition keeps following it in every later state, until a
state's `set` gives it a value. A state that mends a gate and should lock the
warehouse again until a new crew is beaten sets the lock's case (`enemies-defeated`)
to `false`; without that the warehouse stays open, does nothing, and the matrix
reports no gap. Read each state's
`Doors:` line in the matrix against the brief's **Places**.

## Starting a group again while it stands

Re-entering a state starts its spawns again. Members of the group still standing are
then not counted by the group's `defeated:` or `alive:<group>`, though `alive` (every
enemy) still counts them. Send the level on to another state while a crew stands, or
give the repeat to a state that only comes once they are down.

## `when` reads cases only

To branch on an item, make a case follow it: `"has-key": { "condition": "inventory:key" }`,
then `"when": { "has-key": true }`. The first step that fires wins, so the one with
`when` goes before the general one.

## A case that is true too soon

A case following `alive = 0` from the top of the file is true before any crew has
come, so a lock that follows it is open at the start. Start the case `false` and take
the condition up in the state that brings the crew (a state's `cases`), as theStreets
does. `set` lets go of a condition; a state's `cases` takes it up again.

## Locks that stay open

A `restricted` entry without `"type": "condition"`, and a door opened by `REQUIRE-`
layers, stay open for the rest of the run. A `RESTRICTED-` layer with no `REQUIRE-`
layer gets a level map warning saying it stays locked unless the design names a
condition: that is expected when the design has a `restricted` entry for it.

## Rows that cannot happen

A design can hold states that this level can never reach (theStreets' `crew-returns`,
since its warehouse stays locked until the crew inside is beaten). The matrix reports
them as never entered. Keep them only on purpose, and say why under
**Nothing on purpose**.

## People who never fight

Friendly and neutral groups are people in a scene, not a crew, and the checks say so
when a design treats them as one:

- **Waiting on `defeated:` or `fled:` of one.** It never fires: they are never beaten
  and never run, and `alive` never counts them. The validator warns; wait on
  `talk:<group>`, or a case a question sets, instead.
- **A `then` word of the other kind.** `fight` and `flee` are an enemy group's;
  `pace`, `wander` and `stand` are a friendly or neutral group's. Each warns where it
  is written.
- **A group with nothing under `talk`.** TALK then gets a plain line ("They nod and
  get back to work.", "They ignore you."). The validator names the characters left
  out; key `talk` by group, by character or by type.
- **A choice over 48 characters.** A question's `say` or the `bye` line wraps onto a
  second line in the list. Keep the player's lines short; the replies can be long.
- **A `field-npc` area that overlaps `field`.** The overlap is cut out of the floor for
  the player and every character the area does not name, the way a desk's front keeps
  the player on the near side. Draw it on purpose: a strip the size of the counter's
  front, not half the room.
- **People `in` a building appear the first time the player walks in.** Their
  `spawn:<group>` is reported then, not when the state starts, and only once: they
  stay for the run.

## Asked in order

A conversation with a `sequence` passes or fails, and the checks name what is wrong
with it:

- **The last question needs no `reply`.** `pass.reply` is said instead; every other
  question needs one, and a name in `sequence` that no question has warns.
- **`fail.flee` is a layer of the character's own scene**: the building its group is
  `in`, else the level SVG. A door drawn in the street does not count for a clerk
  inside; the validator says which scene it looked in, and the closest name there.
- **`pass:` and `fail:` go out once**, when the reaction is over: the item handed
  over, or the character through the door. A step on `talk:` fires long before.
- **`pass.fetch` is an item of the catalog.** With no room in the player's pockets the
  character keeps it until they talk again, so a step on `take:<item>` waits too.
- **`bye` forgets the progress.** A player who leaves halfway has failed nothing; a
  design that treats leaving as a fail needs its own step on `exit:`.

## Art that names a group

**What happens.** A `spawn(enemy, <group>)` layer names a group the design must have
under `groups`. The art is shared: every design that runs on it, every SANDBOX TEST
step on the same level included, gets the warning `spawn(enemy, <group>) in <scene>
names group "<group>", which is not under "groups" > "enemy"`, and in play the layer
brings nobody.

**Fix.** Define the group in every design that runs on that art, or give the steps
that should not have it a copy of the art without the layer (a test's `enterables`).

## A trigger's contents wait

What is inside a trigger (`OBJECT-` with `triggered()`) is not there until it fires:
an `INVENTORY-` item cannot be taken, frames are not drawn, a `spawn()` does not start.
It fires the first time its outcome has happened, once the player is in its scene.
A step on `take:<item>` for an item in a trigger therefore waits on the trigger's
`pass:` or `fail:`; the matrix keeps the item out of reach until then, and says so
(`it appears when <who> fails`).

## Timed layers need their seconds

- `ANIMATE.scale` and `ANIMATE.zoom` need a `duration`, in the name (`duration: 1`) or
  in a `duration(1)` just above; without one they do nothing and warn.
- `ANIMATE.zoom` plays only in an animated door or a cut-scene; anywhere else it warns.
- An `ENTERABLE(animate)-` with no `require()` inside it cannot be entered, and warns.
- A modifier (`delay()`, `duration()`, `mode()`) applies to the next timed layer below
  it at the same level, in the Layers panel's order. One with nothing timed below it
  warns.

## Illustrator's codes

Illustrator writes some punctuation into layer ids as codes: `x2C` for a comma, `x28`
and `x29` for brackets. A name that kept the code where a comma was meant
(`orientation:x2C x: right`) is read as meant, `orientation: x`, with a warning to
rename the layer. Rename it, so the art and the warning list agree.

## An endless set's reports

A group with `"repeat": true` reports `spawn:<group>` and `defeated:<group>` for every
set, each forgotten before the next: a step on `defeated:` fires after the first set.
`alive` counts only the members standing in the player's scene, so it is 0 between
sets and again once the player walks out. To end the waves, step on leaving the room,
or give the group a number of sets (`"repeat": 3`).

## Drafts write people another way

A draft's `"characters": { "neutral": ["BarGuy"] }` is converted into a spawn with a
note. In a version 1 file the same key gets a warning with the spawn to write instead
(`false` is still read quietly). Write the spawn.

## Drafts are for people

A file without `"version": 1` is read as a draft, converted with a note for every
change, and its wrong layer paths corrected to the nearest real ones. A version 1
file only gets suggestions. Always write version 1.

## Layer paths

`RESTRICTED-import-export-warehouse/ENTER-building` names the door whose nearest named
parent is that building; a path tells two doors of one name apart. Illustrator's `-2`
copies match their base name. `--layers` prints the shortest path that names each
door, breakable, item and trigger area alone.

## What is not built yet

- Interiors are built without the layers a design moves, so `animate-layers` cannot
  move a layer inside a building.
- The item catalog is the sandbox's, `config/debug/items.json`: an item a level uses
  must be in it until each level has its own.
- `"spawn": "left"` brings the player on at the level's left edge, which suits the
  start or a handover more than a fade in the middle (ROADMAP open decision 3).
- Item storage, every-time trigger areas, zooming the play view, and friendly or
  neutral characters who follow the player or run from a fight are planned (see the
  end of `patterns.md`).

## Reading the matrix

| It says | It means |
| --- | --- |
| `does nothing, but in <state> it led here` | the step is in one state only (the first pitfall) |
| `can get stuck: ...` | some way into the state leaves none of its steps able to fire again |
| `has steps, but none of them can fire` | no way on at all |
| `never entered`, `never fires` | a state or step the level cannot reach, with the reason |
| `(locked at times)` | the door's lock follows a case that changes during the state |
| `Doors: ... open at times` | the same, door by door, as seen from the street |
| `Cannot here: ... (why)` | an action the player cannot take in that state, and why |
| a note | worth reading, not a gap: a door that opens before the state with its step, or a state that ends the level |

## Timing is not in the check

The matrix works from the files: bodies falling, fades, `after` and `every` are not in
it. Play the level in SANDBOX TEST, early and late: going into a building the moment
a fight ends, and doing each thing twice.
