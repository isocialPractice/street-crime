# The Streets

## The level

Art: `assets/levels/theStreets/level-theStreets.svg`, with the bar and the warehouse
as interiors in `enterables/`.
In one line: break into a warehouse whose crew comes out to stop you, and decide
with what you carry out of it how the next crew greets you.
The player starts: walking in from the left, two seconds after the level loads.

## Places

- The bar: always open. Its bartender and two regulars are there whenever the
  player walks in, from the start of every run.
- The warehouse: locked until nobody is left to beat; locked again while a crew
  stands outside it.

## People

- Warehouse crew: three, one each of a JumpingJunkie, a CrimeGuy and a CrimeGuy
  with his vest and legs in gray, in random order, out of the warehouse door one
  by one.
- Response crew: four, a JammingJabber, a BadGirl and two SassyGirls (one in dark
  gray), in from both edges of the view at once.
- Bar staff: the BadBartender, behind the counter from the start, pacing up and
  down it and stopping now and then; he comes over to a player who waits at the
  counter. He never fights.
- Bar regulars: a BarGuy and a BarGirl, in the room from the start, wandering,
  idling, and now and then standing together as if talking. They never fight.

## Things

- Key: on the warehouse's second screen. Decides whether the response crew
  fights or runs.

## What happens

B1. The level starts: the player walks in from the left. The warehouse is locked.
B2. Breaking the parking gate arm: the warehouse door's glass and handles slide
    apart, and the warehouse crew walks out.
B3. The warehouse crew beaten: the warehouse opens, as the last one falls.
B4. Walking out of the warehouse with the key: the response crew comes in to
    fight, and the warehouse locks while they stand.
B5. Walking out without it: the response crew comes in, looks, and runs off.
B6. The response crew ran off, then leaving the bar: nothing changes. The gate
    stays broken and the warehouse open; the key and the response crew are still
    to come (B4), and the gate is only mended when the whole level starts over
    (B7).
B7. Both crews beaten, then leaving the bar: the screen fades and the level
    starts over at B1, the gate whole and the warehouse locked again.

In the bar, at any time: TALK to the bartender (E: TALK beside him, or TALK on
the command line) and he greets the player and answers up to three questions,
with a way out of the conversation always there. His answers are hints the
level keeps: touching the parking gate brings the warehouse crew (B2), and
walking out with the key brings a crew that fights, without it one that runs
(B4, B5). TALK to a regular and they say one of four lines, never the same
twice running. Talking moves no beat on.

## Again and again

- Walking out of the warehouse: every time, until the response crew has been
  fought (B4 with the key, B5 without).
- The key: taken once, and it stays taken for the run.
- The gate: breaks once a run; only the level starting over (B7) mends it.
- Talking: every time, as often as the player likes; the bartender's questions
  can be asked again, and nothing in the level changes.
- The bar's people: there for the whole run, where they were when the player
  last left the bar; the level starting over (B7) brings them back, one of each.

## Nothing on purpose

- `exit:import-export-warehouse` in `response-fights`: once the response crew
  has been fought, walking out of the warehouse again brings nobody.
- `exit:bad-bar` in `response-flees`, with the warehouse crew beaten: the gate is
  only mended, and the warehouse only locked, at the end of the whole run (gate
  broken, warehouse crew beaten, key taken, response crew beaten, into the bar and
  out: B7), so leaving the bar while the response crew has only run off changes
  nothing (B6).
- `crew-returns`: cannot happen in this level, since the warehouse stays locked
  until its crew is beaten, so that crew is always down by the time the response
  crew comes. Kept so the table of outcomes is whole; sandbox step 9
  (`design-9-conditions`) plays the same keys where it can happen.

## Test

SANDBOX TEST `level-design`: its checklist ticks each beat in order, and the
bar's people whenever the player goes in: the bartender there, a talk to him and
a talk to a regular. Walking out of the warehouse twice without the key, then
with it, brings the crew each time (running, running, fighting). `.tmp/response-check.js` plays that, and going in
while the last of the warehouse crew is still on the ground.

## Built as

| Beat | State | Step or rule |
| --- | --- | --- |
| B1 | `initial` | `player.spawn` `left`, `after` 2; `restricted` `import-export-warehouse` until `case:enemies-defeated` |
| B2 | `gate-breaks` | `initial` on `break:parking-gate-arm`; `spawn` `warehouse-crew`; `animate-layers` |
| B3 | `enemy-defeat` | `gate-breaks` on `defeated:warehouse-crew`; case `enemies-defeated` follows `alive = 0` |
| B4 | `response-fights` | on `exit:import-export-warehouse` when `has-key`, in `enemy-defeat` and `response-flees` |
| B5 | `response-flees` | on `exit:import-export-warehouse` otherwise, in the same two states; `then` `flee` |
| B6 | `response-flees` | no step on `exit:bad-bar` when `warehouse-crew-down`: the state stays |
| B7 | `replay` | `response-fights` on `exit:bad-bar` when both crews are down; `reset` `level` |
| The bar's people | `initial` | `spawn` `bar-staff` (friendly, `pace`) and `bar-regulars` (neutral, `wander`), both `in` `bad-bar`; `talk` for `BadBartender` and `neutral` |
