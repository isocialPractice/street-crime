// js/level/level-map.js - level behavior read from the ids of a level SVG
//
// Level art is drawn in Illustrator, and a layer's name becomes the id of what
// it exports. The engine already reads two of those ids: #field, the walkable
// area, and the border rects that slice a level into screens. This file reads
// the rest of the vocabulary, so a level gains a door, a breakable gate or an
// animated sign by how its layers are named rather than by coordinates typed
// into code:
//
//   ENTERABLE-<name>        something that can be entered (a building, a car)
//   RESTRICTED-<name>       an ENTERABLE that starts locked
//     REQUIRE-case-<case>   what unlocks it: a level-design case that is true,
//     REQUIRE-state-<state> a state that has been entered, or an item the
//     REQUIRE-item-<item>   player carries. May be an empty layer.
//     ENTER-<type>          its entry hotspot; <type> picks what entering does
//   OBJECT-<name>           an area holding something to interact with
//     ANIMATE-<asset-name>  drawn from frames <asset-name>_0.svg, _1, ...
//     BREAKABLE-<name>      cut out of the art; takes hits and breaks
//     INVENTORY-<item>      an item lying there, to take: its own art cut out
//                           of the level, or, for an empty layer, the item
//                           catalog's art (js/entities/items.js)
//   EVENT-<name>            a trigger area; the player walking in reports it
//   DEPTH-<name>            art that stands on the ground, such as a parked car:
//                           cut out and drawn in depth order with the characters,
//                           so whoever stands above its bottom edge is behind it
//   negative-space          a hole in #field that nobody can walk into
//
// Some names take arguments in brackets, and go on any layer:
//
//   ANIMATE.opacity(range: -20)     a blink: the layer's own opacity, then 20
//                                   lower; range: 10, 15 flickers by 10 to 15
//   ANIMATE.rotate(x: middle, y: top, direction: both, degrees: 30)
//                                   a swing (or, at 360, a spin) about that
//                                   point of the layer's box
//   ANIMATE.scale(type: 1d, orientation: x, x: right, y: center, divider: 3, duration: 1)
//                                   a one-shot resize about that point: to a
//                                   third of its width, held by its right edge
//   ANIMATE.zoom(type: in, x: middle, y: center, percent: 150, duration: 1)
//                                   the view zooming toward that point of the
//                                   layer's box, in a cut-scene or an animated
//                                   door; the layer itself is drawn as it is
//   field-npc(BadBartender)         an area only the characters it names stand
//                                   in: names, a type (friendly, neutral), or
//                                   several, field-npc(BarGuy, BarGirl)
//
//   ENTERABLE(animate)-<name>       an enterable whose way in is its own box and
//   RESTRICTED(animate)-<name>      the animation inside it, opened as its
//                                   require() says; no ENTER- is needed
//
// Modifier layers are empty layers (an empty group, or a rect with no fill)
// named like a call, read the same way:
//
//   require(keypress)               what opens an animated door: the interact
//   require(inventory-item: key)    key, walking into it carrying the item, or
//   require(keypress, inventory-item: key)    the key while carrying it
//   type(cut-scene), type(level)    how a door's or a trigger's timeline plays
//   delay(0.5), duration(1)         seconds before, and how long, for the next
//   mode(yoyo)                      timed layer below it; loop, yoyo, sequence
//                                   or hold
//   triggered(SecretiveSecretary, fail)   makes the OBJECT- it is in a trigger:
//                                   what is in it waits until that outcome
//   spawn(enemy, <group>)           starts that level design group here, the
//   spawn(item, <item>)             layer's foot where they come out; or an item
//
// Timed layers are ANIMATE- frames, ANIMATE.scale and ANIMATE.zoom, the start
// of ANIMATE.opacity and ANIMATE.rotate, spawn(), and an INVENTORY- inside a
// trigger. Inside an animated door or a trigger they play one after another
// in the Layers panel's order, each delay counted from the end of the one
// before (see "Timelines" below).
//
// Illustrator writes some punctuation in a name as hex codes, _x2C_ a comma
// and _x28_ and _x29_ the brackets, and they are read as what they stand for.
//
// MISSING-, SWITCH- and USABLE- are reserved: recognised, listed, and warned
// about once, so a level can be named for them before they work.
//
// The upper-case prefixes are matched case-sensitively, so ordinary art names
// such as "enter-sign" or "object-shadow" never turn into behavior. The
// separator after a prefix may be - or _, because Illustrator can export a
// space in a layer name as an underscore.
//
// A name with arguments cannot survive as an id: Illustrator keeps the name as
// typed in data-name and makes the id of what is left once spaces and brackets
// go (" ANIMATE.opacity(range: -20)" becomes "_ANIMATE.opacity_range:_-20_").
// Those names are read from data-name first, then from the id, so a file saved
// without data-name still works. ANIMATE- (frames) and ANIMATE. (an effect)
// are told apart by the character after ANIMATE.
//
// parseLevelMap only reads. What an entry does at runtime lives with the code
// that runs it, and features report what happened through LEVEL_MAP_EVENTS,
// which is where the sandbox checklist listens.

// Tested in order. ENTERABLE comes before ENTER for clarity only: "ENTER-"
// cannot match "ENTERABLE-", since the character after ENTER must be the
// separator.
// RESTRICTED is an enterable that starts locked, so it shares the enterable
// kind: a door inside it finds it as its enterable, and its interior is looked
// up the same way.
// ENTERABLE(animate)- and RESTRICTED(animate)- come before the plain forms,
// which would otherwise read "animate_-warehouse" as the name. The id
// Illustrator makes of "ENTERABLE(animate)-warehouse" is
// "ENTERABLE_animate_-warehouse"; both are matched.
const LEVEL_MAP_RULES = [
    { kind: 'enterable', label: 'ENTERABLE(animate)',  re: /^ENTERABLE(?:\(animate\)|_animate_)[-_]?(.+)$/, animated: true },
    { kind: 'enterable', label: 'RESTRICTED(animate)', re: /^RESTRICTED(?:\(animate\)|_animate_)[-_]?(.+)$/, restricted: true, animated: true },
    { kind: 'enterable', label: 'ENTERABLE',      re: /^ENTERABLE[-_](.+)$/ },
    { kind: 'enterable', label: 'RESTRICTED',     re: /^RESTRICTED[-_](.+)$/, restricted: true },
    { kind: 'require',   label: 'REQUIRE',        re: /^REQUIRE[-_](.+)$/ },
    { kind: 'hotspot',   label: 'ENTER',          re: /^ENTER[-_](.+)$/ },
    { kind: 'object',    label: 'OBJECT',         re: /^OBJECT[-_](.+)$/ },
    { kind: 'animate',   label: 'ANIMATE',        re: /^ANIMATE[-_](.+)$/ },
    { kind: 'breakable', label: 'BREAKABLE',      re: /^BREAKABLE[-_](.+)$/ },
    { kind: 'event',     label: 'EVENT',          re: /^EVENT[-_](.+)$/ },
    { kind: 'item',      label: 'INVENTORY',      re: /^INVENTORY[-_](.+)$/ },
    { kind: 'depth',     label: 'DEPTH',          re: /^DEPTH[-_](.+)$/ },
    { kind: 'reserved',  label: 'MISSING',        re: /^MISSING[-_](.+)$/ },
    { kind: 'reserved',  label: 'SWITCH',         re: /^SWITCH[-_](.+)$/ },
    { kind: 'reserved',  label: 'USABLE',         re: /^USABLE[-_](.+)$/ },
    { kind: 'hole',      label: 'negative-space', re: /^negative-space(?:[-_]\d+)?$/ },
];

// What a REQUIRE- layer can wait on, as REQUIRE-<type>-<name>: a case, a
// state, or an item the player carries.
const LEVEL_MAP_REQUIRE_TYPES = ['case', 'state', 'item'];
const LEVEL_MAP_REQUIRE_RE = /^([a-z]+)[-_](.+)$/;

// What an ENTER hotspot can name as its type. Anything else is reported rather
// than quietly treated as a building.
const LEVEL_MAP_ENTER_TYPES = ['building', 'vehicle', 'exit'];

// An id shaped like a map id that matches no rule, such as "ANIMTE-sign". It is
// reported because the likeliest reason is a typo, and a typo here means a door
// or a breakable that silently never works.
const LEVEL_MAP_UNKNOWN_RE = /^[A-Z]{3,}[-_]/;

// The effects an ANIMATE.<effect>(...) name can ask for, with the keys each
// takes, the words a word key takes, and the keys it cannot do without. The
// checks and the vocabulary page read this table.
const LEVEL_MAP_EFFECTS = {
    opacity: { keys: ['range', 'fps', 'name'], required: ['range'] },
    rotate:  { keys: ['x', 'y', 'direction', 'degrees', 'duration', 'name'], required: ['degrees'],
               x: ['left', 'middle', 'right'], y: ['top', 'center', 'bottom'],
               direction: ['both', 'clock', 'counter'] },
    // One of percent and divider says how big it ends; duration may come
    // from a duration() beside it instead. needs says so, for the vocabulary.
    scale:   { keys: ['type', 'orientation', 'x', 'y', 'percent', 'divider', 'duration', 'delay', 'ease', 'name'], required: [],
               needs: ['percent or divider', 'duration (here or in a duration() above it)', 'orientation with type: 1d'],
               type: ['2d', '1d'], orientation: ['x', 'y'], x: ['left', 'middle', 'right'], y: ['top', 'center', 'bottom'],
               ease: ['linear', 'ease-in', 'ease-out', 'ease-in-out'] },
    zoom:    { keys: ['type', 'x', 'y', 'percent', 'divider', 'duration', 'delay', 'name'], required: [],
               needs: ['percent or divider', 'duration (here or in a duration() above it)'],
               type: ['in', 'out'], x: ['left', 'middle', 'right'], y: ['top', 'center', 'bottom'] },
};

// Words an artist may reach for that mean one of the effects above.
const LEVEL_MAP_EFFECT_SYNONYMS = {
    flicker: 'opacity', blink: 'opacity', fade: 'opacity', alpha: 'opacity', flash: 'opacity',
    swing: 'rotate', spin: 'rotate', turn: 'rotate', rotation: 'rotate', sway: 'rotate',
    resize: 'scale', grow: 'scale', shrink: 'scale', stretch: 'scale', squash: 'scale', size: 'scale',
    magnify: 'zoom', camera: 'zoom', closeup: 'zoom',
};

// Modifier layers (see the header), and the words they take.
const LEVEL_MAP_MODIFIERS = ['require', 'type', 'delay', 'duration', 'mode', 'triggered', 'spawn'];
const LEVEL_MAP_TIMELINE_TYPES = ['level', 'cut-scene'];
const LEVEL_MAP_PLAY_MODES = ['loop', 'yoyo', 'sequence', 'hold'];
const LEVEL_MAP_PLAY_MODE_SYNONYMS = { pingpong: 'yoyo', 'ping-pong': 'yoyo', bounce: 'yoyo', once: 'sequence',
                                       repeat: 'loop', cycle: 'loop', still: 'hold', freeze: 'hold' };
const LEVEL_MAP_OUTCOMES = ['pass', 'fail'];
const LEVEL_MAP_SPAWN_TYPES = ['enemy', 'friendly', 'neutral', 'item'];
const LEVEL_MAP_SPAWN_TYPE_SYNONYMS = { enemies: 'enemy', foe: 'enemy', foes: 'enemy', friend: 'friendly', friends: 'friendly',
                                        npc: 'neutral', npcs: 'neutral', items: 'item', pickup: 'item' };

// The character types a field-npc can name instead of characters.
const LEVEL_MAP_NPC_TYPES = ['friendly', 'neutral'];

// Kinds of map entry drawn on their own, which an effect can neither sit in
// nor hold: the art would be drawn twice, or not at all.
const LEVEL_MAP_LIVE_KINDS = ['animate', 'breakable', 'item', 'depth'];

// Room left around a cut-out sprite, in SVG units. getBBox measures geometry
// without its stroke, and theStreets has strokes up to 10 units wide, so a
// sprite cut to the bare box would shave half of every edge stroke off.
const LEVEL_MAP_SPRITE_PAD = 6;

// ── Event bus ─────────────────────────────────────────────────────────────────
// Every level-map feature reports here as "<kind>:<key>", such as
// "break:parking-gate-arm" or "enter:bad-bar". Listeners read
// event.detail.event, or detail.kind and detail.key separately.
const LEVEL_MAP_EVENTS = new EventTarget();

// What passing and failing are for a layer of the level, by the event it
// sends: reported as "pass:<name>" and "fail:<name>", once per run, by the
// run's runtime (js/level/level-runtime.js, outcome). A character's are its
// conversation's (js/ui/talk.js).
const LEVEL_MAP_OUTCOME_OF = { interact: 'pass', break: 'pass', unlock: 'pass', enter: 'pass', take: 'pass', locked: 'fail' };

function levelMapEmit(kind, key) {
    const event = `${kind}:${key}`;
    LEVEL_MAP_EVENTS.dispatchEvent(new CustomEvent('levelmap', { detail: { kind, key, event } }));
    const outcome = LEVEL_MAP_OUTCOME_OF[kind];
    if (outcome && typeof levelRuntime !== 'undefined' && levelRuntime?.outcome) levelRuntime.outcome(outcome, key);
}

// ── Illustrator's codes ───────────────────────────────────────────────────────
// Illustrator writes some punctuation in a layer name as hex codes: "_x2C_" a
// comma, "_x28_" and "_x29_" the brackets. A code that lost its underscores
// on the way ("orientation:x2C", which is what Illustrator made of
// "orientation: x,") stands for its letter and the comma; odd says so, for a
// warning to rename the layer.
const LEVEL_MAP_CODES = { '2C': ', ', '28': '(', '29': ')' };

function levelMapDecodeCodes(text) {
    let odd = false;
    const out = String(text ?? '')
        .replace(/_x(2C|28|29)_/gi, (_, hex) => LEVEL_MAP_CODES[hex.toUpperCase()])
        .replace(/(^|[\s:(,])x2C(?=[\s_),]|$)/gi, (_, before) => { odd = true; return `${before}x, `; });
    return { text: out, odd };
}

// levelMapRule - which rule an id falls under, as { kind, label, name,
// restricted, animated }, or null. name is the part after the prefix; for a
// hole it is the whole id. Illustrator's codes are read first.
function levelMapRule(id) {
    const text = levelMapDecodeCodes(id).text;
    for (const rule of LEVEL_MAP_RULES) {
        const match = rule.re.exec(text);
        if (match) {
            return { kind: rule.kind, label: rule.label, name: match[1] || id,
                     restricted: !!rule.restricted, animated: !!rule.animated };
        }
    }
    return null;
}

// ── Names with arguments ──────────────────────────────────────────────────────
// Each form is read from the name as typed, and from the id Illustrator made
// of it, where brackets, commas and spaces are gone and every run of them is
// one "_". A copy's "-<n>" comes after the "_" that was the closing bracket.
// A modifier's id is its word, "_", what was in the brackets, and the "_" of
// the closing bracket, so "require_keypress_" or "delay_0.5_": art such as
// "spawn_point" does not end in "_" and is not read as one.
const LEVEL_MAP_ARG_RULES = [
    { kind: 'effect',   label: 'ANIMATE.',  name: /^ANIMATE\.([A-Za-z]+)\s*\((.*)\)$/s, id: /^_?ANIMATE\.([A-Za-z]+)(?:_(.*))?$/ },
    { kind: 'npcField', label: 'field-npc', name: /^field-npc\s*\((.*)\)$/is,             id: /^_?field-npc_(.*)$/i },
    { kind: 'modifier', label: 'modifier',  name: /^(require|type|delay|duration|mode|triggered|spawn)\s*\((.*)\)$/is,
                                            id: /^_?(require|type|delay|duration|mode|triggered|spawn)_(.+)_(?:-\d+)?$/i },
];

// _levelMapLayerName - a layer's name: as typed (data-name, trimmed), else its id.
function _levelMapLayerName(el) {
    return (el.getAttribute('data-name') || '').trim() || (el.getAttribute('id') || '').trim();
}

// levelMapNameRule - which name with arguments a layer has, as { kind, label,
// effect, word, text, written, coded }, or null. effect is the word after
// ANIMATE. in lower case, word that or a modifier's word; text is what was in
// the brackets, with the id's "_" read as spaces; written says which of the
// two forms it was read from, and coded that an Illustrator code in it had
// lost its underscores (levelMapDecodeCodes).
function levelMapNameRule(name, id = '') {
    const typedName = levelMapDecodeCodes(String(name || '').trim());
    for (const rule of LEVEL_MAP_ARG_RULES) {
        const typed = rule.name.exec(typedName.text);
        if (!typed) continue;
        const word = rule.kind === 'npcField' ? null : typed[1].toLowerCase();
        return { kind: rule.kind, label: rule.label, effect: rule.kind === 'effect' ? word : null, word,
                 text: typed[typed.length - 1], written: 'name', coded: typedName.odd };
    }
    const madeId = levelMapDecodeCodes(String(id || '').trim());
    for (const rule of LEVEL_MAP_ARG_RULES) {
        const made = rule.id.exec(madeId.text);
        if (!made) continue;
        const rest = rule.kind === 'modifier' ? made[2] : (made[made.length - 1] || '').replace(/_-\d+$/, '_');
        const word = rule.kind === 'npcField' ? null : made[1].toLowerCase();
        return { kind: rule.kind, label: rule.label, effect: rule.kind === 'effect' ? word : null, word,
                 text: rest.replace(/_+/g, ' ').trim(), written: 'id', coded: madeId.odd };
    }
    return null;
}

// _levelMapLooksLikeArgs - whether a name that matched no rule was meant as a
// name with arguments: brackets after something close to ANIMATE. or
// field-npc, or after an upper-case prefix, as in "feild-npc(BadBartender)" or
// "ANIMATE_rotate(degrees: 30)". Ordinary art such as "Group (1)" is left be.
function _levelMapLooksLikeArgs(name) {
    const head = /^([^()[\]\s]+)\s*[([]/.exec(String(name || '').trim())?.[1];
    if (!head) return false;
    return /^animate\b/i.test(head) || /^[A-Z]{3,}[-_.]/.test(head)
        || !!_levelMapClosest(head.toLowerCase(), ['field-npc', ...LEVEL_MAP_MODIFIERS]);
}

// _levelMapClosest - the option nearest a word, with the level design's
// matcher (js/level/level-design.js), which is loaded by the time a level is
// read; null before then.
function _levelMapClosest(word, options) {
    return typeof levelDesignClosest === 'function' ? levelDesignClosest(word, options) : null;
}

function _levelMapDidYouMean(word, options) {
    const close = _levelMapClosest(word, options);
    return close ? `; did you mean ${close}?` : '';
}

// _levelMapArgPieces - "range: 10, 15; fps: 8" as [{ key, values }], in order.
// Commas, semicolons and spaces all separate; a piece with no "key:" adds a
// value to the key before it, so "range: 10, 15" is one key with two values.
// Keys come back in lower case; a value before any key has the key "".
function _levelMapArgPieces(text) {
    const pieces = [];
    for (const token of String(text || '').split(/[\s,;]+/).filter(Boolean)) {
        const colon = token.indexOf(':');
        if (colon >= 0) {
            pieces.push({ key: token.slice(0, colon).toLowerCase(), values: [] });
            if (token.slice(colon + 1)) pieces[pieces.length - 1].values.push(token.slice(colon + 1));
        } else if (pieces.length) {
            pieces[pieces.length - 1].values.push(token);
        } else {
            pieces.push({ key: '', values: [token] });
        }
    }
    return pieces;
}

const LEVEL_MAP_NUMBER_RE = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;

// _levelMapEffectArgs - an effect's arguments read against LEVEL_MAP_EFFECTS,
// as { args, ok }. say(text) reports what will not work as written; ok is
// false when the effect cannot run at all (no range, no degrees).
//
//   opacity  { range: [n] or [a, b], fps: n or null, name }
//   rotate   { x, y, direction, degrees, duration: n or null, name }
//   scale    { type, orientation, x, y, percent, divider, duration, delay, ease, name, factor }
//   zoom     { type, x, y, percent, divider, duration, delay, name, factor }
//
// A scale's factor is its end size over the drawn size; a zoom's is how much
// bigger the view shows things (under 1 for out).
const LEVEL_MAP_EFFECT_DEFAULTS = {
    opacity: () => ({ range: null, fps: null, name: null }),
    rotate:  () => ({ x: 'middle', y: 'center', direction: 'both', degrees: null, duration: null, name: null }),
    scale:   () => ({ type: '2d', orientation: null, x: 'middle', y: 'center', percent: null, divider: null,
                      duration: null, delay: null, ease: 'linear', name: null, factor: null }),
    zoom:    () => ({ type: 'in', x: 'middle', y: 'center', percent: null, divider: null,
                      duration: null, delay: null, name: null, factor: null }),
};

function _levelMapEffectArgs(effect, pieces, say) {
    const def = LEVEL_MAP_EFFECTS[effect];
    const args = LEVEL_MAP_EFFECT_DEFAULTS[effect]();
    const seen = new Set();
    for (const { key, values } of pieces) {
        if (!key) {
            say(`"${values.join(' ')}" has no key; write it as key: value`);
            continue;
        }
        if (!def.keys.includes(key)) {
            say(`${key} is not a key of ${effect}${_levelMapDidYouMean(key, def.keys)} (it takes ${def.keys.join(', ')})`);
            continue;
        }
        if (seen.has(key)) {
            say(`${key} is given twice; the first is used`);
            continue;
        }
        seen.add(key);
        if (!values.length) {
            say(`${key} has no value`);
            continue;
        }
        if (Array.isArray(def[key])) {
            const word = values[0].toLowerCase();
            if (values.length > 1) say(`${key} takes one word, so only ${values[0]} is read`);
            if (!def[key].includes(word)) {
                say(`${key}: ${values[0]} is not one of ${def[key].join(', ')}${_levelMapDidYouMean(word, def[key])}; `
                  + `${args[key]} is used`);
                continue;
            }
            args[key] = word;
            continue;
        }
        if (key === 'name') {
            if (values.length > 1) say(`name takes one word, so only ${values[0]} is read`);
            args.name = values[0];
            continue;
        }
        const bad = values.find(value => !LEVEL_MAP_NUMBER_RE.test(value));
        if (bad !== undefined) {
            say(`${key}: ${bad} is not a number`);
            continue;
        }
        const numbers = values.map(Number);
        if (key === 'range') {
            if (numbers.length > 2) say(`range takes one value (a blink) or two (a flicker), so the first two are read`);
            const kept = numbers.slice(0, 2);
            if (kept.some(n => n < -100 || n > 100)) say(`range is points of opacity, -100 to 100, so ${kept.join(', ')} is held to that`);
            args.range = kept.map(n => Math.max(-100, Math.min(100, n)));
            continue;
        }
        if (numbers.length > 1) say(`${key} takes one number, so only ${values[0]} is read`);
        const n = numbers[0];
        if (key === 'delay') {
            if (n < 0) say('delay is seconds before it starts, 0 or more, so it is left out');
            else args.delay = n;
            continue;
        }
        if (key === 'degrees') {
            if (n < 0) say(`degrees is how far it turns; direction says which way (counter for the other way), so ${-n} is used`);
            args.degrees = Math.abs(n);
            if (n === 0) say('degrees: 0, so nothing moves');
            continue;
        }
        if (!(n > 0)) {
            say(`${key} must be more than 0, so it is left out`);
            continue;
        }
        args[key] = n;
    }
    const missing = def.required.filter(key => args[key] === null);
    for (const key of missing) {
        say(effect === 'opacity' ? 'needs a range, such as range: -20 (a blink) or range: 10, 15 (a flicker), so it does nothing'
                                 : 'needs degrees, such as degrees: 30, so it does nothing');
    }
    if (effect === 'scale' || effect === 'zoom') return { args, ok: _levelMapSizeArgs(effect, args, say) && !missing.length };
    return { args, ok: !missing.length };
}

// _levelMapSizeArgs - a scale's or a zoom's amount read into args.factor.
// One of percent and divider is needed (percent wins when both are given). A
// scale of type 1d needs an orientation. A zoom's amount is read its type's
// way: in, percent: 80 still zooms in. Returns whether it can play; whether
// it has a duration is known once the modifiers beside it are read.
function _levelMapSizeArgs(effect, args, say) {
    if (args.percent === null && args.divider === null) {
        say(effect === 'scale'
            ? 'needs percent: or divider:, such as divider: 3 (a third the size) or percent: 110, so it does nothing'
            : 'needs percent: or divider:, such as percent: 150 or divider: 2, so it does nothing');
        return false;
    }
    if (args.percent !== null && args.divider !== null) {
        say(`has both percent: ${args.percent} and divider: ${args.divider}; percent is used`);
        args.divider = null;
    }
    if (effect === 'scale') {
        if (args.type === '1d' && !args.orientation) {
            say('type: 1d needs orientation: x (the width) or orientation: y (the height), so it does nothing');
            return false;
        }
        if (args.type === '2d' && args.orientation) say(`orientation: ${args.orientation} is only read with type: 1d, so it scales both ways`);
        args.factor = args.percent !== null ? args.percent / 100 : 1 / args.divider;
        return true;
    }
    const amount = args.percent !== null ? args.percent / 100 : args.divider;
    let bigger = amount;
    if (amount < 1) {
        say(`${args.percent !== null ? `percent: ${args.percent} is under 100` : `divider: ${args.divider} is under 1`}; `
          + `a zoom ${args.type} is read as ${+(1 / amount).toFixed(3)} times`);
        bigger = 1 / amount;
    }
    args.factor = args.type === 'out' ? 1 / bigger : bigger;
    return true;
}

// levelMapRotateRange - the angles a rotation turns through, [from, to] in
// degrees, clockwise positive: either side for both, one way for clock or
// counter. 360 or more is a turn round and round, the whole circle.
function levelMapRotateRange(args) {
    const d = Math.abs(args?.degrees || 0);
    if (args?.direction === 'clock') return [0, d];
    if (args?.direction === 'counter') return [-d, 0];
    return [-d, d];
}

// _levelMapEffectPivot - the point of a box an effect turns about, in the
// box's units: x left, middle or right, y top, center or bottom.
function _levelMapEffectPivot(box, args) {
    const fx = { left: 0, middle: 0.5, right: 1 }[args.x] ?? 0.5;
    const fy = { top: 0, center: 0.5, bottom: 1 }[args.y] ?? 0.5;
    return { x: box.x + box.width * fx, y: box.y + box.height * fy };
}

// _levelMapEffectSweep - the area an effect can be drawn in, in viewBox units,
// with stroke room. An opacity effect stays in its box. A rotation's box
// corners are turned about the pivot across the whole range (every 5 degrees,
// the ends, and any right angle in between) and unioned; between two samples a
// corner strays less than the stroke room. A full turn takes the circle
// through the farthest corner.
function _levelMapEffectSweep(effect, box, pivot, args) {
    const pad = LEVEL_MAP_SPRITE_PAD;
    // A scale that grows reaches past its box, about the pivot, by its factor.
    if (effect === 'scale' && pivot && args.factor > 1) {
        const fx = args.type === '1d' && args.orientation === 'y' ? 1 : args.factor;
        const fy = args.type === '1d' && args.orientation === 'x' ? 1 : args.factor;
        const x = pivot.x + (box.x - pivot.x) * fx;
        const y = pivot.y + (box.y - pivot.y) * fy;
        return _levelMapPad({ x, y, width: box.width * fx, height: box.height * fy }, pad);
    }
    if (effect !== 'rotate' || !pivot) return _levelMapPad(box, pad);
    const corners = [
        { x: box.x, y: box.y }, { x: box.x + box.width, y: box.y },
        { x: box.x, y: box.y + box.height }, { x: box.x + box.width, y: box.y + box.height },
    ];
    const [from, to] = levelMapRotateRange(args);
    if (to - from >= 360) {
        const r = Math.max(...corners.map(c => Math.hypot(c.x - pivot.x, c.y - pivot.y)));
        return _levelMapPad({ x: pivot.x - r, y: pivot.y - r, width: r * 2, height: r * 2 }, pad);
    }
    const angles = new Set([from, to]);
    for (let a = from; a < to; a += 5) angles.add(a);
    for (let a = Math.ceil(from / 90) * 90; a <= to; a += 90) angles.add(a);
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const degrees of angles) {
        const t = degrees * Math.PI / 180;
        const cos = Math.cos(t), sin = Math.sin(t);
        for (const c of corners) {
            const dx = c.x - pivot.x, dy = c.y - pivot.y;
            const x = pivot.x + dx * cos - dy * sin;
            const y = pivot.y + dx * sin + dy * cos;
            minX = Math.min(minX, x); maxX = Math.max(maxX, x);
            minY = Math.min(minY, y); maxY = Math.max(maxY, y);
        }
    }
    return _levelMapPad({ x: minX, y: minY, width: maxX - minX, height: maxY - minY }, pad);
}

// _levelMapOwnOpacity - a layer's own opacity, 0 to 1, from an opacity
// attribute, an inline style or a class, as the browser computes it; 1 for a
// layer with none. Art inside keeps its own on top of this.
function _levelMapOwnOpacity(el) {
    const computed = typeof getComputedStyle === 'function' ? parseFloat(getComputedStyle(el)?.opacity) : NaN;
    if (Number.isFinite(computed)) return Math.max(0, Math.min(1, computed));
    const style = /(?:^|;)\s*opacity\s*:\s*([^;]+)/i.exec(el.getAttribute('style') || '')?.[1];
    const value = parseFloat(style ?? el.getAttribute('opacity'));
    return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 1;
}

// _levelMapNpcCatalog - the characters a field-npc can name, lower-case name
// to { name, type }, from js/sprites/npcs.js. Null while there is none, and
// names then go unchecked.
function _levelMapNpcCatalog() {
    if (typeof NPC_DEFS === 'undefined' || !NPC_DEFS) return null;
    const catalog = {};
    for (const [key, def] of Object.entries(NPC_DEFS)) catalog[key] = { name: def.img || key, type: def.type || null };
    return catalog;
}

// _levelMapNpcWho - who a field-npc names, as { names, types }: character
// names as the catalog writes them, and types. Anything that is neither is
// reported and left out.
function _levelMapNpcWho(text, say) {
    const catalog = _levelMapNpcCatalog();
    const who = { names: [], types: [] };
    for (const word of String(text || '').split(/[\s,;[\]]+/).filter(Boolean)) {
        const lower = word.toLowerCase();
        if (LEVEL_MAP_NPC_TYPES.includes(lower)) {
            if (!who.types.includes(lower)) who.types.push(lower);
        } else if (!catalog) {
            if (!who.names.includes(word)) who.names.push(word);
        } else if (catalog[lower]) {
            if (!who.names.includes(catalog[lower].name)) who.names.push(catalog[lower].name);
        } else {
            const options = [...Object.values(catalog).map(entry => entry.name), ...LEVEL_MAP_NPC_TYPES];
            say(`${word} is no character in config/npc-assets.json and no type (${LEVEL_MAP_NPC_TYPES.join(', ')})`
              + `${_levelMapDidYouMean(word, options)}`);
        }
    }
    return who;
}

// _levelMapPolygonsOverlap - whether two outlines share any area: an edge of
// one crossing an edge of the other, or a corner of one inside the other.
// Corners are nudged a hair towards their own middle first, so two areas
// that only share an edge do not count.
function _levelMapPolygonsOverlap(a, b) {
    if (a.length < 3 || b.length < 3) return false;
    const inside = (points, other) => {
        const cx = points.reduce((sum, p) => sum + p.x, 0) / points.length;
        const cy = points.reduce((sum, p) => sum + p.y, 0) / points.length;
        return points.some(p => _pointInPolygon(p.x + (cx - p.x) * 1e-3, p.y + (cy - p.y) * 1e-3, other));
    };
    const cross = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    for (let i = 0; i < a.length; i++) {
        const a1 = a[i], a2 = a[(i + 1) % a.length];
        for (let j = 0; j < b.length; j++) {
            const b1 = b[j], b2 = b[(j + 1) % b.length];
            const d1 = cross(b1, b2, a1), d2 = cross(b1, b2, a2), d3 = cross(a1, a2, b1), d4 = cross(a1, a2, b2);
            if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
        }
    }
    return inside(a, b) || inside(b, a);
}

// ── Finding a layer by path ───────────────────────────────────────────────────
// A level design names places by layer path, not coordinates:
//
//   "ENTER-building"                                     any door of that name
//   "RESTRICTED-import-export-warehouse/ENTER-building"  the one whose nearest
//                                                        mapped parent is that
//
// Each part matches an id exactly or with Illustrator's "-<n>" duplicate
// suffix, so "ENTER-building" also finds "ENTER-building-2". Parents are
// matched up the chain of mapped ancestors, nearest first.

function _levelMapEscape(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function _levelMapIdMatches(id, part) {
    return new RegExp(`^${_levelMapEscape(part)}(?:-\\d+)?$`).test(id);
}

// levelMapFindAll - every region the path names, in document order.
function levelMapFindAll(map, path) {
    const parts = String(path || '').split('/').map(part => part.trim()).filter(Boolean);
    if (!map || !parts.length) return [];
    const byId = new Map(map.regions.map(region => [region.id, region]));
    const target = parts[parts.length - 1];
    return map.regions.filter(region => {
        if (!_levelMapIdMatches(region.id, target)) return false;
        let node = region;
        for (let i = parts.length - 2; i >= 0; i--) {
            node = node.parent ? byId.get(node.parent) : null;
            if (!node || !_levelMapIdMatches(node.id, parts[i])) return false;
        }
        return true;
    });
}

// levelMapFind - the first region a path names, or null. A region without a
// place (a REQUIRE- layer) is never returned, since a path is asked for so
// something can be put there.
function levelMapFind(map, path) {
    return levelMapFindAll(map, path).find(region => region.world) || null;
}

// ── Measuring ─────────────────────────────────────────────────────────────────
// _levelMapMount - the level SVG mounted where the browser will lay it out, so
// getBBox, getCTM and getComputedStyle can answer about it.
//
// The host is hidden with visibility and parked off screen rather than given
// display:none, because a display:none subtree has no layout and getBBox reports
// zeros for all of it. The root is sized to its own viewBox so getCTM maps
// straight to viewBox units, give or take the viewBox origin. It sits in a
// shadow root so the level's <style> block cannot restyle the page, and the
// page's stylesheet cannot reach in and change what is measured.
function _levelMapMount(svgText) {
    const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
    const source = doc.documentElement;
    if (!source || source.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) return null;

    const vb = _svgSceneViewBox(source);
    const root = document.importNode(source, true);
    root.setAttribute('width', String(vb.width));
    root.setAttribute('height', String(vb.height));

    const host = document.createElement('div');
    host.style.cssText = 'position:absolute;left:-100000px;top:0;width:0;height:0;'
                       + 'overflow:hidden;visibility:hidden;pointer-events:none';
    host.attachShadow({ mode: 'open' }).appendChild(root);
    document.body.appendChild(host);
    return { doc, root, vb, unmount: () => host.remove() };
}

// getCTM maps into the mounted root's viewport, which sits at the viewBox
// origin. Shifting by that origin gives viewBox (user) units, the coordinates
// #field and every other shape in the file are written in.
function _levelMapToUser(ctm, vb) {
    return new DOMMatrix([ctm.a, ctm.b, ctm.c, ctm.d, ctm.e + vb.x, ctm.f + vb.y]);
}

// _levelMapBox - an element's axis-aligned box in viewBox units, with its own
// transform and every ancestor's applied. Null for an element with nothing to
// measure, such as an empty group.
function _levelMapBox(el, vb) {
    let bbox, ctm;
    try {
        bbox = el.getBBox();
        ctm  = el.getCTM();
    } catch (e) {
        return null;
    }
    if (!ctm || (bbox.width <= 0 && bbox.height <= 0)) return null;

    const m = _levelMapToUser(ctm, vb);
    const corners = [
        [bbox.x, bbox.y], [bbox.x + bbox.width, bbox.y],
        [bbox.x, bbox.y + bbox.height], [bbox.x + bbox.width, bbox.y + bbox.height],
    ].map(([x, y]) => new DOMPoint(x, y).matrixTransform(m));
    const xs = corners.map(p => p.x);
    const ys = corners.map(p => p.y);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

// _levelMapWorld - a viewBox box placed in the world, as { x, y, w, h }. It goes
// through the same normalization as #field and the background image, which is
// stretched over the whole world, so whatever is placed with it lands exactly
// where the background drew it.
function _levelMapWorld(box, vb, worldWidth, worldHeight) {
    const n = _svgSceneNormalizedBounds(box, vb);
    if (!n) return null;
    return { x: n.x * worldWidth, y: n.y * worldHeight, w: n.width * worldWidth, h: n.height * worldHeight };
}

function _levelMapPad(box, pad) {
    return { x: box.x - pad, y: box.y - pad, width: box.width + pad * 2, height: box.height + pad * 2 };
}

// _levelMapMappedAncestor - the nearest enclosing element whose id is a map id
// of the given kind (or of any kind), or null.
function _levelMapMappedAncestor(el, root, kind = null) {
    for (let node = el.parentElement; node && node !== root; node = node.parentElement) {
        const id = (node.getAttribute('id') || '').trim();
        const rule = id && levelMapRule(id);
        if (rule && (!kind || rule.kind === kind)) return { id, name: rule.name };
    }
    return null;
}

// ── Cut-out sprites ───────────────────────────────────────────────────────────
// _levelMapParentMatrix - what the element's ancestors do to it, in viewBox
// units, so a cut-out copy can be wrapped in the same transform and land where
// the original was.
function _levelMapParentMatrix(el, root, vb) {
    const parent = el.parentElement;
    if (!parent || parent === root || !parent.getCTM) return new DOMMatrix();
    const ctm = parent.getCTM();
    return ctm ? _levelMapToUser(ctm, vb) : new DOMMatrix();
}

// _levelMapSpriteMarkup - a standalone SVG of one element, framed by spriteBox.
// The file's <defs> come along because exported art takes its fills from .cls-N
// rules and gradients defined there. Presentation set on an ancestor group,
// rather than on the element or through a class, does not; Illustrator's
// exports keep styling on the shapes themselves.
function _levelMapSpriteMarkup(el, spriteBox, defsMarkup, matrix) {
    const { a, b, c, d, e, f } = matrix;
    const { x, y, width, height } = spriteBox;
    return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
         + `viewBox="${x} ${y} ${width} ${height}" width="${width}" height="${height}">`
         + defsMarkup
         + `<g transform="matrix(${a} ${b} ${c} ${d} ${e} ${f})">`
         + new XMLSerializer().serializeToString(el)
         + '</g></svg>';
}

// _levelMapHasPaint - whether an element draws anything: a leaf shape with a
// fill or a stroke that shows. An empty group, or a rect with fill="none"
// and no stroke, only marks a place.
function _levelMapHasPaint(el) {
    const nodes = el.children.length ? Array.from(el.querySelectorAll('*')) : [el];
    return nodes.some(node => {
        if (node.children.length || node.closest('defs')) return false;
        if (!/^(path|rect|circle|ellipse|polygon|polyline|line|text|image|use)$/i.test(node.tagName)) return false;
        const style = getComputedStyle(node);
        if (style.display === 'none' || style.visibility === 'hidden' || +style.opacity === 0) return false;
        const fill   = style.fill && style.fill !== 'none' && +style.fillOpacity !== 0;
        const stroke = style.stroke && style.stroke !== 'none' && +style.strokeOpacity !== 0 && parseFloat(style.strokeWidth) > 0;
        return fill || stroke || /^(image|use|text)$/i.test(node.tagName);
    });
}

// _levelMapColors - the fill colors of the shapes an element is made of, for
// splinters that match the thing that broke. Only leaf shapes count: a group
// reports the black it inherits, not what it looks like. A shape with no fill
// of its own also computes to black, so black is kept only when it is all
// there is. Gradient fills have no single color and are skipped.
function _levelMapColors(el) {
    const nodes = el.children.length ? Array.from(el.querySelectorAll('*')) : [el];
    const fills = new Set();
    for (const node of nodes) {
        if (node.children.length) continue;
        const fill = getComputedStyle(node).fill;
        if (fill && fill !== 'none' && !fill.startsWith('url(')) fills.add(fill);
    }
    const all = [...fills];
    const lit = all.filter(color => color !== 'rgb(0, 0, 0)');
    return (lit.length ? lit : all).slice(0, 8);
}

// ── Holes ─────────────────────────────────────────────────────────────────────
// _levelMapHolePoints - a negative-space outline, normalized to the viewBox the
// same way #field is, so the two can be intersected directly. A shape other
// than a rect, polygon or polyline falls back to its box. A field-npc area is
// read the same way, and says so in its warning (what).
function _levelMapHolePoints(el, box, vb, warn, what = 'negative-space') {
    const local = _svgSceneShapePoints(el);
    let points;
    if (local.length >= 3) {
        const m = _levelMapToUser(el.getCTM(), vb);
        points = local.map(p => new DOMPoint(p.x, p.y).matrixTransform(m));
    } else {
        warn(`${el.getAttribute('id')} is a <${el.tagName.toLowerCase()}>; `
           + `${what} reads rect, polygon or polyline, so its box is used instead`);
        points = [
            { x: box.x, y: box.y }, { x: box.x + box.width, y: box.y },
            { x: box.x + box.width, y: box.y + box.height }, { x: box.x, y: box.y + box.height },
        ];
    }
    return points.map(p => ({ x: (p.x - vb.x) / vb.width, y: (p.y - vb.y) / vb.height }));
}

// ── Animation frames ──────────────────────────────────────────────────────────
// Longest numbered run one ANIMATE piece may expand to, the same cap the enemy
// loader uses (ENEMY_RANGE_LIMIT): plenty for drawn animation, and a typo can
// not stall a level load on a long run of missing files.
const LEVEL_MAP_FRAME_LIMIT = 64;

// _levelMapReadSvg - a file's text, or null when it is not there. Found files
// go into the loader's cache, so turning frames into images reads nothing twice.
function _levelMapReadSvg(path) {
    if (_svgTextCache.has(path)) return _svgTextCache.get(path);
    const text = _readSvgFileSync(path);
    if (text !== null) _svgTextCache.set(path, text);
    return text;
}

// _levelMapFrameRun - "<base>_0.svg", "<base>_1.svg", ... for as long as they
// exist. The run starts at 0 and stops at the first gap, as the enemy loader's
// numbered ranges do, so a stray "_7.svg" never joins a 0..2 animation.
function _levelMapFrameRun(base) {
    const paths = [];
    for (let i = 0; i < LEVEL_MAP_FRAME_LIMIT; i++) {
        const path = `${base}_${i}.svg`;
        if (_levelMapReadSvg(path) === null) break;
        paths.push(path);
    }
    return paths;
}

// _levelMapFrames - the frame files for one ANIMATE piece, as { name, paths }.
// First found wins: a numbered run in the objects/ folder of each of the
// level's folders (levelDirs, nearest first: an interior's own, then the
// level's it opens from), the same run in the shared assets/objects/, then a
// single file in any. A name that finds nothing is tried again without a
// trailing "-<n>", the suffix Illustrator gives a duplicated layer, so a
// copied sign shares its frames.
function _levelMapFrames(assetName, levelDirs) {
    const names = [assetName];
    const unsuffixed = assetName.replace(/-\d+$/, '');
    if (unsuffixed !== assetName) names.push(unsuffixed);

    for (const name of names) {
        const folders = [...levelDirs.map(dir => `${dir}objects/`), 'assets/objects/'];
        for (const folder of folders) {
            const run = _levelMapFrameRun(folder + name);
            if (run.length) return { name, paths: run };
        }
        for (const folder of folders) {
            const single = `${folder}${name}.svg`;
            if (_levelMapReadSvg(single) !== null) return { name, paths: [single] };
        }
    }
    return { name: assetName, paths: [] };
}

// _levelMapFramePlacement - where a frame is drawn, as { drawBox, viewBox }:
// drawBox in the level's viewBox units, so the frame's art lands on the
// element it replaces, and viewBox the frame's own viewBox to draw it with.
//
// Frames are exported on their own artboard, padded differently from the
// level, so the frame's content box is lined up with the element's content
// box, scaled by their widths. Both are measured in this browser with the same
// fonts, so a sign set in a font the browser lacks still lines up: the fallback
// font is wider, but it is equally wider in both.
//
// Wider is also why the viewBox can grow. A frame's viewBox crops whatever
// falls outside it, and theStreets' sign is set in Myriad Pro, which a browser
// without it replaces with a font wide enough that the R of "BAD BAR" falls off
// the artboard. The viewBox is widened to take in the content (plus stroke
// room), and the draw rect with it. When the frame cannot be measured at all,
// its viewBox is stretched over the element instead.
function _levelMapFramePlacement(frameText, box) {
    const mount = _levelMapMount(frameText);
    if (!mount) return { drawBox: { ...box }, viewBox: null };
    try {
        const { root, vb } = mount;
        const parts = Array.from(root.children)
            .filter(el => !['defs', 'style', 'title', 'desc', 'metadata'].includes(el.tagName.toLowerCase()))
            .map(el => _levelMapBox(el, vb))
            .filter(Boolean);
        if (!parts.length) return { drawBox: { ...box }, viewBox: null };
        const minX = Math.min(...parts.map(p => p.x));
        const minY = Math.min(...parts.map(p => p.y));
        const maxX = Math.max(...parts.map(p => p.x + p.width));
        const maxY = Math.max(...parts.map(p => p.y + p.height));
        const contentW = maxX - minX;
        const contentH = maxY - minY;
        const scale = contentW > 0 ? box.width / contentW : (contentH > 0 ? box.height / contentH : 0);
        if (!(scale > 0)) return { drawBox: { ...box }, viewBox: null };

        const pad = LEVEL_MAP_SPRITE_PAD;
        const left   = Math.min(vb.x, minX - pad);
        const top    = Math.min(vb.y, minY - pad);
        const right  = Math.max(vb.x + vb.width, maxX + pad);
        const bottom = Math.max(vb.y + vb.height, maxY + pad);
        const viewBox = { x: left, y: top, width: right - left, height: bottom - top };
        return {
            drawBox: {
                x: box.x + (viewBox.x - minX) * scale,
                y: box.y + (viewBox.y - minY) * scale,
                width: viewBox.width * scale,
                height: viewBox.height * scale,
            },
            viewBox,
        };
    } finally {
        mount.unmount();
    }
}

// _levelMapStateSprite - "<levelDir>objects/<name>_<state>.svg" when that file
// exists, else null. State art is drawn over the breakable's own box, the way
// the crate's intact, damaged and broken sprites share one size, so it is
// exported on an artboard the size of the piece it replaces.
function _levelMapStateSprite(levelDirs, name, state) {
    for (const dir of levelDirs) {
        const path = `${dir}objects/${name}_${state}.svg`;
        if (_levelMapReadSvg(path) !== null) return path;
    }
    return null;
}

// levelMapFrameMarkup - a frame's SVG text with its viewBox replaced, and any
// width or height dropped so its authored size is that viewBox. Null keeps the
// file as it is.
function levelMapFrameMarkup(frameText, viewBox) {
    if (!viewBox) return frameText;
    const doc = new DOMParser().parseFromString(frameText, 'image/svg+xml');
    const root = doc.documentElement;
    if (!root || doc.querySelector('parsererror')) return frameText;
    root.setAttribute('viewBox', `${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`);
    root.removeAttribute('width');
    root.removeAttribute('height');
    return new XMLSerializer().serializeToString(doc);
}

// ── Moving layers ─────────────────────────────────────────────────────────────
// A level design can slide any piece of the art, such as a door's two panes of
// glass, by naming its layer under a state's "animate-layers". Those layers
// are asked for when the scene is built (parseLevelMap's layers option),
// because the background image has to be made without them.
//
// A layer cut out and drawn on top would lose its place in the stacking order:
// the door frame Illustrator draws over the glass would end up under it. So
// the area a layer can move through, its box widened by the furthest the
// design sends it, is drawn again in slices instead. Layers whose areas
// overlap share one area, a slab, and its slices are the art under the first
// layer, then each layer followed by the art above it, all cropped to the slab:
//
//   background, with the layers cut out
//   slab:  under | layer 1 | between | layer 2 | over
//
// The under slice paints the same art over the background there, so a slab
// at rest is the level as drawn. Live pieces (ANIMATE, BREAKABLE, INVENTORY,
// DEPTH) are left out of every slice, since they are drawn on their own.
//
// A slice is its own image, so an element above a layer that uses
// mix-blend-mode blends with nothing inside its slice rather than with the art
// below it. For the black drop shadows Illustrator exports, that looks the same.
//
// The map's own effects (ANIMATE.opacity, ANIMATE.rotate) are layers of a slab
// too, sized by their sweep rather than a reach, and drawn faded or turned
// where a moved layer is drawn offset (LevelLayerSlab in
// js/entities/level-objects.js).

// Elements that draw nothing themselves but that drawn ones refer to. Every
// slice keeps them as they are.
const LEVEL_MAP_NON_RENDER = new Set([
    'defs', 'style', 'title', 'desc', 'metadata', 'clippath', 'mask',
    'lineargradient', 'radialgradient', 'pattern', 'symbol', 'filter', 'marker',
]);

// levelMapLayerPath - a layer path written the one way it is compared:
// "ENTER-building / door-glass-left" is "ENTER-building/door-glass-left".
function levelMapLayerPath(path) {
    return String(path ?? '').split('/').map(part => part.trim()).filter(Boolean).join('/');
}

// levelMapFindLayer - the moving layer a level design names by path, as the
// map's layers entry, or null when the scene was not built to move it.
function levelMapFindLayer(map, path) {
    const wanted = levelMapLayerPath(path);
    return map?.layers?.find(layer => layer.paths.includes(wanted)) || null;
}

// _levelMapNames - an element's id and its data-name, which is the name the
// layer had in Illustrator before a copy of it was numbered.
function _levelMapNames(el) {
    return [el.getAttribute('id'), el.getAttribute('data-name')]
        .map(name => (name || '').trim())
        .filter(Boolean);
}

// _levelMapArtMatches - every element a layer path names, in document order.
// Unlike a map path, it can name any layer of the art. The last part is the
// layer's id or data-name, either with or without Illustrator's "-<n>" copy
// suffix. Each part before it is an ancestor further up, in order, with any
// number of groups in between, so "ENTER-building/door-glass-left" finds the
// glass inside that door's "doors" group.
function _levelMapArtMatches(root, path) {
    const parts = levelMapLayerPath(path).split('/').filter(Boolean);
    if (!parts.length) return [];
    const named = (el, part) => _levelMapNames(el).some(name => _levelMapIdMatches(name, part));
    return Array.from(root.querySelectorAll('[id]')).filter(el => {
        if (el.closest('defs') || !named(el, parts[parts.length - 1])) return false;
        let node = el.parentElement;
        for (let i = parts.length - 2; i >= 0; i--) {
            while (node && node !== root && !named(node, parts[i])) node = node.parentElement;
            if (!node || node === root) return false;
            node = node.parentElement;
        }
        return true;
    });
}

function _levelMapOverlaps(a, b) {
    return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

function _levelMapUnion(a, b) {
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    return {
        x, y,
        width:  Math.max(a.x + a.width, b.x + b.width) - x,
        height: Math.max(a.y + a.height, b.y + b.height) - y,
    };
}

// _levelMapSnapBox - a viewBox box grown out to whole world pixels, so a slab
// starts and ends on the same pixel edges as the background under it.
function _levelMapSnapBox(box, vb, worldWidth, worldHeight) {
    const sx = worldWidth / vb.width;
    const sy = worldHeight / vb.height;
    const left   = Math.floor((box.x - vb.x) * sx);
    const top    = Math.floor((box.y - vb.y) * sy);
    const right  = Math.ceil((box.x + box.width - vb.x) * sx);
    const bottom = Math.ceil((box.y + box.height - vb.y) * sy);
    return { x: vb.x + left / sx, y: vb.y + top / sy, width: (right - left) / sx, height: (bottom - top) / sy };
}

// _levelMapSweep - the area a layer can be drawn in: its box, widened by the
// furthest the design moves it each way, plus stroke room.
function _levelMapSweep(entry) {
    const { box, reach } = entry;
    const pad = LEVEL_MAP_SPRITE_PAD;
    return {
        x: box.x + reach.minX - pad,
        y: box.y + reach.minY - pad,
        width:  box.width + reach.maxX - reach.minX + pad * 2,
        height: box.height + reach.maxY - reach.minY + pad * 2,
    };
}

// _levelMapSliceMarkup - the level, keeping only what keep() picks out, the
// groups those sit in, and what every slice keeps, cropped to box. The groups
// come along whole, attributes and all, so a transform, class or opacity set
// on one still applies.
function _levelMapSliceMarkup(text, keep, box) {
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    const svg = doc.documentElement;
    const prune = parent => {
        for (const el of Array.from(parent.children)) {
            if (LEVEL_MAP_NON_RENDER.has(el.tagName.toLowerCase()) || keep(el)) continue;
            if (el.hasAttribute('data-level-hold')) prune(el);
            else el.remove();
        }
    };
    prune(svg);
    svg.querySelectorAll('[data-level-skip]').forEach(el => el.remove());
    svg.setAttribute('viewBox', `${box.x} ${box.y} ${box.width} ${box.height}`);
    svg.setAttribute('width', String(box.width));
    svg.setAttribute('height', String(box.height));
    return new XMLSerializer().serializeToString(doc);
}

// _levelMapSlab - the slices of one slab, as { slices, sprites }: slices[0] is
// the art under the first layer and slices[i + 1] the art after layer i, null
// when there is none; sprites[i] is layer i on its own. All are cropped to
// region, so each draws into the slab's one world rect.
//
// Art is sorted into slices by document order, which is paint order: walking
// the file, each element goes in the slice of the layers passed so far. The
// groups a layer sits in are walked into rather than sorted whole, since they
// hold art on both sides of it. Only art that reaches into the region is kept.
function _levelMapSlab(root, vb, layerEls, region, skip) {
    const holders = new Set();
    for (const el of layerEls) {
        for (let node = el.parentElement; node && node !== root; node = node.parentElement) holders.add(node);
    }
    const bands = [[], ...layerEls.map(() => [])];
    let passed = 0;
    const visit = parent => {
        for (const el of Array.from(parent.children)) {
            if (LEVEL_MAP_NON_RENDER.has(el.tagName.toLowerCase())) continue;
            const index = layerEls.indexOf(el);
            if (index >= 0) {
                passed = index + 1;
                continue;
            }
            if (holders.has(el)) {
                visit(el);
                continue;
            }
            if (skip.has(el)) continue;
            const box = _levelMapBox(el, vb);
            if (box && _levelMapOverlaps(_levelMapPad(box, LEVEL_MAP_SPRITE_PAD), region)) bands[passed].push(el);
        }
    };
    visit(root);

    // Marked, serialized once, and unmarked: each slice is cut from that one
    // copy by its marks.
    const marked = [];
    const mark = (el, name, value = '') => {
        el.setAttribute(name, value);
        marked.push([el, name]);
    };
    bands.forEach((list, k) => list.forEach(el => mark(el, 'data-level-slice', String(k))));
    layerEls.forEach((el, i) => mark(el, 'data-level-layer', String(i)));
    holders.forEach(el => mark(el, 'data-level-hold'));
    skip.forEach(el => mark(el, 'data-level-skip'));
    const text = new XMLSerializer().serializeToString(root);
    marked.forEach(([el, name]) => el.removeAttribute(name));

    return {
        slices: bands.map((list, k) => (list.length
            ? _levelMapSliceMarkup(text, el => el.getAttribute('data-level-slice') === String(k), region)
            : null)),
        sprites: layerEls.map((_, i) =>
            _levelMapSliceMarkup(text, el => el.getAttribute('data-level-layer') === String(i), region)),
    };
}

// _levelMapMovingLayers - find, measure and slice the layers a level design
// moves, and the map's own effects. requests is [{ path, reach: { minX, maxX,
// minY, maxY } }], reach in viewBox units: how far left, right, up and down
// the design sends the layer. Each request is recorded under
// map.layerRequests with what went wrong, if anything, for the level design's
// checks to report against the design. effects maps each ANIMATE.<effect>
// element to its map.effects entry, whose sweep is the area it can draw in.
// Both kinds go in one sort and one set of slabs, so a door a design slides
// and a lamp swinging beside it are sliced together, in paint order.
function _levelMapMovingLayers(map, root, vb, requests, worldWidth, worldHeight, effects = new Map()) {
    const all = Array.from(root.querySelectorAll('[id]')).filter(el => !el.closest('defs'));
    // Effects (ANIMATE.<effect>(...)) are drawn on their own too, so a design
    // cannot also move one, or a layer inside or around one.
    // A zoom draws nothing of its own, so what it wraps stays in the slices
    // (a door narrowing inside the scale around it).
    const strip = new Set([...map.stripIds, ...map.effects.filter(effect => effect.effect !== 'zoom').map(effect => effect.id)]);
    const live = all.filter(el => strip.has(el.getAttribute('id').trim()));
    const found = [];   // { el, entry, region } or { el, effect, region }, one per element

    for (const request of requests) {
        const path = levelMapLayerPath(request?.path);
        if (!path || map.layerRequests.some(r => r.path === path)) continue;
        const record = { path, problem: null, matches: 0 };
        map.layerRequests.push(record);
        const matches = _levelMapArtMatches(root, path);
        record.matches = matches.length;
        const el = matches[0];
        const reach = { minX: 0, maxX: 0, minY: 0, maxY: 0, ...request.reach };
        if (!el) {
            record.problem = 'missing';
            continue;
        }
        const piece = live.find(other => other === el || other.contains(el) || el.contains(other));
        if (piece) {
            record.problem = `it ${el.contains(piece) && piece !== el ? 'holds' : 'is part of'} `
                           + `${_levelMapLayerName(piece)}, which is drawn on its own`;
            continue;
        }
        const same = found.find(item => item.el === el);
        if (same) {
            // Two paths to one layer: one layer, moved as far as either sends it.
            same.entry.paths.push(path);
            const r = same.entry.reach;
            same.entry.reach = {
                minX: Math.min(r.minX, reach.minX), maxX: Math.max(r.maxX, reach.maxX),
                minY: Math.min(r.minY, reach.minY), maxY: Math.max(r.maxY, reach.maxY),
            };
            continue;
        }
        const nested = found.find(item => item.el.contains(el) || el.contains(item.el));
        if (nested) {
            record.problem = `it ${nested.el.contains(el) ? 'is inside' : 'holds'} ${nested.entry.id}, which is moved too`;
            continue;
        }
        const box = _levelMapBox(el, vb);
        if (!box) {
            record.problem = 'it has nothing to measure';
            continue;
        }
        const id = el.getAttribute('id').trim();
        found.push({
            el,
            entry: {
                id,
                // What "animate:<name>" reports: the layer's name before
                // Illustrator numbered it.
                name: (el.getAttribute('data-name') || id.replace(/-\d+$/, '')).trim(),
                paths: [path], box, world: _levelMapWorld(box, vb, worldWidth, worldHeight), reach,
            },
        });
    }
    for (const item of found) item.region = _levelMapSweep(item.entry);
    for (const [el, effect] of effects) found.push({ el, effect, region: effect.sweep });
    if (!found.length) return;

    // Paint order, then slabs: layers whose sweeps overlap, directly or
    // through another layer, are drawn as one.
    found.sort((a, b) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    const groups = [];
    for (const item of found) {
        let group = { region: item.region, members: [item] };
        for (let merged = true; merged;) {
            merged = false;
            for (let i = groups.length - 1; i >= 0; i--) {
                if (!_levelMapOverlaps(groups[i].region, group.region)) continue;
                group = { region: _levelMapUnion(groups[i].region, group.region),
                          members: [...groups[i].members, ...group.members] };
                groups.splice(i, 1);
                merged = true;
            }
        }
        groups.push(group);
    }

    const borders = Array.from(root.querySelectorAll('*')).filter(_svgSceneIsBorderEl);
    for (const group of groups) {
        group.members.sort((a, b) => found.indexOf(a) - found.indexOf(b));
        const layerEls = group.members.map(item => item.el);
        // Nothing outside the art's own box is ever drawn, so a lamp swinging
        // up past the ceiling's edge needs no slab there.
        const region = _levelMapSnapBox(_levelMapClampBox(group.region, vb), vb, worldWidth, worldHeight);
        const others = found.filter(item => !layerEls.includes(item.el)).map(item => item.el);
        const skip = new Set([...live, ...borders, ...others].filter(el => !layerEls.includes(el)));
        // An opacity effect is cut out at full opacity, and its own is kept
        // as baseOpacity, so it can be drawn above its own as well as below.
        // An inline style beats a class.
        const opaque = group.members.filter(item => item.effect?.effect === 'opacity').map(item => item.el);
        const styles = opaque.map(el => el.getAttribute('style'));
        opaque.forEach((el, i) => el.setAttribute('style', `${styles[i] ? `${styles[i]};` : ''}opacity:1`));
        const { slices, sprites } = _levelMapSlab(root, vb, layerEls, region, skip);
        opaque.forEach((el, i) => (styles[i] === null ? el.removeAttribute('style') : el.setAttribute('style', styles[i])));
        map.slabs.push({
            box: region,
            world: _levelMapWorld(region, vb, worldWidth, worldHeight),
            layers: group.members.map(item => (item.effect || item.entry).id),
            names:  group.members.map(item => (item.effect ? item.effect.name : item.entry.id)),
            slices, sprites,
        });
    }
    for (const item of found) {
        if (item.entry) map.layers.push(item.entry);
        map.stripIds.push((item.effect || item.entry).id);
    }
}

// _levelMapClampBox - a box cut down to the viewBox, the art's own extent.
function _levelMapClampBox(box, vb) {
    const x = Math.max(box.x, vb.x);
    const y = Math.max(box.y, vb.y);
    const right  = Math.min(box.x + box.width, vb.x + vb.width);
    const bottom = Math.min(box.y + box.height, vb.y + vb.height);
    return { x, y, width: Math.max(0, right - x), height: Math.max(0, bottom - y) };
}

// ── Parse ─────────────────────────────────────────────────────────────────────
// parseLevelMap - every map id in a level SVG, measured and placed in the
// world. Boxes are in viewBox units ({ x, y, width, height }, as elsewhere in
// svg-scenes.js); world boxes are in world pixels ({ x, y, w, h }, as entities
// have them). field is the scene's #field shape, used to check holes, and
// levelDir is the scene's folder, where its interiors are (enterables/) and
// its ANIMATE frames (objects/); levelDirs are the folders frames are looked
// for in, nearest first (an interior's own, then the level's it opens from),
// and levelRoot the level's own folder, which a test's enterables are written
// from. layers are the layers a level design moves, as levelDesignLayerMoves
// lists them; enterables is the SANDBOX TEST's, to find an animated door's
// interior by.
//
//   enterables  { id, name, box, world, restricted, requires: [{ id, type, name }],
//                 animated, door }, door for an animated one: { require: { keypress,
//                 item }, type, timeline, length }
//   hotspots    { id, type, enterable, restricted, box, world, push, animated }, an
//               animated door's being its own box
//   events      { id, name, box, world }
//   reserved    { id, label, name, box, world }, recognised but not built
//   objects     { id, name, box, world, children: [ids] }
//   animations  { id, assetName, object, box, world, frameName, frames, frameViewBox,
//                 drawBox, drawWorld }
//   breakables  { id, name, object, box, world, spriteBox, spriteWorld, markup, colors,
//                 states: { damaged, broken } }
//   items       { id, name, object, box, world, spriteBox, spriteWorld, markup }, the
//               sprite fields null for an empty layer (the catalog's art is drawn)
//   depths      { id, name, box, world, spriteBox, spriteWorld, markup, line }, line
//               the world y of the art's bottom edge, which it is depth-sorted by
//   holes       { id, box, world, normalizedPoints }
//   effects     { id, name, label, effect, args, box, world, pivot, pivotWorld, sweep,
//                 sweepWorld, baseOpacity }, ANIMATE.<effect>(...) layers: name is
//               what animate:<name> reports, pivot null for opacity, baseOpacity 0 to 1
//   npcFields   { id, label, who: { names, types }, box, world, normalizedPoints },
//               field-npc(...) areas, normalized as #field is
//   layers      { id, name, paths, box, world, reach }, the layers a design moves
//   slabs       { box, world, layers: [ids], names, slices: [markup], sprites: [markup] },
//               the areas moved layers and effects are redrawn in; names are what
//               each layer reports as
//   modifiers   { id, name, word, args, box, world, parent, owner, target }, the
//               modifier layers: owner the door or trigger it says something
//               about, target the timed layer it applies to
//   triggers    { id, name, who, outcome, type, timeline, length, box, world,
//                 contents }, an OBJECT- holding triggered(); contents are what
//               waits in it, by id
//   spawns      { id, type, name, box, world, trigger }, spawn() layers, world null
//               for an empty one
//   timelines are [{ id, kind, name, start, duration, end, mode }], seconds from
//               when the door is used or the trigger fires
//   layerRequests { path, problem, matches }, one per layer asked for
//   ids         every layer name in the art (data-name, else id), for suggestions
//   regions     every entry above in document order, as { id, kind, parent, world },
//               plus REQUIRE- layers, whose world is null when they are empty
//   stripIds    ids the background image leaves out because they are drawn live
//   warnings    what in the file will not work as its names suggest
function parseLevelMap(svgText, { worldWidth = 800, worldHeight = 600, levelDir = '', field = null,
                                  layers = [], levelDirs = null, levelRoot = null, enterables = null } = {}) {
    const dirs = levelDirs && levelDirs.length ? levelDirs : [levelDir];
    const map = {
        vb: null, scale: { x: 0, y: 0 }, levelDir, levelDirs: dirs, levelRoot: levelRoot ?? levelDir,
        enterablesGiven: enterables || null,
        enterables: [], hotspots: [], objects: [], animations: [], breakables: [], items: [], depths: [],
        holes: [], events: [], reserved: [], effects: [], npcFields: [], layers: [], slabs: [], layerRequests: [],
        modifiers: [], triggers: [], spawns: [],
        ids: [], regions: [], stripIds: [], warnings: [],
    };
    const warn = text => map.warnings.push(text);

    const mount = _levelMapMount(svgText);
    if (!mount) {
        warn('the level SVG could not be parsed, so it has no map');
        return map;
    }
    const { doc, root, vb } = mount;
    map.vb = vb;
    map.scale = { x: worldWidth / vb.width, y: worldHeight / vb.height };

    try {
        const defsMarkup = Array.from(doc.querySelectorAll('defs'))
            .map(defs => new XMLSerializer().serializeToString(defs))
            .join('');
        const named = new Map();   // "<kind>:<name>" -> first id, to catch two of one name

        const effectEls = new Map();   // ANIMATE. element -> its map.effects entry, for the slabs
        const els = new Map();         // element -> { kind, entry }, for the timelines
        const modEls = new Map();      // modifier element -> its map.modifiers entry

        for (const el of root.querySelectorAll('[id]')) {
            if (el.closest('defs')) continue;
            const id = el.getAttribute('id').trim();
            const name = _levelMapLayerName(el);
            const argRule = levelMapNameRule(name, id);
            if (argRule) {
                _levelMapArgLayer(map, { el, root, vb, id, name, rule: argRule, effectEls, els, modEls, named,
                                         field, worldWidth, worldHeight, warn });
                continue;
            }
            // An animated door's name has brackets too, and is no name with
            // arguments.
            const rule = levelMapRule(id);
            if (!rule?.animated && _levelMapLooksLikeArgs(name)) {
                const head = /^([^()[\]\s]+)/.exec(name)?.[1]?.toLowerCase() || '';
                warn(`"${name}" looks like a layer name with arguments, but matches none `
                   + '(ANIMATE.<effect>(...), field-npc(...), or a modifier: '
                   + `${LEVEL_MAP_MODIFIERS.map(word => `${word}()`).join(', ')})${_levelMapDidYouMean(head, LEVEL_MAP_MODIFIERS)}`);
                continue;
            }
            if (!rule) {
                if (LEVEL_MAP_UNKNOWN_RE.test(id)) warn(`"${id}" looks like a map id but matches no rule`);
                continue;
            }

            // A requirement is a name, not a place, so it is read before the
            // check below that drops anything with nothing to measure: an
            // empty REQUIRE- layer is the usual way to write one.
            if (rule.kind === 'require') {
                _levelMapRequire(map, el, root, vb, id, rule, worldWidth, worldHeight, warn);
                continue;
            }

            const box = _levelMapBox(el, vb);
            if (!box) {
                warn(`${id} has nothing to measure, so it is ignored`);
                continue;
            }
            const world = _levelMapWorld(box, vb, worldWidth, worldHeight);
            const parent = _levelMapMappedAncestor(el, root)?.id || null;

            // Events are keyed by name, so two things of one kind sharing a
            // name could not be told apart. Hotspots repeat types by design.
            if (rule.kind === 'enterable' || rule.kind === 'object' || rule.kind === 'breakable') {
                const key = `${rule.kind}:${rule.name}`;
                if (named.has(key)) {
                    warn(`${named.get(key)} and ${id} are both ${rule.label} "${rule.name}"; `
                       + 'events cannot tell them apart');
                } else {
                    named.set(key, id);
                }
            }

            switch (rule.kind) {
                case 'enterable':
                    map.enterables.push({ id, name: rule.name, box, world,
                                          restricted: rule.restricted, requires: [],
                                          animated: rule.animated, door: null });
                    els.set(el, { kind: 'enterable', entry: map.enterables[map.enterables.length - 1] });
                    break;
                case 'event':
                    map.events.push({ id, name: rule.name, box, world });
                    break;
                case 'reserved':
                    warn(`${id}: ${rule.label}- is recognised, but not built yet`);
                    map.reserved.push({ id, label: rule.label, name: rule.name, box, world });
                    break;
                case 'hotspot': {
                    const type = (/^([a-z]+)/i.exec(rule.name)?.[1] || '').toLowerCase();
                    if (!LEVEL_MAP_ENTER_TYPES.includes(type)) {
                        warn(`${id}: ENTER type "${type}" is not one of ${LEVEL_MAP_ENTER_TYPES.join(', ')}`);
                    }
                    const enterable = _levelMapMappedAncestor(el, root, 'enterable');
                    map.hotspots.push({
                        id, type, box, world,
                        enterable: enterable?.name || null,
                        restricted: !!(enterable && levelMapRule(enterable.id)?.restricted),
                        push: 'up',
                    });
                    break;
                }
                case 'object':
                    map.objects.push({ id, name: rule.name, box, world, children: [], trigger: null });
                    els.set(el, { kind: 'object', entry: map.objects[map.objects.length - 1] });
                    break;
                case 'animate': {
                    const frames = _levelMapFrames(rule.name, dirs);
                    const entry = {
                        id, assetName: rule.name, box, world,
                        object: _levelMapMappedAncestor(el, root, 'object')?.name || null,
                        frameName: frames.name, frames: frames.paths,
                        frameViewBox: null, drawBox: null, drawWorld: null,
                    };
                    if (!frames.paths.length) {
                        // Left in the background, so a missing file costs the
                        // animation but never the art.
                        warn(`${id}: no frames named "${rule.name}_0.svg" or "${rule.name}.svg" in `
                           + `${dirs.map(dir => `${dir}objects/`).join(', ')} or assets/objects/, so it stays static`);
                    } else {
                        if (frames.paths.length === 1) {
                            warn(`${id} found one frame (${frames.paths[0]}), so there is nothing to animate`);
                        }
                        // Every frame is drawn the way frame 0 measures: one
                        // animation is one artboard exported several times.
                        const place = _levelMapFramePlacement(_svgTextCache.get(frames.paths[0]), box);
                        entry.frameViewBox = place.viewBox;
                        entry.drawBox = place.drawBox;
                        entry.drawWorld = _levelMapWorld(entry.drawBox, vb, worldWidth, worldHeight);
                        map.stripIds.push(id);
                    }
                    entry.mode = null;      // from a mode() beside it, else the test's or CFG's
                    entry.timing = null;
                    map.animations.push(entry);
                    els.set(el, { kind: 'frames', entry });
                    break;
                }
                case 'breakable': {
                    const spriteBox = _levelMapPad(box, LEVEL_MAP_SPRITE_PAD);
                    map.breakables.push({
                        id, name: rule.name, box, world,
                        object: _levelMapMappedAncestor(el, root, 'object')?.name || null,
                        spriteBox,
                        spriteWorld: _levelMapWorld(spriteBox, vb, worldWidth, worldHeight),
                        markup: _levelMapSpriteMarkup(el, spriteBox, defsMarkup,
                                                      _levelMapParentMatrix(el, root, vb)),
                        colors: _levelMapColors(el),
                        // Art for the hit and broken states, if the level has
                        // it, like the crate's three sprites. Without it the
                        // piece shakes as itself and is simply gone once broken.
                        states: {
                            damaged: _levelMapStateSprite(dirs, rule.name, 'damaged'),
                            broken:  _levelMapStateSprite(dirs, rule.name, 'broken'),
                        },
                    });
                    // Drawn live from its own sprite, so it can shake and break.
                    map.stripIds.push(id);
                    break;
                }
                case 'item': {
                    // Art drawn in the layer is the item as it lies: cut out,
                    // drawn live until it is taken. An empty layer only marks
                    // the spot, and the catalog's art is drawn there.
                    const painted = _levelMapHasPaint(el);
                    const spriteBox = painted ? _levelMapPad(box, LEVEL_MAP_SPRITE_PAD) : null;
                    map.items.push({
                        id, name: rule.name, box, world,
                        object: _levelMapMappedAncestor(el, root, 'object')?.name || null,
                        spriteBox,
                        spriteWorld: painted ? _levelMapWorld(spriteBox, vb, worldWidth, worldHeight) : null,
                        markup: painted ? _levelMapSpriteMarkup(el, spriteBox, defsMarkup,
                                                                _levelMapParentMatrix(el, root, vb)) : null,
                    });
                    if (painted) map.stripIds.push(id);
                    els.set(el, { kind: 'item', entry: map.items[map.items.length - 1] });
                    break;
                }
                case 'depth': {
                    // Cut out and drawn in the depth sort, by the bottom edge
                    // of its own box: the ground it stands on. A live piece
                    // inside it would be drawn twice, in it and on its own.
                    const inner = Array.from(el.querySelectorAll('[id]'))
                        .map(child => child.getAttribute('id').trim())
                        .find(childId => ['animate', 'breakable', 'item', 'depth'].includes(levelMapRule(childId)?.kind));
                    if (inner) warn(`${id} holds ${inner}, which is drawn on its own too; move it out of the DEPTH- layer`);
                    const spriteBox = _levelMapPad(box, LEVEL_MAP_SPRITE_PAD);
                    map.depths.push({
                        id, name: rule.name, box, world,
                        spriteBox,
                        spriteWorld: _levelMapWorld(spriteBox, vb, worldWidth, worldHeight),
                        markup: _levelMapSpriteMarkup(el, spriteBox, defsMarkup,
                                                      _levelMapParentMatrix(el, root, vb)),
                        line: world.y + world.h,
                    });
                    map.stripIds.push(id);
                    break;
                }
                case 'hole': {
                    const normalizedPoints = _levelMapHolePoints(el, box, vb, warn);
                    const outside = field?.normalizedPoints
                        && normalizedPoints.some(p => !_pointInPolygon(p.x, p.y, field.normalizedPoints));
                    if (outside) {
                        warn(`${id} reaches outside #field; a hole has to sit inside the walkable `
                           + 'area for movement around it to work');
                    }
                    map.holes.push({ id, box, world, normalizedPoints });
                    break;
                }
            }
            map.regions.push({ id, kind: rule.label, parent, world });
        }
        _levelMapNpcFieldsShared(map, warn);
        _levelMapTimelines(map, { root, els, modEls, warn });
        map.ids = [...new Set(Array.from(root.querySelectorAll('[id]'))
            .filter(el => !el.closest('defs'))
            .map(el => _levelMapNames(el).pop()))];
        // After the map's own live pieces, which a moving layer must not be.
        // Effects are sliced there too, so they draw whether or not a design
        // moves anything: an interior, built with no design layers, has them.
        if (layers.length || effectEls.size) {
            _levelMapMovingLayers(map, root, vb, layers, worldWidth, worldHeight, effectEls);
        }
    } finally {
        mount.unmount();
    }

    for (const object of map.objects) {
        object.children = [...map.animations, ...map.breakables, ...map.items]
            .filter(entry => entry.object === object.name)
            .map(entry => entry.id);
    }
    for (const enterable of map.enterables) {
        if (enterable.animated) {
            _levelMapAnimatedDoor(map, enterable, { levelDir, levelRoot: levelRoot ?? levelDir, enterables, warn });
        } else if (!map.hotspots.some(hotspot => hotspot.enterable === enterable.name)) {
            warn(`${enterable.id} has no ENTER- hotspot inside it, so it cannot be entered`);
        }
        // Not an error: the level design can name the condition under
        // "restricted". Said here because without one it never opens.
        if (enterable.restricted && !enterable.requires.length) {
            warn(`${enterable.id} has no REQUIRE- layer; it stays locked unless the level design `
               + `names a condition under "restricted": { "${enterable.name}": { "until": ... } }`);
        }
    }
    return map;
}

// _levelMapRequire - read one REQUIRE-<type>-<name> layer onto the RESTRICTED
// it sits in. A requirement anywhere else, or of a type nothing reads, is
// reported: either way the lock it was meant for would never open.
function _levelMapRequire(map, el, root, vb, id, rule, worldWidth, worldHeight, warn) {
    const parsed = LEVEL_MAP_REQUIRE_RE.exec(rule.name);
    const type = parsed?.[1] || '';
    const name = (parsed?.[2] || '').replace(/-\d+$/, '');
    const box = _levelMapBox(el, vb);
    const world = box ? _levelMapWorld(box, vb, worldWidth, worldHeight) : null;
    const owner = _levelMapMappedAncestor(el, root, 'enterable');
    const enterable = owner && map.enterables.find(entry => entry.id === owner.id);

    map.regions.push({ id, kind: rule.label, parent: _levelMapMappedAncestor(el, root)?.id || null, world });
    if (!LEVEL_MAP_REQUIRE_TYPES.includes(type) || !name) {
        warn(`${id}: write it as REQUIRE-<type>-<name>, with <type> one of `
           + `${LEVEL_MAP_REQUIRE_TYPES.join(', ')}`);
        return;
    }
    if (!enterable || !enterable.restricted) {
        warn(`${id} is not inside a RESTRICTED- layer, so it has nothing to unlock`);
        return;
    }
    enterable.requires.push({ id, type, name });
}

// _levelMapArgLayer - read one layer named with arguments: an effect onto
// map.effects, an area onto map.npcFields, each with its region. What will
// not work is reported under the name as typed. c carries the parse's state:
// { el, root, vb, id, name, rule, effectEls, named, field, worldWidth,
// worldHeight, warn }.
function _levelMapArgLayer(map, c) {
    const { el, root, vb, id, name, rule, effectEls, els, modEls, named, field, worldWidth, worldHeight, warn } = c;
    const say = text => warn(`${name}: ${text}`);
    const parent = _levelMapMappedAncestor(el, root)?.id || null;
    if (rule.coded) say('reads Illustrator\'s code x2C as "x," (a letter and a comma); rename the layer so it reads as meant');

    if (rule.kind === 'modifier') {
        const args = _levelMapModifierArgs(rule.word, rule.text, say);
        if (!args) return;
        const box = _levelMapBox(el, vb);
        const world = box ? _levelMapWorld(box, vb, worldWidth, worldHeight) : null;
        const entry = { id, name, word: rule.word, args, box, world, parent, owner: null, target: null };
        map.modifiers.push(entry);
        modEls.set(el, entry);
        map.regions.push({ id, kind: `${rule.word}()`, parent, world });
        return;
    }

    if (rule.kind === 'npcField') {
        const box = _levelMapBox(el, vb);
        if (!box) {
            say('has nothing to measure, so it is ignored');
            return;
        }
        const who = _levelMapNpcWho(rule.text, say);
        if (!who.names.length && !who.types.length) {
            say('names nobody, so nobody stands in it; write field-npc(<character>), field-npc(<type>) '
              + 'or field-npc(<character>, <character>)');
            return;
        }
        const normalizedPoints = _levelMapHolePoints(el, box, vb, warn, 'field-npc');
        // Where it overlaps #field (a desk's front strip), it is a hole for
        // the player and for every character it does not name
        // (stageFieldHoles, js/level/svg-scenes.js).
        const inField = !!(field?.normalizedPoints && _levelMapPolygonsOverlap(normalizedPoints, field.normalizedPoints));
        const world = _levelMapWorld(box, vb, worldWidth, worldHeight);
        map.npcFields.push({
            id, label: `field-npc ${[...who.names, ...who.types].join(', ')}`, who, box, world, normalizedPoints, inField,
        });
        map.regions.push({ id, kind: 'field-npc', parent, world });
        return;
    }

    const effect = rule.effect;
    if (!LEVEL_MAP_EFFECTS[effect]) {
        const meant = LEVEL_MAP_EFFECT_SYNONYMS[effect] || _levelMapClosest(effect, Object.keys(LEVEL_MAP_EFFECTS));
        say(`${effect} is not an effect${meant ? `; did you mean ${meant}?` : ''} `
          + `(the effects are ${Object.keys(LEVEL_MAP_EFFECTS).join(', ')})`);
        return;
    }
    const { args, ok } = _levelMapEffectArgs(effect, _levelMapArgPieces(rule.text), say);
    if (!ok) return;

    // An effect is cut out and drawn on its own, as a live piece is, so it
    // can neither sit in one nor hold one, nor sit in another effect. A zoom
    // draws nothing, so it may sit in one (the door's, as it narrows).
    for (let node = el.parentElement; node && node !== root; node = node.parentElement) {
        if (effectEls.has(node) && effect !== 'zoom') {
            say(`it is inside ${_levelMapLayerName(node)}, another effect; an effect inside an effect is not drawn`);
            return;
        }
        const nodeId = (node.getAttribute('id') || '').trim();
        if (LEVEL_MAP_LIVE_KINDS.includes(levelMapRule(nodeId)?.kind)) {
            say(`it is inside ${nodeId}, which is drawn on its own, so it cannot also be drawn as an effect; move it out`);
            return;
        }
    }
    const held = Array.from(el.querySelectorAll('[id]'))
        .map(child => child.getAttribute('id').trim())
        .find(childId => LEVEL_MAP_LIVE_KINDS.includes(levelMapRule(childId)?.kind));
    if (held) {
        say(`it holds ${held}, which is drawn on its own, so it cannot also be drawn as part of an effect; move it out`);
        return;
    }
    const box = _levelMapBox(el, vb);
    if (!box) {
        say('has nothing to measure, so it is ignored');
        return;
    }

    // What animate:<name> reports: a name: argument, else the art it wraps
    // (the first layer inside that is not a modifier or another effect). A
    // zoom reports nothing, so it shares the name of the scale around it.
    const art = Array.from(el.querySelectorAll('[id]'))
        .find(child => !levelMapNameRule(_levelMapLayerName(child), child.getAttribute('id')));
    const reportName = args.name || art?.getAttribute('id').trim() || id;
    const key = `effect:${reportName}`;
    if (effect !== 'zoom') {
        if (named.has(key)) say(`${named.get(key)} reports animate:${reportName} too; give one a name: argument`);
        else named.set(key, name);
    }

    const pivot = effect === 'opacity' ? null : _levelMapEffectPivot(box, args);
    const sweep = _levelMapEffectSweep(effect, box, pivot, args);
    const world = _levelMapWorld(box, vb, worldWidth, worldHeight);
    const at = pivot && _svgSceneNormalizedBounds({ x: pivot.x, y: pivot.y, width: 0, height: 0 }, vb);
    const entry = {
        id, name: reportName, label: `ANIMATE.${effect}`, effect, args, box, world,
        pivot, pivotWorld: at ? { x: at.x * worldWidth, y: at.y * worldHeight } : null,
        sweep, sweepWorld: _levelMapWorld(sweep, vb, worldWidth, worldHeight),
        baseOpacity: _levelMapOwnOpacity(el),
        timing: null, container: null, inactive: false,
    };
    map.effects.push(entry);
    // A zoom draws nothing of its own, so it is no layer of a slab: what it
    // wraps is drawn as the art around it is.
    if (effect !== 'zoom') effectEls.set(el, entry);
    els.set(el, { kind: 'effect', entry });
    map.regions.push({ id, kind: `ANIMATE.${effect}`, parent, world });
}

// ── Modifier layers ───────────────────────────────────────────────────────────
// _levelMapItemKnown - whether the item catalog has an item, or null when no
// catalog is loaded, so nothing can be said.
function _levelMapItemKnown(item) {
    if (typeof itemIds !== 'function' || typeof itemDef !== 'function' || !itemIds().length) return null;
    return !!itemDef(item);
}

function _levelMapItemCheck(item, what, say) {
    if (_levelMapItemKnown(item) !== false) return;
    say(`${what}: ${item} is not in the item catalog${_levelMapDidYouMean(item, itemIds())}`);
}

// _levelMapModifierArgs - one modifier's arguments, or null when it cannot
// say anything (after saying why):
//
//   delay, duration   { seconds }
//   mode              { mode }, one of LEVEL_MAP_PLAY_MODES
//   type              { type }, cut-scene or level
//   require           { keypress, item }
//   triggered         { who, outcome }
//   spawn             { type, name }
function _levelMapModifierArgs(word, text, say) {
    const words = String(text || '').split(/[\s,;]+/).filter(Boolean);
    const one = (what, list, synonyms = {}) => {
        const w = (words[0] || '').toLowerCase();
        if (list.includes(w)) {
            if (words.length > 1) say(`${word}() takes one word, so only ${words[0]} is read`);
            return w;
        }
        const meant = synonyms[w] || _levelMapClosest(w, list);
        say(`${word}(${words.join(' ')}) is not a ${what}${meant ? `; did you mean ${meant}?` : ''} `
          + `(the ${what}s are ${list.join(', ')}), so it does nothing`);
        return null;
    };
    switch (word) {
        case 'delay':
        case 'duration': {
            if (words.length > 1) say(`${word}() takes one number, so only ${words[0]} is read`);
            if (!words.length || !LEVEL_MAP_NUMBER_RE.test(words[0])) {
                say(`${word}() takes a number of seconds, such as ${word}(${word === 'delay' ? '0.5' : '1'}), so it does nothing`);
                return null;
            }
            const n = Number(words[0]);
            if (n < 0 || (word === 'duration' && n === 0)) {
                say(`${word}(${words[0]}): ${word === 'duration' ? 'a duration is more than 0' : 'a delay is 0 or more'} seconds, so it does nothing`);
                return null;
            }
            return { seconds: n };
        }
        case 'mode': {
            const mode = one('mode', LEVEL_MAP_PLAY_MODES, LEVEL_MAP_PLAY_MODE_SYNONYMS);
            return mode ? { mode } : null;
        }
        case 'type': {
            const type = one('type', LEVEL_MAP_TIMELINE_TYPES);
            return type ? { type } : null;
        }
        case 'require': {
            const out = { keypress: false, item: null };
            for (const { key, values } of _levelMapArgPieces(text)) {
                const rest = values.filter(value => {
                    if (value.toLowerCase() !== 'keypress') return true;
                    out.keypress = true;
                    return false;
                });
                if (!key) {
                    for (const value of rest) {
                        say(`require(): ${value} is not keypress or inventory-item: <item>${_levelMapDidYouMean(value.toLowerCase(), ['keypress'])}`);
                    }
                } else if (key === 'inventory-item') {
                    if (!rest.length) say('require(): inventory-item: needs an item, such as inventory-item: key');
                    else out.item = rest[0];
                    if (rest.length > 1) say(`require(): inventory-item: takes one item, so only ${rest[0]} is read`);
                } else {
                    say(`require(): ${key} is not one of keypress, inventory-item${_levelMapDidYouMean(key, ['inventory-item', 'keypress'])}`);
                }
            }
            if (!out.keypress && !out.item) {
                say('names nothing that opens it: write require(keypress), require(inventory-item: <item>) or both');
                return null;
            }
            if (out.item) _levelMapItemCheck(out.item, 'require(): inventory-item', say);
            return out;
        }
        case 'triggered': {
            if (words.length < 2) {
                say('triggered() takes who and what happens, such as triggered(SecretiveSecretary, fail), so it does nothing');
                return null;
            }
            const outcome = words[1].toLowerCase();
            if (!LEVEL_MAP_OUTCOMES.includes(outcome)) {
                say(`triggered(): ${words[1]} is not pass or fail${_levelMapDidYouMean(outcome, LEVEL_MAP_OUTCOMES)}, so it does nothing`);
                return null;
            }
            if (words.length > 2) say(`triggered() takes two words, so ${words.slice(2).join(' ')} is not read`);
            return { who: words[0], outcome };
        }
        case 'spawn': {
            if (words.length < 2) {
                say('spawn() takes a type and a name, such as spawn(enemy, <group>) or spawn(item, <item>), so it does nothing');
                return null;
            }
            const type = words[0].toLowerCase();
            if (!LEVEL_MAP_SPAWN_TYPES.includes(type)) {
                const meant = LEVEL_MAP_SPAWN_TYPE_SYNONYMS[type];
                say(`spawn(): ${words[0]} is not a type${meant ? `; did you mean ${meant}?` : _levelMapDidYouMean(type, LEVEL_MAP_SPAWN_TYPES)} `
                  + `(the types are ${LEVEL_MAP_SPAWN_TYPES.join(', ')}), so it does nothing`);
                return null;
            }
            if (words.length > 2) say(`spawn() takes two words, so ${words.slice(2).join(' ')} is not read`);
            if (type === 'item') _levelMapItemCheck(words[1], 'spawn(item, ...)', say);
            return { type, name: words[1] };
        }
    }
    return null;
}

// ── Timelines ─────────────────────────────────────────────────────────────────
// After every layer is read: which timed layer each delay(), duration() and
// mode() is for, which door or trigger each require(), type() and
// triggered() says something about, and each door's and trigger's timeline.
//
// Order is the Layers panel's, top to bottom, which in the SVG is siblings
// last to first, a group before what is inside it. A modifier is for the next
// timed layer below it at its own level: the nearest earlier sibling that is
// one. A name's own argument (a scale's duration:) wins over a modifier. In a
// timeline each timed layer starts its delay after the one before it ends: a
// scale or a zoom lasts its duration, frames in sequence their run (a
// duration() beside them says otherwise), and the rest only start there and
// go on.
function _levelMapTimelines(map, { root, els, modEls, warn }) {
    const info = el => els.get(el) || (modEls.has(el) ? { kind: 'modifier', entry: modEls.get(el) } : null);
    const timedKind = el => {
        const i = info(el);
        if (!i) return null;
        if (i.kind === 'frames') return i.entry.frames.length ? 'frames' : null;
        if (i.kind === 'effect') return i.entry.effect;
        if (i.kind === 'item') return 'item';
        if (i.kind === 'modifier' && i.entry.word === 'spawn') return 'spawn';
        return null;
    };
    const ancestor = (el, test) => {
        for (let node = el.parentElement; node && node !== root; node = node.parentElement) if (test(node)) return node;
        return null;
    };
    const containers = new Map();   // element -> { kind: 'door' | 'trigger', entry, ... }
    const containerOf = el => {
        const node = ancestor(el, n => containers.has(n));
        return node ? containers.get(node) : null;
    };

    // Doors, then triggers: an OBJECT- holding triggered().
    for (const [el, i] of els) if (i.kind === 'enterable' && i.entry.animated) containers.set(el, { kind: 'door', entry: i.entry, el });
    for (const [el, m] of modEls) {
        if (m.word !== 'triggered') continue;
        const objectEl = ancestor(el, n => els.get(n)?.kind === 'object');
        if (!objectEl) {
            warn(`${m.name} is not inside an OBJECT- layer, so it makes nothing a trigger`);
            continue;
        }
        const object = els.get(objectEl).entry;
        if (containers.has(objectEl)) {
            warn(`${m.name}: ${object.id} already has a triggered() (${containers.get(objectEl).triggered.name}), which is used`);
            continue;
        }
        m.owner = object.id;
        containers.set(objectEl, { kind: 'trigger', entry: object, el: objectEl, triggered: m });
    }
    // What a door or trigger is opened by, and how it plays.
    for (const [el, m] of modEls) {
        if (m.word !== 'require' && m.word !== 'type') continue;
        const owner = containerOf(el);
        if (m.word === 'require' && owner?.kind !== 'door') {
            warn(`${m.name} is not inside an ENTERABLE(animate)- or RESTRICTED(animate)- layer, so it opens nothing`);
            continue;
        }
        if (!owner) {
            warn(`${m.name} is not inside an animated door or a trigger, so it does nothing`);
            continue;
        }
        const key = m.word === 'require' ? 'require' : 'type';
        if (owner[key]) {
            warn(`${m.name}: ${owner.entry.id} already has a ${m.word}() (${owner[`${key}Name`]}), which is used`);
            continue;
        }
        owner[key] = m.word === 'require' ? m.args : m.args.type;
        owner[`${key}Name`] = m.name;
        m.owner = owner.entry.id;
    }

    // delay(), duration() and mode(): for the timed layer below each.
    const timing = new Map();   // timed element -> { delay, duration, mode, names }
    const idOf = el => (el.getAttribute('id') || '').trim();
    for (const [el, m] of modEls) {
        if (!['delay', 'duration', 'mode'].includes(m.word)) continue;
        let target = null;
        for (let sib = el.previousElementSibling; sib && !target; sib = sib.previousElementSibling) if (timedKind(sib)) target = sib;
        if (!target) {
            warn(`${m.name} has no timed layer below it at its level (ANIMATE- frames, an ANIMATE.<effect>, `
               + 'spawn(), or an INVENTORY- in a trigger), so it does nothing');
            continue;
        }
        const t = timing.get(target) || { names: {} };
        // Modifiers are met in document order, so the first for a layer is
        // the one nearest above it.
        if (t[m.word] !== undefined) {
            warn(`${m.name} and ${t.names[m.word]} are both above ${idOf(target)}; ${t.names[m.word]}, the nearer, is used`);
            continue;
        }
        t[m.word] = m.word === 'mode' ? m.args.mode : m.args.seconds;
        t.names[m.word] = m.name;
        timing.set(target, t);
        m.target = idOf(target);
    }

    // Every timed layer's own timing, its arguments first.
    const fps = typeof CFG !== 'undefined' && CFG.levelAnimateFPS > 0 ? CFG.levelAnimateFPS : 6;
    for (const el of [...els.keys(), ...modEls.keys()]) {
        const kind = timedKind(el);
        if (!kind) continue;
        const entry = info(el).entry;
        const t = timing.get(el) || {};
        const own = entry.args || {};
        const mode = t.mode ?? null;
        let duration = null;
        if (kind === 'scale' || kind === 'zoom') duration = own.duration ?? t.duration ?? null;
        else if (kind === 'frames') duration = t.duration ?? (mode === 'sequence' ? entry.frames.length / fps : null);
        else duration = t.duration ?? null;
        entry.timing = { delay: (kind === 'scale' || kind === 'zoom' ? own.delay : null) ?? t.delay ?? 0, duration, mode };
        if (kind === 'frames') entry.mode = mode;
        if ((kind === 'scale' || kind === 'zoom') && !(duration > 0)) {
            warn(`${_levelMapLayerName(el)}: needs a duration, such as duration: 1 in its name or a duration(1) `
               + 'just above it, so it does nothing');
            entry.inactive = true;
        }
        const owner = containerOf(el);
        if (owner && (kind !== 'item' || owner.kind === 'trigger')) entry.container = { kind: owner.kind, id: owner.entry.id };
    }

    // A zoom plays in a cut-scene, or as an animated door's way in.
    for (const [el, i] of els) {
        if (i.kind !== 'effect' || i.entry.effect !== 'zoom') continue;
        const owner = containerOf(el);
        const type = owner?.type || 'level';
        if (!owner || (owner.kind === 'trigger' && type !== 'cut-scene')) {
            warn(`${_levelMapLayerName(el)}: a zoom plays in a cut-scene (type(cut-scene)) or as an animated door's way in; `
               + 'here it would zoom the play view, which is planned, so it does nothing');
            i.entry.inactive = true;
        }
    }

    // Each door's and trigger's timeline.
    for (const owner of containers.values()) {
        const found = [];
        const walk = parent => {
            for (const child of Array.from(parent.children).reverse()) {
                if (containers.has(child)) continue;   // a door or trigger inside plays its own
                const kind = timedKind(child);
                if (kind && (kind !== 'item' || owner.kind === 'trigger')) found.push({ el: child, kind });
                walk(child);
            }
        };
        walk(owner.el);
        let cursor = 0;
        owner.timeline = found.map(({ el, kind }) => {
            const entry = info(el).entry;
            const start = cursor + (entry.timing?.delay || 0);
            const lasts = entry.inactive ? 0 : (kind === 'scale' || kind === 'zoom' || kind === 'frames') ? (entry.timing?.duration || 0) : 0;
            cursor = start + lasts;
            const name = kind === 'spawn' ? `${entry.args.type}, ${entry.args.name}`
                       : kind === 'frames' ? entry.assetName : entry.name || entry.id;
            return { id: entry.id, kind, name,
                     start: +start.toFixed(3), duration: +lasts.toFixed(3), end: +cursor.toFixed(3),
                     mode: entry.timing?.mode || null };
        });
        owner.length = +cursor.toFixed(3);
    }

    // Doors: kept for _levelMapAnimatedDoor, which runs once every enterable is in.
    for (const owner of containers.values()) {
        if (owner.kind !== 'door') continue;
        owner.entry.door = { require: owner.require || null, type: owner.type || 'level',
                             timeline: owner.timeline, length: owner.length };
    }

    // Triggers.
    const names = _levelMapWhoNames(map);
    const triggerNamed = new Map();
    for (const owner of containers.values()) {
        if (owner.kind !== 'trigger') continue;
        const object = owner.entry;
        const { who, outcome } = owner.triggered.args;
        const trigger = {
            id: object.id, name: object.name, who, outcome, type: owner.type || 'level',
            timeline: owner.timeline, length: owner.length, box: object.box, world: object.world,
            contents: owner.timeline.map(step => step.id),
        };
        map.triggers.push(trigger);
        object.trigger = trigger;
        if (!trigger.timeline.length) {
            warn(`${object.id} is a trigger with nothing timed in it (ANIMATE- frames, an ANIMATE.<effect>, spawn() or an INVENTORY-), so firing it does nothing`);
        }
        if (!names.has(who.toLowerCase())) {
            warn(`${owner.triggered.name}: ${who} is nobody this level has: no character in config/npc-assets.json and no `
               + `OBJECT-, BREAKABLE-, ENTERABLE-, RESTRICTED- or INVENTORY- name here${_levelMapDidYouMean(who, [...names.values()])}`);
        }
        const plain = object.name.replace(/-\d+$/, '');
        if (triggerNamed.has(plain)) warn(`${triggerNamed.get(plain)} and ${object.id} are both trigger "${plain}"; trigger:${plain} cannot tell them apart`);
        else triggerNamed.set(plain, object.id);
    }

    // spawn() layers.
    for (const [el, m] of modEls) {
        if (m.word !== 'spawn') continue;
        const owner = containerOf(el);
        map.spawns.push({ id: m.id, type: m.args.type, name: m.args.name, box: m.box, world: m.world,
                          trigger: owner?.kind === 'trigger' ? owner.entry.name : null });
    }
}

// _levelMapWhoNames - who a triggered() can name, lower case to as written:
// the characters in config/npc-assets.json, and this map's OBJECT-,
// BREAKABLE-, ENTERABLE-, RESTRICTED- and INVENTORY- names.
function _levelMapWhoNames(map) {
    const names = new Map();
    for (const entry of Object.values(_levelMapNpcCatalog() || {})) names.set(entry.name.toLowerCase(), entry.name);
    for (const entry of [...map.objects, ...map.breakables, ...map.enterables, ...map.items]) {
        names.set(entry.name.toLowerCase(), entry.name);
        names.set(entry.name.replace(/-\d+$/, '').toLowerCase(), entry.name.replace(/-\d+$/, ''));
    }
    return names;
}

// ── Any layer's place ─────────────────────────────────────────────────────────
// levelMapLayerBox - where any layer of a scene's art is, in world px, found by
// layer path as a design names a layer it moves ("door-secretary"): measured
// from the art the first time it is asked, and kept on the map. Null when
// there is no such layer, or nothing of it to measure.
function levelMapLayerBox(scene, path) {
    const map = scene?.map;
    if (!map || !scene.path) return null;
    if (!map.layerBoxes) map.layerBoxes = new Map();
    const key = levelMapLayerPath(path);
    if (map.layerBoxes.has(key)) return map.layerBoxes.get(key);
    let world = null;
    const text = typeof loadSvgText === 'function' ? loadSvgText(scene.path) : null;
    const mount = text ? _levelMapMount(text) : null;
    if (mount) {
        try {
            const el = _levelMapArtMatches(mount.root, key)[0];
            const box = el ? _levelMapBox(el, mount.vb) : null;
            world = box ? _levelMapWorld(box, mount.vb, scene.worldWidth, scene.worldHeight) : null;
        } finally {
            mount.unmount();
        }
    }
    map.layerBoxes.set(key, world);
    return world;
}

// ── spawn() layers across a level ─────────────────────────────────────────────
// levelMapNamesIn - what an SVG's layer names say, read from its text alone,
// nothing measured: its spawn() layers, as [{ id, type, name }], and the names
// of its enterables.
function levelMapNamesIn(svgText) {
    const spawns = [];
    const enterables = new Set();
    const names = new Set();
    const seen = new Set();
    for (const tag of String(svgText || '').matchAll(/<[A-Za-z]+\b[^>]*?\bid="([^"]*)"[^>]*>/g)) {
        const id = tag[1];
        const dataName = (/\bdata-name="([^"]*)"/.exec(tag[0])?.[1] || '').trim();
        names.add(id.trim());
        if (dataName) names.add(dataName);
        const rule = levelMapNameRule(dataName || id, id);
        if (rule?.kind === 'modifier' && rule.word === 'spawn') {
            const words = rule.text.split(/[\s,;]+/).filter(Boolean);
            if (words.length >= 2 && !seen.has(id)) {
                seen.add(id);
                spawns.push({ id, type: words[0].toLowerCase(), name: words[1] });
            }
            continue;
        }
        const found = rule ? null : levelMapRule(id);
        if (found?.kind === 'enterable') enterables.add(found.name);
    }
    return { spawns, enterables: [...enterables], names: [...names] };
}

// levelMapInteriors - every interior a level's doors lead to, and theirs, as
// Map(name -> { path, names, spawns }), read by name only, as the runtime
// would find them (levelMapInteriorPaths).
function levelMapInteriors(map) {
    const out = new Map();
    if (!map) return out;
    const seen = new Set();
    const walk = (names, levelDir, depth) => {
        if (depth > 4) return;
        for (const name of names) {
            const path = levelMapInteriorPaths(name, { levelDir, levelRoot: map.levelRoot, enterables: map.enterablesGiven })
                .find(candidate => _levelMapReadSvg(candidate) !== null);
            if (!path || seen.has(path)) continue;
            seen.add(path);
            const found = levelMapNamesIn(_levelMapReadSvg(path));
            if (!out.has(name)) out.set(name, { path, names: found.names, spawns: found.spawns });
            walk(found.enterables, `${levelDir}enterables/`, depth + 1);
        }
    };
    walk(map.enterables.map(entry => entry.name), map.levelDir || '', 1);
    return out;
}

// levelMapLevelSpawns - every spawn() layer of a level, as [{ type, name,
// scene }]: its own map's (scene null), and those in every interior its doors
// lead to and theirs, found as the runtime finds them (levelMapInteriorPaths)
// and read by name only. What the level design's checks read: an interior's
// own map is built only when its door is first used.
function levelMapLevelSpawns(map) {
    const out = (map?.spawns || []).map(spawn => ({ type: spawn.type, name: spawn.name, scene: null }));
    for (const [name, inside] of levelMapInteriors(map)) {
        out.push(...inside.spawns.map(spawn => ({ type: spawn.type, name: spawn.name, scene: name })));
    }
    return out;
}

// ── Animated doors ────────────────────────────────────────────────────────────
// levelMapInteriorPaths - where an enterable's interior may be, in the order
// they are tried: the SANDBOX TEST's "enterables" entry (from the level's own
// folder, or from the repository's root when it starts with assets/ or
// config/), then <name>.svg and its camelCase name in the scene's
// enterables/ folder.
function levelMapInteriorPaths(name, { levelDir = '', levelRoot = null, enterables = null } = {}) {
    const tried = [];
    const configured = enterables?.[name];
    if (typeof configured === 'string' && configured.trim()) {
        const path = configured.trim();
        tried.push(/^(assets|config)\//.test(path) ? path : (levelRoot ?? levelDir) + path);
    }
    if (name) {
        tried.push(`${levelDir}enterables/${name}.svg`);
        const camel = typeof _levelCamelName === 'function' ? _levelCamelName(name) : name;
        if (camel !== name) tried.push(`${levelDir}enterables/${camel}.svg`);
    }
    return tried;
}

// _levelMapAnimatedDoor - an animated door's way in: its own box, a hotspot
// as an ENTER- door is, opened as its require() says (the interact key at
// it, or walking into it, Up, carrying the item). One with no require(), or
// leading to no interior, says so.
function _levelMapAnimatedDoor(map, enterable, { levelDir, levelRoot, enterables, warn }) {
    const door = enterable.door || { require: null, type: 'level', timeline: [], length: 0 };
    enterable.door = door;
    if (map.hotspots.some(hotspot => hotspot.enterable === enterable.name)) {
        warn(`${enterable.id} is an animated door, so its own box is the way in; the ENTER- inside it is not used`);
        map.hotspots = map.hotspots.filter(hotspot => hotspot.enterable !== enterable.name);
    }
    if (!door.require) {
        warn(`${enterable.id} has no require() inside it, so it cannot be entered; add require(keypress), `
           + 'require(inventory-item: <item>) or both');
        return;
    }
    const tried = levelMapInteriorPaths(enterable.name, { levelDir, levelRoot, enterables });
    if (!tried.some(path => _levelMapReadSvg(path) !== null)) warn(`${enterable.id} leads nowhere: no interior at ${tried.join(' or ')}`);
    map.hotspots.push({
        id: enterable.id, type: 'building', box: enterable.box, world: enterable.world,
        enterable: enterable.name, restricted: enterable.restricted,
        push: door.require.item && !door.require.keypress ? 'up' : null,
        animated: true, door,
    });
}

// _levelMapNpcFieldsShared - a character or type named by two areas stands in
// the first only, which is said here in case the second was meant.
function _levelMapNpcFieldsShared(map, warn) {
    const first = new Map();
    for (const area of map.npcFields) {
        for (const who of [...area.who.names, ...area.who.types]) {
            const key = who.toLowerCase();
            if (!first.has(key)) first.set(key, area.id);
            else warn(`${area.id} names ${who}, as ${first.get(key)} does; ${who} stands in ${first.get(key)}, the first`);
        }
    }
}
