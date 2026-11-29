// js/ui/sandbox.js - SANDBOX TEST, a debug harness driven by a config file
//
// The sandbox is where a feature is tried on its own before it is part of a
// stage: one scene, one player, the debug panels, and a checklist of what the
// feature is supposed to do. What it loads is not written here but in
// config/debug/sandbox.json:
//
//   { "active": "level-mapping",
//     "tests": { "level-mapping": { "level": "assets/levels/theStreets/",
//                                   "scene": "level-theStreets.svg", ... } } }
//
// Each entry under "tests" is one setup, and "active" is the one the title
// menu starts. The panel can restart into any of the others. Adding a test for
// a new feature is a new entry in that file, not a change here.
//
// The file is read again on every start and on RESTART, so a test can be
// adjusted and rerun without reloading the page.

const SANDBOX_CONFIG_PATH = 'config/debug/sandbox.json';

// What a test may leave out. Only "level" and "scene" have no default, since
// without them there is nothing to load.
const SANDBOX_TEST_DEFAULTS = {
    sectionWidth: 800,
    worldHeight:  600,
    spawn:      { minX: 60, maxX: 220 },
    panels:     { debug: true, checklist: true },
    cfg:        {},
    levelMap:   { enabled: true, animate: {} },
    enterables: {},
    enemies:    [],
    checklist:  [],
    design:     null,   // path to a level design file, from the site root
    items:      null,   // path to an item catalog (config/debug/items.json)
    inventory:  [],     // items to start with: names, or { "item", "count" }
};

// The test run when the file cannot supply one, so a typo in the config still
// lands somewhere playable with the reason on screen, rather than on a title
// screen that silently refuses to start.
const SANDBOX_FALLBACK_KEY  = 'level-mapping';
const SANDBOX_FALLBACK_TEST = {
    label: 'Level mapping: The Streets (built-in)',
    level: 'assets/levels/theStreets/',
    scene: 'level-theStreets.svg',
};

let _sandboxRun      = null;   // { key, keys, test, stage, problem } of the test being played
let _sandboxStarting = false;  // a start is waiting on image decode; ignore repeat presses
const _sandboxScenes = new Map();

function _sandboxIsObject(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
}

function _sandboxEsc(value) {
    return String(value).replace(/[&<>"']/g, c =>
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// _readSandboxConfig - the parsed file, or the reason there is none. The same
// synchronous read config/levels.json gets (js/level/sequence.js), with the
// cache told to check back so an edit shows up on the next RESTART.
function _readSandboxConfig() {
    let text = '';
    try {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', SANDBOX_CONFIG_PATH, false);
        xhr.setRequestHeader('Cache-Control', 'no-cache');
        xhr.send();
        // Status 0 with a body is the only "found" there is over file://.
        const ok = (xhr.status >= 200 && xhr.status < 300)
                || (xhr.status === 0 && !!xhr.responseText);
        if (!ok) return { problem: `${SANDBOX_CONFIG_PATH} could not be read (status ${xhr.status})` };
        text = xhr.responseText;
    } catch (e) {
        return { problem: `${SANDBOX_CONFIG_PATH} could not be read` };
    }
    try {
        return { config: JSON.parse(text) };
    } catch (e) {
        return { problem: `${SANDBOX_CONFIG_PATH} is not valid JSON (${e.message})` };
    }
}

// _sandboxWithDefaults - a test with every key filled in. Objects merge one
// level deep, so a test that sets only "spawn": { "minX": 300 } keeps the
// default maxX instead of losing it. A value of the wrong shape is replaced by
// the default rather than passed on to code that would trip over it.
function _sandboxWithDefaults(test) {
    const out = { ...test };
    for (const [key, fallback] of Object.entries(SANDBOX_TEST_DEFAULTS)) {
        const value = test[key];
        if (_sandboxIsObject(fallback)) {
            out[key] = _sandboxIsObject(value) ? { ...fallback, ...value } : { ...fallback };
        } else if (Array.isArray(fallback)) {
            out[key] = Array.isArray(value) ? value : [];
        } else if (fallback === null) {
            // A path, or nothing.
            out[key] = typeof value === 'string' && value.trim() ? value.trim() : null;
        } else {
            out[key] = Number.isFinite(value) && value > 0 ? value : fallback;
        }
    }
    if (!out.level.endsWith('/')) out.level += '/';
    return out;
}

// _sandboxTestProblem - why a test cannot run as written, or null.
function _sandboxTestProblem(config, tests, keys, key) {
    if (!tests) return `${SANDBOX_CONFIG_PATH} has no "tests" object`;
    if (!keys.length) return `${SANDBOX_CONFIG_PATH} lists no tests`;
    if (!_sandboxIsObject(tests[key])) return `${SANDBOX_CONFIG_PATH} has no test named "${key}"`;
    const { level, scene } = tests[key];
    if (typeof level !== 'string' || !level.trim() || typeof scene !== 'string' || !scene.trim()) {
        return `test "${key}" in ${SANDBOX_CONFIG_PATH} needs "level" and "scene"`;
    }
    return null;
}

// _sandboxSceneProblem - why a test's scene file cannot be loaded, or null.
// The text it reads goes straight into the loader's cache, so createSvgScene
// does not fetch the same 300 KB file a second time.
function _sandboxSceneProblem(test) {
    const path = test.level + test.scene;
    if (_svgTextCache.has(path)) return null;
    const text = _readSvgFileSync(path);
    if (text === null) return `scene ${path} could not be read`;
    _svgTextCache.set(path, text);
    return null;
}

// _loadSandboxTest - the test to run and what the panel needs to say about
// it. Any failure (file, JSON, test name, missing level or scene, scene file)
// falls back to the built-in test and keeps the reason for the status line: a
// sandbox that will not start tells nobody anything.
function _loadSandboxTest(requestedKey) {
    const read  = _readSandboxConfig();
    const tests = _sandboxIsObject(read.config?.tests) ? read.config.tests : null;
    const keys  = tests ? Object.keys(tests) : [];
    let key     = requestedKey || read.config?.active || keys[0];
    let problem = read.problem || _sandboxTestProblem(read.config, tests, keys, key);
    let test    = problem ? null : _sandboxWithDefaults(tests[key]);

    if (test) problem = _sandboxSceneProblem(test);
    if (problem) {
        console.warn('[sandbox] %s; running the built-in test instead', problem);
        key  = SANDBOX_FALLBACK_KEY;
        test = _sandboxWithDefaults(SANDBOX_FALLBACK_TEST);
        _sandboxSceneProblem(test);
    }
    test.label = (typeof test.label === 'string' && test.label.trim()) ? test.label.trim() : key;
    return { key, keys: keys.includes(key) ? keys : [key, ...keys], test, problem };
}

// _sandboxScene - the scene a test draws, built the first time it is asked
// for and reused after that. Building parses the whole level SVG, which is
// worth doing once per page rather than on every restart. layers are the
// layers the test's design moves, which the scene is built without, so a
// design that moves other layers gets a scene of its own.
function _sandboxScene(test, layers = []) {
    const path = test.level + test.scene;
    const levelMap = !!test.levelMap.enabled;
    const cacheKey = [path, test.sectionWidth, test.worldHeight, levelMap, JSON.stringify(layers),
                      JSON.stringify(test.enterables || null)].join('|');
    if (!_sandboxScenes.has(cacheKey)) {
        _sandboxScenes.set(cacheKey, createSvgScene({
            path,
            worldWidth:  test.sectionWidth,
            worldHeight: test.worldHeight,
            levelMap,
            levelDir:    test.level,
            layers,
            enterables:  test.enterables || null,
        }));
    }
    return _sandboxScenes.get(cacheKey);
}

// _sandboxDesign - the test's design, read before the scene is built, for what
// has to be ready before play: the layers it moves, which the scene is built
// without, and the enemy variants its pools draw. Read on every start, so an
// edit shows up on the next RESTART. A design that cannot be read asks for
// nothing; what is wrong with it is reported when it starts
// (_sandboxStartDesign).
function _sandboxDesign(test) {
    if (!test.design) return null;
    const loaded = loadLevelDesign(test.design);
    return loaded.design ? prepareLevelDesign(loaded.design).design : null;
}

// _sandboxVariantImages - register the design's enemy variants (enemyVariant)
// and list their frames, to decode with the scene. One that cannot be made is
// left to the design's checks to report.
function _sandboxVariantImages(design) {
    return levelDesignEnemyVariants(design)
        .map(({ enemy, render }) => enemyVariant(enemy, render))
        .filter(Boolean)
        .flatMap(id => enemyCharImages(ENEMY_DEFS[id].img));
}

// Every image a scene draws, animation frames, breakables, moving layers and
// depth-sorted art included, so a start can wait for them to decode and the
// first frame is the level rather than a blank canvas.
function _sandboxSceneImages(scene) {
    return [
        scene.img,
        ...(scene.sections || []).map(section => section.img),
        ...levelSceneAnimations(scene).flatMap(anim => anim.frames),
        ...Object.values(levelSceneBreakableSprites(scene)).flatMap(Object.values),
        ...levelSceneLayerImages(scene),
        ...Object.values(levelSceneItemSprites(scene)),
        ...levelSceneDepthArt(scene).map(piece => piece.sprite),
    ].filter(Boolean);
}

// _sandboxItems - the test's item catalog, made the one in use, or none. Read
// on every start, so an edit shows up on the next RESTART. What is wrong with
// it goes to the console, and its count to the status line.
function _sandboxItems(test) {
    if (!test.items) {
        useItemCatalog(null);
        return [];
    }
    const catalog = useItemCatalog(loadItemCatalog(test.items));
    catalog.warnings.forEach(text => console.warn('[items] %s: %s', test.items, text));
    return catalog.warnings;
}

// _sandboxGiveItems - the test's "inventory" into the player's hands: names,
// or { "item", "count" }. Given after the design's start state, so its
// "inventory": "empty" does not take them away again.
function _sandboxGiveItems(test) {
    if (!player?.inventory) return;
    for (const entry of test.inventory) {
        const item = typeof entry === 'string' ? entry : entry?.item;
        const count = typeof entry === 'string' ? 1 : (Number.isInteger(entry?.count) && entry.count > 0 ? entry.count : 1);
        if (typeof item !== 'string' || !itemDef(item)) {
            console.warn('[sandbox] "inventory" names "%s", which is not in the item catalog', item);
            continue;
        }
        if (player.inventory.add(item, count) < count) console.warn('[sandbox] no room for all of "%s"', item);
    }
}

// Only finite numbers reach the spawn sampler; a stray string there would turn
// its bounds into NaN and the player would never be placed.
function _sandboxSpawnOptions(spawn) {
    const out = {};
    for (const key of ['minX', 'maxX', 'minY', 'maxY']) {
        if (Number.isFinite(spawn[key])) out[key] = spawn[key];
    }
    return out;
}

// ── Panel ─────────────────────────────────────────────────────────────────────
function _sandboxPanelHtml(run) {
    const options = run.keys
        .map(k => `<option value="${_sandboxEsc(k)}"${k === run.key ? ' selected' : ''}>${_sandboxEsc(k)}</option>`)
        .join('');
    const rows = run.test.checklist
        .filter(item => _sandboxIsObject(item) && typeof item.event === 'string')
        .map(item => `<div class="dbg-check" data-event="${_sandboxEsc(item.event)}">`
                   + `${_sandboxEsc(item.label || item.event)}</div>`)
        .join('');
    // Items to tinker with, when the test names a catalog: give one, use one
    // carried, or put one down at the player's feet.
    const items = itemIds()
        .map(id => `<option value="${_sandboxEsc(id)}">${_sandboxEsc(itemName(id))}</option>`)
        .join('');
    const itemBlock = !items ? '' : `
            <div class="dbg-subsection">ITEMS</div>
            <select class="dbg-enemy-select" id="sbx-item-select">${items}</select>
            <div class="sbx-item-buttons">
                <button class="dbg-spawn-btn" id="sbx-item-give">GIVE</button>
                <button class="dbg-spawn-btn" id="sbx-item-use">USE</button>
                <button class="dbg-spawn-btn" id="sbx-item-drop">DROP</button>
            </div>
            <div class="dbg-status" id="sbx-item-status"></div>`;
    // Who passes or fails, by hand: a trigger waiting on a character can be
    // seen to fire before anyone can talk them into it.
    const outcomeBlock = `
            <div class="dbg-subsection">OUTCOMES</div>
            <input class="dbg-enemy-select" id="sbx-outcome-who" list="sbx-outcome-names" placeholder="who (a character, a group, a layer)">
            <datalist id="sbx-outcome-names"></datalist>
            <div class="sbx-item-buttons">
                <button class="dbg-spawn-btn" id="sbx-outcome-pass">PASS</button>
                <button class="dbg-spawn-btn" id="sbx-outcome-fail">FAIL</button>
            </div>
            <div class="dbg-status" id="sbx-outcome-status"></div>`;
    return `
        <div id="sbx-panel">
            <div class="dbg-section">SANDBOX TEST</div>
            <div class="dbg-subsection">${_sandboxEsc(run.test.label)}</div>
            <select class="dbg-enemy-select" id="sbx-test-select">${options}</select>
            <button class="dbg-spawn-btn" id="sbx-restart">&#8635; RESTART</button>
            <div class="dbg-status" id="sbx-status"></div>${itemBlock}${outcomeBlock}
            <div class="dbg-subsection">CHECKLIST</div>
            <div id="sbx-checklist">${rows || '<div class="dbg-status">this test has no checklist</div>'}</div>
        </div>`;
}

// _buildSandboxPanels - the debug panels a test asks for, with the sandbox
// block on top of the left one. buildDebugLeftPanel replaces that panel's
// contents, so the block is added after it, every time.
function _buildSandboxPanels(run) {
    const { panels } = run.test;
    const dbgPanel  = document.getElementById('debug-panel');
    const leftPanel = document.getElementById('debug-left-panel');

    if (panels.debug) {
        buildDebugPanel();
        buildDebugLeftPanel();
    } else {
        leftPanel.innerHTML = '';
    }
    dbgPanel.classList.toggle('hidden', !panels.debug);

    if (panels.checklist) {
        leftPanel.insertAdjacentHTML('afterbegin', _sandboxPanelHtml(run));
        const select  = document.getElementById('sbx-test-select');
        const restart = document.getElementById('sbx-restart');
        // Both give up focus once used. A focused button is pressed again by
        // Space or Enter, and a focused select changes with the arrow keys,
        // which are also how the player jumps and moves.
        select.addEventListener('change', () => select.blur());
        restart.addEventListener('click', () => {
            restart.blur();
            startSandbox(select.value);
        });
        _sandboxWireItems();
        _sandboxWireOutcomes();
        if (!panels.debug) makeDebugPanelResizable(leftPanel, 'left');
    }
    leftPanel.classList.toggle('hidden', !panels.debug && !panels.checklist);
    _sandboxStatus(run.problem || `${run.test.label}: loading`, !!run.problem);
}

// sandboxItemAction - what the ITEMS block's buttons do, by name: "give" one
// of an item, "use" one carried, "drop" one at the player's feet (one carried
// if there is one, else a new one). Returns the sentence it shows. Exposed so
// a check can press the buttons without a mouse.
function sandboxItemAction(action, id) {
    if (!player?.inventory || !itemDef(id)) return 'no player, or no such item';
    const name = itemName(id);
    if (action === 'give') {
        return player.inventory.add(id, 1) ? `Gave: ${name}` : `No room for the ${name}`;
    }
    if (action === 'use') {
        return player.inventory.has(id) ? itemUse(player, id).text : `Not carried: GIVE the ${name} first`;
    }
    if (action === 'drop') {
        if (!levelRuntime) return 'Dropping needs a level map';
        player.inventory.remove(id, 1);
        const x = player.x + player.w * 0.5 + (player.facing || 1) * 34;
        levelRuntime.dropItem(id, x, player.y + player.h);
        levelMapEmit('drop', id);
        return `Dropped: ${name}`;
    }
    return '';
}

// sandboxOutcome - the OUTCOMES block's buttons: who passes or fails now,
// through the level design (a character reported under its group) or, with
// none, the runtime. Returns the sentence it shows. Exposed so a check can
// press the buttons without a mouse.
function sandboxOutcome(kind, who) {
    const name = String(who ?? '').trim();
    if (!name) return 'Name who passes or fails first';
    if (levelDirector) return `Reported ${levelDirector.forceOutcome(kind, name)}`;
    if (levelRuntime) {
        levelRuntime.outcome(kind, name);
        return `Reported ${kind}:${name}`;
    }
    return 'Outcomes need a level map';
}

// _sandboxOutcomeNames - who the triggers of every scene built so far wait
// on, for the OUTCOMES block's list.
function _sandboxOutcomeNames() {
    const names = new Set();
    for (const scene of levelRuntime ? levelRuntime.sceneStates.keys() : []) {
        for (const trigger of scene?.map?.triggers || []) names.add(trigger.who);
    }
    return [...names];
}

function _sandboxWireOutcomes() {
    const input = document.getElementById('sbx-outcome-who');
    if (!input) return;
    const list = document.getElementById('sbx-outcome-names');
    const status = document.getElementById('sbx-outcome-status');
    input.addEventListener('focus', () => {
        list.replaceChildren(..._sandboxOutcomeNames().map(name => Object.assign(document.createElement('option'), { value: name })));
    });
    for (const kind of ['pass', 'fail']) {
        const button = document.getElementById(`sbx-outcome-${kind}`);
        button.addEventListener('click', () => {
            button.blur();
            status.textContent = sandboxOutcome(kind, input.value);
        });
    }
}

function _sandboxWireItems() {
    const select = document.getElementById('sbx-item-select');
    if (!select) return;
    select.addEventListener('change', () => select.blur());
    const status = document.getElementById('sbx-item-status');
    for (const action of ['give', 'use', 'drop']) {
        const button = document.getElementById(`sbx-item-${action}`);
        button.addEventListener('click', () => {
            // Given up at once: a focused button is pressed again by Space.
            button.blur();
            status.textContent = sandboxItemAction(action, select.value);
        });
    }
}

function _sandboxStatus(text, isProblem = false) {
    const el = document.getElementById('sbx-status');
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('problem', isProblem);
}

// sandboxMark - tick the checklist rows waiting on an event, such as
// "break:parking-gate-arm". Features report through the level map's event bus,
// but anything may call this directly.
//
// What a test has ticked is kept across its RESTARTs (and a game over's
// restart), so a row that asks for a RESTART first ("RESTART, then ask out of
// order") stays ticked with the rest. Choosing another test starts afresh.
let _sandboxTicks = { key: null, events: new Set() };

function sandboxMark(event) {
    if (_sandboxRun && _sandboxTicks.key === _sandboxRun.key) _sandboxTicks.events.add(event);
    document.querySelectorAll('#sbx-checklist .dbg-check').forEach(row => {
        if (row.dataset.event === event) row.classList.add('done');
    });
}

// _sandboxClearChecklist - the checklist as this test has ticked it so far:
// clear for a test started anew, its ticks again on a RESTART of it.
function _sandboxClearChecklist() {
    const key = _sandboxRun?.key ?? null;
    if (_sandboxTicks.key !== key) _sandboxTicks = { key, events: new Set() };
    document.querySelectorAll('#sbx-checklist .dbg-check').forEach(row => {
        row.classList.toggle('done', _sandboxTicks.events.has(row.dataset.event));
    });
}

// Features report through the level map's event bus, and the checklist ticks
// off whatever it hears. Rows only exist while a sandbox panel is up, so the
// listener is harmless in every other mode.
LEVEL_MAP_EVENTS.addEventListener('levelmap', e => sandboxMark(e.detail.event));

// _sandboxReportMap - print what the level map found and return the summary
// for the status line. The table is the quickest way to check a layer named in
// Illustrator against where the game placed it; the debug overlay shows the
// same boxes on the level itself.
function _sandboxReportMap(scene) {
    const map = scene.map;
    if (!map) return '';
    console.log('[sandbox] Level map of %s', scene.path);
    const place = (r, key) => (r.world ? +r.world[key].toFixed(1) : '');
    console.table(map.regions.map(r => ({
        id: r.id, kind: r.kind, parent: r.parent || '',
        x: place(r, 'x'), y: place(r, 'y'), w: place(r, 'w'), h: place(r, 'h'),
    })));
    if (map.layers.length) {
        console.log('[sandbox] Layers the design moves, and how far (level SVG units)');
        console.table(map.layers.map(layer => ({
            id: layer.id, paths: layer.paths.join(', '),
            x: `${layer.reach.minX} to ${layer.reach.maxX}`, y: `${layer.reach.minY} to ${layer.reach.maxY}`,
        })));
    }
    if (map.effects?.length) {
        const round = box => `${+box.x.toFixed(1)}, ${+box.y.toFixed(1)}, ${+box.width.toFixed(1)} x ${+box.height.toFixed(1)}`;
        console.log('[sandbox] Effects, and where they can draw (level SVG units)');
        console.table(map.effects.map(effect => ({
            name: effect.name, effect: effect.label,
            args: Object.entries(effect.args).filter(([, v]) => v !== null)
                .map(([k, v]) => `${k}: ${[].concat(v).join(', ')}`).join('; '),
            pivot: effect.pivot ? `${+effect.pivot.x.toFixed(1)}, ${+effect.pivot.y.toFixed(1)}` : '',
            sweep: round(effect.sweep), opacity: effect.baseOpacity,
        })));
    }
    if (map.npcFields?.length) {
        console.log('[sandbox] Character areas (field-npc)');
        console.table(map.npcFields.map(area => ({
            id: area.id, names: area.who.names.join(', '), types: area.who.types.join(', '),
        })));
    }
    map.warnings.forEach(text => console.warn('[level-map] %s', text));
    const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
    return `${plural(map.regions.length, 'region')}, ${plural(map.warnings.length, 'warning')}`;
}

// ── Start / restart ───────────────────────────────────────────────────────────
function _sandboxSpawnEnemies(list) {
    const stageData = getCurrentStageData();
    list.forEach((typeId, i) => {
        const def = ENEMY_DEFS[typeId];
        if (!def) {
            console.warn('[sandbox] Ignoring enemy "%s": not in ENEMY_DEFS', typeId);
            return;
        }
        const feetX = player.x + player.w * 0.5;
        const spawn = sampleStageEntityPosition(stageData, def.w, def.h, {
            minX: feetX + 120 + i * 60,
            maxX: feetX + 280 + i * 60,
        }) || sampleStageEntityPosition(stageData, def.w, def.h);
        enemies.push(spawn ? new Enemy(spawn.x, spawn.y, typeId)
                           : new Enemy(player.x + 280, player.y, typeId));
    });
}

// startSandbox - the SANDBOX TEST menu entry, and RESTART in its panel.
// Async only to wait for the scene images to decode; a second press while that
// wait is running is ignored rather than starting the test twice.
async function startSandbox(requestedKey) {
    if (_sandboxStarting) return;
    _sandboxStarting = true;
    try {
        const run = _loadSandboxTest(requestedKey);
        // Before the panels, whose ITEMS block lists the catalog, and before
        // the design is checked, which reads item names from it.
        run.itemWarnings = _sandboxItems(run.test);

        debugMode = true;
        runMode = 'sandbox';
        // A test plays at the default settings, whatever the player picked.
        startRunSettings(false);
        document.getElementById('title-screen').classList.add('hidden');
        pauseBtn.classList.remove('hidden');
        // Before the panels, so their sliders and toggles show the test's
        // values. A key under its old name (the power charge's) is read under
        // its new one (cfgRenameOld, js/core/config.js).
        Object.assign(CFG, cfgRenameOld({ ...run.test.cfg }, `SANDBOX TEST "${run.key}" cfg`));
        _buildSandboxPanels(run);

        const design = _sandboxDesign(run.test);
        const scene = _sandboxScene(run.test, run.test.levelMap.enabled ? levelDesignLayerMoves(design) : []);
        // A first start decodes the whole level image, which takes a second or
        // so; the loading screen says so rather than leaving a blank canvas.
        // It only comes up if the wait runs long, so a restart from cache (a
        // few ms) does not flash it.
        const loading = document.getElementById('loading-screen');
        const showLoading = setTimeout(() => { loading.style.display = ''; }, 150);
        await Promise.all([..._sandboxSceneImages(scene), ..._sandboxVariantImages(design), ...itemCatalogImages()]
            .map(img => (img.decode ? img.decode().catch(() => {}) : null)));
        clearTimeout(showLoading);
        loading.style.display = 'none';

        // A fallback's reason outranks the map summary; warnings in the map
        // get the same color, since both mean something is not as written.
        const summary = _sandboxReportMap(scene);
        const warned = !!scene.map?.warnings.length || !!run.itemWarnings.length;
        const items = run.test.items
            ? `items: ${run.itemWarnings.length} warning${run.itemWarnings.length === 1 ? '' : 's'}` : '';
        run.status = {
            text: run.problem || [`${run.test.label}: ready`, summary, items].filter(Boolean).join(', '),
            problem: !!run.problem || warned,
        };
        _sandboxStatus(run.status.text, run.status.problem);

        // The stage carries the test's levelMap settings, which is where the
        // level runtime and the animation pass read things like a sign's fps.
        run.stage = { name: `SANDBOX: ${run.test.label}`, scene, levelMap: run.test.levelMap };
        _sandboxRun = run;
        initSandbox();
    } catch (e) {
        console.error('[sandbox] Could not start', e);
        _sandboxStatus(`could not start: ${e.message}`, true);
    } finally {
        _sandboxStarting = false;
    }
}

// _sandboxStartDesign - run the test's level design, if it names one. The
// file is read on every start, so an edit shows up on the next RESTART or the
// next game-over Enter. What is wrong with it goes to the console in full and
// to the status line as a count, after the map's summary. A draft (no
// "version") is converted first, and the console shows it as version 1.
function _sandboxStartDesign(stage, test) {
    const status = _sandboxRun.status || { text: '', problem: false };
    if (!test.design) {
        _sandboxStatus(status.text, status.problem);
        return;
    }
    const loaded = loadLevelDesign(test.design);
    const prepared = loaded.design ? prepareLevelDesign(loaded.design, stage.scene.map) : null;
    const design = prepared?.design || null;
    const warnings = [...loaded.warnings, ...(prepared?.warnings || [])];
    warnings.forEach(text => console.warn('[level-design] %s: %s', test.design, text));
    if (prepared?.migrated) {
        console.info('[level-design] %s read as a draft. As version 1 it is:\n%s',
                     test.design, JSON.stringify(design, null, 2));
    }

    if (design) {
        levelDirector = new LevelDirector(design, levelRuntime, stage, {
            spawn: test.spawn,
            notify: text => {
                console.warn('[level-design] %s', text);
                _sandboxStatus(text, true);
            },
            // The test's items, once the start state's "inventory" rule is done.
            onStart: () => _sandboxGiveItems(test),
        });
    }
    const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
    const summary = !design ? `no design: ${warnings[0]}`
                  : `design${prepared.migrated ? ' (draft, converted)' : ''}: ${plural(warnings.length, 'warning')}`;
    _sandboxStatus([status.text, summary].filter(Boolean).join(', '),
                   status.problem || !!warnings.length);
}

// initSandbox - put the current test back to its starting state. Also what
// Enter calls after a game over, through debugRestart.
function initSandbox() {
    if (!_sandboxRun) return;
    const { stage, test } = _sandboxRun;
    _resetDebugPlayfield(stage, 'SBX');
    if (stage.scene.map) {
        // A door that cannot be gone through says why on the status line, where
        // the person testing it is looking, as well as in the console.
        levelRuntime = new LevelMapRuntime(stage, {
            enterables: test.enterables,
            notify: text => {
                console.warn('[level-map] %s', text);
                _sandboxStatus(text, true);
            },
        });
        breakables = levelRuntime.breakables;
    }
    _sandboxStartDesign(stage, test);
    // RESTART can be clicked while paused, or with an item's message open,
    // and nothing else would clear them.
    pauseOverlay.classList.add('hidden');
    GameUI.close();

    player = new Player(120, 445);
    const spawn = sampleStageEntityPosition(stage, player.w, player.h, _sandboxSpawnOptions(test.spawn));
    if (spawn) {
        player.x = spawn.x;
        player.y = spawn.y;
    }
    _hpHUD(player);
    livesEl.textContent = player.lives;
    // With a design, its start state hands them over (onStart); without one,
    // there is nothing to wait for.
    if (!levelDirector) _sandboxGiveItems(test);

    _sandboxSpawnEnemies(test.enemies);
    debugRestart = initSandbox;
    _sandboxClearChecklist();
}
