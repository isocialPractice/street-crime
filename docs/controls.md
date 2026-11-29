# Controls

The keys the player presses are mapped to actions: moving, punching, kicking,
jumping and the rest. Each action has up to two keys, and a player can change
them, along with how the player moves and how stamina works, on the SETTINGS >
CONTROLS screens of the title screen and the pause menu. What they pick is kept in
the browser between visits.

The game reads actions, never keys, so a key moved to another action moves
everywhere at once: in play, in the menus, in the windows over the game, and in
every prompt that names a key, such as `E: TALK` over the player.

## How to, in short

1. **Change a key:** SETTINGS > CONTROLS > KEYS. Up and Down pick an action, Left
   and Right its first or second key, **Enter** waits for the new key. Press it.
2. **Clear a key:** pick it and press **Backspace** or **Delete**.
3. **Walk faster, or start moving gradually:** SETTINGS > CONTROLS > MOVEMENT,
   **WALK SPEED** and **ACCELERATION**. The next GAME plays at them.
4. **Turn stamina off:** SETTINGS > CONTROLS > STAMINA, **STAMINA** to OFF.
5. **Put everything back:** **RESET CONTROLS** on the CONTROLS screen, or the
   RESET at the bottom of one screen for just that screen.

## The actions

| Action | On the KEYS screen | Default keys | Does |
| --- | --- | --- | --- |
| `left`, `right`, `up`, `down` | MOVE LEFT, MOVE RIGHT, MOVE UP, MOVE DOWN | Arrow keys; A, D, W, S | move; in menus and windows, pick |
| `punch` | PUNCH | J, Z | punch; with up, the uppercut; confirms in windows |
| `kick` | KICK | K, X | kick; while running with the power charge full, the running kick; backs out of windows |
| `jump` | JUMP | Space | jump; an attack in the air is a jump kick; confirms in windows |
| `run` | RUN | Shift (either) | held with left or right, run |
| `block` | BLOCK | C | held, block |
| `interact` | INTERACT | E | doors, items, talking to people, doors that open on a key press; confirms in windows |
| `items` | ITEMS | I, Tab | the item screen ([inventory](inventory.md)) |
| `pause` | PAUSE | P | pause, and resume |

The controls panel under the game frame is written from the keys in use, so it
always says what to press.

### Keys that are fixed

These do the same thing whatever the mapping, and no action can take them:

| Key | Does |
| --- | --- |
| **Escape** | pauses; backs out of any menu or window |
| **Enter** | confirms |
| **Backspace** | backs out of a window |
| **Backspace**, **Delete** | clear a key on the KEYS screen |
| **Ctrl+I** | the command line ([inventory](inventory.md)) |
| the arrow keys, in menus | move the highlight |
| the system keys (Windows or Command, the menu key) | nothing |

The arrow keys and I can still be mapped: an arrow during play, or I without
Ctrl, does what it is mapped to.

## KEYS

```text
KEYS
  MOVE LEFT    LEFT    A
  MOVE RIGHT   RIGHT   D
  ...
  PUNCH        J       Z
  ...
  RESET KEYS
  BACK
```

Up and Down pick an action, Left and Right its first or second key, and **Enter**
or a click on a key waits for the new one: the line under the list says
`PRESS A KEY FOR PUNCH  (ESC: STOP, DELETE: CLEAR)`. While it waits, every key
goes to it:

- **Escape** stops waiting, and nothing changes.
- **Backspace** or **Delete** clears that key, unless it is the action's only one
  (`J IS PUNCH'S ONLY KEY, SO IT STAYS`).
- A fixed key is refused (`ENTER CANNOT BE MAPPED. PRESS ANOTHER KEY, OR ESC`).
- A key another action has moves over, and the line says what that action keeps:
  `Q WAS KICK'S; KICK KEEPS X`. If it was that action's only key, the action takes
  the key it replaced (`KICK TAKES J`); with no key to give it, the move is refused
  (`Q IS KICK'S ONLY KEY. GIVE KICK ANOTHER FIRST`).
- The action's own other key swaps places with the one picked.

A change applies at once, in every mode. **RESET KEYS** puts every action back on
its default keys.

## MOVEMENT

How the player moves, for the player's own GAME runs:

| Setting | CFG key | Default | Range, step |
| --- | --- | --- | --- |
| WALK SPEED | `playerSpeed` | 220 | 120 to 400, 10 |
| RUN SPEED | `playerRunSpeed` | 1.3x the walk | 1 to 2, 0.05 |
| JUMP HEIGHT | `jumpSpeed` | 500 | 350 to 700, 25 |
| AIR CONTROL | `playerAirControl` | 0.75 of the walk | 0 to 1, 0.05 |
| ACCELERATION | `playerAccel` | 0 (AT ONCE) | 0 to 0.5 s, 0.05 |

Left and Right step a value. ACCELERATION is the seconds from standing to full
speed; slowing down is always at once. Running speeds up left and right only;
changing lanes stays at walking pace. **RESET MOVEMENT** puts the page back to
what `config/` gives.

## STAMINA

The stamina meter, **STA** on the HUD, runs from 0 to 100. Attacking, running and
jumping spend it, and it refills by itself.

- **Costs are points**, taken from what is left: with the defaults, an attack at
  50 leaves 35; running from 80 leaves 60 after a second and 40 after two; a jump
  at 75 leaves 50. A cost bigger than what is left empties the meter, and the
  action still happens. Every attack costs when it comes out: punches, kicks, the
  uppercut, and running and jump kicks.
- **Refill.** From where it stopped, it rises in a straight line to 100, reaching
  it REFILL TIME (2 s) after the last spend, whether it stopped at 0 or at 50.
  Spending again starts the count over.
- **Empty.** Reaching 0 exhausts the player until the meter is full again. While
  exhausted, with the defaults, attacks and jumps do not start, a run is a walk,
  and every blow taken does three times the damage, a blocked blow's remainder
  too. The bar blinks, or,
  for a player who prefers reduced motion, dims and reads `EMPTY`.
- **Better each level.** Clearing a stage in GAME makes every cost smaller: each
  level-up multiplies them by 0.90 on EASY, 0.93 on NORMAL and 0.95 on HARD, never
  below half the setting. A new game starts over at the settings.

The meter is full at the start of every stage. With **STAMINA** off, none of it
applies and the bar is hidden.

| Setting | CFG key | Default | Range, step |
| --- | --- | --- | --- |
| STAMINA | `staminaOn` | ON | |
| ATTACKS COST, ATTACK COST | `staminaAttack`, `staminaAttackCost` | ON, 15 | 0 to 100, 5 |
| RUNNING COSTS, RUN COST A SECOND | `staminaRun`, `staminaRunCost` | ON, 20 | 0 to 100, 5 |
| JUMPS COST, JUMP COST | `staminaJump`, `staminaJumpCost` | ON, 25 | 0 to 100, 5 |
| REFILL TIME | `staminaRefill` | 2 s | 0.5 to 10 s, 0.5 |
| EMPTY: NO ATTACKS | `staminaEmptyNoAttack` | ON | |
| EMPTY: NO RUNNING | `staminaEmptyNoRun` | ON | |
| EMPTY: NO JUMPS | `staminaEmptyNoJump` | ON | |
| EMPTY: MORE DAMAGE, DAMAGE TIMES | `staminaEmptyDamage`, `staminaEmptyDamageX` | ON, 3x | 1 to 10, 0.5 |
| BETTER EACH LEVEL | `staminaImprove` | ON | |

**RESET STAMINA** puts the page back to what `config/` gives.

## The power charge

The running kick has a gauge of its own, the **power charge**, **PWR** on the HUD
beside STA. A running kick needs it full and empties it; it then waits a moment
and fills again. It is not a setting on the CONTROLS screens, but tuning in
`config/configuration.json`:

| CFG key | Default | Is |
| --- | --- | --- |
| `powerDelay` | 1 s | after a running kick, the wait before the bar starts to fill |
| `powerRecharge` | 3 s | from empty to full |
| `powerLimitMode` | 0 | how many times it may fill: 0 always, 1 so many times a stage, 2 so many times a game |
| `powerLimitCount` | 5 | how many, when `powerLimitMode` is 1 or 2 |

Once the limit is reached the bar stays empty and looks spent. It is full again at
the start of every stage. A configuration file or a SANDBOX TEST `cfg` that still
names these keys the way they were first named, `staminaDuration`,
`staminaRecharge`, `staminaLimitMode` and `staminaLimitCount`, is read under the
new names, with a note in the console.

## The HUD

| Bar | Shows |
| --- | --- |
| HP | the player's health |
| PWR | the power charge: full, the running kick is ready |
| STA | stamina: green, amber below 30, blinking (or dimmed, reading EMPTY) while exhausted; hidden with STAMINA off |

## Where it applies, and how it is kept

- **Keys** apply at once, in every mode: GAME, the debug modes, SANDBOX TEST and
  the render view. They are the player's keyboard.
- **MOVEMENT and STAMINA** apply to a GAME run, from when it starts, as DIFFICULTY
  does: the screens say `A change applies from the next game.` The debug modes and
  SANDBOX TEST play at what `config/` gives, with the debug sliders (Player Mode in
  the debug panel has a POWER CHARGE and a STAMINA block) and a test's `cfg`, so tuning
  and tests stay the same whatever a player has picked.
- **A setting never changed** shows, and plays at, what `config/` gives, so tuning
  the game still moves it.
- **Saved** in the browser's local storage under `sc-settings`, as
  `controls: { keys, movement, stamina }` beside `difficulty`. Each value is checked
  on reading: a number is put on its step and within its range, and anything that
  cannot be read is left at its default. A key mapping that would give one key to
  two actions is dropped whole, every action back on its defaults.

## In code

The action table is `INPUT_ACTIONS` in `js/core/input.js`. Gameplay asks
`actionHeld(name)` and `actionPressed(name)` rather than reading key codes, and
prompts name a key with `keyLabel(name)` (`E`, `SPACE`, `SHIFT`). The MOVEMENT and
STAMINA tables are `MOVEMENT_SETTINGS` and `STAMINA_SETTINGS` in
`js/core/config.js`, and `js/ui/controls-menu.js` builds the CONTROLS screens from
the three tables, for the title screen, the pause menu and the render view's pause
menu alike.
