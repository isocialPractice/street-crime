// js/core/input.js - Keyboard input state, and the actions keys are mapped to
// Keys      — true while a key is held down (use for movement, held actions).
// JustPressed — true only on the FIRST frame a key is pressed (use for one-shot
//               actions like jump/attack so tapping once fires exactly one action).
// Keys are identified by e.code (physical key, layout-independent).
//
// Gameplay reads actions, never key codes: actionHeld('punch'),
// actionPressed('jump'), and keyLabel('interact') for a prompt. Which keys do
// each action is the player's choice (SETTINGS > CONTROLS > KEYS,
// js/ui/controls-menu.js), kept in SETTINGS.controls.keys, and applies at once
// in every mode: it is the player's keyboard, not the game's tuning.

const Keys = {};
const JustPressed = {};

// ── Actions ──────────────────────────────────────────────────────────────────
// Every action and its default keys, in the order the KEYS screen lists them.
// An action has one or two keys, and a key belongs to one action at most.
const INPUT_ACTIONS = [
    { name: 'left',     label: 'MOVE LEFT',  keys: ['ArrowLeft', 'KeyA']        },
    { name: 'right',    label: 'MOVE RIGHT', keys: ['ArrowRight', 'KeyD']       },
    { name: 'up',       label: 'MOVE UP',    keys: ['ArrowUp', 'KeyW']          },
    { name: 'down',     label: 'MOVE DOWN',  keys: ['ArrowDown', 'KeyS']        },
    { name: 'punch',    label: 'PUNCH',      keys: ['KeyJ', 'KeyZ']             },
    { name: 'kick',     label: 'KICK',       keys: ['KeyK', 'KeyX']             },
    { name: 'jump',     label: 'JUMP',       keys: ['Space']                    },
    { name: 'run',      label: 'RUN',        keys: ['ShiftLeft', 'ShiftRight']  },
    { name: 'block',    label: 'BLOCK',      keys: ['KeyC']                     },
    { name: 'interact', label: 'INTERACT',   keys: ['KeyE']                     },
    { name: 'items',    label: 'ITEMS',      keys: ['KeyI', 'Tab']              },
    { name: 'pause',    label: 'PAUSE',      keys: ['KeyP']                     },
];
const INPUT_ACTION_SLOTS = 2;

// Keys no action can take: Escape pauses and backs out of every menu and
// window, Enter confirms, Backspace and Delete clear a key on the KEYS screen,
// and the system keys never reach the page reliably. Ctrl+I (the command line)
// and the arrow keys in menus are fixed too, but the keys themselves can be
// mapped: I alone, or an arrow during play, does what it is mapped to.
const FIXED_KEYS = new Set(['Escape', 'Enter', 'NumpadEnter', 'Backspace', 'Delete',
                            'MetaLeft', 'MetaRight', 'OSLeft', 'OSRight', 'ContextMenu']);

const INPUT_ACTION_NAMES = INPUT_ACTIONS.map(a => a.name);

// inputDefaultKeys - every action's default keys, as { name: [codes] }.
function inputDefaultKeys() {
    return Object.fromEntries(INPUT_ACTIONS.map(a => [a.name, [...a.keys]]));
}

// checkControlKeys - saved key mapping as one to play by, or null for the
// defaults. An action whose entry is missing or not one or two key codes is at
// its defaults; a mapping that would then give one key to two actions is
// dropped whole, since no single action can be blamed for it.
function checkControlKeys(saved) {
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return null;
    const keys = inputDefaultKeys();
    let changed = false;
    for (const name of INPUT_ACTION_NAMES) {
        const list = saved[name];
        if (!Array.isArray(list) || !list.length || list.length > INPUT_ACTION_SLOTS) continue;
        if (!list.every(code => typeof code === 'string' && /^[A-Za-z][A-Za-z0-9]*$/.test(code) && !FIXED_KEYS.has(code))) continue;
        if (new Set(list).size !== list.length) continue;
        keys[name] = [...list];
        changed = true;
    }
    const seen = new Set();
    for (const list of Object.values(keys)) {
        for (const code of list) {
            if (seen.has(code)) {
                console.warn('[controls] the saved keys give %s to two actions, so every action is at its default keys', code);
                return null;
            }
            seen.add(code);
        }
    }
    return changed ? keys : null;
}

// The mapping in use: the player's, else the defaults.
let controlKeys = inputDefaultKeys();

function _inputLoadKeys() {
    const checked = typeof SETTINGS !== 'undefined' ? checkControlKeys(SETTINGS.controls?.keys) : null;
    if (typeof SETTINGS !== 'undefined' && SETTINGS.controls) SETTINGS.controls.keys = checked;
    controlKeys = checked || inputDefaultKeys();
}
_inputLoadKeys();

// setControlKeys - play by a new mapping from now on, and keep it. null puts
// the defaults back.
function setControlKeys(keys) {
    const checked = checkControlKeys(keys);
    controlKeys = checked || inputDefaultKeys();
    if (typeof SETTINGS !== 'undefined' && SETTINGS.controls) {
        SETTINGS.controls.keys = checked;
        saveSettings();
    }
    releaseAllKeys();
    showControlsHint();
}

function actionKeys(name) {
    return controlKeys[name] || [];
}

// actionOfKey - the action a key is mapped to, or null.
function actionOfKey(code) {
    for (const name of INPUT_ACTION_NAMES) if (controlKeys[name].includes(code)) return name;
    return null;
}

function isActionKey(name, code) {
    return actionKeys(name).includes(code);
}

// actionHeld - any of the action's keys is down.
function actionHeld(name) {
    return actionKeys(name).some(code => Keys[code]);
}

// actionPressed - one of the action's keys went down this frame.
function actionPressed(name) {
    return actionKeys(name).some(code => JustPressed[code]);
}

// windowKey - what a key does in a window over the game (the message window,
// the item screen, the command line's answer): 'confirm' (Enter, and the
// interact, punch and jump keys), 'back' (Escape, Backspace, and the kick
// keys), a direction (the arrows, and the movement keys), or null.
function windowKey(code) {
    if (code === 'Enter' || code === 'NumpadEnter') return 'confirm';
    if (code === 'Escape' || code === 'Backspace') return 'back';
    const fixed = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[code];
    if (fixed) return fixed;
    const action = actionOfKey(code);
    if (action === 'interact' || action === 'punch' || action === 'jump') return 'confirm';
    if (action === 'kick') return 'back';
    if (action === 'left' || action === 'right' || action === 'up' || action === 'down') return action;
    return null;
}

// ── Key labels ───────────────────────────────────────────────────────────────
const _KEY_LABELS = {
    Space: 'SPACE', Tab: 'TAB', CapsLock: 'CAPS',
    ShiftLeft: 'L-SHIFT', ShiftRight: 'R-SHIFT', ControlLeft: 'L-CTRL', ControlRight: 'R-CTRL',
    AltLeft: 'L-ALT', AltRight: 'R-ALT',
    ArrowLeft: 'LEFT', ArrowRight: 'RIGHT', ArrowUp: 'UP', ArrowDown: 'DOWN',
    Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']',
    Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`', IntlBackslash: '\\',
    Insert: 'INS', Home: 'HOME', End: 'END', PageUp: 'PG UP', PageDown: 'PG DN',
    NumpadAdd: 'NUM +', NumpadSubtract: 'NUM -', NumpadMultiply: 'NUM *', NumpadDivide: 'NUM /',
    NumpadDecimal: 'NUM .',
    Escape: 'ESC', Enter: 'ENTER', NumpadEnter: 'ENTER', Backspace: 'BACKSPACE', Delete: 'DELETE',
};
// Shorter, for prompts and the controls panel: a modifier without its side,
// the arrows as arrows.
const _KEY_SHORT = {
    ShiftLeft: 'SHIFT', ShiftRight: 'SHIFT', ControlLeft: 'CTRL', ControlRight: 'CTRL',
    AltLeft: 'ALT', AltRight: 'ALT',
    ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓',
};

// codeLabel - a key code as the player reads it: 'J', 'SPACE', 'L-SHIFT', or
// with short, 'SHIFT' and '←'.
function codeLabel(code, short = false) {
    if (!code) return '';
    if (short && _KEY_SHORT[code]) return _KEY_SHORT[code];
    if (_KEY_LABELS[code]) return _KEY_LABELS[code];
    let m = /^Key([A-Z])$/.exec(code);
    if (m) return m[1];
    m = /^Digit(\d)$/.exec(code);
    if (m) return m[1];
    m = /^Numpad(\d)$/.exec(code);
    if (m) return 'NUM ' + m[1];
    return code.toUpperCase();
}

// keyLabel - an action's first key, for a prompt: keyLabel('interact') is 'E'.
function keyLabel(name) {
    return codeLabel(actionKeys(name)[0], true);
}

// keysLabel - all of an action's keys: 'J/Z'. Two keys that read the same
// (both Shifts) read once.
function keysLabel(name, sep = '/') {
    return [...new Set(actionKeys(name).map(code => codeLabel(code, true)))].join(sep);
}

// moveLabel - the four directions, key by key, up, left, down, right:
// '↑←↓→ / WASD'.
function moveLabel() {
    const dirs = ['up', 'left', 'down', 'right'];
    const slots = [];
    for (let slot = 0; slot < INPUT_ACTION_SLOTS; slot++) {
        const labels = dirs.map(name => codeLabel(actionKeys(name)[slot], true));
        if (labels.every(l => !l)) continue;
        slots.push(labels.every(l => l.length === 1) ? labels.join('') : labels.map(l => l || '-').join(' '));
    }
    return slots.join(' / ');
}

// controlsHintText - the controls panel under the game frame, from the keys
// in use.
function controlsHintText() {
    const run = keysLabel('run'), kick = keysLabel('kick');
    return [
        `Move: ${moveLabel()}`,
        `Run: ${run} + direction`,
        `Punch: ${keysLabel('punch')}`,
        `Kick: ${kick}`,
        `Jump: ${keysLabel('jump')}`,
        `Block: hold ${keysLabel('block')}`,
        `Run-Kick: ${run} + dir + ${kick} (uses PWR)`,
        `Enter door / Talk: ${keysLabel('interact')}`,
        `Items: ${keysLabel('items', ' / ')}`,
        `Pause: ${keysLabel('pause')} / ESC`,
        'Command: CTRL+I',
    ].join('  |  ');
}

// showControlsHint - write the keys in use wherever the page names one: the
// controls panel, and each element marked data-key="<action>" (the pause
// menu's "P: RESUME").
function showControlsHint() {
    if (typeof document === 'undefined') return;
    const el = document.getElementById('controls-hint');
    if (el) el.textContent = controlsHintText();
    document.querySelectorAll('[data-key]').forEach(span => { span.textContent = keyLabel(span.dataset.key); });
}

// ── Key events ───────────────────────────────────────────────────────────────
const _inputGameState = () => (typeof gameState !== 'undefined' ? gameState : null);

window.addEventListener('keydown', e => {
    // The KEYS screen is waiting for a key to map (js/ui/controls-menu.js):
    // the menu takes this one, whatever it is, and nothing else sees it.
    if (typeof Menu !== 'undefined' && Menu.grabbing) return;
    // An overlay over the game (js/ui/overlay.js) takes every key while it is
    // open: none reaches the player, and P and Esc do not pause.
    if (typeof GameUI !== 'undefined' && GameUI.isOpen()) {
        if (GameUI.key(e)) e.preventDefault();
        return;
    }
    // Ctrl+I opens the command line (js/ui/parser.js), and the items keys (I
    // or Tab) the item screen (js/ui/inventory-screen.js), while playing. Not
    // while typing into a debug panel's field; Tab never moves focus during
    // play, and Ctrl+I's own browser action (Firefox's Page Info) is prevented.
    const typing = e.target instanceof HTMLElement && e.target.matches('input, textarea, select, [contenteditable]');
    const state = _inputGameState();
    // A key typed into a debug panel's field (OUTCOMES' who, a slider's
    // number) is the field's: it neither moves the player nor pauses.
    if (typing && e.target.matches('input[type="text"], input:not([type]), textarea, [contenteditable]')) return;
    if (!typing && state === 'playing' && typeof CommandLine !== 'undefined'
        && e.code === 'KeyI' && e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (!e.repeat) CommandLine.open();
        return;
    }
    if (!typing && state === 'playing' && typeof ItemScreen !== 'undefined'
        && isActionKey('items', e.code) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (!e.repeat) ItemScreen.open();
        return;
    }
    // !Keys[e.code] guard prevents JustPressed from being re-set every frame
    // while the key is held — the OS fires repeated keydown events during a hold.
    if (!Keys[e.code]) JustPressed[e.code] = true;
    Keys[e.code] = true;
    // Prevent browser scrolling on arrow keys and Space, and whatever else a
    // mapped key does in the browser (Tab moving focus, ' opening find), during
    // gameplay.
    if (!typing && state === 'playing' && (actionOfKey(e.code) || ['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)))
        e.preventDefault();
    // Escape skips a cut-scene that can be skipped, rather than pausing it.
    if (e.code === 'Escape' && state === 'playing' && !e.repeat
        && typeof levelRuntime !== 'undefined' && levelRuntime?.skipCutscene?.()) {
        e.preventDefault();
        return;
    }
    if ((isActionKey('pause', e.code) || e.code === 'Escape') &&
        (state === 'playing' || state === 'paused'))
        togglePause(e.code);
});

window.addEventListener('keyup', e => { Keys[e.code] = false; });

// releaseAllKeys - let go of every key. A key held when the window loses focus
// (the Copilot key opening its app, Alt+Tab, a click into another window) has
// its keyup delivered to the other window, so without this it stays down for
// good and the player walks on with nothing pressed.
function releaseAllKeys() {
    for (const k in Keys) Keys[k] = false;
    clearJustPressed();
}

// Losing focus mid-run also pauses, so nothing hits the player while they are
// in another window; they come back to the pause menu, at RESUME.
window.addEventListener('blur', () => {
    releaseAllKeys();
    if (_inputGameState() === 'playing') togglePause();
});

// clearJustPressed is called at the END of each game loop iteration so that
// each "just pressed" signal lasts for exactly one frame, then disappears.
function clearJustPressed() { for (const k in JustPressed) delete JustPressed[k]; }
