// js/ui/controls-menu.js - SETTINGS > CONTROLS: the keys, how the player moves, stamina
//
//   CONTROLS            KEYS                          MOVEMENT
//     KEYS      >         MOVE LEFT    LEFT    A        WALK SPEED    < 220 >
//     MOVEMENT  >         PUNCH        J       Z        ...
//     STAMINA   >         ...                           RESET MOVEMENT
//     RESET CONTROLS      RESET KEYS                    BACK
//     BACK                BACK
//                                                       STAMINA
//                                                         STAMINA     < ON >
//                                                         ATTACK COST < 15 >
//                                                         ...
//                                                         RESET STAMINA
//                                                         BACK
//
// The lists are built here from the tables (INPUT_ACTIONS in js/core/input.js,
// MOVEMENT_SETTINGS and STAMINA_SETTINGS in js/core/config.js) and added to a
// menu (js/ui/menu.js) beside its SETTINGS list, so the game's title and pause
// menus and the render view's pause menu show the same screens without
// writing them out three times.
//
// KEYS: Up and Down pick an action, Left and Right its first or second key,
// Enter (or a click on a key) waits for a key. While it waits every key goes to
// it: Escape stops waiting, Backspace or Delete clears that key (unless it is
// the action's only one), and the fixed keys (FIXED_KEYS) are refused. A key
// another action has moves over, and the note says what that action keeps.
// Keys apply at once, in every mode.
//
// MOVEMENT and STAMINA: steppers over CFG values (MOVEMENT_SETTINGS and
// STAMINA_SETTINGS), laid over CFG when a GAME run starts (startRunSettings),
// as DIFFICULTY is. A toggle steps between ON and OFF. One never set shows,
// and plays at, what config/ gives.

// controlsMenuLists - the CONTROLS lists for one menu, as entries to spread
// into its lists. The list elements are made here and put in opts.container.
//   menu       () => the Menu the lists belong to (called once it exists)
//   prefix     what the element ids start with
//   back       { list, id }: where CONTROLS' BACK goes (the SETTINGS list)
//   listClass, btnClass, valueClass, noteClass   the page's own classes
function controlsMenuLists({ menu, prefix, container, back,
                             listClass = 'title-list', btnClass = 'title-btn',
                             valueClass = 'title-value', noteClass = 'controls-note' }) {
    const id = name => `${prefix}-${name}`;
    const listId = name => `${prefix}-list-${name}`;
    const notes = {};

    const makeList = (name, extraClass = '') => {
        const el = document.createElement('div');
        el.className = `${listClass} hidden controls-list ${extraClass}`.trim();
        el.id = listId(name);
        container.appendChild(el);
        return el;
    };
    const makeBtn = (parent, key, html, extraClass = '') => {
        const btn = document.createElement('button');
        btn.className = `${btnClass} ${extraClass}`.trim();
        btn.id = id(key);
        btn.innerHTML = html;
        parent.appendChild(btn);
        return btn;
    };
    const makeNote = (parent, name, text = '') => {
        const p = document.createElement('p');
        p.className = noteClass;
        p.setAttribute('aria-live', 'polite');
        p.textContent = text;
        parent.appendChild(p);
        notes[name] = p;
        return p;
    };
    const note = (name, text) => { if (notes[name]) notes[name].textContent = text; };

    // ── CONTROLS ─────────────────────────────────────────────────────────────
    const controlsEl = makeList('controls');
    makeBtn(controlsEl, 'controls-keys', 'KEYS &#9654;');
    makeBtn(controlsEl, 'controls-movement', 'MOVEMENT &#9654;');
    makeBtn(controlsEl, 'controls-stamina', 'STAMINA &#9654;');
    makeNote(controlsEl, 'controls');
    makeBtn(controlsEl, 'controls-reset', 'RESET CONTROLS');
    makeBtn(controlsEl, 'controls-back', '&#9664; BACK');

    // ── KEYS ─────────────────────────────────────────────────────────────────
    const keysEl = makeList('keys', 'keys-list');
    const rows = {};
    let slot = 0;          // the key picked on the highlighted action: 0 or 1
    let waiting = null;    // the action waiting for a key, or null
    for (const action of INPUT_ACTIONS) {
        const btn = makeBtn(keysEl, `key-${action.name}`,
            `<span class="key-action">${action.label}</span>`
            + '<span class="key-slot" data-slot="0"></span><span class="key-slot" data-slot="1"></span>', 'key-row');
        btn.dataset.action = action.name;
        // A click on a key picks that key before the row's click waits for one.
        btn.querySelectorAll('.key-slot').forEach(span => span.addEventListener('click', () => {
            slot = +span.dataset.slot;
            renderKeys();
        }));
        rows[action.name] = btn;
    }
    makeNote(keysEl, 'keys');
    makeBtn(keysEl, 'keys-reset', 'RESET KEYS');
    makeBtn(keysEl, 'keys-back', '&#9664; BACK');

    const actionLabel = name => INPUT_ACTIONS.find(a => a.name === name)?.label || name.toUpperCase();
    // A key as a note names it: Q, SPACE, L-SHIFT.
    const sayKey = code => codeLabel(code);

    function renderKeys() {
        const m = menu();
        const current = m.list === 'keys' ? m.items[m.idx] : null;
        for (const action of INPUT_ACTIONS) {
            const btn = rows[action.name];
            const keys = actionKeys(action.name);
            const on = current?.id === btn.id;
            btn.querySelectorAll('.key-slot').forEach(span => {
                const n = +span.dataset.slot;
                span.textContent = keys[n] ? codeLabel(keys[n]) : '-';
                span.classList.toggle('empty', !keys[n]);
                span.classList.toggle('on', on && n === slot);
                span.classList.toggle('waiting', on && n === slot && waiting === action.name);
            });
            btn.classList.toggle('waiting', waiting === action.name);
        }
    }

    function stopWaiting(text = '') {
        waiting = null;
        menu().release();
        note('keys', text);
        renderKeys();
    }

    function waitFor(name) {
        waiting = name;
        menu().grab(e => grabKey(name, e));
        note('keys', `PRESS A KEY FOR ${actionLabel(name)}  (ESC: STOP, DELETE: CLEAR)`);
        renderKeys();
    }

    function grabKey(name, e) {
        if (e.code === 'Escape') { stopWaiting(); return; }
        if (e.code === 'Backspace' || e.code === 'Delete') { stopWaiting(clearKey(name)); return; }
        if (!e.code || e.code === 'Unidentified') return;
        if (FIXED_KEYS.has(e.code)) {
            note('keys', `${sayKey(e.code)} CANNOT BE MAPPED. PRESS ANOTHER KEY, OR ESC`);
            return;
        }
        stopWaiting(mapKey(name, slot, e.code));
    }

    // mapKey - give an action's key in one slot to code, moving code over from
    // whichever action had it. Returns the note to show.
    function mapKey(name, n, code) {
        const keys = Object.fromEntries(Object.entries(controlKeys).map(([k, v]) => [k, [...v]]));
        const mine = keys[name];
        const old = mine[n];
        const what = actionLabel(name);
        let text = `${what}: ${sayKey(code)}`;
        if (old === code || (!old && mine.includes(code))) return `${sayKey(code)} IS ALREADY ${what}'S`;
        if (mine.includes(code)) {
            // This action's other key: the two change places.
            const other = mine.indexOf(code);
            if (old) mine[other] = old;
            else mine.splice(other, 1);
        } else {
            const owner = actionOfKey(code);
            if (owner) {
                const theirs = keys[owner];
                const who = actionLabel(owner);
                if (theirs.length === 1) {
                    if (!old) return `${sayKey(code)} IS ${who}'S ONLY KEY. GIVE ${who} ANOTHER FIRST`;
                    theirs[0] = old;
                    text = `${sayKey(code)} WAS ${who}'S; ${who} TAKES ${sayKey(old)}`;
                } else {
                    theirs.splice(theirs.indexOf(code), 1);
                    text = `${sayKey(code)} WAS ${who}'S; ${who} KEEPS ${sayKey(theirs[0])}`;
                }
            }
        }
        if (n < mine.length) mine[n] = code;
        else mine.push(code);
        setControlKeys(keys);
        return text;
    }

    // clearKey - take an action's picked key off it, unless it is its only one.
    function clearKey(name) {
        const keys = Object.fromEntries(Object.entries(controlKeys).map(([k, v]) => [k, [...v]]));
        const mine = keys[name];
        if (!mine[slot]) return '';
        if (mine.length <= 1) return `${sayKey(mine[0])} IS ${actionLabel(name)}'S ONLY KEY, SO IT STAYS`;
        const gone = mine.splice(slot, 1)[0];
        slot = 0;
        setControlKeys(keys);
        return `${actionLabel(name)} NO LONGER USES ${sayKey(gone)}`;
    }

    const keyItems = INPUT_ACTIONS.map(action => ({
        id: id(`key-${action.name}`),
        start: () => waitFor(action.name),
        change: dir => { slot = dir < 0 ? 0 : 1; renderKeys(); },
        key: e => {
            if (e.code !== 'Backspace' && e.code !== 'Delete') return false;
            if (!e.repeat) note('keys', clearKey(action.name));
            renderKeys();
            return true;
        },
    }));

    // ── MOVEMENT and STAMINA ─────────────────────────────────────────────────
    // A page of steppers over one table of CFG values (js/core/config.js),
    // kept in SETTINGS.controls[store]. MOVEMENT's few are full buttons, its
    // value under its name; STAMINA's fourteen are one compact row each.
    const pages = {};
    function stepperPage(name, table, store, { compact = false, reset }) {
        const el = makeList(name, compact ? 'steppers-list' : '');
        const valueEls = {};
        for (const def of table) {
            const btn = compact
                ? makeBtn(el, `${name}-${def.key}`,
                    `<span class="setting-name">${def.label}</span><span class="setting-value">&#9664; <span class="mv-value"></span> &#9654;</span>`, 'setting-row')
                : makeBtn(el, `${name}-${def.key}`,
                    `${def.label}<span class="${valueClass}">&#9664; <span class="mv-value"></span> &#9654;</span>`);
            valueEls[def.key] = btn.querySelector('.mv-value');
        }
        makeNote(el, name, 'A change applies from the next game.');
        makeBtn(el, `${name}-reset`, reset);
        makeBtn(el, `${name}-back`, '&#9664; BACK');
        const render = () => {
            for (const def of table) valueEls[def.key].textContent = controlLabel(def, controlValue(store, def));
        };
        const step = (def, dir) => {
            const now = controlValue(store, def);
            SETTINGS.controls[store][def.key] = def.toggle ? !now : settingStep(def, now + dir * def.step);
            saveSettings();
            render();
        };
        const backToControls = () => show('controls', id(`controls-${name}`));
        pages[name] = render;
        return {
            el: listId(name),
            back: backToControls,
            onShow: render,
            items: [
                ...table.map(def => ({
                    id: id(`${name}-${def.key}`),
                    start: () => step(def, 1),
                    change: dir => step(def, dir),
                })),
                { id: id(`${name}-reset`), start: () => {
                    SETTINGS.controls[store] = {};
                    saveSettings();
                    render();
                } },
                { id: id(`${name}-back`), start: backToControls },
            ],
        };
    }

    // ── Lists ────────────────────────────────────────────────────────────────
    const show = (name, select) => menu().show(name, select);
    const goBack = () => show(back.list, back.id);
    const movement = stepperPage('movement', MOVEMENT_SETTINGS, 'movement', { reset: 'RESET MOVEMENT' });
    const stamina  = stepperPage('stamina', STAMINA_SETTINGS, 'stamina', { compact: true, reset: 'RESET STAMINA' });
    return {
        controls: {
            el: listId('controls'),
            back: goBack,
            onShow: () => note('controls', ''),
            items: [
                { id: id('controls-keys'),     start: () => show('keys') },
                { id: id('controls-movement'), start: () => show('movement') },
                { id: id('controls-stamina'),  start: () => show('stamina') },
                { id: id('controls-reset'),    start: () => {
                    resetControls();
                    note('controls', 'KEYS, MOVEMENT AND STAMINA ARE BACK TO THE DEFAULTS');
                } },
                { id: id('controls-back'),     start: goBack },
            ],
        },
        keys: {
            el: listId('keys'),
            back: () => show('controls', id('controls-keys')),
            onShow: () => { slot = 0; waiting = null; note('keys', ''); renderKeys(); },
            onSelect: renderKeys,
            items: [
                ...keyItems,
                { id: id('keys-reset'), start: () => { setControlKeys(null); note('keys', 'EVERY ACTION IS BACK TO ITS DEFAULT KEYS'); renderKeys(); } },
                { id: id('keys-back'),  start: () => show('controls', id('controls-keys')) },
            ],
        },
        movement,
        stamina,
    };
}

// controlValue - what a MOVEMENT or STAMINA setting is at: the player's, else
// what config/ gave at boot (CFG_BOOT, game.js), else CFG's.
function controlValue(store, def) {
    const mine = SETTINGS.controls[store]?.[def.key];
    const want = def.toggle ? 'boolean' : 'number';
    if (typeof mine === want) return mine;
    const boot = typeof CFG_BOOT !== 'undefined' && CFG_BOOT ? CFG_BOOT[def.key] : undefined;
    return typeof boot === want ? boot : CFG[def.key];
}

function controlLabel(def, value) {
    if (def.toggle) return value ? 'ON' : 'OFF';
    if (def.key === 'playerAccel' && value === 0) return 'AT ONCE';
    const decimals = (String(def.step).split('.')[1] || '').length;
    return value.toFixed(decimals) + (def.unit || '');
}

// resetControls - RESET CONTROLS: every page of CONTROLS at its defaults.
function resetControls() {
    SETTINGS.controls.movement = {};
    SETTINGS.controls.stamina = {};
    setControlKeys(null);
}
