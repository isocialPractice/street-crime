# Support Scripts Cheatsheet

For the reasons behind each rule, see [scripts.md](scripts.md).

## Scripts

| Script | Does | Run from |
| --- | --- | --- |
| `renameSelectedLayers.jsx` | rename the selection: pattern, or regex find and replace | **File > Scripts** |
| `renameSelectedArtboards.jsx` | rename artboards the same two ways | **File > Scripts** |
| `mapLayers.jsx` | rename from a JSON layer map | terminal or **File > Scripts** |
| `mapSelectLayers.jsx` | select what a map renames | terminal or **File > Scripts** |
| `runAdobeScript.pl` | run any `.jsx` from a terminal | terminal |

Source art: `support/*.ai`, git-ignored apart from the two examples.

## renameSelectedLayers.jsx

Nothing selected: renames the active layer. Rename is disabled until the preview
shows a change.

### Nested layers

The selection holds only the outermost items (a group, never its contents or a
layer row). **Include nested layers** adds everything inside them, at any depth.

| | Default | Scope with it ticked |
| --- | --- | --- |
| Find and replace | on | selection and everything inside it |
| Pattern | off | same; every part gets the pattern |
| Nothing selected | | active layer, its sublayers and all their art |

Nested items follow their parent, sublayers before art; overlap is renamed once;
compound paths count as one item.

### Pattern mode

| Token | Is |
| --- | --- |
| `#`, `##`, ... | sequence number, zero padded to the run's length |
| `*` | current name, or the type (`Path`, `Group`) when unnamed |
| `,N` at the end | start at `N` (default 1) |

`walk_##` gives `walk_01`, `walk_02`, ... `walk_##,5` starts at `walk_05`.

### Find and replace mode

Tick **Find and replace (regular expression)**.

| Field | Is |
| --- | --- |
| Find | regular expression, matched against the current name (type when unnamed) |
| Replace | `$1`, `$2` capture groups, `$&` whole match; empty deletes the match |
| Every match in a name | on: replace all matches; off: the first only |
| Ignore case | off by default |

| Find | Replace | `before` | `after` |
| --- | --- | --- | --- |
| `^xyz_(abc)` | `XYZ_$1` | `xyz_abc` | `XYZ_abc` |
| `abc_(.*)` | `XYZ_$1` | `abc_walk` | `XYZ_walk` |
| `(.*)_(.*)` | `$2_$1` | `walk_01` | `01_walk` |
| `-` | `_` | `front-arm` | `front_arm` |
| `_ii$` | `_iii` | `walk_ii` | `walk_iii` |
| `^` | `old_` | `outline` | `old_outline` |

| Wildcard | Matches |
| --- | --- |
| `.` | one character |
| `.*` / `.+` | any text / at least one character |
| `(.*)` | any text, kept as `$1` |
| `.*?` | as little as will match |
| `^` / `$` | anchor to the start / end; unanchored matches anywhere |

A whole-name wildcard is replaced once (`(.*)` to `old_$1`: `walk` to
`old_walk`). A lone `*` is not a wildcard: use `.*`. No match: left alone. ES3
regex: no lookbehind, no named groups.

### From another script

```js
$.arguments = "walk_##,1";                                             // pattern
$.arguments = { find: "^xyz_(abc)", replace: "XYZ_$1", flags: "g" };   // find and replace
$.evalFile(File("/path/to/renameSelectedLayers.jsx"));
```

`flags`: `g` (default), `i`, `m`; `""` replaces the first match only. `nested`:
`true` (default), `false` for the selected items only. A pattern string is never
nested.

## renameSelectedArtboards.jsx

Same dialog and tokens as `renameSelectedLayers.jsx` (`*` is the artboard name),
no nested box. A script cannot read the Artboards panel's selection.

| When | Renamed |
| --- | --- |
| art selected | every artboard the art overlaps (gap and pasteboard art: none) |
| nothing selected | the active artboard |
| **All artboards** ticked | every artboard |

Numbered in Artboards panel order. Same name on several artboards is allowed; an
empty name becomes Illustrator's default (`Artboard 1`).

```js
$.arguments = { pattern: "walk_#,0", all: true };
$.arguments = { find: "^frame_(.*)", replace: "walk_$1", all: true };
```

## mapLayers.jsx and mapSelectLayers.jsx

```sh
perl scripts/runAdobeScript.pl scripts/mapLayers.jsx doc=support/source-player.ai dry=1
perl scripts/runAdobeScript.pl scripts/mapSelectLayers.jsx
```

| Option | Default | |
| --- | --- | --- |
| `map=<file.json>` | `scripts/data/layerMap.json` | layer map |
| `doc=<file.ai>` | active document | `mapSelectLayers`: open documents only |
| `dry=1` | off | report only (`mapLayers`) |
| `save=1` | off | save after renaming (`mapLayers`) |
| `reverse=1` | off | undo an earlier run (`mapLayers`) |
| `exact=1` | off | skip containers whose child count differs |
| `log=<file>` | none | also write the report (`mapLayers`) |

## Layer map

| Entry | In `current` | In `change` |
| --- | --- | --- |
| `name` | exact name | new name |
| `<Path>`, `<Group>`, ... | unnamed item of that kind | clear the name |
| `*` / `null` | any item | leave as is |

Keys match at any depth; `"> key"` matches direct children only. `layers` lists
direct children top to bottom, sublayers before artwork.

## runAdobeScript.pl

`perl scripts/runAdobeScript.pl [-n] <script.jsx> [arg ...]`. File arguments become
absolute paths; exit `1` if the script throws; `$.runAdobeScript` is `true` during
the run.

## Export

SVG, **Object IDs: Layer Names**. Repeated names export as `name-2`, `name-3`:
match on the base name with `-N` stripped.
