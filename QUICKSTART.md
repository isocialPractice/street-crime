# Street Crime Quickstart

## Play

Open the [demo](https://isocialpractice.github.io/street-crime/) and press Enter.
Move with the arrow keys or WASD, punch with J, kick with K, jump with Space, run
with Shift, block with C, and use doors, take items and talk to people with E (E: TALK
over the player beside a bartender, say). I or Tab opens your items; Ctrl+I opens a
command line for LOOK, TALK and USE ([inventory](docs/inventory.md)).

Under HP, **PWR** is the power charge: a running kick (K while running) needs it
full. **STA** is stamina: attacks, running and jumping spend it, and it is full
again two seconds after the last spend. Run it to 0 and you are exhausted until it
refills, with no attacks, runs or jumps and three times the damage.

Any key can be changed on **SETTINGS > CONTROLS > KEYS**, on the title screen or
the pause menu, and **MOVEMENT** and **STAMINA** there tune how you move and how
stamina works ([controls](docs/controls.md)).

## Run it locally

The game is plain HTML and JavaScript with no build step, but it reads its config
and art files over HTTP, so serve the folder rather than opening the file:

```sh
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Try a level in SANDBOX TEST

Pick **SANDBOX TEST** on the title screen. It loads `theStreets` with its level
design: walk in, break the parking gate, beat the three enemies who come out of the
warehouse, and go inside. The checklist on the left ticks as each part happens.
**Show Hitboxes** outlines every named layer.

Tests are set up in `config/debug/sandbox.json`; see [docs/sandbox.md](docs/sandbox.md).

## Make a first level

1. Draw it in Illustrator with named layers (`field`, `ENTERABLE-corner-shop`,
   `BREAKABLE-crate-stack`, ...), and export SVG with **Object IDs: Layer Names**:
   [docs/level-naming_quickstart.md](docs/level-naming_quickstart.md)
2. Make something happen in it with a `level-design.json`:
   [docs/level-design_quickstart.md](docs/level-design_quickstart.md)
3. Add animated and breakable art:
   [docs/object-assets_quickstart.md](docs/object-assets_quickstart.md)
4. Give a character a new animation:
   [docs/character-assets_quickstart.md](docs/character-assets_quickstart.md)

Or describe the level and let an agent write step 2: `npm run skills -- claude` (or
`copilot`, `codex`) installs the `level-design` skill, then
`/level-design <what should happen>`:
[docs/level-design-skill_quickstart.md](docs/level-design-skill_quickstart.md)

## Where things are

| Path | Holds |
| --- | --- |
| `assets/levels/<level>/` | a level's SVG, its `objects/` and `enterables/` |
| `assets/characters/` | player and enemy art |
| `assets/objects/` | crates, pickups, hit effects |
| `config/levels/<level>/level-design.json` | when things happen in a level |
| `config/enemy-assets.json` | how enemy art is animated |
| `config/debug/sandbox.json` | SANDBOX TEST setups |
| `docs/` | the documentation ([index](docs/README.md)) |

Every rule on one page: [CHEATSHEET.md](CHEATSHEET.md).
