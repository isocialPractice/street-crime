# Support Scripts

If you draw the game's art in Adobe Illustrator, these scripts name its layers
and artboards for you. Illustrator writes every layer, group and path name out
as the `id` of the matching SVG element, and an unnamed item gets no id at all.
The game finds a door, a glove to recolor or an outfit piece to swap by those
ids ([level-naming.md](level-naming.md), [character-assets.md](character-assets.md)),
so the parts need names in the source `.ai` file before it is exported. Naming
them one row at a time in the Layers panel is slow, so these scripts name them
in bulk. Artboard names matter too: they become the file names when frames are
exported one per artboard.

Also as a [quickstart](scripts_quickstart.md) and a [cheatsheet](scripts_cheatsheet.md).

## The scripts

| Script | What it does | Run it from |
| --- | --- | --- |
| `renameSelectedLayers.jsx` | Renames whatever is selected, from one naming pattern or with a regular expression find and replace | **File > Scripts** |
| `renameSelectedArtboards.jsx` | Renames artboards the same two ways: the ones the selected art is on, the active one, or all of them | **File > Scripts** |
| `mapLayers.jsx` | Renames layers, groups and paths from a JSON layer map | a terminal, or **File > Scripts** |
| `mapSelectLayers.jsx` | Selects what a layer map renames, without renaming anything | a terminal, or **File > Scripts** |
| `runAdobeScript.pl` | Runs any `.jsx` in Illustrator from a terminal | a terminal |

They live in `scripts/`, beside `lib/layerMap.jsxinc`, the matching engine the
two map scripts share, and `data/layerMap.json`, the layer map they read by
default. Use `renameSelectedLayers.jsx` for a handful of items by hand, and a
layer map for the same parts across many frames.

## Running a script

**From Illustrator:** **File > Scripts > Other Script...**, then pick the
`.jsx`. The two rename scripts stand alone, so they can also be copied into
Illustrator's `Presets/<language>/Scripts` folder, where they show up in the
**File > Scripts** menu after a restart. The map scripts need `lib/` and
`data/` beside them, so run those from the repository's `scripts/` folder.

**From a terminal:** `runAdobeScript.pl` runs a script in Illustrator, passes
arguments to it and prints what it returns:

```sh
perl scripts/runAdobeScript.pl scripts/mapLayers.jsx doc=support/source-player.ai dry=1
```

## Source files: support/

Keep Illustrator source files in `support/` (`support/source-player.ai`,
`support/source-enemies.ai`, and later `source-objects.ai`,
`source-environment.ai`). The folder is in `.gitignore`, because source files
for detailed game art grow quickly and do not belong in history.

The two files committed there are examples to try the scripts on, added with
`git add -f`. Because git already tracks them, the ignore rule does not cover
them: any edit to them shows up in `git status`. Point the scripts at your own
working copies when you mean to change real artwork.

## renameSelectedLayers.jsx

Select the art to rename, then run the script. A dialog opens in pattern mode.
With nothing selected it renames the active layer instead, because a script can
read which art is selected but not which rows are highlighted in the Layers
panel.

Under the fields, a preview line says how many names will change, out of how
many items are in scope, and what the first one becomes, for example
`Renames 3 of 3. First: Path -> walk_01`. **Rename** stays disabled until at
least one name would change, so a pattern that changes nothing, or a broken
regular expression, cannot be run.

### Nested layers

Illustrator tells a script only about the outermost items picked: a selected
group, not the groups and paths inside it, and never a layer row. So with a
whole character or frame selected, its parts are out of reach unless **Include
nested layers** is ticked. Each mode has the box:

| Mode | Include nested layers | Why |
| --- | --- | --- |
| Find and replace | On by default | Only names that match change, so searching every depth is safe |
| Pattern | Off by default | On, every part inside the frame would get the same pattern |

With the box ticked, each selected item is renamed along with everything inside
it, at any depth:

```text
SassyGirl                selected
  head-assembly          nested
    eye                  nested
      eyerbrow           nested: Find eyerbrow, Replace eyebrow reaches it
```

- **Sublayers:** with nothing selected, the scope is the active layer, its
  sublayers and everything in them. Click a layer's row (not its target
  circle), press **Ctrl+Shift+A** (**Cmd+Shift+A** on macOS) to deselect, and
  run the script to work through a whole layer tree. With art selected, a
  sublayer's own name is not in scope, since the selection never includes it.
- **Order:** nested items follow the item they are in, top to bottom, with a
  layer's sublayers before its art. That is the order `#` numbers them in.
- **Overlap:** an item inside another selected item is renamed once, not twice.
- **Compound paths** count as one item, as in the Layers panel: the paths
  inside them are not renamed.
- **Scope in the preview:** the second number counts nested items too. In
  find and replace, a preview of `No match. Include nested layers looks inside
  groups.` means the box is off and the names that match are further in.

### Pattern mode

Every selected item is named from one pattern.

| Token | |
| --- | --- |
| `#` | Sequence number. A run of `#` sets the zero padding: `##` gives `01`, `02`, ... |
| `*` | The item's current name, or its type (`Path`, `Group`, ...) when it has none |
| `,N` at the end | Start numbering at `N` instead of 1 |

| Pattern, three items selected | Result |
| --- | --- |
| `walk_##` | `walk_01`, `walk_02`, `walk_03` |
| `walk_##,5` | `walk_05`, `walk_06`, `walk_07` |
| `*_ii` | Appends `_ii` to each current name |
| `hitbox` | Every item is named `hitbox` |

Items are numbered in selection order, which Illustrator reports top to bottom
as the Layers panel shows them. With one item selected, the field starts with
its current name. **Include nested layers**, off by default here, also names
everything inside the selected items.

### Find and replace mode

Tick **Find and replace (regular expression)** and the pattern field gives way
to two fields:

| Field | |
| --- | --- |
| **Find** | A regular expression, matched against each item's current name. An unnamed item is matched as its type (`Path`, `Group`, ...), as `*` reads it |
| **Replace** | What takes the place of the match. `$1`, `$2`, ... insert the text a capture group matched, and `$&` the whole match. Leave it empty to delete the match |
| **Every match in a name** | On by default. Off, only the first match in each name is replaced |
| **Ignore case** | Off by default. On, `abc` also matches `ABC` |
| **Include nested layers** | On by default. Also searches everything inside the selected items ([Nested layers](#nested-layers)) |

An item whose name does not match is left as it is, so the selection can be
broad: select a whole frame, and only the names that match change, at any
depth.

| Find | Replace | Before | After |
| --- | --- | --- | --- |
| `^xyz_(abc)` | `XYZ_$1` | `xyz_abc` | `XYZ_abc` |
| `-` | `_` | `front-arm-glove` | `front_arm_glove` |
| `abc_(.*)` | `XYZ_$1` | `abc_walk` | `XYZ_walk` |
| `_ii$` | `_iii` | `walk_ii` | `walk_iii` |
| `^` | `old_` | `outline` | `old_outline` |
| `^Path$` | `outline` | an unnamed path | `outline` |

- Find and Replace are used exactly as typed: a leading or trailing space is
  part of the pattern.
- Illustrator's scripts use ES3 JavaScript regular expressions. Lookbehind
  (`(?<=...)`), named groups and the `u`, `s` and `y` flags are not available;
  everything in the table above is.
- A Find that matches a whole name and a Replace left empty, such as `^.*$`
  and nothing, clears the name. The preview shows that as `(no name)`.

### Wildcards

Find is a regular expression, so its wildcard is `.*`, not a `*` on its own.
Put it in brackets to keep what it matched for Replace.

| In Find | Matches |
| --- | --- |
| `.` | Any one character |
| `.*` | Any text, or none |
| `.+` | Any text, at least one character |
| `(.*)` | Any text, kept for `$1` in Replace. The next pair of brackets is `$2`, and so on |
| `.*?` | As little text as still lets the rest match |

| Find | Replace | Before | After |
| --- | --- | --- | --- |
| `abc_(.*)` | `XYZ_$1` | `abc_walk` | `XYZ_walk` |
| `abc_(.*)` | `XYZ_$1` | `my_abc_walk` | `my_XYZ_walk` |
| `^abc_(.*)` | `XYZ_$1` | `my_abc_walk` | left alone |
| `(.*)_(.*)` | `$2_$1` | `walk_01` | `01_walk` |
| `(.*)` | `old_$1` | `walk` | `old_walk` |
| `^(.*?)_` | `$1-` | `a_b_c` | `a-b_c` |

- A Find matches anywhere in a name unless it is anchored: `^` pins it to the
  start and `$` to the end. That is why `abc_(.*)` renames `my_abc_walk` too,
  and `^abc_(.*)` does not.
- `.*` takes as much as it can, so `(.*)_(.*)` splits `walk_run_01` at the
  last `_`, with `walk_run` as `$1`. `.*?` takes as little as it can, so
  `^(.*?)_` splits at the first.
- A wildcard that takes the whole name is replaced once. JavaScript's own
  replace, with **Every match in a name** on, would also replace the empty text
  left at the end and turn `walk` into `old_walkold_`. Like `sed`, the script
  skips an empty match that comes straight after a match.
- A `*` with nothing before it, as in `*_ii` or `abc_(*)`, is not a valid
  regular expression. The preview says so and suggests `.*`. `abc_*` is valid,
  but means `abc` followed by any number of `_`.

### From another script

The rename can be passed in through `$.arguments`, which skips the dialog:

```js
// Pattern mode: "pattern" or "pattern,start"
$.arguments = "walk_##,1";
$.evalFile(File("/path/to/renameSelectedLayers.jsx"));

// Find and replace mode
$.arguments = { find: "^xyz_(abc)", replace: "XYZ_$1", flags: "g" };
$.evalFile(File("/path/to/renameSelectedLayers.jsx"));
```

| Key | Default | |
| --- | --- | --- |
| `find` | (required) | Regular expression source, without slashes |
| `replace` | `""` | Replacement text |
| `flags` | `"g"` | `g` every match in a name, `i` ignore case, `m` multiline. `""` replaces only the first match |
| `nested` | `true` | `false` keeps to the selected items, as with **Include nested layers** off |

A pattern string renames the selected items only, never what is nested in them.

The script clears `$.arguments` once it has read it, so the next run from the
menu opens the dialog again. It does not read the arguments
`runAdobeScript.pl` passes, so a terminal run still opens the dialog in
Illustrator, and the terminal waits until you answer it.

### When something goes wrong

- Items Illustrator refuses to rename are listed in an alert at the end, each
  with the reason it gave. The rest are still renamed.
- Passed through `$.arguments`, a Find that matches no name or is not a valid
  regular expression shows an alert and renames nothing. In the dialog, the
  preview line says the same thing and Rename stays disabled. An empty
  `$.arguments` string opens the dialog.
- While text is being edited, the selection is the text itself. Press Esc and
  select the items to rename.

## renameSelectedArtboards.jsx

Renames artboards the way `renameSelectedLayers.jsx` renames layers, from a
pattern or with a find and replace, in the same dialog without the nested
layers box. **File > Export > Export for Screens** names each file after its
artboard, so for art drawn one frame per artboard, this is how the frames get
their file names.

### Which artboards

Illustrator does not let a script read which artboards are selected in the
Artboards panel, only which one is active. So the script works out its
artboards from the selected art instead:

| When | Renamed |
| --- | --- |
| Art is selected | Every artboard the selected art overlaps. Art in the gap between artboards counts for none |
| Nothing is selected | The active artboard, the one highlighted in the Artboards panel. Click a row there to make it active |
| **All artboards** is ticked | Every artboard in the document |

- To rename a few artboards, select a piece of art on each, by Shift-clicking
  or dragging across them, then run the script.
- They are numbered in Artboards panel order, whatever order the art was
  selected in.
- With several artboards selected in the Artboards panel, the dialog notes
  that it cannot see which, and suggests selecting art or ticking **All
  artboards**.
- Art selected only on the pasteboard reaches no artboard. The preview says so,
  and Rename stays disabled until **All artboards** is ticked.

### Patterns and find and replace

The tokens and rules are the same as for layers: [pattern mode](#pattern-mode),
[find and replace mode](#find-and-replace-mode) and [wildcards](#wildcards).
`*` is the artboard's current name.

| Pattern, or Find and Replace | Artboards | Result |
| --- | --- | --- |
| `walk_#,0` | three, with art selected on each | `walk_0`, `walk_1`, `walk_2` |
| `*_ii` | any | `_ii` added to each name |
| Find `^frame_(.*)`, Replace `walk_$1`, **All artboards** | `frame_0`, `frame_1`, `hero` | `walk_0`, `walk_1`, `hero` |
| Find `_stand_`, Replace `_idle_`, **All artboards** | `hero_stand_0`, `hero_stand_1` | `hero_idle_0`, `hero_idle_1` |

- Illustrator accepts the same name on several artboards, so a pattern with no
  `#` gives every artboard it reaches the same name.
- An empty result, from a Find that matches the whole name and an empty
  Replace, gives the artboard Illustrator's default name, such as
  `Artboard 1`. The preview shows it as `(default name)`.

### Calling it from a script

```js
$.arguments = "walk_#,0";                                              // selected or active artboards
$.arguments = { pattern: "walk_#,0", all: true };                      // every artboard
$.arguments = { find: "^frame_(.*)", replace: "walk_$1", all: true };  // find and replace
$.evalFile(File("/path/to/renameSelectedArtboards.jsx"));
```

`find`, `replace` and `flags` work as they do for layers. `all: true` renames
every artboard; without it, the selected or active ones. Passed this way,
selected art on no artboard, or a Find that matches no name, shows an alert and
renames nothing.

## mapLayers.jsx

Renames the parts a layer map lists, in every frame they appear in.

```sh
# Preview what would change
perl scripts/runAdobeScript.pl scripts/mapLayers.jsx doc=support/source-player.ai dry=1

# Rename and save
perl scripts/runAdobeScript.pl scripts/mapLayers.jsx doc=support/source-player.ai save=1

# Undo that run
perl scripts/runAdobeScript.pl scripts/mapLayers.jsx doc=support/source-player.ai reverse=1 save=1
```

| Option | Default | |
| --- | --- | --- |
| `map=<file.json>` | `scripts/data/layerMap.json` | Layer map to apply. A bare `*.json` argument works too |
| `doc=<file.ai>` | active document | Document to map. It is opened if it is not open already. A bare `*.ai` argument works too |
| `dry=1` | off | Report only |
| `save=1` | off | Save after renaming. Without it, a document with renames is left open and unsaved |
| `reverse=1` | off | Swap `current` and `change`, which undoes an earlier run |
| `exact=1` | off | Skip any container whose child count differs from its list length, instead of mapping only the first children |
| `log=<file>` | none | Also write the report to a file |

From **File > Scripts > Other Script...**, it maps the active document with the
default map and shows a summary alert. From a terminal it shows no dialogs and
prints its report.

The report lists every container as `renamed` (or `rename` in a dry run),
`mapped` (already renamed), `skipped` (its children do not fit the list) or
`missing` (nothing matched a key), followed by a one-line summary.

### Layer map format

```json
{
  "current": { "Player_Walk": { "front-glove": { "strokes": { "layers": [ "<Path>", "<Path>" ] } } } },
  "change":  { "Player_Walk": { "front-glove": { "strokes": { "layers": [ "thumb", "outline" ] } } } }
}
```

- `current` and `change` are two copies of the same tree. The keys must match,
  and only the `layers` lists differ. The script refuses to run if the two
  trees do not line up.
- **Keys** name the item to step into. A key matches at **any depth** below the
  previous match, so `Player_Walk > front-glove` reaches
  `Player_Walk > walk_0 > front-arm-assembly > front-glove` and the same glove
  in every other frame, without listing the frames. Start a key with `>` (for
  example `"> strokes"`) to match direct children only, where a name repeats
  at several depths.
- **`layers`** lists the direct children of the matched item, top to bottom as
  the Layers panel shows them. Inside a layer, sublayers count before artwork.
  - The list can stop short. `[ "<Path>" ]` against a group with two paths
    renames only the top one and leaves the second alone. To rename a later
    child on its own, hold the earlier places with `*` in `current` and `null`
    in `change`, for example `[ "*", "<Path>" ]` and `[ null, "outline" ]`.
  - A container is renamed only if every listed child matches its `current`
    entry. A container that does not match, or has fewer children than the
    list, is skipped and reported, so a frame drawn differently is not renamed
    by position.
  - `exact=1` also skips a container with more children than its list.

| Entry | In `current` | In `change` |
| --- | --- | --- |
| `name` | Exact name | New name |
| `<Path>`, `<Group>`, `<Compound Path>`, `<Clip Group>`, `<Clipping Path>`, `<Image>`, `<Linked File>`, `<Mesh>`, `<Text>`, `<Symbol>`, `<Rectangle>`, `<Ellipse>`, ... | Unnamed item of that kind | Clear the name |
| `*` or `null` | Any item | Leave as is |

## mapSelectLayers.jsx

Selects what a layer map points at, so you can see in Illustrator which items
`mapLayers.jsx` is about to rename, or has renamed. It reads the same map with
the same matching rules and renames nothing.

```sh
# Select in the active document
perl scripts/runAdobeScript.pl scripts/mapSelectLayers.jsx

# Select in a particular open document, with another map
perl scripts/runAdobeScript.pl scripts/mapSelectLayers.jsx doc=support/source-player.ai map=scripts/data/layerMap.json
```

| Option | Default | |
| --- | --- | --- |
| `map=<file.json>` | `scripts/data/layerMap.json` | Layer map to read |
| `doc=<file.ai>` | active document | Open document to select in. It is brought to the front |
| `exact=1` | off | As in `mapLayers.jsx` |

- Every child a `layers` list gives a name to is selected, in each container
  that fits either `current` (not renamed yet) or `change` (already renamed).
  Entries left as `*` or `null` in `change` stay unselected. Any earlier
  selection is cleared first.
- A layer cannot be selected itself, so a layer named in a list has its
  artwork selected instead.
- From a terminal it works only on a document that is already open. With no
  document open, or `doc=` naming a file that is not open, it prints a one-line
  error and changes nothing.
- Locked or hidden items, or items under a locked or hidden layer, cannot be
  selected and are reported as `failed`.

## runAdobeScript.pl

```sh
perl scripts/runAdobeScript.pl [options] <script.jsx> [arg ...]
```

| Option | |
| --- | --- |
| `-n`, `--dry-run` | Print the command instead of running it |
| `-h`, `--help` | Show usage |

- **Windows** runs the script through Illustrator's COM interface from
  PowerShell. This works from Git Bash, Cygwin or Strawberry Perl.
- **macOS** runs it through `osascript`. This path has not been tested yet.
- Arguments after the script reach it as its `arguments` array. An argument
  that names an existing file or folder, alone or as `key=value`, is turned
  into an absolute path first, because Illustrator does not share the shell's
  working folder.
- Illustrator is started if it is not already running. The call waits for the
  script to finish, prints whatever the script returns, and exits with `1` if
  the script throws.
- While the script runs, `$.runAdobeScript` is `true` in Illustrator's script
  engine, so a script can tell a terminal run from a **File > Scripts** run and
  skip dialogs nobody is there to answer.

## SVG ids after export

When names repeat across a file, Illustrator's SVG export adds `-2`, `-3` and
so on to keep ids unique: the `strokes` group under `front-glove` can come out
as `id="strokes-12"`. Anything that looks parts up in exported SVGs should match
on the ancestor path plus the base name with the `-N` suffix stripped, not on
the raw id.

The same reference is kept beside the scripts, in
[scripts/README.md](../scripts/README.md).
