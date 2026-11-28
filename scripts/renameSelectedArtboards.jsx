//@target illustrator

/**
 * renameSelectedArtboards.jsx
 *
 * Renames artboards from one naming pattern, or with a regular expression find
 * and replace, the same two ways renameSelectedLayers.jsx renames layers. Export
 * for Screens names each file after its artboard, so this is how a run of frames
 * drawn one per artboard gets its file names.
 *
 * A script cannot read which artboards are selected in the Artboards panel, only
 * which one is active, so the artboards renamed are:
 *   - with art selected, every artboard the selected art overlaps;
 *   - with nothing selected, the active artboard;
 *   - with "All artboards" ticked, every artboard in the document.
 * They are numbered in Artboards panel order, whatever order the art was
 * selected in.
 *
 * Pattern tokens:
 *   #   Sequence number. A run of # sets the zero padding (## -> 01, 02, ...).
 *   *   The artboard's current name.
 *
 *   walk_#,0     -> walk_0, walk_1, walk_2
 *   *_ii         -> appends "_ii" to each name
 *
 * Find and replace:
 *   Find is a regular expression matched against each artboard's name, and
 *   Replace is put in place of the match, with $1, $2, ... for capture groups
 *   and $& for the whole match. The wildcard is .* and (.*) keeps what it
 *   matched. Names that do not match are left alone.
 *
 *   Find ^frame_(.*)   Replace walk_$1   ->  frame_0 becomes walk_0
 *
 * Illustrator accepts the same name on several artboards, and turns an empty
 * name into its default, "Artboard N".
 *
 * The pattern and find and replace code below is the same as in
 * renameSelectedLayers.jsx. Each script keeps its own copy so it can run on its
 * own from Illustrator's Scripts folder; change both together.
 *
 * Usage (ExtendScript):
 *   $.arguments = "walk_#,0";                                      // pattern
 *   $.arguments = { pattern: "walk_#,0", all: true };              // every artboard
 *   $.arguments = { find: "^frame_(.*)", replace: "walk_$1", all: true };
 *   $.evalFile(File("/path/to/renameSelectedArtboards.jsx"));
 *
 * @param {string|Object} [$.arguments]  "pattern" or "pattern,start"; or
 *     { pattern, all }; or { find, replace, flags, all }, where flags are RegExp
 *     flags (g every match in a name, the default; i ignore case; m multiline)
 *     and all: true renames every artboard instead of the selected or active
 *     ones. If omitted, the dialog opens.
 */

function main() {
    if (app.documents.length === 0) {
        alert('renameSelectedArtboards.jsx: Open a document before running this script.');
        return;
    }

    var doc = app.activeDocument;
    var all = listArtboards(doc);
    var picked = pickedArtboards(doc, all);

    // ── Read the rename ──────────────────────────────────────────────────────
    var spec = specFromArguments(readArguments());

    if (spec === null) {
        spec = showDialog(doc, picked, all);
        if (spec === null) {
            // User cancelled, exit silently
            return;
        }
    }

    if (spec.error) {
        alert('renameSelectedArtboards.jsx: ' + spec.error + ' Script cancelled.');
        return;
    }

    // ── Rename artboards ─────────────────────────────────────────────────────
    var items = spec.all ? all : picked.items;

    if (items.length === 0) {
        alert('renameSelectedArtboards.jsx: ' + NO_ARTBOARD + ' Nothing was renamed.');
        return;
    }

    var plan = planRenames(spec, items);

    if (plan.length === 0 && spec.regex) {
        alert('renameSelectedArtboards.jsx: No artboard name matches /' + spec.regex.source +
            '/. Nothing was renamed.');
        return;
    }

    var failed = [];

    for (var p = 0; p < plan.length; p++) {
        try {
            plan[p].item.target.name = plan[p].name;
        } catch (e) {
            failed.push(plan[p].item.label + ': ' + e.message);
        }
    }

    if (failed.length > 0) {
        var shown = failed.slice(0, 20);
        if (failed.length > shown.length) {
            shown.push('... and ' + (failed.length - shown.length) + ' more');
        }
        alert('renameSelectedArtboards.jsx: ' + failed.length + ' artboard(s) could not be renamed:\n' +
            shown.join('\n'));
    }
}

var NO_ARTBOARD = 'The selected art is not on any artboard.';

/**
 * Every artboard, in Artboards panel order, with its name read once. The
 * dialog re-plans on every keystroke.
 *
 * @param {Document} doc
 * @returns {Array<{target: Artboard, name: string, label: string}>}
 */
function listArtboards(doc) {
    var list = [];
    for (var i = 0; i < doc.artboards.length; i++) {
        var artboard = doc.artboards[i];
        list.push({ target: artboard, name: artboard.name, label: artboard.name });
    }
    return list;
}

/**
 * The artboards to rename when "All artboards" is off: the ones the selected
 * art overlaps, or the active one when nothing is selected.
 *
 * @param {Document} doc
 * @param {Array<Object>} all - From listArtboards.
 * @returns {{items: Array<Object>, description: string}}
 */
function pickedArtboards(doc, all) {
    var sel = doc.selection;

    // While editing text the selection is a TextRange, which has no bounds;
    // the artboard being worked on is then the active one.
    if (!sel || sel.typename === 'TextRange' || sel.length === 0) {
        var active = all[doc.artboards.getActiveArtboardIndex()];
        return { items: [active], description: 'active artboard "' + active.name + '"' };
    }

    var items = [];
    var previous = app.coordinateSystem;

    // Art bounds follow the coordinate system scripts are set to; artboard
    // rectangles are compared against them in document coordinates.
    app.coordinateSystem = CoordinateSystem.DOCUMENTCOORDINATESYSTEM;
    try {
        var bounds = [];
        for (var s = 0; s < sel.length; s++) {
            bounds.push(sel[s].geometricBounds);
        }
        for (var a = 0; a < all.length; a++) {
            if (overlapsAny(all[a].target.artboardRect, bounds)) {
                items.push(all[a]);
            }
        }
    } finally {
        app.coordinateSystem = previous;
    }

    return { items: items, description: items.length + ' artboard(s) with selected art' };
}

/**
 * @param {Array<number>} rect - [left, top, right, bottom].
 * @param {Array<Array<number>>} others - More rectangles of the same form.
 * @returns {boolean} Whether rect shares any area with one of others. Edges
 *     that only touch do not count.
 */
function overlapsAny(rect, others) {
    for (var i = 0; i < others.length; i++) {
        var o = others[i];
        if (rect[0] < o[2] && o[0] < rect[2] &&
            low(rect) < high(o) && low(o) < high(rect)) {
            return true;
        }
    }
    return false;
}

// Top and bottom, whichever way up the coordinate system runs.
function high(rect) { return Math.max(rect[1], rect[3]); }
function low(rect) { return Math.min(rect[1], rect[3]); }

/**
 * Reads the optional rename passed through $.arguments, then clears it so a
 * later run from the Scripts menu opens the dialog instead of reusing a stale
 * value.
 *
 * @returns {*} The value passed, or null when none was.
 */
function readArguments() {
    var args = (typeof $.arguments !== 'undefined') ? $.arguments : null;
    $.arguments = null;
    return args;
}

/**
 * Turns $.arguments into a rename spec.
 *
 * @param {*} args - "pattern", "pattern,start", { pattern, all }, or
 *     { find, replace, flags, all }.
 * @returns {Object|null} A rename spec (see planRenames), or null when nothing
 *     was passed and the dialog should ask.
 */
function specFromArguments(args) {
    if (args === null || args === undefined) {
        return null;
    }

    if (typeof args !== 'object') {
        var raw = trim(String(args));
        return raw === '' ? null : withAll(patternSpec(raw), false);
    }

    var spec;
    if (args.find !== undefined && args.find !== null) {
        var flags = (args.flags === undefined || args.flags === null) ? 'g' : String(args.flags);
        if (!/^[gim]*$/.test(flags)) {
            return { error: 'flags "' + flags + '" may only hold g, i and m.' };
        }
        var replace = (args.replace === undefined || args.replace === null) ? '' : String(args.replace);
        spec = regexSpec(String(args.find), replace, flags);
    } else if (args.pattern !== undefined && args.pattern !== null) {
        spec = patternSpec(String(args.pattern));
    } else {
        return { error: '$.arguments must be a pattern string, { pattern, all } or { find, replace, flags, all }.' };
    }
    return withAll(spec, args.all === true);
}

/**
 * @param {Object} spec - A rename spec, or { error }.
 * @param {boolean} all - Whether every artboard is renamed.
 * @returns {Object} The same spec.
 */
function withAll(spec, all) {
    if (!spec.error) {
        spec.all = all;
    }
    return spec;
}

/**
 * @param {string} raw - Pattern text, optionally ending in ",N".
 * @returns {Object} { pattern, start }, or { error } when the pattern is empty.
 */
function patternSpec(raw) {
    var parsed = parsePattern(raw);
    if (parsed.pattern === '') {
        return { error: 'A name pattern is required.' };
    }
    return parsed;
}

/**
 * Find and Replace are used as typed, not trimmed, because spaces are
 * meaningful in both.
 *
 * @param {string} find - Regular expression source.
 * @param {string} replace - Replacement, with $1, $2, ... and $&.
 * @param {string} flags - RegExp flags. "g" replaces every match in a name.
 * @returns {Object} { regex, every, replace }, or { error } when Find is empty
 *     or invalid.
 */
function regexSpec(find, replace, flags) {
    if (find === '') {
        return { error: 'Find needs a regular expression.' };
    }
    try {
        // Always global, so replaceName can walk a name with exec and lastIndex.
        // Whether every match is replaced is kept apart, in "every".
        return {
            regex: new RegExp(find, flags.replace(/g/g, '') + 'g'),
            every: flags.indexOf('g') !== -1,
            replace: replace
        };
    } catch (e) {
        // A "*" with nothing before it to repeat is usually a file-style wildcard.
        var hint = /(^|[(|])\*/.test(find)
            ? ' For any text use .* (a * on its own repeats the character before it).'
            : '';
        return { error: 'Find is not a valid regular expression (' + e.message + ').' + hint };
    }
}

/**
 * Splits off a trailing ",N" start number. Any other comma stays part of the
 * name, so patterns such as "a,b_#" are kept intact.
 *
 * @param {string} raw - Pattern text, optionally ending in ",N".
 * @returns {{pattern: string, start: number}}
 */
function parsePattern(raw) {
    var text = trim(raw);
    var match = /^(.*),\s*(\d+)$/.exec(text);

    if (match) {
        return { pattern: trim(match[1]), start: parseInt(match[2], 10) };
    }
    return { pattern: text, start: 1 };
}

/**
 * Works out each item's new name without renaming anything, so the dialog's
 * preview and the rename itself always agree.
 *
 * @param {Object} spec - { pattern, start } or { regex, replace }.
 * @param {Array<Object>} items - From listArtboards.
 * @returns {Array<{item: Object, name: string}>} Only the items whose name changes.
 */
function planRenames(spec, items) {
    var plan = [];

    for (var i = 0; i < items.length; i++) {
        var item = items[i];
        var name = spec.regex
            ? replaceName(spec, item.label)
            : buildName(spec.pattern, spec.start + i, item.label);

        if (name !== null && name !== item.name) {
            plan.push({ item: item, name: name });
        }
    }
    return plan;
}

/**
 * Expands the pattern tokens for one item in a single pass, so a current name
 * that itself contains "#" or "*" is inserted literally.
 *
 * @param {string} pattern - Naming pattern.
 * @param {number} number - Sequence number for this item.
 * @param {string} current - The item's current label.
 * @returns {string} The new name.
 */
function buildName(pattern, number, current) {
    return pattern.replace(/#+|\*/g, function (token) {
        return token === '*' ? current : padNumber(number, token.length);
    });
}

/**
 * Replaces Find in one name the way sed does: an empty match right where the
 * previous match ended is skipped. String.replace would replace it too, so a
 * wildcard over the whole name, such as (.*) -> pre_$1, would give
 * "pre_walkpre_" instead of "pre_walk".
 *
 * @param {Object} spec - { regex, every, replace }; regex is always global.
 * @param {string} current - The item's current label.
 * @returns {string|null} The new name, or null when Find does not match.
 */
function replaceName(spec, current) {
    var re = spec.regex;
    var out = '';
    var copied = 0;     // how much of current is already in out
    var lastEnd = -1;   // where the previous replaced match ended
    var matched = false;
    var m;

    re.lastIndex = 0;
    while ((m = re.exec(current)) !== null) {
        var end = m.index + m[0].length;
        if (m[0] === '') {
            // exec does not step past an empty match on its own.
            re.lastIndex++;
            if (m.index === lastEnd) {
                continue;
            }
        }
        out += current.slice(copied, m.index) + expandReplacement(spec.replace, m, current);
        copied = end;
        lastEnd = end;
        matched = true;
        if (!spec.every) {
            break;
        }
    }
    return matched ? out + current.slice(copied) : null;
}

/**
 * Expands Replace for one match, as String.replace does: $$ is "$", $& the
 * match, $` and $' the text before and after it, and $1 to $99 the groups.
 * $nn reads two digits only when that many groups exist, so with one group $10
 * is group 1 then "0". A group that does not exist is left as typed.
 *
 * @param {string} template - Replace, as typed.
 * @param {Array} m - An exec result.
 * @param {string} subject - The name being matched.
 * @returns {string}
 */
function expandReplacement(template, m, subject) {
    var groups = m.length - 1;

    return template.replace(/\$(\$|&|`|'|\d\d?)/g, function (token, key) {
        if (key === '$') return '$';
        if (key === '&') return m[0];
        if (key === '`') return subject.slice(0, m.index);
        if (key === "'") return subject.slice(m.index + m[0].length);

        var two = parseInt(key, 10);
        if (key.length === 2 && two >= 1 && two <= groups) {
            return groupText(m, two);
        }
        var one = parseInt(key.charAt(0), 10);
        if (one >= 1 && one <= groups) {
            return groupText(m, one) + key.slice(1);
        }
        return token;
    });
}

// A group that took no part in the match is undefined in an exec result.
function groupText(m, n) {
    return m[n] === undefined ? '' : m[n];
}

/**
 * Asks for the rename: a naming pattern, or, with the find and replace box
 * ticked, a regular expression and its replacement; and whether to rename
 * every artboard.
 *
 * @param {Document} doc
 * @param {{items: Array<Object>, description: string}} picked - From pickedArtboards.
 * @param {Array<Object>} all - From listArtboards.
 * @returns {Object|null} A rename spec, or null when the user cancels.
 */
function showDialog(doc, picked, all) {
    var win = new Window('dialog', 'Rename ' + picked.description);
    win.orientation = 'column';
    win.alignChildren = ['fill', 'top'];

    var regexBox = win.add('checkbox', undefined, 'Find and replace (regular expression)');

    // Both modes share one spot in a stack; only the chosen mode is visible.
    var modes = win.add('group');
    modes.orientation = 'stack';
    modes.alignChildren = ['fill', 'top'];

    var patternPanel = modes.add('panel', undefined, 'Name pattern');
    patternPanel.alignChildren = ['fill', 'top'];
    var patternField = patternPanel.add('edittext', undefined,
        picked.items.length === 1 ? picked.items[0].name : '');
    patternField.characters = 36;
    addNotes(patternPanel, [
        '#  = sequence number (## pads to 01, 02, ...)',
        '*  = current name',
        'Add ",N" to start numbering at N (default 1).'
    ]);

    var regexPanel = modes.add('panel', undefined, 'Find and replace');
    regexPanel.alignChildren = ['fill', 'top'];
    var findField = addField(regexPanel, 'Find:');
    var replaceField = addField(regexPanel, 'Replace:');
    var options = regexPanel.add('group');
    var everyBox = options.add('checkbox', undefined, 'Every match in a name');
    everyBox.value = true;
    var caseBox = options.add('checkbox', undefined, 'Ignore case');
    // No "$&" here: a Windows label can read "&" as a keyboard shortcut marker.
    addNotes(regexPanel, [
        '.* matches any text; (.*) also keeps it for $1 in Replace.',
        '$1, $2, ... in Replace insert capture groups.'
    ]);

    var allBox = win.add('checkbox', undefined, 'All artboards (' + all.length + ')');

    // The Artboards panel's selection cannot be read, only counted.
    var inPanel = 0;
    try {
        inPanel = doc.artboards.getNumSelectedArtboard();
    } catch (e) {
        inPanel = 0;
    }
    if (inPanel > 1) {
        addNotes(win, [
            inPanel + ' artboards are selected in the Artboards panel, but a script',
            'sees only the active one. Select art on them, or tick All artboards.'
        ]);
    }

    var preview = win.add('statictext', undefined, '');
    preview.characters = 56;

    var buttons = win.add('group');
    buttons.alignment = 'right';
    var renameButton = buttons.add('button', undefined, 'Rename', { name: 'ok' });
    buttons.add('button', undefined, 'Cancel', { name: 'cancel' });

    function currentSpec() {
        if (!regexBox.value) {
            return withAll(patternSpec(patternField.text), allBox.value);
        }
        var flags = (everyBox.value ? 'g' : '') + (caseBox.value ? 'i' : '');
        return withAll(regexSpec(findField.text, replaceField.text, flags), allBox.value);
    }

    function refresh() {
        var spec = currentSpec();
        var items = spec.all ? all : picked.items;
        if (spec.error || items.length === 0) {
            preview.text = spec.error || (NO_ARTBOARD + ' Tick All artboards.');
            renameButton.enabled = false;
            return;
        }
        var plan = planRenames(spec, items);
        preview.text = describePlan(spec, plan, items.length);
        renameButton.enabled = plan.length > 0;
    }

    function showMode() {
        patternPanel.visible = !regexBox.value;
        regexPanel.visible = regexBox.value;
        (regexBox.value ? findField : patternField).active = true;
        refresh();
    }

    regexBox.onClick = showMode;
    everyBox.onClick = refresh;
    caseBox.onClick = refresh;
    allBox.onClick = refresh;
    patternField.onChanging = refresh;
    findField.onChanging = refresh;
    replaceField.onChanging = refresh;

    showMode();
    return win.show() === 1 ? currentSpec() : null;
}

/**
 * @param {Object} spec - A valid rename spec.
 * @param {Array<Object>} plan - From planRenames.
 * @param {number} total - How many artboards are in scope.
 * @returns {string} One line for the dialog's preview.
 */
function describePlan(spec, plan, total) {
    if (plan.length === 0) {
        if (!spec.regex) {
            return 'No name would change.';
        }
        return spec.all
            ? 'No artboard name matches Find.'
            : 'No match. All artboards searches every one.';
    }
    // Illustrator turns an empty artboard name into its default, "Artboard N".
    var first = plan[0];
    return 'Renames ' + plan.length + ' of ' + total + '. First: ' + first.item.label +
        ' -> ' + (first.name === '' ? '(default name)' : first.name);
}

function addField(parent, caption) {
    var row = parent.add('group');
    row.alignChildren = ['left', 'center'];
    var label = row.add('statictext', undefined, caption);
    label.preferredSize.width = 56;
    var field = row.add('edittext', undefined, '');
    field.characters = 30;
    return field;
}

function addNotes(parent, lines) {
    for (var i = 0; i < lines.length; i++) {
        parent.add('statictext', undefined, lines[i]);
    }
}

// ExtendScript is ES3, so String.prototype.padStart is not available.
function padNumber(number, width) {
    var digits = String(number);
    while (digits.length < width) {
        digits = '0' + digits;
    }
    return digits;
}

function trim(text) {
    return text.replace(/^\s+|\s+$/g, '');
}

try {
    main();
} catch (err) {
    alert('renameSelectedArtboards.jsx failed: ' + err + (err && err.line ? ' (line ' + err.line + ')' : ''));
}
