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
  stands outside it. Its front office is where the player comes in, two screens
  wide, with the secretary's desk, a private door behind it, and double doors on
  the left onto the warehouse floor, two screens deep. The double doors open on
  E: the right one folds back in three steps and the view closes in on the
  opening before the floor comes up (three seconds, a cut-scene: nothing moves
  but the door while it plays, and Esc skips it).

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
- Office staff: the SecretiveSecretary, in the warehouse's front office from the
  start, standing behind her desk, near enough to talk to across it. She never
  fights.
- Endless sets: five to eight at a time, picked at random from the level's
  ordinary enemies, a new set each time the last of one falls. They come out of
  the private door once the office's alarm goes off (b), and out of the back of
  the warehouse floor's second screen whenever the player walks onto it (c).

## Things

- Key: the secretary keeps it, and hands it over to a player who asks for it the
  right way (a). Once she has run for the alarm (b) it lies on the warehouse
  floor's second screen instead, and is not there before. Decides whether the
  response crew fights or runs.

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

In the warehouse's front office, once it is open (B3): TALK to the secretary and
she asks the player's business. Her questions want asking in one order:

- a. Asking for the boss, saying the bartender sent you, then asking for the key:
  she says to wait, runs off the edge of the view, comes back and hands over the
  key. Walking out with it brings the crew that fights (B4).
- b. Asking any of them out of order: she gasps and runs out the private door,
  gone for the run. The room pulses red, and an endless set comes out of that
  door. The key is now on the warehouse floor (c); walking out with it brings the
  crew that fights (B4).
- c. Going through the double doors: the three-second cut-scene, then the
  warehouse floor, where endless sets come too. Walking back out returns to the
  office, its double doors shut.
- d. Leaving the warehouse without the key, either way: the crew that runs (B5).

In the bar, at any time: TALK to the bartender (E: TALK beside him, or TALK on
the command line) and he greets the player and answers up to three questions,
with a way out of the conversation always there. His answers are hints the
level keeps: touching the parking gate brings the warehouse crew (B2), the
secretary keeps the key and gives it to a player who asks in the right order (a,
b), and walking out with the key brings a crew that fights, without it one that
runs (B4, B5). TALK to a regular and they say one of four lines, never the same
twice running. Talking moves no beat on.

## Again and again

- Walking out of the warehouse: every time, until the response crew has been
  fought (B4 with the key, B5 without).
- The key: handed over once, and it stays taken for the run.
- The secretary: her questions in order once a run. Saying "Never mind." before
  the last starts them over, and nothing has failed; once she has handed the key
  over she only says "You have what you came for. Go."; once she has run out the
  private door she is gone until the level starts over (B7). While she runs she
  cannot be talked to; with the player's hands full she keeps the key until they
  talk to her again.
- The alarm: goes off once a run, when she fails (b), and pulses for the rest of
  the run while the player is in the office.
- Endless sets: in the office after the alarm, and on the warehouse floor, a new
  set each time one is beaten, for as long as the player stays. Walking out stops
  them; walking back in starts a fresh set.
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
a talk to a regular. In the office: a talk to the secretary, her questions in
order, and the key handed over; then the double doors onto the warehouse floor. Walking out of the warehouse twice without the key, then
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
| The secretary (a, b) | `initial` | `spawn` `office-staff` (neutral, `stand`) `in` `import-export-warehouse`; `talk` `SecretiveSecretary` with `sequence` boss, sent, key; `pass` `fetch` `key`; `fail` `flee` `door-secretary` |
| b | the office's art | `OBJECT-trigger` holds `triggered(SecretiveSecretary, fail)`, `mode(yoyo)`, the alarm and `spawn(enemy, infiniteSet)` at the private door; the floor's `OBJECT-trigger-key` holds the same `triggered()` and `INVENTORY-key`; group `infiniteSet` (`pick` `random`, `count` [5, 8], `repeat` true, `every` 0.6) |
| c | the office's art | `ENTERABLE(animate)-warehouse` with `require(keypress)`, `type(cut-scene)`, `ANIMATE.scale` and `ANIMATE.zoom`; the floor's own `spawn(enemy, infiniteSet)` |
| d | `enemy-defeat`, `response-flees` | `exit:import-export-warehouse` without `has-key` goes to `response-flees`, as B5 |
