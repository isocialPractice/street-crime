// js/sprites/npcs.js - friendly and neutral character sprite sets
//
// Characters who do not fight, such as a bartender or a bar's regulars, are
// configured in config/npc-assets.json in the shape of config/enemy-assets.json:
// a type (friendly or neutral), a walking speed (and a running one), a hit
// box, and idle and walk animations, with run and shocked for a character who
// can be startled into running off. Their art is in assets/characters/<type>/, named for the
// character as an enemy's is: BarGirl.svg, BarGirl_walk_1.svg, ...
//
// They are built by the enemy loader (_buildEnemyChar in js/sprites/enemies.js),
// given the file base as a path, which it takes as given, so suffixes resolve
// the same way: the literal file, then the numbered run from _0. The result goes
// in ENEMY_CHARS under the art name, so every frame helper an enemy is drawn
// with (_enemyPickFrame, _enemyDrawSize, _enemyDrawLeft, enemyCharImages) works
// on them unchanged. A name that is also an enemy's would share its sprites,
// and is warned about.
//
// A character's reference pose, its size and anchor, is its first idle frame,
// so it needs no plain <name>.svg when its idle names a run of its own, as the
// bartender's does.
//
// NPC_DEFS is read from the config as this file loads, since a level's map and
// design check names against it; NPC_CHARS_READY settles once the art is built.

const NPC_ASSET_PATH = 'config/npc-assets.json';
const NPC_TYPES = ['friendly', 'neutral'];
const NPC_ASSET_KEYS = ['type', 'speed', 'runSpeed', 'size', 'animations'];
const NPC_ANIM_STATES = ['idle', 'walk', 'run', 'shocked'];

// A character with no runSpeed of its own runs this many times its walk.
const NPC_RUN_FACTOR = 2.5;

// What the config says that will not work as written, said once on load.
const NPC_ASSET_WARNINGS = [];

function _loadNpcAssetConfig() {
    const empty = { defaults: {}, characters: {} };
    try {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', NPC_ASSET_PATH, false);
        xhr.send();
        if (!(xhr.status >= 200 && xhr.status < 300) && !(xhr.status === 0 && xhr.responseText)) return empty;
        const parsed = xhr.responseText ? JSON.parse(xhr.responseText) : {};
        return {
            defaults: parsed.defaults && typeof parsed.defaults === 'object' ? parsed.defaults : {},
            characters: parsed.characters && typeof parsed.characters === 'object' ? parsed.characters : {},
        };
    } catch (e) {
        NPC_ASSET_WARNINGS.push(`${NPC_ASSET_PATH} could not be read: ${e.message}`);
        return empty;
    }
}

const NPC_ASSET_CONFIG = _loadNpcAssetConfig();

// _npcSize - [w, h] from a config value, or null when it is not one.
function _npcSize(value) {
    return Array.isArray(value) && value.length === 2 && value.every(n => Number.isFinite(n) && n > 0) ? value : null;
}

// _npcCheckEntry - what in one character's entry will not work.
function _npcCheckEntry(name, entry, warn) {
    for (const key of Object.keys(entry)) {
        if (!NPC_ASSET_KEYS.includes(key)) warn(`${name}: "${key}" is not a key (${NPC_ASSET_KEYS.join(', ')})`);
    }
    if (!NPC_TYPES.includes(entry.type)) {
        warn(`${name}: "type" should be ${NPC_TYPES.join(' or ')}, the folder its art is in`);
    }
    if (entry.size !== undefined && !_npcSize(entry.size)) warn(`${name}: "size" should be [w, h] in px`);
    if (entry.speed !== undefined && !(Number.isFinite(entry.speed) && entry.speed > 0)) {
        warn(`${name}: "speed" should be px a second, more than 0`);
    }
    if (entry.runSpeed !== undefined && !(Number.isFinite(entry.runSpeed) && entry.runSpeed > 0)) {
        warn(`${name}: "runSpeed" should be px a second, more than 0`);
    }
    for (const state of Object.keys(entry.animations || {})) {
        if (!NPC_ANIM_STATES.includes(state)) warn(`${name}: animation "${state}" is never played (${NPC_ANIM_STATES.join(', ')})`);
    }
}

// _npcFileBase - where a character's art starts: assets/characters/neutral/BarGirl.
function _npcFileBase(name, type) {
    return `assets/characters/${type}/${name}`;
}

// NPC_DEFS - every character, keyed in lower case like ENEMY_DEFS:
// { img, type, w, h, spd, runSpd, base }, img the art name and base its file
// base.
const NPC_DEFS = (() => {
    const warn = text => NPC_ASSET_WARNINGS.push(text);
    const defaults = NPC_ASSET_CONFIG.defaults;
    const size = _npcSize(defaults.size) || [50, 90];
    const speed = Number.isFinite(defaults.speed) && defaults.speed > 0 ? defaults.speed : 50;
    const enemies = typeof _enemyConfigEntries === 'function' ? Object.keys(_enemyConfigEntries()) : [];
    const defs = {};
    for (const [name, entry] of Object.entries(NPC_ASSET_CONFIG.characters)) {
        if (!entry || typeof entry !== 'object') {
            warn(`${name}: its entry should be an object`);
            continue;
        }
        _npcCheckEntry(name, entry, warn);
        if (!NPC_TYPES.includes(entry.type)) continue;
        if (enemies.some(enemy => enemy.toLowerCase() === name.toLowerCase())) {
            warn(`${name} is an enemy's art name too; the two would share one set of sprites`);
        }
        const [w, h] = _npcSize(entry.size) || size;
        const spd = Number.isFinite(entry.speed) && entry.speed > 0 ? entry.speed : speed;
        defs[name.toLowerCase()] = {
            img: name, type: entry.type, w, h, spd,
            runSpd: Number.isFinite(entry.runSpeed) && entry.runSpeed > 0 ? entry.runSpeed : spd * NPC_RUN_FACTOR,
            base: _npcFileBase(name, entry.type),
        };
    }
    return defs;
})();

// npcDefId - the NPC_DEFS key a name means, in any case, or null.
function npcDefId(name) {
    const key = String(name ?? '').trim().toLowerCase();
    return Object.hasOwn(NPC_DEFS, key) ? key : null;
}

// npcNames - the characters' art names, of one type or all.
function npcNames(type = null) {
    return Object.values(NPC_DEFS).filter(def => !type || def.type === type).map(def => def.img);
}

// _npcAssetLayers - one character's animations and the defaults' under them,
// as { defaults, entry }, the layers the enemy loader merges.
function _npcAssetLayers(name) {
    const entry = NPC_ASSET_CONFIG.characters[name] || {};
    const defaults = { animations: NPC_ASSET_CONFIG.defaults.animations || {} };
    return { defaults, entry: { animations: entry.animations || {} } };
}

// _npcWarmBases - every file base the config could ask about, for the warm-up.
function _npcWarmBases() {
    const bases = new Set();
    for (const def of Object.values(NPC_DEFS)) {
        const { defaults, entry } = _npcAssetLayers(def.img);
        bases.add(def.base);
        for (const layer of [defaults.animations, entry.animations]) {
            for (const anim of Object.values(layer || {})) {
                for (const suffix of anim?.suffixes || []) bases.add(suffix ? `${def.base}_${suffix}` : def.base);
            }
        }
    }
    return [...bases];
}

function _buildNpcChars() {
    const built = {};
    for (const def of Object.values(NPC_DEFS)) {
        const { defaults, entry } = _npcAssetLayers(def.img);
        built[def.img] = _buildEnemyChar(def.base, defaults, {}, entry);
        built[def.img].npcType = def.type;
    }
    return built;
}

const NPC_CHARS_READY = (async () => {
    for (const text of NPC_ASSET_WARNINGS) console.warn('[npc-assets] %s', text);
    try {
        await _warmEnemyFileBases(_npcWarmBases());
    } catch (e) {
        console.warn('[npc-assets] Parallel warm-up failed, loading one file at a time', e);
    }
    Object.assign(ENEMY_CHARS, _buildNpcChars());
    return ENEMY_CHARS;
})();
