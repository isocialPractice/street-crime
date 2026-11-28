# Support Scripts Quickstart

If you draw the game's art in Illustrator, name a run of frames, fix a prefix
with find and replace, fix a name at every depth of a frame, name the frames'
artboards, then preview a layer map from a terminal. About 15 minutes. The full
rules are in [scripts.md](scripts.md).

You need Adobe Illustrator, and Perl for step 6 (Git Bash on Windows has it).

## 1. Open a source file

Open `support/source-player.ai` and, before renaming anything, save it as a
copy with **File > Save As...**, for example `support/my-player.ai`. The
original is an example committed for trying the scripts on, so edits to it show
up in `git status`.

## 2. Number a run of items

1. In the Layers panel, select three paths or groups that sit next to each
   other.
2. **File > Scripts > Other Script...**, and pick
   `scripts/renameSelectedLayers.jsx`.
3. In **Name pattern**, type `walk_##`. The preview line under it reads
   `Renames 3 of 3. First: ... -> walk_01`.
4. Click **Rename**. The items are now `walk_01`, `walk_02` and `walk_03`, top
   to bottom.

## 3. Fix a prefix with find and replace

1. Keep the same three items selected and run the script again.
2. Tick **Find and replace (regular expression)**. The pattern field gives way
   to **Find** and **Replace**.
3. Find: `walk_(.*)`. Replace: `run_$1`. `.*` is the wildcard, any text, and
   the brackets keep what it matched for `$1`. The preview reads
   `Renames 3 of ... First: walk_01 -> run_01`; the second number also counts
   what is inside the three items.
4. Click **Rename**. The items are now `run_01`, `run_02` and `run_03`.

## 4. Fix a name everywhere inside a frame

1. Select one whole character or frame group, on the artboard or by its target
   circle in the Layers panel.
2. Run the script and tick **Find and replace (regular expression)**.
   **Include nested layers** is already ticked, so every group and path inside
   the selection is searched, at any depth.
3. Find: `^outline$`. Replace: `edge`. The preview counts every `outline`
   inside the frame.
4. Click **Rename**, or **Cancel** to leave the names as they are.

Only names that match change, so a whole frame can be selected safely. If the
preview says `No match. Include nested layers looks inside groups.`, the box
is off; tick it. If it says `No selected or nested name matches Find.`, check
the pattern, or tick **Ignore case**.

## 5. Name the frames' artboards

If the file has one artboard per frame:

1. Select a piece of art on each of three artboards, Shift-clicking to add to
   the selection.
2. **File > Scripts > Other Script...**, and pick
   `scripts/renameSelectedArtboards.jsx`.
3. In **Name pattern**, type `walk_#,0`. The preview reads
   `Renames 3 of 3. First: ... -> walk_0`.
4. Click **Rename**. In Artboards panel order, the three are now `walk_0`,
   `walk_1` and `walk_2`.

A script cannot see which artboards are selected in the Artboards panel, which
is why the art picks them. With nothing selected, the active artboard is
renamed; tick **All artboards** to rename every one, for example with Find
`_stand_` and Replace `_idle_`.

## 6. Preview a layer map from a terminal

From the repository root, with the document still open in Illustrator:

```sh
perl scripts/runAdobeScript.pl scripts/mapSelectLayers.jsx
perl scripts/runAdobeScript.pl scripts/mapLayers.jsx dry=1
```

The first selects in Illustrator every item the default map
(`scripts/data/layerMap.json`) would rename. The second prints what each
container would become, and renames nothing.

## 7. Export

**File > Export > Export As...**, SVG, with **Object IDs** set to **Layer
Names**. The names from steps 2 and 3 are now the SVG ids.

## Next

- More wildcards, and anchoring a Find to the start or end of a name: [scripts.md](scripts.md#wildcards)
- Name the same parts across every frame at once: [layer maps](scripts.md#layer-map-format)
- Call the renamer from another script: [scripts.md](scripts.md#from-another-script)
- Which artboards are renamed, and why: [scripts.md](scripts.md#which-artboards)
- What the ids do in a level: [level-naming.md](level-naming.md)
