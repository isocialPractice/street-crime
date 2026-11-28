//@target illustrator

/**
 * renameSelectedLayers.jsx
 *
 * Renames every selected item in the Layers panel (paths, groups, text frames,
 * placed art, etc.), either from one naming pattern or with a regular
 * expression find and replace. When nothing is selected the active layer is
 * renamed instead, because ExtendScript cannot read which Layer rows are
 * highlighted in the panel, only which art is selected (targeted).
 *
 * The dialog opens in pattern mode. Ticking "Find and replace (regular
 * expression)" swaps the pattern field for Find and Replace fields. A preview
 * line shows how many names will change and what the first one becomes, and
 * Rename stays disabled until at least one name would change.
 *
 * Pattern tokens:
 *   #   Sequence number. A run of # sets the zero padding (## -> 01, 02, ...).
 *   *   The item's current name, or its type (Path, Group, ...) when unnamed.
 *
 * Pattern examples (three items selected):
 *   walk_##      -> walk_01, walk_02, walk_03
 *   walk_##,5    -> walk_05, walk_06, walk_07
 *   *_ii         -> appends "_ii" to each current name
 *   hitbox       -> every item is named "hitbox"
 *
 * Find and replace:
 *   Find is a regular expression matched against each item's current name, or
 *   its type when unnamed, as for "*". Replace is put in place of the match:
 *   $1, $2, ... insert capture groups and $& inserts the whole match. Names that
 *   do not match are left alone. ExtendScript regular expressions follow ES3,
 *   so there is no lookbehind and there are no named groups.
 *
 *   The wildcard is .* (any text, or none); (.*) also captures it. A wildcard
 *   that takes the whole name is replaced once, as in sed, not again for the
 *   empty string it leaves at the end.
 *
 *   Find ^xyz_(abc)   Replace XYZ_$1   ->  xyz_abc becomes XYZ_abc
 *   Find abc_(.*)     Replace XYZ_$1   ->  abc_walk becomes XYZ_walk
 *   Find (.*)         Replace old_$1   ->  walk becomes old_walk
 *   Find -            Replace _        ->  front-arm becomes front_arm
 *
 * Nested layers:
 *   Illustrator's selection holds only the outermost items picked: a selected
 *   group, not the groups and paths inside it, and never a layer. With
 *   "Include nested layers" ticked, each selected item is renamed along with
 *   everything inside it, at any depth. With nothing selected, that is the
 *   active layer, its sublayers and all their art. It is on by default in find
 *   and replace, where only matching names change, and off in pattern mode,
 *   where it would give every part of a frame the same pattern.
 *
 * Items are numbered in selection order, which Illustrator reports in stacking
 * order, front-most first (top to bottom in the Layers panel). Nested items
 * follow the item they are in, top to bottom, a layer's sublayers before its
 * art.
 *
 * Usage (ExtendScript):
 *   $.arguments = "walk_##,1";                                // pattern
 *   $.arguments = { find: "^xyz_(abc)", replace: "XYZ_$1" };   // find and replace
 *   $.evalFile(File("/path/to/renameSelectedLayers.jsx"));
 *
 * @param {string|Object} [$.arguments]  "pattern" or "pattern,start" to rename
 *     the selected items from a pattern, or { find, replace, flags, nested } to
 *     find and replace, where flags are RegExp flags: g every match in a name
 *     (the default, "g"), i ignore case, m multiline; and nested: false leaves
 *     out what is inside the selected items (default true). If omitted, the
 *     dialog opens.
 */

function main() {
    if (app.documents.length === 0) {
        alert('renameSelectedLayers.jsx: Open a document before running this script.');
        return;
    }

    var doc = app.activeDocument;
    var sel = doc.selection;

    // While editing text the selection is a TextRange, not an array of items.
    if (sel && sel.typename === 'TextRange') {
        alert('renameSelectedLayers.jsx: Exit text editing (Esc) and select the items to rename.');
        return;
    }

    // ── Resolve targets ──────────────────────────────────────────────────────
    var targets = [];
    var description;

    if (sel && sel.length > 0) {
        for (var i = 0; i < sel.length; i++) {
            targets.push(sel[i]);
        }
        description = targets.length + ' selected item(s)';
    } else {
        targets.push(doc.activeLayer);
        description = 'active layer "' + doc.activeLayer.name + '"';
    }

    var itemsFor = scopeReader(targets);

    // ── Read the rename ──────────────────────────────────────────────────────
    var spec = specFromArguments(readArguments());

    if (spec === null) {
        spec = showDialog(targets, itemsFor, description);
        if (spec === null) {
            // User cancelled, exit silently
            return;
        }
    }

    if (spec.error) {
        alert('renameSelectedLayers.jsx: ' + spec.error + ' Script cancelled.');
        return;
    }

    // ── Rename targets ───────────────────────────────────────────────────────
    var plan = planRenames(spec, itemsFor(spec.nested));

    if (plan.length === 0 && spec.regex) {
        alert('renameSelectedLayers.jsx: No ' + (spec.nested ? 'selected or nested' : 'selected') +
            ' name matches /' + spec.regex.source + '/. Nothing was renamed.');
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
        // Nested runs can touch hundreds of items; keep the alert on screen.
        var shown = failed.slice(0, 20);
        if (failed.length > shown.length) {
            shown.push('... and ' + (failed.length - shown.length) + ' more');
        }
        alert('renameSelectedLayers.jsx: ' + failed.length + ' item(s) could not be renamed:\n' +
            shown.join('\n'));
    }
}

/**
 * Returns a function that lists the items in scope, reading the document once
 * per scope. The dialog re-plans on every keystroke, and reading the document
 * that often is slow with many items.
 *
 * @param {Array<Object>} targets - Selected items, or the active layer.
 * @returns {function(boolean): Array<Object>} Given true, the targets and
 *     everything nested in them; given false, the targets alone. Each entry
 *     is from describeTargets.
 */
function scopeReader(targets) {
    var cache = {};
    return function (nested) {
        var key = nested ? 'nested' : 'top';
        if (!cache[key]) {
            cache[key] = describeTargets(nested ? withNested(targets) : targets);
        }
        return cache[key];
    };
}

/**
 * Each target followed by everything inside it, depth first, top to bottom.
 * A target inside another target is skipped, because the outer one already
 * brings it in, so nothing is listed twice.
 *
 * @param {Array<Object>} targets - Selected items, or the active layer.
 * @returns {Array<Object>} Layers and page items.
 */
function withNested(targets) {
    var out = [];
    for (var i = 0; i < targets.length; i++) {
        if (!isInside(targets[i], targets)) {
            addTree(targets[i], out);
        }
    }
    return out;
}

function addTree(item, out) {
    out.push(item);
    var kids = childrenOf(item);
    for (var i = 0; i < kids.length; i++) {
        addTree(kids[i], out);
    }
}

// Direct children, as the Layers panel nests them. A layer's sublayers come
// before its art, since scripting keeps the two in separate collections. A
// compound path's own paths have no rows in the panel, so they are left out.
// lib/layerMap.jsxinc has the same walk; this script keeps its own copy so it
// can run on its own from Illustrator's Scripts folder.
function childrenOf(item) {
    var kids = [];
    if (item.typename === 'Layer') {
        pushAll(kids, item.layers);
        pushAll(kids, item.pageItems);
    } else if (item.typename === 'GroupItem') {
        pushAll(kids, item.pageItems);
    }
    return kids;
}

function pushAll(out, collection) {
    for (var i = 0; i < collection.length; i++) {
        out.push(collection[i]);
    }
}

// Illustrator hands back the same object for the same item, so === finds it.
function isInside(item, targets) {
    for (var p = item.parent; p && p.typename !== 'Document'; p = p.parent) {
        for (var i = 0; i < targets.length; i++) {
            if (targets[i] === p) {
                return true;
            }
        }
    }
    return false;
}

/**
 * Reads each item's name once.
 *
 * @param {Array<Object>} targets - Layers and page items.
 * @returns {Array<{target: Object, name: string, label: string}>}
 */
function describeTargets(targets) {
    var items = [];
    for (var i = 0; i < targets.length; i++) {
        items.push({ target: targets[i], name: targets[i].name, label: currentLabel(targets[i]) });
    }
    return items;
}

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
 * @param {*} args - "pattern", "pattern,start", or { find, replace, flags }.
 * @returns {Object|null} A rename spec (see planRenames), or null when nothing
 *     was passed and the dialog should ask.
 */
function specFromArguments(args) {
    if (args === null || args === undefined) {
        return null;
    }

    if (typeof args === 'object') {
        if (args.find === undefined || args.find === null) {
            return { error: '$.arguments must be a pattern string or { find, replace, flags }.' };
        }
        var flags = (args.flags === undefined || args.flags === null) ? 'g' : String(args.flags);
        if (!/^[gim]*$/.test(flags)) {
            return { error: 'flags "' + flags + '" may only hold g, i and m.' };
        }
        var replace = (args.replace === undefined || args.replace === null) ? '' : String(args.replace);
        return withScope(regexSpec(String(args.find), replace, flags), args.nested !== false);
    }

    var raw = trim(String(args));
    return raw === '' ? null : withScope(patternSpec(raw), false);
}

/**
 * @param {Object} spec - A rename spec, or { error }.
 * @param {boolean} nested - Whether items inside the targets are renamed too.
 * @returns {Object} The same spec.
 */
function withScope(spec, nested) {
    if (!spec.error) {
        spec.nested = nested;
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
 * @param {Array<Object>} items - From describeTargets.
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
 * ticked, a regular expression and its replacement.
 *
 * @param {Array<Object>} targets - Selected items, or the active layer.
 * @param {function(boolean): Array<Object>} itemsFor - From scopeReader.
 * @param {string} description - What is being renamed, for the title bar.
 * @returns {Object|null} A rename spec, or null when the user cancels.
 */
function showDialog(targets, itemsFor, description) {
    var win = new Window('dialog', 'Rename ' + description);
    win.orientation = 'column';
    win.alignChildren = ['fill', 'top'];

    var regexBox = win.add('checkbox', undefined, 'Find and replace (regular expression)');

    // Both modes share one spot in a stack; only the chosen mode is visible.
    var modes = win.add('group');
    modes.orientation = 'stack';
    modes.alignChildren = ['fill', 'top'];

    var patternPanel = modes.add('panel', undefined, 'Name pattern');
    patternPanel.alignChildren = ['fill', 'top'];
    var patternField = patternPanel.add('edittext', undefined, targets.length === 1 ? targets[0].name : '');
    patternField.characters = 36;
    // Off here: every part of a frame would get the same pattern.
    var patternNestedBox = patternPanel.add('checkbox', undefined, 'Include nested layers');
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
    // On here: only names that match change, so searching deep is safe.
    var regexNestedBox = regexPanel.add('checkbox', undefined, 'Include nested layers');
    regexNestedBox.value = true;
    // No "$&" here: a Windows label can read "&" as a keyboard shortcut marker.
    addNotes(regexPanel, [
        '.* matches any text; (.*) also keeps it for $1 in Replace.',
        '$1, $2, ... in Replace insert capture groups.'
    ]);

    var preview = win.add('statictext', undefined, '');
    preview.characters = 56;

    var buttons = win.add('group');
    buttons.alignment = 'right';
    var renameButton = buttons.add('button', undefined, 'Rename', { name: 'ok' });
    buttons.add('button', undefined, 'Cancel', { name: 'cancel' });

    function currentSpec() {
        if (!regexBox.value) {
            return withScope(patternSpec(patternField.text), patternNestedBox.value);
        }
        var flags = (everyBox.value ? 'g' : '') + (caseBox.value ? 'i' : '');
        return withScope(regexSpec(findField.text, replaceField.text, flags), regexNestedBox.value);
    }

    function refresh() {
        var spec = currentSpec();
        if (spec.error) {
            preview.text = spec.error;
            renameButton.enabled = false;
            return;
        }
        var items = itemsFor(spec.nested);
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
    patternNestedBox.onClick = refresh;
    regexNestedBox.onClick = refresh;
    patternField.onChanging = refresh;
    findField.onChanging = refresh;
    replaceField.onChanging = refresh;

    showMode();
    return win.show() === 1 ? currentSpec() : null;
}

/**
 * @param {Object} spec - A valid rename spec.
 * @param {Array<Object>} plan - From planRenames.
 * @param {number} total - How many items are in scope.
 * @returns {string} One line for the dialog's preview.
 */
function describePlan(spec, plan, total) {
    if (plan.length === 0) {
        if (!spec.regex) {
            return 'No name would change.';
        }
        return spec.nested
            ? 'No selected or nested name matches Find.'
            : 'No match. Include nested layers looks inside groups.';
    }
    var first = plan[0];
    return 'Renames ' + plan.length + ' of ' + total + '. First: ' + first.item.label +
        ' -> ' + (first.name === '' ? '(no name)' : first.name);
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

// Unnamed items report name === '' (<Path>, <Group> are only UI labels), so
// fall back to the type name to keep "*" from producing an empty string.
function currentLabel(target) {
    return target.name !== '' ? target.name : target.typename.replace(/Item$/, '');
}

function trim(text) {
    return text.replace(/^\s+|\s+$/g, '');
}

try {
    main();
} catch (err) {
    alert('renameSelectedLayers.jsx failed: ' + err + (err && err.line ? ' (line ' + err.line + ')' : ''));
}
