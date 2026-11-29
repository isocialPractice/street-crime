# Level Design Files

A level has two sources. The level SVG's layer names say **where and what**: the
walkable field, the doors, what breaks, what animates, where an item lies
([level-naming.md](level-naming.md)). A level design file says **when**: the gate
breaks, then three enemies walk out of the warehouse door, and once they are beaten
the warehouse opens.

The design is a small state machine. Its triggers are the events the level's
layers already report, such as `break:parking-gate-arm`, and its actions name
layers by path, such as `RESTRICTED-import-export-warehouse/ENTER-building`. It
never holds coordinates, and layer names never hold timing.

Also as a [quickstart](level-design_quickstart.md) and a [cheatsheet](level-design_cheatsheet.md).
Items, the item screen and the command line have a page of their own:
[inventory.md](inventory.md).

## Where it lives

```text
config/levels/<level>/level-design.json
config/schema/level-design.schema.json      describes every key, for editors
```

Start the file with `"$schema": "../../schema/level-design.schema.json"`. VS Code
then completes keys, lists allowed values and explains each one on hover, with no
extension.

Today a design runs in SANDBOX TEST, named by a test's `"design"` key (see
[sandbox.md](sandbox.md)). Loading real stages through `config/levels.json` is
**planned**, and will use the same file.

## A complete example

[`config/levels/theStreets/level-design.json`](../config/levels/theStreets/level-design.json):

```json
{
  "$schema": "../../schema/level-design.schema.json",
  "version": 1,
  "start": "initial",
  "groups": {
    "enemy": {
      "warehouse-crew": {
        "count": 3,
        "pick": "random",
        "order": "random",
        "every": 1,
        "pool": [
          "JumpingJunkie",
          "CrimeGuy",
          {
            "enemy": "CrimeGuy",
            "name": "gray-crimeguy",
            "render": { "left-vest": "gray", "right-vest": "gray", "front-leg": "gray", "back-leg": "gray" }
          }
        ]
      },
      "response-crew": {
        "order": "load",
        "from": "edges",
        "pool": [
          "JammingJabber",
          "BadGirl",
          { "enemy": "SassyGirl", "count": 2, "re-render": 1, "render": { "dress": "dark-gray" } }
        ]
      },
      "infiniteSet": { "pick": "random", "count": [5, 8], "repeat": true, "every": 0.6 }
    },
    "friendly": {
      "bar-staff": { "in": "bad-bar", "pool": ["BadBartender"], "then": "pace" }
    },
    "neutral": {
      "bar-regulars": { "in": "bad-bar", "pool": ["BarGuy", "BarGirl"], "then": "wander" },
      "office-staff": { "in": "import-export-warehouse", "pool": ["SecretiveSecretary"], "then": "stand" }
    }
  },
  "cases": {
    "start": true,
    "has-gate": true,
    "enemies-defeated": false,
    "has-key": { "condition": "inventory:key" },
    "warehouse-crew-down": { "condition": "alive:warehouse-crew = 0" },
    "response-crew-down": { "condition": "alive:response-crew = 0" }
  },
  "restricted": {
    "import-export-warehouse": { "until": "case:enemies-defeated", "type": "condition" }
  },
  "talk": {
    "BadBartender": {
      "greet": "What'll it be? The drinks are bad. The advice is free.",
      "ask": [
        {
          "say": "What goes on at the warehouse?",
          "reply": "Import, export. Mostly trouble. Touch that parking gate and the crew inside comes out swinging."
        },
        {
          "say": "Anything in there worth taking?",
          "reply": "The secretary keeps a brass key. Tell her you are there for the boss, say I sent you, and only then ask for the key. Get it wrong and she runs for the alarm."
        },
        {
          "say": "Why call it the Bad Bar?",
          "reply": "Bad drinks, bad lights, worse regulars. The sign cost less than a new name."
        }
      ],
      "bye": { "say": "That is all.", "reply": "Watch yourself out there." }
    },
    "SecretiveSecretary": {
      "greet": "This office is private. State your business.",
      "ask": [
        { "name": "boss", "say": "I am here to see the boss.", "reply": "Nobody sees the boss. Who sent you?" },
        { "name": "sent", "say": "The bartender sent me.", "reply": "Did he. And what does he want?" },
        { "name": "key", "say": "The store room key." }
      ],
      "sequence": ["boss", "sent", "key"],
      "pass": {
        "reply": "Fine. Wait here.",
        "fetch": "key",
        "give": "Here. You did not get this from me.",
        "after": "You have what you came for. Go."
      },
      "fail": { "reply": "You are not from here. Security!", "flee": "door-secretary" },
      "bye": { "say": "Never mind.", "reply": "Then go." }
    },
    "neutral": [
      "Scram.",
      "New around here?",
      "This place is trouble.",
      "Watch out around here. A lot of crime on these streets."
    ]
  },
  "states": {
    "initial": {
      "svg": "loads",
      "set": { "start": true, "has-gate": true, "enemies-defeated": false },
      "player": { "spawn": "left", "after": 2, "animation": "walk", "inventory": "empty", "health": "full" },
      "spawn": [{ "group": "bar-staff" }, { "group": "bar-regulars" }, { "group": "office-staff" }],
      "next": [{ "on": "break:parking-gate-arm", "to": "gate-breaks" }]
    },
    "gate-breaks": {
      "svg": "layer-state-change",
      "set": { "start": false, "has-gate": false },
      "cases": { "enemies-defeated": { "condition": "alive = 0" } },
      "player": { "inventory": "inherit", "health": "inherit" },
      "spawn": [
        {
          "group": "warehouse-crew",
          "type": "enemy",
          "from": "RESTRICTED-import-export-warehouse/ENTER-building",
          "animation": "walk",
          "after": 0.5,
          "every": 0.8
        }
      ],
      "animate-layers": [
        { "layer": "door-glass-right", "position-x": 130, "position-y": 0, "type": "ease-out", "duration": 0.5 },
        { "layer": "door-glass-left", "position-x": -130, "position-y": 0, "type": "ease-out", "duration": 0.5 },
        { "layer": "door-handle-right", "position-x": 130, "position-y": 0, "type": "ease-out", "duration": 0.5 },
        { "layer": "door-handle-left", "position-x": -130, "position-y": 0, "type": "ease-out", "duration": 0.5 }
      ],
      "next": [{ "on": "defeated:warehouse-crew", "to": "enemy-defeat" }]
    },
    "enemy-defeat": {
      "svg": "none",
      "player": { "inventory": "store", "health": "store" },
      "next": [
        { "on": "exit:import-export-warehouse", "when": { "has-key": true }, "to": "response-fights" },
        { "on": "exit:import-export-warehouse", "to": "response-flees" }
      ]
    },
    "response-fights": {
      "svg": "none",
      "spawn": [{ "group": "response-crew", "type": "enemy" }],
      "next": [
        { "on": "exit:bad-bar", "when": { "response-crew-down": true, "warehouse-crew-down": true }, "to": "replay" }
      ]
    },
    "response-flees": {
      "svg": "none",
      "spawn": [{ "group": "response-crew", "type": "enemy", "then": "flee" }],
      "next": [
        { "on": "exit:import-export-warehouse", "when": { "has-key": true }, "to": "response-fights" },
        { "on": "exit:import-export-warehouse", "to": "response-flees" },
        { "on": "exit:bad-bar", "when": { "warehouse-crew-down": false }, "to": "crew-returns" }
      ]
    },
    "crew-returns": {
      "svg": "none",
      "spawn": [{ "group": "warehouse-crew", "type": "enemy", "from": "edges", "inherit": true }],
      "next": [{ "on": "defeated:warehouse-crew", "to": "enemy-defeat" }]
    },
    "replay": {
      "svg": "fade-out",
      "reset": "level"
    }
  }
}
```

Read as a story:

1. **initial.** Two seconds after the level loads, the player walks in from the
   left. The warehouse is locked. The people are set going: the bartender and two
   regulars are there the first time the player walks into the bar, and the
   secretary stands behind her desk in the warehouse's front office.
2. Breaking the parking gate arm moves the level to **gate-breaks**. The warehouse
   door's glass and handles slide apart, and the warehouse crew, defined once under
   `groups`, walks out 0.8 s apart: a JumpingJunkie, a CrimeGuy and a CrimeGuy with
   his vest and legs in gray, in random order. From here on, `enemies-defeated` is
   true while no enemy is left to beat.
3. As the last of them falls, the warehouse opens (its lock follows
   `enemies-defeated`) and `defeated:warehouse-crew` moves the level to
   **enemy-defeat**, in the same moment. That state stores the player's health and
   what they carry. The secretary inside keeps the key (below).
4. Walking out of the warehouse **with the key** moves the level to
   **response-fights**: the response crew (a JammingJabber, a BadGirl and two
   SassyGirls, one in dark gray) walks in from both edges of the view at once, and
   the warehouse locks again while they stand.
5. Walking out **without it** moves the level to **response-flees**: the same crew
   walks in, stands a moment, and runs off. They come every time the player walks
   out, until they have been fought: **response-flees** has the same two steps, so
   going back in for the key and out again brings them to fight.
6. Leaving the bar then decides the rest:

| The response crew | The warehouse crew | On leaving the bar | Written as |
| --- | --- | --- | --- |
| fought and beaten | standing | everything as it was left | no step: what you leave is what you find |
| fighting, standing | beaten | everything as it was left | no step |
| ran off | beaten | everything as it was left: the gate stays broken and the warehouse open, for the key and the fight still to come | no step: only the level starting over mends the gate |
| ran off | standing | the warehouse crew comes back in from the edges, with the health they had | `response-flees` to `crew-returns` |
| fought and beaten | beaten | the screen fades and the level starts over | `response-fights` to `replay` |

In this file the warehouse stays locked until its crew is beaten, so the two rows
with that crew standing do not happen; they show what the keys can do.

In the bar, at any time, the bartender paces behind the counter and the two
regulars wander. Talking to the bartender (E: TALK beside him, or TALK on the
command line) opens a conversation of three questions and a way out; his answers
are hints about the gate, the secretary and the key. A regular says one of four
lines. Talking moves no state on, and neither the bartender nor the regulars are
ever counted by `alive`, so the warehouse's lock never waits on them.

In the front office, the secretary wants three questions asked in one order
(`sequence`): the boss, who sent you, then the key. Asked so, she runs off the
edge of the view, comes back and hands the key over, and walking out with it
brings the crew that fights. Asked out of order, she runs out the private door
(`fail.flee`) and is gone for the run, and the office's art takes over: its
`OBJECT-` trigger, waiting on `fail` of the SecretiveSecretary, sets the alarm
pulsing and its `spawn(enemy, infiniteSet)` layer sends endless sets of 5 to 8
through that door, while a trigger on the warehouse floor puts the key there
instead. Through the double doors, the floor has endless sets of its own. None
of this needs a state: `infiniteSet` is only written under `groups`, for the
art's `spawn()` layers to start.

## Top-level keys

| Key | Required | Is |
| --- | --- | --- |
| `$schema` | no | path to the schema, for editor help |
| `version` | yes | `1`. A file without it is a draft (see [Drafts](#drafts)) |
| `start` | yes | the state the level begins in |
| `groups` | no | spawn groups defined once, for states to spawn by name (see [Groups](#groups)) |
| `cases` | no | named flags, each a starting true or false or a condition to follow (see [Cases](#cases)) |
| `restricted` | no | unlock conditions for `RESTRICTED-<name>` layers, keyed by `<name>` |
| `look` | no | what LOOK on the command line says about things, by layer name ([inventory.md](inventory.md#names-and-the-designs-look)), or about a friendly or neutral character, by group or character name |
| `talk` | no | what friendly and neutral characters say when the player talks to them (see [Talk](#talk)) |
| `states` | yes | the states, keyed by name |

## States

Each state is an object. Entering one does these, in order:

1. reports `state:<name>`
2. `reset`: puts things back as they started (once the screen is black, with `"svg": "fade-out"`)
3. `set`: changes cases
4. `spawn`: starts its spawn groups
5. `cases`: cases that follow a condition from here on
6. `animate-layers`: sets its layers moving
7. `player`: applies `health` and `inventory`, then starts the player's entrance
   (once the screen is black, with `"svg": "fade-out"`)

| Key | Is |
| --- | --- |
| `svg` | what the level art does: `loads` and `none` (nothing; `none` reads better on a later state), `layer-state-change` (a marker: the art changes through the layers themselves, such as a breakable's `_broken` art), `fade-out` (fade to black and back) |
| `set` | cases to change, such as `{ "gate-broken": true }`. Cases not listed keep their value. A case that was following a condition stops following it |
| `cases` | cases that follow a condition from this state on, such as `{ "all-clear": { "condition": "alive = 0" } }` (see [State cases](#state-cases)) |
| `reset` | what to put back, or `"level"` for all of it (see [Reset](#reset)) |
| `player` | see [Player](#player) |
| `spawn` | a list of spawn groups, see [Spawn groups](#spawn-groups) |
| `animate-layers` | a list of layers of the art to slide, see [Moving layers](#moving-layers) |
| `characters` | how a draft writes friendly and neutral characters: write a spawn instead (see [Friendly and neutral groups](#friendly-and-neutral-groups)). `false` says there are none, and is read quietly |
| `next` | a list of `{ "on": <trigger>, "when": { ... }, "to": <state> }`. The first to fire wins (see [Steps that branch](#steps-that-branch-when)) |

A state with no `next` is where the level stays.

## Triggers

A trigger is `<kind>:<name>`. There are five sorts:

| Sort | Kinds | Fires |
| --- | --- | --- |
| Level events | `animate`, `break`, `enter`, `exit`, `interact`, `event`, `locked`, `unlock`, `lock`, `trigger` | when the level reports it (see [level-naming.md](level-naming.md#events-a-level-reports)). `trigger:<name>` is an `OBJECT-` trigger in the art firing |
| Director events | `spawn:<group>`, `defeated:<group>`, `fled:<group>`, `arrive:<state>` | when the level design reports it (see [Reports](#reports)) |
| Player events | `take:<item>`, `use:<item>`, `drop:<item>`, `combine:<item>`, `look:<name>`, `talk:<name>` | every time the player does it ([inventory.md](inventory.md#what-a-level-design-reads)). `talk:<group>` is also reported by E: TALK beside a friendly or neutral character |
| Outcomes | `pass:<who>`, `fail:<who>` | once per run, when something passes or fails (see [Passing and failing](#passing-and-failing)) |
| Conditions | `case:<name>`, `state:<name>` | while that case is true, or once that state has been entered |

How they fire depends on where they are written:

- In `next`, an **event** counts only if it is heard while that state is the
  current one. A **condition** fires as soon as it holds while that state is
  current, which can be the moment the state is entered.
- So an event heard in any other state is not kept for later. When the player
  can do the same thing again after a step has moved the level on (walk out of
  the same door, take another item), give the state it leads to the same step,
  or doing it again does nothing. theStreets' **response-flees** repeats
  **enemy-defeat**'s two warehouse steps for that reason.
- In `restricted`'s `until`, a trigger holds once it has been true at any point
  in the run, events included, unless the entry is `"type": "condition"`.

Several states can move on from each other in one frame (state A sets a case that
state B waits on). That stops after 16 moves, with a warning, in case two states
keep handing over to each other.

### Steps that branch: `when`

```json
"next": [
  { "on": "exit:import-export-warehouse", "when": { "has-key": true }, "to": "response-fights" },
  { "on": "exit:import-export-warehouse", "to": "response-flees" }
]
```

- `when` is an object of case names and `true` or `false`. The step fires only if
  every case listed has that value at that moment.
- `on` may be left out when `when` is given: the step then fires as soon as `when`
  holds while its state is current, the way a `case:` trigger does.
- The first step that fires wins, so a specific step goes before a general one.

### Passing and failing

Some things in a level pass or fail, and say so once per run, as `pass:<who>` and
`fail:<who>`:

| Who | Passes | Fails |
| --- | --- | --- |
| a friendly or neutral character whose conversation has a `sequence` | asked in order, once what it does about it is over (the item handed over) | asked out of order, once it is through the layer it runs to |
| an `OBJECT-` with nothing in it | used (`interact:`) | |
| a `BREAKABLE-` | broken (`break:`) | |
| an `ENTERABLE-` or `RESTRICTED-` | unlocked (`unlock:`) or entered | tried while locked (`locked:`) |
| an `INVENTORY-` item | taken (`take:`) | |

A character reports under its group's name, else its own, as `talk:` does; a
trigger or a condition may name either, in any case. A door that a design opens
at the start passes at the start, since unlocking it counts.

They are triggers in `next`, and condition sources, so a design can follow what
the art's own triggers follow:

```json
"cases": { "guard-failed": { "condition": "fail:NightGuard" } },
"states": {
  "night": {
    "next": [
      { "on": "pass:museum-guards", "to": "pass-in-hand" },
      { "on": "case:guard-failed", "to": "alarm" }
    ]
  }
}
```

A state's `reset` can forget one (`"reset": ["fail:museum-guards"]`), so it can
happen again; `"reset": "level"` forgets them all. How a character passes or
fails is in [npcs.md](npcs.md#questions-in-order); an `OBJECT-` that waits on one,
and plays when it comes, is a trigger in the art ([level-naming.md](level-naming.md)).

## Cases

`cases` declares each case. A case either holds a value, given as its starting
`true` or `false` and changed by states with `set`, or follows a condition, read
every frame:

```json
"cases": {
  "alley-cleared": false,
  "has-crowbar": { "condition": "inventory:crowbar" },
  "gang-down": { "condition": "alive:alley-gang = 0" }
}
```

A condition is `<source>[:<name>] [<op> <whole number>]`, spaces optional:

| Source | Counts | With no op |
| --- | --- | --- |
| `alive` | enemies in play: standing, plus members of started groups still to come out, in every scene of the run (the street and the building the player is in). Enemies that ran off do not count | at least 1 |
| `alive:<group>` | that group's members still to beat: before the group has started, all its first spawn would bring; then those to come plus those standing | at least 1 |
| `fled:<group>` | that group's members that ran off | at least 1 |
| `inventory:<item>` | how many of that item the player carries | at least 1 |
| `inventory` | items carried, of every kind | at least 1 |
| `case:<name>` | that case is true (no op) | |
| `state:<name>` | that state has been entered this run (no op) | |
| `pass:<who>`, `fail:<who>` | who has passed, or failed, this run, by its group's name or its own ([Passing and failing](#passing-and-failing)); no op | |

Ops: `=` (also `==`), `!=`, `<`, `<=`, `>`, `>=`.

`alive` counts every scene, so going into a building with a crew outside never
makes it 0, and neither does the moment before a crew's first member comes out.
A group that has not started is not in play, so a crew waiting for a later state
never keeps a door shut. An endless set ([Endless sets](#endless-sets)) counts
only its members standing in the scene the player is in, never members still to
come, so walking out of its scene lets `alive = 0` hold again.

Friendly and neutral characters are never counted: they are people in a scene,
not a crew to beat. A condition that counts `alive:<group>` or `fled:<group>` of
such a group is warned about, since it never counts anyone.

When a case **becomes true** the level reports `case:<name>` (cases that start true
are reported as the level starts), so a checklist row or a trigger can wait on a
case turning true. A case that turns false again is reported again when it next
turns true.

### State cases

```json
"gate-breaks": { "cases": { "enemies-defeated": { "condition": "alive = 0" } } }
```

From entering the state on, the case follows that condition, until a later state
gives it another condition or `set`s it. A state's `cases` take conditions only (a
value goes in `set`), and the case must be declared at the top, which gives its
value until then.

A case written before the format was known, `"enemies-defeated": "condition"` with
`"conditional": "length=0"` beside it, or `"has-key": "condition"` with
`"conditional": "player.inventory"` and `"player-inventory": "key"`, is read the
same, and the checks say what to write instead.

## Restricted

```json
"restricted": {
  "storage-room": { "until": "case:alarm-off" },
  "vault": { "until": "case:guards-down", "type": "condition" }
}
```

Each key is the `<name>` of a `RESTRICTED-<name>` layer. The layer stays locked
until its `until` trigger holds, then reports `unlock:<name>`. An entry here takes
the place of any `REQUIRE-` layer inside the `RESTRICTED`; without one, the
`REQUIRE-` layers decide ([level-naming.md](level-naming.md#restricted-locked-doors)).

| `type` | The door |
| --- | --- |
| `once` (default) | opens the first time `until` holds and stays open for the run |
| `condition` | is open while `until` holds. When it stops holding the door locks again, reporting `lock:<name>`; opening again reports `unlock:<name>` again |

Locks are on the way in: a player inside a building whose door locks behind them
can still leave.

## Player

| Key | Values | Does |
| --- | --- | --- |
| `spawn` | `left`, `right`, or a layer path | brings the player on. Leave out to keep the player where they are |
| `after` | seconds | how long the player stays off stage first |
| `animation` | `walk`, `idle` | walk in, or appear in place |
| `health` | `full`, `inherit`, `store` | refill, keep, or keep and store for the next level |
| `inventory` | `empty`, `inherit`, `store` | empty what the player carries, keep it, or keep it and store it for the next level ([inventory.md](inventory.md)) |

**The entrance.** For `after` seconds the player is off stage: not drawn, not hit,
no input. Then:

| `spawn` | Starts | Walks to |
| --- | --- | --- |
| `left` | off the level's left edge, camera at the start | the spawn band (the sandbox test's `spawn`, x 60 to 220 by default) |
| `right` | off the level's right edge, camera at the end | the band's mirror at the right |
| a layer path | the layer's foot, such as a door | the ground just below it, the way enemies come out of a door |

The player cannot be hit while walking in. Once they arrive, the level reports
`arrive:<state>`, so another step can wait until the player is on screen.

`store` keeps the player's health and what they carry for the next level to pick
up. Loading the next level is **planned**; until then the debug overlay shows what
was stored.

## Spawn groups

```json
"spawn": [{
  "group": "warehouse-crew",
  "type": "enemy",
  "from": "RESTRICTED-import-export-warehouse/ENTER-building",
  "animation": "walk",
  "after": 0.5,
  "every": 0.8
}]
```

| Key | Required | Is |
| --- | --- | --- |
| `group` | yes | the group's name, used by `spawn:<group>`, `defeated:<group>` and `fled:<group>`, and the group under `groups` it spawns, if there is one |
| `type` | yes, unless the group is under `groups` | `enemy`, a crew to beat, or `friendly` or `neutral`, people who do not fight (see [Friendly and neutral groups](#friendly-and-neutral-groups)) |
| `from` | for enemies, here or in the group | the layer they come out of, as a path, or `edges`: from just off the view's left and right edges, taking turns. A friendly or neutral group may leave it out |
| `in` | no | the `ENTERABLE` or `RESTRICTED` whose interior the group is in, such as `bad-bar`. It waits until the player is inside, and its `from` is a layer there. Left out: the scene the player is in when the state starts |
| `count` | no | how many: a whole number, or a range `[least, most]`, drawn anew for each set, both ends included (`[5, 8]` is 5, 6, 7 or 8). Left out: every enemy the pool brings (each entry its own `count`), or 1 with no pool |
| `pick` | no | `random` (default): from the pool without repeats until it runs out. `in-order`: the pool's entries in turn |
| `pool` | no | the enemies to pick from, see [Pool entries](#pool-entries). Default: every enemy that is not a sub-boss or boss and has artwork. A friendly or neutral group's pool names characters |
| `order` | no | the order they come out in, see [Order](#order) |
| `animation` | no | `walk` (default): walk in before fighting. `idle`: appear in place |
| `after` | no | seconds after entering the state before the first one |
| `every` | no | seconds between the rest. 0 or left out: all at once. Also read when written `timeout`, with a note |
| `then` | no | for enemies, `fight` (default), or `flee`: once in, they stand a moment, then run off the nearer edge of the view and are gone. For friendly and neutral groups, `pace`, `wander` or `stand` |
| `inherit` | no | `true`: bring back the members of this group's last spawn still standing, with the health they had, instead of new ones. Enemy groups only |
| `repeat` | no | `true`: an endless set, a new set each time the last of one falls. A whole number: that many sets in all, the first included. `false` (default): one. Enemy groups only (see [Endless sets](#endless-sets)) |

Out of a layer, each enemy appears at its foot and walks down onto the ground
below it, in lanes (middle, left, right, further left, further right; a sixth and
more a row deeper) so they do not stack. From `edges`, they come in from just off
the view's sides, first the left then the right, and walk to a place 60 to 140 px
inside the view, at the player's depth. An enemy cannot be hit until it arrives,
then its fighting starts. A group only spawns while the player is in the scene its
layer is in: if they are inside a building, the group waits for them to come back
out.

A group with `in` lives in that building's interior. Its timer waits until the
player goes in, and its `from` is found there the first time they do; a layer that
is not there either is said once, and nobody comes out. The interior is only read
when its door is first used, so the checks before play do not look for an `in`
group's `from` in the level SVG.

The level reports `spawn:<group>` when the first one appears, and, once all of them
have appeared and are beaten or gone, `defeated:<group>`, or `fled:<group>` if any
of them ran off. Beaten means the moment the last one falls, not once its body has
faded: that is the same moment `alive:<group> = 0` turns true, so a door that opens
on the fight and a state that starts on it never disagree.

### Groups

A crew can be written once, under `groups`, by spawn type and name, and spawned by
any state that names it:

```json
"groups": {
  "enemy": {
    "alley-gang": {
      "pick": "random",
      "every": 1,
      "pool": ["CrimeGuy", "BadGirl"]
    }
  }
},
"states": {
  "ambush": {
    "spawn": [{ "group": "alley-gang", "from": "ENTERABLE-corner-shop/ENTER-building", "every": 0.6 }]
  }
}
```

A group takes every spawn key but `group` and `type`, which are where it is filed.
A state's spawn lays its own keys over the group's, key by key: above, `every` is
0.6. A list (`pool`, `order`) is replaced whole, never merged. `type` may be left
out of the spawn when the group is filed under one type only. A group may be
spawned by several states; one state spawning the same group twice is warned about.

### Order

`pick` says which members come; `order` says when each comes out:

| `order` | Comes out |
| --- | --- |
| `random` | in a shuffled order |
| `sequence` | in pool order (an entry with `count` 2 gives two in a row) |
| `reverse` | in reversed pool order |
| `same` (also `load`) | all at once; `every` is not used |
| a list, such as `["gray-crimeguy", "JumpingJunkie"]` | those first, in that order, then the rest in pool order. A name is an entry's `name`, an enemy's id or art name in any case (a plain one before a recolored one), or a pool position from 1 |

Left out: all at once (`same`) when the state was entered through a door (its step
fired on `enter:` or `exit:`), since the scene is new to the player either way;
otherwise the order `pick` drew them in.

### Pool entries

A pool entry is one of:

| Entry | Is |
| --- | --- |
| `"crimeguy"`, `"CrimeGuy"` | one of an enemy, by its id in `js/entities/enemy.js` or its art name, in any case |
| `{ "enemy": "CrimeGuy", "count": 2 }` | two of it |
| `{ "enemy": "SassyGirl", "count": 2, "re-render": 1, "render": { "dress": "dark-gray" } }` | two of it, the first `re-render` of them (default: all) with some parts recolored |

An object entry's keys:

| Key | Is |
| --- | --- |
| `enemy` | the enemy, as above |
| `count` | how many of it, default 1 |
| `render` | parts of its art to recolor, each part (a layer name, such as `left-vest`) to a palette in `config/palettes.json` (such as `gray`) |
| `re-render` | how many of `count` are drawn with the `render`; the rest are drawn as the enemy is |
| `name` | a name for the entry, for `order` lists and the debug box, such as `"gray-crimeguy"` |

Every shape in a rendered part takes the palette's color for its tone, read from
its layer name: a layer named `vest-mid` takes the palette's `mid`. How parts and
tones are found is in [character-assets.md](character-assets.md#recoloring-parts).

The files on disk are never changed: the recolored frames are made when the level
starts, and SANDBOX TEST waits for them before play begins. Each render is its own
enemy, with the id `<enemy id>~<parts>`, such as
`jumpingjunkie~left-vest=gray,right-vest=gray`; that is the id the debug box and
the console show. A pool entry can also be written before the format is known, as
`JumpingJunkie:render([left-vest.background(gray)])`, or with its enemy as an object,
`{ "enemy": { "name": "SassyGirl", "count": 2 } }`: a draft converts both, and a
version 1 file is told the object to write instead.

### Coming back and running off

```json
"spawn": [
  { "group": "alley-gang", "from": "edges", "inherit": true },
  { "group": "lookouts", "from": "edges", "then": "flee" }
]
```

- **`inherit`** brings back the members of the group's last spawn still standing,
  wherever they are (this scene, or kept in the street while the player was
  inside), with the health they had. Members already beaten stay beaten. `count`,
  `pick`, `pool` and `order` are not used. With nobody standing, nobody comes, and
  the group reports `defeated:<group>` at once.
- **`"then": "flee"`** has each member, once in, stand for a moment (the **Stand
  Before Run** setting, 1.2 s), then run off the nearer edge of the view, faster
  than it walks (**Run Speed**, 1.6 times), and be gone. They cannot be hit while
  they stand or run. TALK on the command line gets a rude answer from them.

### Endless sets

```json
"groups": {
  "enemy": {
    "vault-guards": { "pick": "random", "count": [5, 8], "repeat": true, "every": 0.6 }
  }
}
```

A group with `repeat` comes in sets. When the last of a set falls, the next set is
drawn anew, its count, members and order, and comes out after the group's `after`;
`every` is the time between the members of one set. No member of the next set
comes out before the last of this one falls.

- **Each set reports.** `spawn:<group>` when its first member appears, and
  `defeated:<group>` (or `fled:<group>`) when its last falls, forgotten between sets,
  so a step or a checklist row can wait on any set.
- **`true` never ends** while the player stays in the group's scene; a number ends
  after that many sets, the first included, and the group is beaten then.
- **Leaving and coming back.** When the player walks out of the scene, its
  standing members are let go and the group stops. Coming back starts a fresh set.
- **In `alive`** the group counts only its members standing in the scene the
  player is in, never members still to come, so once the player is out
  `alive = 0` can hold again, and a door that follows it opens.
- With no `pool`, the default pool: every enemy that is not a sub-boss or boss.

`repeat` on a friendly or neutral group is warned about (its people are never
beaten, so they never need another set), and so is `repeat` beside `inherit`,
which brings one set back and nothing more.

### Groups started by the art

A group can also be started by a layer of the art, `spawn(<type>, <group>)`, such
as `spawn(enemy, vault-guards)` in a vault's interior: how the layer is named and
drawn is in [level-naming.md](level-naming.md).

- The group it names has to be under `groups`, by that type; the checks warn
  about one that is not, and in play nobody comes.
- It comes out of the layer's foot, as from a door. A layer with nothing drawn in
  it uses the group's `from`, else `edges`.
- A layer on its own starts its group when its scene is entered, unless the group
  is already running there; one inside an `OBJECT-` trigger starts when the
  trigger reaches it.
- Each layer is its own run of the group: the same group named by a layer in two
  scenes is two runs, each with its own sets and counts.
- A friendly or neutral group started this way is simply there, where the art
  puts its people, without walking in.

### Friendly and neutral groups

`"type": "friendly"` and `"type": "neutral"` bring people who do not fight: a
shopkeeper behind a counter, a diner's regulars. They are characters from
`config/npc-assets.json`; what each one does, and how its art and its area are
made, is in [npcs.md](npcs.md).

```json
"groups": {
  "friendly": {
    "shop-staff": { "in": "corner-shop", "pool": ["ShopClerk"], "then": "pace" }
  },
  "neutral": {
    "diner-regulars": { "in": "diner", "pool": ["DinerGuy", "DinerGal"], "then": "wander" }
  }
},
"states": {
  "quiet": { "spawn": [{ "group": "shop-staff" }, { "group": "diner-regulars" }] }
}
```

| Key | For a friendly or neutral group |
| --- | --- |
| `pool` | character names from `config/npc-assets.json`, in any case, or `{ "character": "ShopClerk", "count": 2, "name": "clerk" }`. A character of the other type is warned about ("DinerGuy is neutral, not friendly"). Left out: every character of the group's type. `render` is **planned** for characters, and warns |
| `count`, `pick`, `order` | as for enemies |
| `in` | the interior they are in. Left out: the scene the player is in when the state starts |
| `from` | left out: they are already **where the art puts them**, each at a different place in its own area (a `field-npc` layer that names it, else `#field`), when the player walks in. Given: a layer they walk in from, as enemies do, with `animation`, `after`, `every` and `order`. `edges` is for enemies only |
| `then` | `pace` (friendly's default): back and forth along its area, stopping now and then, and coming over to a player who waits across from it. `wander` (neutral's default): walk, stop, idle, and now and then stand with another as if talking. `stand`: stay where it is; one alone in its `field-npc` area stands at the middle of the area's front, behind a desk or a counter. `fight` and `flee` stay enemy words, and `pace`, `wander` and `stand` are not an enemy group's: the other type's word is warned about |
| `inherit` | not used: their members stay where they are for the run |

**They stay.** Once out, a friendly or neutral group stays in its scene for the
run, where it was, while the player comes and goes: only the scene the player is
in moves, so walking back into the shop finds the clerk where he was left. They
are kept apart from the enemy groups: `alive`, `defeated:` and `fled:` never count
them, and a step waiting on `defeated:` or `fled:` of such a group is warned about,
since they are never beaten and never run.

**When they appear.** A group with `in` waits until the player is in that
interior; the first time they are, its members are there (or start walking in,
with a `from`). Started while the player is already there, they appear at once.
`spawn:<group>` is reported when the first one appears.

**Again.** A group started a second time while its members are still there keeps
them, and adds no more. RESTART and `"reset": "level"` clear them with the rest of
the run; the start state then brings them again, one of each.

**Not in the fight.** Attacks pass through them, enemies pay them no mind, and
nothing collides with them. The player talks to them instead: see [Talk](#talk).

A draft writes them under a state's `characters`, `"characters": { "neutral":
["DinerGuy", "DinerGal"] }`: it is converted into a spawn, with a note (see
[Drafts](#drafts)). A version 1 file that still writes `characters` is told the
spawn to write instead; `false` says there are none, and is read quietly.

## Talk

What a friendly or neutral character says when the player talks to it: E: TALK
beside it, or TALK on the command line. A top-level key, beside `look`:

```json
"cases": { "asked-about-the-van": false },
"talk": {
  "ShopClerk": {
    "greet": "Help you?",
    "ask": [
      { "say": "Seen anything odd tonight?", "reply": "A van out back. Engine running." },
      { "say": "Whose van is it?", "reply": "Ask the diner crowd.", "set": { "asked-about-the-van": true } }
    ],
    "bye": { "say": "Just looking.", "reply": "Suit yourself." }
  },
  "neutral": ["Busy.", "Not now.", "Try the pie."]
}
```

Each entry is keyed by a **group name**, else a **character name** (any case),
else a **type** (`friendly`, `neutral`), and the most specific one wins: above, the
clerk has his own conversation and every neutral character shares the lines.

| Value | Is |
| --- | --- |
| a list of lines | one of them, picked at random, never the same twice running for that character |
| `greet` | what the character says first |
| `ask` | 1 to 3 questions, each `say` (the player's line) and `reply`. `set` gives cases (declared under the top `cases`) `true` or `false` when it is picked, so a design can move on from what the player asked: a step on `case:asked-about-the-van` fires once the window closes |
| `bye` | the last choice, always there: its `say` and the character's `reply`, which closes the window. Esc picks it |
| `sequence` | the questions to ask in one conversation, in order, by each question's `name`. Asked in order, the character does its `pass`; any other question, its `fail` (see [npcs.md](npcs.md#questions-in-order)) |
| `pass` | `{ "reply", "fetch", "wait", "give", "after" }`: said on the last question, then an item fetched and handed over, and what it says afterwards. Reported as `pass:<who>` |
| `fail` | `{ "reply", "flee" }`: said in the character's shocked pose, then it runs to the `flee` layer and is gone for the run. Reported as `fail:<who>` |

A question in a `sequence` also has a `name`, what `sequence` calls it; the last
question may leave out its `reply`, since `pass.reply` is said instead.

**The conversation.** The greeting types out, with the speaker's name above it and
their picture beside it; then the questions and the `bye` line, one per line (Up
and Down, or the mouse, to choose; E, Enter, J or Space to pick). A question's reply
types out with the question shown dim above it, then the choices come back, the
ones asked dimmed and the first not yet asked picked. `bye` types its reply, and
confirming closes the window.

While it is open the character stops what it is doing, faces the player and keeps
breathing in its idle; the player turns to face it; the rest of the game stands
still under the window. Afterwards the character waits a second and goes back to
what it was doing. Talking to one of two regulars standing together ends that,
and the other goes back to wandering. Every talk reports `talk:<group>`.

A character with no entry says a plain line: "They nod and get back to work." for a
friendly one, "They ignore you." for a neutral one. The checks warn about it.

LOOK names a character too ("There seems to be a shop clerk here."), and `look`
can say what LOOK says about one, keyed by its group or character name.

What is checked: `talk` is an object; each key a friendly or neutral group of the
design, a character in `config/npc-assets.json` or a type ("did you mean
shop-staff?"); each value a list of non-empty lines, or a conversation with
`greet`, 1 to 3 `ask` entries each with `say` and `reply`, and `bye` with a `say`
(without one, "That is all." is used); no other keys; a `say` longer than 48
characters wraps onto a second line, and is warned about; `set` names declared
cases with `true` or `false`; and a friendly or neutral group whose characters
have nothing under `talk` gets a warning naming them. For a conversation in
order: that each question's `name` is a name and no two share one, that
`sequence` names its questions, each once, that `pass` and `fail` have a
`sequence` to follow, that `pass.fetch` is in the item catalog and `pass.wait` is
seconds, and that `fail.flee` is a layer of the scene the character is in (its
group's `in`, read from that interior's art).

## Moving layers

```json
"animate-layers": [
  { "layer": "shutter-left", "position-x": -120, "type": "ease-out", "duration": 0.5 },
  { "layer": "loading-bay/shutter-right", "position-x": 120, "type": "ease-out", "duration": 0.5, "after": 0.2 }
]
```

| Key | Required | Is |
| --- | --- | --- |
| `layer` | yes | the layer to move, by its name in the art, as a path (below) |
| `position-x` | no | where it goes across, measured from where the art draws it. Negative is left. Left out: it stays where it is across |
| `position-y` | no | the same, up and down. Negative is up |
| `type` | no | how it travels: `linear` (default, one speed), `ease-in` (starts slow), `ease-out` (ends slow), `ease-in-out` |
| `duration` | no | seconds to get there. 0 or left out: at once |
| `after` | no | seconds after entering the state before it starts |

**Units.** Positions are in the level SVG's own units, the numbers Illustrator
shows for the level's artboard, so a pane of glass 130 wide slides its own width
with `130`. The game scales them the way it scales the art.

**Where, not how far.** A position is measured from where the art draws the
layer, not from where it is now. A later state sends it back with `0`, and a
layer sent to `130` twice moves once.

**Which layer.** `layer` can name any layer of the art, not only the
upper-case map names. The last part is the layer's name; Illustrator's numbered
copies (`shutter-left-2`) match it too. Parts before it are layers it sits
inside, further up and in order, with any groups in between: `loading-bay/shutter-right`
is the `shutter-right` somewhere inside `loading-bay`. Name a parent when two
layers share a name; otherwise the first one in the file moves, with a warning.

**What it looks like.** The layer is cut out of the background and drawn on its
own, but it keeps its place in the stacking order: art drawn over it in
Illustrator, such as a door frame over its glass, stays over it while it moves,
and art under it shows where it was. Several layers moving through the same area
are drawn together, in the file's order.

The level reports `animate:<layer>` the first time a layer gets where it was sent,
so a checklist row or a `next` step can wait for a door to finish opening.
RESTART puts every layer back where the art draws it.

A layer cannot move when it is, or is inside, an `ANIMATE-` or `BREAKABLE-` piece
(those are drawn on their own), or when it sits inside or holds another layer
that moves. Only the level SVG's layers can move; layers inside an interior
cannot yet.

## Reset

A state's `reset` puts things back as they were at the start of the run:

| `reset` | Puts back |
| --- | --- |
| a list, such as `["break:parking-gate-arm"]` | each thing named the way it reports: `break:<name>` (the piece is whole again and can break again), `animate:<layer>` (the layer back where the art draws it), `unlock:<name>` (locked again), `case:<name>` (its starting value, and its condition if the top `cases` gives it one), `pass:<who>` and `fail:<who>` (forgotten, so it can pass or fail again) |
| `"level"` | the whole run: every breakable whole, every moved layer back, every lock closed, every case at its starting value, items back where the level's layers put them, every trigger in the art unfired, nothing passed or failed, the street's enemies, pickups and effects gone, and nothing reported, visited or heard. Then the start state is entered, so its `player` rules decide the player's health and what they carry. A player inside a building is first taken back out to the street |

`reset` runs on entering the state; with `"svg": "fade-out"` it waits for the
screen to be black, so the level starting over is not seen happening.

## Reports

What a level design adds to the events a level reports:

| Event | When |
| --- | --- |
| `state:<name>` | a state is entered |
| `case:<name>` | a case becomes true |
| `spawn:<group>` | the first of a group appears; for a friendly or neutral group, when its members are first there. An endless set reports it for each set |
| `defeated:<group>` | all of a group have appeared and the last has fallen, none having run off; for an endless set, each set |
| `fled:<group>` | all of a group have appeared and are beaten or gone, some having run off |
| `pass:<who>`, `fail:<who>` | something passed or failed ([Passing and failing](#passing-and-failing)), reported by the level, once per run |
| `trigger:<name>` | an `OBJECT-` trigger in the art fired (reported by the level, once per run) |
| `arrive:<state>` | the player has finished coming on for that state |
| `unlock:<name>` | a `RESTRICTED` layer unlocks (reported by the level, opened by the design) |
| `lock:<name>` | a `RESTRICTED` that follows a condition locks again |
| `animate:<layer>` | a moving layer has got where it was sent (reported by the level) |

What the player does is reported every time: `take:`, `use:`, `drop:` and
`combine:` with items, and `look:` and `talk:` on the command line
([inventory.md](inventory.md#what-a-level-design-reads)). Talking to a friendly or
neutral character, by E: TALK or TALK, reports `talk:<group>` every time, its
group's name (or the character's, for one in no group).

Every other report is sent once per run, except what can happen more than once,
which is forgotten so it is heard again: a group starting again, or an endless
set drawing its next set, forgets its `spawn:`, `defeated:` and `fled:`; a `reset`
forgets what it puts back; a lock locking again forgets its `unlock:`; a case
turning false forgets its `case:`.
RESTART is a new run: everything is reported again, every lock closes again, and
the level starts over at `start`.

## Drafts

A file with no `version` is read as a draft, the shape a level design takes when
it is written down before the format is known, and converted to version 1 in
memory. The file is never changed. SANDBOX TEST notes each change in the console,
then prints the whole file as version 1, ready to save over the draft.

| Draft | Version 1 |
| --- | --- |
| `"states": ["a", "b"]`, with each state beside it | `"start": "a"`, `"states": { "a": {...}, "b": {...} }` |
| `"case": ["x"]` | `"cases": { "x": <starting value> }`, the value from the first state's `set-case` |
| `"set-case"` | `"set"` |
| `"characters": { "player": {...} }` | `"player"` |
| `"spawn-position"`, `"spaw-position"` | `"spawn"` (player) or `"from"` (enemies) |
| `"spawns-after": "2 seconds"` | `"after": 2` (`"1.5s"` and `"500ms"` work too, and in spawns and `animate-layers` for `every`, `duration` and `after`) |
| `"spawn-animation"` | `"animation"` |
| `"spawned"` | not needed: a player with a `spawn` comes on |
| `"characters": { "enemy": {...} }` | a spawn group named `<state>-enemies` |
| `"characters": { "neutral": ["DinerGuy", "DinerGal"] }` (or `"friendly"`) | a spawn group `{ "group": "<state>-neutral", "type": "neutral", "pool": ["DinerGuy", "DinerGal"] }`. One name is a pool of one, `true` every character of the type, and an object its spawn keys as they are; `false` is none |
| `"assets": "random"` | `"pick": "random"` |
| `"pick": ["CrimeGuy", ...]`, a list | `"pool": ["CrimeGuy", ...]`, with `"pick": "random"` |
| `"timeout": "1s"` in a spawn or group | `"every": 1` |
| `"JumpingJunkie:render([left-vest.background(gray)])"` in a pool | `{ "enemy": "JumpingJunkie", "render": { "left-vest": "gray" } }` (`fill(...)` reads the same as `background(...)`) |
| `{ "enemy": { "name": "SassyGirl", "count": 2 } }` in a pool | `{ "enemy": "SassyGirl", "count": 2 }` |
| `"x": "condition"` with `"conditional": "length=0"` beside it | `"x": { "condition": "alive = 0" }` (and with `"conditional": "player.inventory"`, `"player-inventory": "key"`: `{ "condition": "inventory:key" }`) |
| `"a, b"` as a position | the path `"a/b"` |
| `"events": { "breakable-x": "break:met" }` on state b | `"next": [{ "on": "break:x", "to": "b" }]` on the state before b |
| a later state nothing leads to, after one that spawns enemies | `"next": [{ "on": "defeated:<group>", "to": ... }]` on the state before it |

A draft's `groups` are converted the same way as its spawns. A state's condition
for a case the draft's `cases` does not list adds it, starting false.

In a draft, a layer path that names nothing is corrected to the closest real one,
and the note says so: `RESTRICTED-building-warehouse/ENTER-building` becomes
`RESTRICTED-import-export-warehouse/ENTER-building` by the word "warehouse". In a
version 1 file it is only suggested.

`config/debug/designs/5-draft.json` is a real draft kept for the sandbox's step 5.

## Checking a design

Every time a sandbox test starts, its design is checked against the level SVG.
Each problem is printed to the console, and the status line shows the count. A
problem with a name offers the nearest real one:

```text
state "initial" next #1 "on" waits on "break:parking-gate", but the level SVG has no
  BREAKABLE-parking-gate; did you mean "break:parking-gate-arm"?
state "initial" next #1 goes to "gate-brakes", which is not in "states"; did you mean "gate-breaks"?
state "gate-breaks" spawn "crew" "pool" #2 names "crimguy", which is not an enemy; did you mean "crimeguy"?
state "gate-breaks" spawn "crew" "pool" #3 "render" "rite-vest": JumpingJunkie.svg has no layer
  named "rite-vest"; did you mean "right-vest"?
group "alley-gang" "order" lists "CrimeGuy" more times than the pool has of it
case "a1" "condition": "alvie" is not a condition source; did you mean "alive"? use one of alive, fled, inventory, case, state
case "k" "condition" counts item "kye", which is not in config/debug/items.json; did you mean "key"?
restricted "vault" "type" is "conditional"; did you mean "condition"? use one of once, condition
state "a" "reset" "brake:gate": write what to put back as <kind>:<name>, the kind one of break, animate, unlock, case; did you mean "break:"?
state "orphan" is never reached from "initial"
state "initial" spawn "bar-staff" "pool" #1: BarGuy is neutral, not friendly
state "initial" spawn "bar-staff" "in" names "bad-barr", which is not an ENTERABLE- or RESTRICTED- of the level SVG; did you mean "bad-bar"?
state "initial" spawn "bar-staff" "then" is "fight", which is an enemy group's; a friendly group can pace, wander, stand
talk "bar-stafff": no friendly or neutral group of the design, character in config/npc-assets.json, or type is called "bar-stafff"; did you mean "bar-staff"?
group "bar-regulars": BarGuy, BarGirl have nothing under "talk", so TALK gets "They ignore you."
```

What is checked: every key and value, that `start` and every `to` are states, that
every case used is declared, that every condition reads a source that exists and
names a group, case, state or item that exists, that every trigger names something
the level has, that every layer path finds a layer (and every moving layer can
move), that every enemy exists, that every render's palettes exist and its parts are
in the enemy's art (`<Name>.svg`), that every group under `groups` is spawned and
every `order` name finds a member, that every `look` names a layer or a character,
that every `spawn()` layer of the art and its interiors names a group under
`groups` of its type, that `count` is a whole number or a range and `repeat` is
`true`, `false` or a number of sets, and that every state can be reached. For friendly and neutral groups: that every
character exists and is of the group's type, that `in` names an `ENTERABLE` or
`RESTRICTED`, that `then` is one of the type's own words, that nothing waits on
their `defeated:` or `fled:` or counts them with `alive`, and what they say
([Talk](#talk)). Item names are checked when the test names an item catalog.
A design with problems still runs as far as it can.

With **Show Hitboxes** on, a box in the bottom-left corner shows the current state,
every case (T or F, with the condition it follows), what is still locked, each
spawn group's standing, to-come, down and fled counts, each friendly and neutral
group (its type and `then`, and how many are there or that it is waiting for its
interior), what the player carries, the player's entrance, and what was stored.
Each area that moving layers are redrawn in has a dashed outline labelled `MOVES`
and the layers' ids, and the console lists the moving layers and how far each goes.

The same checks run without a browser, with the game's own code, and print the same
status line:

```sh
node scripts/checkLevelDesign.js theStreets            # a level, a sandbox test's key, or a design file
node scripts/checkLevelDesign.js theStreets --matrix   # and what every action does in every state
```

`--matrix` plays the design over what the files say and reports the gaps a
validator cannot see: an action that moved the level on and does nothing the second
time, a state that can get stuck, a state never entered, a step that never fires.
Friendly and neutral groups are people in a scene, never a crew to beat: talking to
one where it is says something, so it is never a gap, and a question with `set` is
an action of its own, written `ask <group> #<n>`, that can move the design on. A
conversation with a `sequence` gives two actions, `ask <group> in order` (it
fetches its item: "they fetch <item>") and `ask <group> out of order` (it is gone for
the run, and talking to it can no longer happen), each once, and what follows
them: a `pass:` or `fail:` step or condition, and an item an `OBJECT-` trigger
holds, which can only be taken once its `pass` or `fail` has happened. Doors inside
an interior are followed too (`into <interior>`, `out of <interior>`), so what lies
in an interior of an interior counts. See
[level-design-skill.md](level-design-skill.md#the-checks).

The schema and the game's own list of words are kept in step by a check, which also
runs sample conditions through both, and checks the level-design skill against them:

```sh
node scripts/checkLevelDesignVocab.js
```

## Planned

- loading real stages through `config/levels.json`, carrying `store`d values between levels
- friendly characters who follow the player, neutral ones who run from a fight, and
  a state taking a group away (more `then` words)
- questions shown only `when` a case holds, conversations that change by state, and
  items taken by talking (a conversation in order already gives one)
- `svg` actions that show and hide layers by path
- `extends`, for states shared between levels
- rosters: picking enemies by tier, not only by id
