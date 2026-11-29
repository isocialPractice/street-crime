# Level Naming Quickstart

Build a one-screen level with a walkable street, a door into a shop, a crate stack
that breaks, a blinking light and a trigger area, then try it in SANDBOX TEST.
About 15 minutes.
The full rules are in [level-naming.md](level-naming.md).

## 1. Make the folders

```text
assets/levels/back-alley/
  objects/
  enterables/
```

## 2. Draw the level in Illustrator

One artboard, 800 by 600 or wider. Name the layers exactly as shown: the names are
what the game reads.

```text
field                          a polygon over the ground people can walk on
ENTERABLE-corner-shop          a group: the shop front artwork...
  ENTER-building               ...with the door as its own group inside it
OBJECT-crate-stack             a group: the crates' area...
  BREAKABLE-crate-stack        ...with the crates as their own group inside it
EVENT-alley-ambush             a rect on the ground, further along
DEPTH-dumpster                 a dumpster on the ground: drawn over whoever walks behind it
ANIMATE.opacity(range: -30, name: shop-light)
                               a group around the light in the shop window: it blinks
```

Everything else can be named however you like. Type the last name with its
brackets, spaces and all: Illustrator keeps it as typed (in `data-name`), and that
is what the game reads.

## 3. Export

**File > Export > Export As...**, SVG, and set **Object IDs** to **Layer Names**.
Save it as `assets/levels/back-alley/level-back-alley.svg`.

## 4. Give the shop an interior

Save any small level SVG (with its own `field`) as
`assets/levels/back-alley/enterables/corner-shop.svg`. Walking into its left edge
leads back out.

## 5. Add a sandbox test

In `config/debug/sandbox.json`, add an entry under `"tests"` and point `"active"`
at it:

```json
"back-alley": {
  "label": "Back alley",
  "level": "assets/levels/back-alley/",
  "scene": "level-back-alley.svg",
  "cfg": { "showHitboxes": true },
  "checklist": [
    { "label": "Break the crates", "event": "break:crate-stack" },
    { "label": "The shop light blinks", "event": "animate:shop-light" },
    { "label": "Step into the ambush", "event": "event:alley-ambush" },
    { "label": "Enter the shop", "event": "enter:corner-shop" },
    { "label": "Walk back out", "event": "exit:corner-shop" }
  ]
}
```

## 6. Try it

Serve the folder (for example `python -m http.server 8000`), open
`http://localhost:8000`, and pick **SANDBOX TEST**. Each layer is outlined with its
id, the console lists every map id with where it landed, and each checklist row
ticks as you do it.

If a row never ticks, check the console warnings first: a misspelt prefix is
reported there.

## 7. Open the door in a cut-scene (optional)

Rename the shop and give it a door that opens on its own. Delete the
`ENTER-building` inside it: an animated door is its own way in. The four
modifier layers are empty rects with no fill; type their names with brackets,
as before.

```text
ENTERABLE(animate)-corner-shop   was ENTERABLE-corner-shop
  type(cut-scene)                play it with bars, the camera on the door
  require(keypress)              E opens it
  delay(0.3)                     a moment's pause, then...
  ANIMATE.scale(type: 1d, orientation: x, x: left, y: center, divider: 4, duration: 0.8)
    shop-door                    ...the door folds back to a quarter of its width
  shop-front, shop-sign, ...     the rest of the art, as it was
```

Export again and reload. Press E at the shop: black bars slide in, the camera
centres the door, the door folds back, and the shop fades in. `enter:corner-shop`
still ticks. Escape skips the cut-scene.

## Next

- Make something happen when the crates break: [level-design_quickstart.md](level-design_quickstart.md)
- Animate a sign: `ANIMATE-<name>` with frames `objects/<name>_0.svg`, `_1`, ... ([level-naming.md](level-naming.md#animate-frame-animation))
- Lock the door: rename `ENTERABLE-corner-shop` to `RESTRICTED-corner-shop` ([level-naming.md](level-naming.md#restricted-locked-doors))
- Swing a hanging sign: `ANIMATE.rotate(x: middle, y: top, degrees: 20)` around it ([level-naming.md](level-naming.md#animaterotate-swings-and-spins))
- Give the shop's clerk the floor behind the counter: a polygon named `field-npc(<character>)` in the interior, outside its `field` or over the counter's front edge ([level-naming.md](level-naming.md#field-npc-where-characters-stand), and the characters in [npcs.md](npcs.md))
- Close the view in on the door as it opens: an `ANIMATE.zoom(type: in, percent: 140, duration: 0.6)` around the door, inside the scale ([level-naming.md](level-naming.md#animatezoom-closes-in))
- Set off an alarm when the clerk is crossed: an `OBJECT-alarm` holding `triggered(<character>, fail)` and frames `ANIMATE-alarm-lights` ([level-naming.md](level-naming.md#triggers))
- Send guards out of the back when it goes off: a `spawn(enemy, <group>)` rect inside the alarm, at the back door ([level-naming.md](level-naming.md#spawn-layers))
- Give the shop a stock room: `enterables/enterables/stock-room.svg`, opened by a door in the shop ([level-naming.md](level-naming.md#interiors-inside-interiors))
