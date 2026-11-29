// js/ui/debug.js — Debug mode panel, sandbox arena, and configuration export

const DEBUG_ARENA_STAGE = {
    name: 'DEBUG SANDBOX',
    bgIdx: 0,
};

const DEBUG_LEVEL_STAGE = {
    name: 'DEBUG LEVEL: IT WORKED',
    scene: SVG_SCENES.testItWorked,
};

// ── Panel resizing ────────────────────────────────────────────
// Both debug panels are dragged wider or narrower by their inner edge. The
// chosen width is kept in localStorage, so a panel opened at a comfortable size
// is still that size the next time debug mode is entered.
const DBG_MIN_WIDTH    = 180;
const DBG_MAX_FRACTION = 0.45;   // a panel never eats more of the window than this
// Both panels are built while still hidden, so there is nothing to measure on
// the first pass. This is the width they open at before anyone drags them.
const DBG_DEFAULT_WIDTH = 240;

function _dbgMaxWidth() {
    return Math.max(DBG_MIN_WIDTH, window.innerWidth * DBG_MAX_FRACTION);
}

// Storage is wrapped because it throws outright when the page is opened from
// file:// with site data blocked, which would take the whole panel down with it.
function _dbgStoredWidth(key) {
    try { return Number(localStorage.getItem('sc-dbg-width-' + key)) || 0; }
    catch (e) { return 0; }
}

function _dbgStoreWidth(key, w) {
    try { localStorage.setItem('sc-dbg-width-' + key, String(Math.round(w))); }
    catch (e) { /* storage unavailable - the width just does not persist */ }
}

// makeDebugPanelResizable - attach a drag handle to one panel.
// 'side' is the screen edge the panel is pinned to, so the handle sits on the
// opposite edge and dragging away from that wall widens the panel.
//
// buildDebugPanel() replaces the panel's innerHTML, which throws the handle
// away, so the handle element is parked on the panel object itself and simply
// re-appended rather than rebuilt. That also keeps its listeners bound once.
function makeDebugPanelResizable(panel, side) {
    if (!panel) return;
    const first = !panel._dbgHandle;
    if (first) {
        panel._dbgHandle = document.createElement('div');
        panel._dbgHandle.className = 'dbg-resizer';
        panel._dbgHandle.title     = 'Drag to resize panel';
    }
    const handle = panel._dbgHandle;
    panel.appendChild(handle);

    const apply = w => {
        const clamped = Math.max(DBG_MIN_WIDTH, Math.min(_dbgMaxWidth(), w));
        panel.style.width = clamped + 'px';
        // The handle straddles the panel edge: half of it hangs over the panel,
        // half over the playfield, so it can be grabbed from either direction.
        handle.style[side] = (clamped - 3) + 'px';
        return clamped;
    };

    // A stored width wins. Failing that the panel keeps the width it already
    // has, and if it is still hidden (offsetWidth 0, which is the case on the
    // build that happens just before debug mode is shown) it opens at the
    // default rather than collapsing to DBG_MIN_WIDTH.
    apply(_dbgStoredWidth(side) || panel.offsetWidth || DBG_DEFAULT_WIDTH);

    if (!first) return;

    let startX = 0, startW = 0;
    const onMove = e => apply(side === 'left' ? startW + (e.clientX - startX)
                                             : startW - (e.clientX - startX));
    const onUp = e => {
        handle.removeEventListener('pointermove', onMove);
        handle.removeEventListener('pointerup', onUp);
        handle.removeEventListener('pointercancel', onUp);
        if (handle.hasPointerCapture && handle.hasPointerCapture(e.pointerId))
            handle.releasePointerCapture(e.pointerId);
        document.body.classList.remove('dbg-resizing');
        _dbgStoreWidth(side, panel.offsetWidth);
    };

    handle.addEventListener('pointerdown', e => {
        startX = e.clientX;
        startW = panel.offsetWidth;
        handle.setPointerCapture(e.pointerId);
        handle.addEventListener('pointermove', onMove);
        handle.addEventListener('pointerup', onUp);
        handle.addEventListener('pointercancel', onUp);
        document.body.classList.add('dbg-resizing');
        e.preventDefault();
    });

    // Shrinking the window must not leave a panel covering half the screen.
    window.addEventListener('resize', () => apply(panel.offsetWidth));
}

// ── Right panel (global / meta settings) ─────────────────────────────────────
function buildDebugPanel() {
    const panel = document.getElementById('debug-panel');
    const rows = [
        { section: 'GLOBAL' },
        { key:'scoreMultiplier', label:'Score ×',          min:0,   max:10,  step:0.1  },
        { key:'comboTimeout',    label:'Combo Timeout (s)', min:0.5, max:8,   step:0.1  },
        { section: 'ARENA' },
        { key:'groundMin',       label:'Ground Top (Y)',   min:200, max:480,  step:1    },
        { key:'groundMax',       label:'Ground Bot (Y)',   min:400, max:580,  step:1    },
        { key:'fieldBorderPadding', label:'Field Border Pad', min:0, max:40, step:1    },
        { section: 'ENEMY' },
        { key:'enemyPreDefeatTime',     label:'Collapse Time (s)', min:0.1, max:2, step:0.05 },
        { key:'enemyGetUpDownTime',     label:'Down Time (s)', min:0.2, max:3,  step:0.05 },
        { key:'enemyGetUpHealthFactor', label:'Get-Up HP x', min:0.1, max:1,   step:0.05 },
        { key:'enemyTauntTime',         label:'Taunt Time (s)', min:0, max:3,  step:0.1  },
        { section: 'HIT EFFECTS' },
        { key:'hitFlashAlpha',   label:'Hurt Flash Alpha', min:0,   max:1,    step:0.05 },
        { section: 'POWER ATTACK' },
        { key:'powerAttackFreezeTime',    label:'Freeze Time (s)', min:0, max:3,   step:0.05 },
        { key:'powerAttackKnockBackDist', label:'Knockback (px)',  min:0, max:120, step:2    },
        { key:'powerAttackDamageBonus',   label:'Damage Bonus x',  min:0, max:2,   step:0.05 },
        { section: 'DEFEAT' },
        { key:'defeatFadeDelay',  label:'Defeat Anim (s)', min:0.1,  max:3,  step:0.05 },
        { key:'defeatBlinkTime',  label:'Blink Time (s)',  min:0,    max:3,  step:0.05 },
        { key:'defeatBlinkFPS',   label:'Blink FPS',       min:2,    max:30, step:1    },
        { key:'defeatBlinkAlpha', label:'Blink Alpha',     min:0,    max:1,  step:0.05 },
        { key:'defeatFadeTime',   label:'Fade Time (s)',   min:0.05, max:1,  step:0.05 },
        { section: 'WEATHER' },
        { key:'weatherRainCount',  label:'Rain Drops',    min:0, max:400, step:5    },
        { key:'weatherRainSpeed',  label:'Rain Speed',    min:100, max:1600, step:20 },
        { key:'weatherWind',       label:'Wind',          min:0, max:1.5, step:0.02 },
        { key:'weatherCloudCount', label:'Clouds / Layer', min:0, max:16, step:1   },
        { key:'weatherToneAlpha',  label:'Tone Grade',    min:0, max:0.4, step:0.01 },
        { key:'weatherSkyLift',    label:'Daylight Lift', min:0, max:1,   step:0.05 },
    ];

    let html = '<div id="dbg-title">DEBUG MODE</div>';
    html += `<label class="dbg-toggle"><input type="checkbox" id="dbg-inf-hp"${CFG.infiniteHealth ? ' checked' : ''}> Infinite Health</label>`;
    html += `<label class="dbg-toggle"><input type="checkbox" id="dbg-inf-enemy-hp"${CFG.infiniteEnemyHealth ? ' checked' : ''}> Infinite Enemy Health</label>`;
    html += `<label class="dbg-toggle"><input type="checkbox" id="dbg-show-hb"${CFG.showHitboxes  ? ' checked' : ''}> Show Hitboxes</label>`;
    html += `<label class="dbg-toggle"><input type="checkbox" id="dbg-block-nodmg"${CFG.blockNoDamage ? ' checked' : ''}> Block: No Damage</label>`;
    html += `<label class="dbg-toggle"><input type="checkbox" id="dbg-block-player"${CFG.blockForPlayer ? ' checked' : ''}> Block: Player</label>`;
    html += `<label class="dbg-toggle"><input type="checkbox" id="dbg-block-enemies"${CFG.blockForEnemies ? ' checked' : ''}> Block: Enemies</label>`;
    html += `<label class="dbg-toggle"><input type="checkbox" id="dbg-bg-amb"${CFG.bgAmbience ? ' checked' : ''}> BG Ambience</label>`;
    html += `<label class="dbg-toggle"><input type="checkbox" id="dbg-weather"${CFG.weather ? ' checked' : ''}> Local Weather</label>`;
    for (const r of rows) {
        if (r.section) { html += `<div class="dbg-section">${r.section}</div>`; continue; }
        const v = CFG[r.key];
        html += `<div class="dbg-row">
            <span class="dbg-label">${r.label}</span>
            <input type="range" class="dbg-slider" data-key="${r.key}"
                   min="${r.min}" max="${r.max}" step="${r.step}" value="${v}">
            <input type="number" class="dbg-val" id="dbg-v-${r.key}"
                   min="${r.min}" max="${r.max}" step="${r.step}" value="${v}">
        </div>`;
    }
    html += '<button id="dbg-export">&#x2B07; Export All (configuration.json)</button>';
    html += `<button class="dbg-reset" id="dbg-reset-all">${DBG_RESET_ALL_LABEL}</button>`;
    html += '<div class="dbg-status" id="dbg-reset-status"></div>';
    panel.innerHTML = html;

    panel.querySelectorAll('.dbg-slider').forEach(slider => {
        slider.addEventListener('input', () => {
            const k = slider.dataset.key;
            CFG[k] = Number(slider.value);
            document.getElementById(`dbg-v-${k}`).value = slider.value;
        });
    });
    panel.querySelectorAll('.dbg-val').forEach(numInput => {
        numInput.addEventListener('change', () => {
            const k = numInput.id.replace('dbg-v-', '');
            const slider = panel.querySelector(`.dbg-slider[data-key="${k}"]`);
            const min = slider ? Number(slider.min) : -Infinity;
            const max = slider ? Number(slider.max) : Infinity;
            const clamped = Math.min(max, Math.max(min, Number(numInput.value)));
            numInput.value = clamped;
            CFG[k] = clamped;
            if (slider) slider.value = clamped;
        });
    });
    document.getElementById('dbg-inf-hp').addEventListener('change', e => { CFG.infiniteHealth = e.target.checked; });
    document.getElementById('dbg-inf-enemy-hp').addEventListener('change', e => { CFG.infiniteEnemyHealth = e.target.checked; });
    document.getElementById('dbg-show-hb').addEventListener('change', e => { CFG.showHitboxes   = e.target.checked; });
    document.getElementById('dbg-block-nodmg').addEventListener('change', e => { CFG.blockNoDamage = e.target.checked; });
    document.getElementById('dbg-block-player').addEventListener('change', e => { CFG.blockForPlayer = e.target.checked; });
    document.getElementById('dbg-block-enemies').addEventListener('change', e => { CFG.blockForEnemies = e.target.checked; });
    document.getElementById('dbg-bg-amb').addEventListener('change', e => { CFG.bgAmbience     = e.target.checked; });
    document.getElementById('dbg-weather').addEventListener('change', e => { CFG.weather       = e.target.checked; });
    document.getElementById('dbg-export').addEventListener('click', exportConfig);
    _wireResetButton(document.getElementById('dbg-reset-all'), DBG_RESET_ALL_LABEL, () => {
        _afterReset(resetCfgToDefaults(), 'dbg-reset-status');
    });
    makeDebugPanelResizable(panel, 'right');
}

// ── Reset to defaults ─────────────────────────────────────────────────────────
// Both panels can put values back to the defaults in config/defaults/ (see
// resetCfgToDefaults in js/core/config.js): the right panel everything, each
// Debug Focus mode just its own sliders.
const DBG_RESET_ALL_LABEL = '&#x21BA; Reset All to Defaults';
const DBG_RESET_CONFIRM_MS = 3000;

// _wireResetButton - a reset throws away whatever has been tuned since the
// last export, so it takes two clicks. The first relabels the button to ask;
// a second within DBG_RESET_CONFIRM_MS does it, and waiting puts it back.
function _wireResetButton(btn, label, reset) {
    let timer = null;
    btn.addEventListener('click', () => {
        // A focused button is pressed again by Space or Enter, which also jump
        // and continue in the game.
        btn.blur();
        if (timer === null) {
            btn.textContent = 'Click again to reset';
            btn.classList.add('armed');
            timer = setTimeout(() => {
                timer = null;
                btn.innerHTML = label;
                btn.classList.remove('armed');
            }, DBG_RESET_CONFIRM_MS);
            return;
        }
        clearTimeout(timer);
        timer = null;
        reset();
    });
}

// _afterReset - rebuild both panels so every slider and toggle shows its value
// again (a value can appear in both), then say what happened under the button
// that did it. A default file that could not be read is named, since its keys
// fell back to the files before it and js/core/config.js instead of the file.
function _afterReset({ count, missing }, statusId) {
    buildDebugPanel();
    _renderFocusContent(_currentFocusMode);
    const status = document.getElementById(statusId);
    if (!status) return;
    status.textContent = `${count} values reset to defaults`
        + (missing.length ? `; ${missing.join(', ')} could not be read, so its keys fell back `
                          + 'to the other default files and js/core/config.js' : '');
    status.classList.toggle('problem', missing.length > 0);
}

function exportConfig() {
    const out = Object.assign({}, CFG);
    delete out.infiniteHealth;
    delete out.infiniteEnemyHealth;
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'config/configuration.json';
    a.click();
    URL.revokeObjectURL(a.href);
}

// ── Debug Focus: mode-specific slider definitions ─────────────────────────────
const _DEBUG_FOCUS_ROWS = {
    player: [
        { section: 'CONTROLS' },
        { key:'inputBufferTime',      label:'Input Buffer (s)',   min:0,   max:0.5,  step:0.02 },
        { section: 'PLAYER MOVEMENT' },
        { key:'playerSpeed',          label:'Player Speed',       min:50,  max:600,  step:5    },
        { key:'playerRunSpeed',       label:'Player Run ×',       min:1,   max:3,    step:0.05 },
        { key:'jumpSpeed',            label:'Jump Speed',         min:100, max:1200, step:10   },
        { key:'gravity',              label:'Gravity',            min:100, max:2500, step:10   },
        { key:'playerAirControl',     label:'Air Control',        min:0.1, max:1.5,  step:0.05 },
        { key:'playerAccel',          label:'Accel Time (s)',     min:0,   max:0.5,  step:0.05 },
        { section: 'PLAYER ANIMATION' },
        { key:'playerWalkFPS',        label:'Walk FPS',           min:1,   max:20,   step:1    },
        { key:'playerRunFPS',         label:'Run FPS',            min:1,   max:30,   step:1    },
        { key:'playerIdleFPS',        label:'Idle FPS',           min:1,   max:10,   step:1    },
        { key:'playerTransitionTime', label:'Run Transition (s)', min:0.1, max:1.5,  step:0.05 },
        { key:'playerInvFlashRate',   label:'Inv Flash Rate',     min:1,   max:30,   step:1    },
        { section: 'BLOCK' },
        { key:'blockDamageTaken',     label:'Damage Taken (1-10)',min:1,   max:10,   step:1    },
        { key:'blockEnterTime',       label:'Guard Up (s)',       min:0.02,max:1.0,  step:0.02 },
        { key:'blockResistTime',      label:'Resist Time (s)',    min:0.05,max:1.0,  step:0.05 },
        { key:'blockResistFPS',       label:'Resist FPS',         min:2,   max:30,   step:1    },
        { section: 'ATTACK RANGES (px)' },
        { key:'punchRange',           label:'Punch Range',        min:10,  max:200,  step:1    },
        { key:'kickRange',            label:'Kick Range',         min:10,  max:200,  step:1    },
        { key:'uppercutRange',        label:'Uppercut Range',     min:10,  max:150,  step:1    },
        { key:'runningKickRange',     label:'Running Kick Range', min:20,  max:250,  step:1    },
        { key:'jumpKickRange',        label:'Jump Kick Range',    min:20,  max:200,  step:1    },
        { section: 'ATTACK DAMAGE' },
        { key:'punchDmg',             label:'Punch Damage',       min:1,   max:150,  step:1    },
        { key:'kickDmg',              label:'Kick Damage',        min:1,   max:150,  step:1    },
        { key:'uppercutDmg',          label:'Uppercut Damage',    min:1,   max:200,  step:1    },
        { key:'runningKickDmg',       label:'Running Kick Dmg',   min:1,   max:200,  step:1    },
        { key:'jumpKickDmg',          label:'Jump Kick Damage',   min:1,   max:200,  step:1    },
        { section: 'HIT DETECTION (px)' },
        { key:'collisionBodyOverlap', label:'Body Overlap',       min:0,   max:60,   step:1    },
        { key:'collisionDepthTol',    label:'Depth Tolerance',    min:5,   max:100,  step:1    },
        { section: 'HIT RESPONSE' },
        { key:'playerHurtTime',       label:'Damage Anim (s)',    min:0.1, max:2,    step:0.05 },
        { key:'playerHurtInvTime',    label:'Hurt Inv Time',      min:0,   max:3,    step:0.05 },
        { key:'playerKnockdownTime',  label:'Knockdown Time',     min:0.3, max:5,    step:0.1  },
        { key:'playerCollapseTime',   label:'Collapse Time (s)',  min:0.1, max:2,    step:0.05 },
        { key:'playerGetUpTime',      label:'Get-Up Time (s)',    min:0.1, max:2,    step:0.05 },
        { section: 'PLAYER DEFEAT' },
        { key:'playerDefeatTime',     label:'Defeat Anim (s)',    min:0.1, max:3,    step:0.05 },
        { key:'playerDefeatHoldTime', label:'Defeat Hold (s)',    min:0,   max:5,    step:0.1  },
        { section: 'POWER CHARGE (run-kick)' },
        { key:'powerDelay',           label:'Power Delay (s)',    min:0,   max:6,    step:0.1  },
        { key:'powerRecharge',        label:'Recharge Time (s)',  min:0.2, max:15,   step:0.1  },
        { key:'powerLimitMode',       label:'Limit Mode (0/1/2)', min:0,   max:2,    step:1    },
        { key:'powerLimitCount',      label:'Recharges Allowed',  min:0,   max:50,   step:1    },
        { section: 'STAMINA (the STA meter)' },
        { key:'staminaOn',            label:'Stamina On',         toggle: true },
        { key:'staminaAttack',        label:'Attacks Cost',       toggle: true },
        { key:'staminaAttackCost',    label:'Attack Cost',        min:0,   max:100,  step:1    },
        { key:'staminaRun',           label:'Running Costs',      toggle: true },
        { key:'staminaRunCost',       label:'Run Cost / s',       min:0,   max:100,  step:1    },
        { key:'staminaJump',          label:'Jumps Cost',         toggle: true },
        { key:'staminaJumpCost',      label:'Jump Cost',          min:0,   max:100,  step:1    },
        { key:'staminaRefill',        label:'Refill Time (s)',    min:0.5, max:10,   step:0.1  },
        { key:'staminaEmptyNoAttack', label:'Empty: No Attacks',  toggle: true },
        { key:'staminaEmptyNoRun',    label:'Empty: No Running',  toggle: true },
        { key:'staminaEmptyNoJump',   label:'Empty: No Jumps',    toggle: true },
        { key:'staminaEmptyDamage',   label:'Empty: More Damage', toggle: true },
        { key:'staminaEmptyDamageX',  label:'Damage Times',       min:1,   max:10,   step:0.5  },
        { key:'staminaImprove',       label:'Better Each Level',  toggle: true },
        { section: 'CHARACTER COLLISION' },
        { key:'enemyBlockDepthExpand',label:'Body Depth Band',    min:0,   max:40,   step:1    },
    ],
    enemy: [
        { section: 'ENEMY ANIMATION' },
        { key:'enemyWalkFPS',              label:'Walk FPS',           min:1,   max:20,  step:1    },
        { key:'enemyIdleFPS',              label:'Idle FPS',           min:1,   max:10,  step:1    },
        { key:'enemyAttackDuration',       label:'Attack Hold (s)',    min:0.1, max:4.0, step:0.05 },
        { key:'enemyAttackFrameHold',      label:'Frame Hold (s)',     min:0,   max:2.0, step:0.05 },
        { key:'enemyAttackFPS',            label:'Attack FPS',         min:1,   max:30,  step:1    },
        { key:'enemyHurtFlashFPS',         label:'Hurt Flash FPS',     min:1,   max:60,  step:1    },
        { key:'enemyHurtTime',             label:'Damage Time (s)',    min:0.1, max:2.0, step:0.05 },
        { section: 'ENEMY AI BEHAVIOR' },
        { key:'enemyCloseEnough',          label:'Attack Dist',        min:20,  max:200, step:1    },
        { key:'enemyAtkCheckDist',         label:'Hit Reach',          min:20,  max:200, step:1    },
        { key:'enemyAtkDepthTol',          label:'Hit Depth Tol',      min:5,   max:100, step:1    },
        { key:'enemyAtkCooldown',          label:'Atk Cooldown',       min:0.3, max:5,   step:0.1  },
        { key:'enemyFlankRadius',          label:'Flank Radius',       min:50,  max:400, step:5    },
        { key:'enemyFlankSpeed',           label:'Flank Speed',        min:0.1, max:1.0, step:0.05 },
        { key:'enemyStaticAtkRange',       label:'Static Atk Range',   min:0,   max:200, step:1    },
        { key:'enemyStaticAtkCooldown',    label:'Static Atk CD (s)',  min:0.3, max:5,   step:0.1  },
        { key:'enemySeparationSpeed',      label:'Separation (px/s)',  min:20,  max:600, step:10   },
        { key:'enemyWalkMinSpeed',         label:'Walk Min (px/s)',    min:0,   max:60,  step:1    },
        { section: 'ENEMY ENGAGEMENT' },
        { key:'enemyEngageDelayMin',       label:'Engage Delay Min',   min:0,   max:6,   step:0.1  },
        { key:'enemyEngageDelayMax',       label:'Engage Delay Range', min:0,   max:6,   step:0.1  },
        { key:'enemyReengageMin',          label:'Re-engage Min',      min:0,   max:5,   step:0.1  },
        { key:'enemyReengageRange',        label:'Re-engage Range',    min:0,   max:5,   step:0.1  },
        { key:'enemyGetupReengageMin',     label:'Getup Re-engage',    min:0,   max:4,   step:0.1  },
        { section: 'ENEMY ATTACK IMPACT' },
        { key:'enemyAtkHitDelay',          label:'Hit Delay (ms)',     min:0,   max:800, step:10   },
        { key:'enemyKnockbackDist',        label:'Knockback Dist',     min:0,   max:120, step:1    },
        { key:'enemyLaunchKnockbackDist',  label:'Launch Knockback',   min:0,   max:200, step:1    },
        { section: 'ENEMY MULTIPLIERS' },
        { key:'enemyDmgMultiplier',        label:'Damage ×',          min:0.1, max:5,   step:0.05 },
        { key:'enemySpeedMultiplier',      label:'Speed ×',           min:0.1, max:5,   step:0.05 },
        { key:'enemyHealthMultiplier',     label:'Health × (spawn)',  min:0.1, max:5,   step:0.05 },
        { section: 'ENEMIES LEAVING' },
        { key:'enemyFleeDelay',            label:'Stand Before Run',   min:0,   max:5,   step:0.1  },
        { key:'enemyFleeSpeed',            label:'Run Speed ×',        min:0.5, max:4,   step:0.1  },
        { section: 'ENEMY TIMING' },
        { key:'enemyKnockdownTime',        label:'Knockdown',          min:0.3, max:5,   step:0.1  },
        { key:'enemyGetupTime',            label:'Getup Time',         min:0.1, max:2,   step:0.05 },
        { section: 'DEFEAT SPRITE' },
        { key:'defeatScaleX',              label:'Scale X',            min:0.1, max:4,   step:0.05 },
        { key:'defeatScaleY',              label:'Scale Y',            min:0.1, max:4,   step:0.05 },
        { key:'defeatRotation',            label:'Rotation (deg)',     min:-180,max:180, step:1    },
        { key:'defeatOffsetX',             label:'Offset X',           min:-200,max:200, step:1    },
        { key:'defeatOffsetY',             label:'Offset Y',           min:-200,max:200, step:1    },
        { key:'defeatFadeDelay',           label:'Fade Delay (s)',     min:0,   max:10,  step:0.1  },
    ],
    object: [
        { section: 'BLOCKING COLLISION' },
        { key:'objBlockDepthExpand',  label:'Block Depth Expand', min:0,   max:40,  step:1    },
        { section: 'BREAK COLLISION (player hits object)' },
        { key:'objCollisionRange',    label:'Hit Range',          min:10,  max:200, step:1    },
        { key:'objCollisionOverlap',  label:'Body Overlap',       min:0,   max:60,  step:1    },
        { key:'objCollisionDepthTol', label:'Depth Tol',          min:5,   max:120, step:1    },
        { section: 'OBJECT PROPERTIES' },
        { key:'objBreakDropChance',   label:'Drop Chance',        min:0,   max:1,   step:0.05 },
        { key:'objBreakHits',         label:'Hits To Break',      min:1,   max:8,   step:1    },
        { key:'objHitShakeTime',      label:'Hit Shake (s)',      min:0,   max:1,   step:0.02 },
        { key:'objHitShakeDist',      label:'Hit Shake (px)',     min:0,   max:20,  step:1    },
        { section: 'BREAK EFFECT' },
        { key:'objBreakFxCount',      label:'Splinters',          min:0,   max:60,  step:1    },
        { key:'objBreakFxTime',       label:'Splinter Life (s)',  min:0.1, max:3,   step:0.05 },
        { section: 'PICKUP COLLECTION' },
        { key:'pickupRange',          label:'Pickup Range',       min:10,  max:150, step:1    },
        { key:'pickupDepthTol',       label:'Pickup Depth Tol',   min:10,  max:120, step:1    },
        { section: 'LEVEL MAP (doors, animated art)' },
        { key:'enterDepthTol',        label:'Door Reach (px)',    min:0,   max:60,  step:1    },
        { key:'enterHoldTime',        label:'Push To Enter (s)',  min:0,   max:1.5, step:0.05 },
        { key:'enterFadeTime',        label:'Door Fade (s)',      min:0.05,max:1.5, step:0.05 },
        { key:'textSpeed',            label:'Text Speed (ch/s)',  min:5,   max:200, step:5    },
        { key:'lookRange',            label:'Look Range (px)',    min:0,   max:200, step:1    },
        { key:'talkRange',            label:'Talk Range (px)',    min:0,   max:600, step:10   },
        { key:'levelAnimateFPS',      label:'Animate FPS',        min:1,   max:30,  step:1    },
        { key:'levelRotateCycle',     label:'Swing Cycle (s)',    min:0.4, max:10,  step:0.1  },
        { section: 'FRIENDLY AND NEUTRAL CHARACTERS' },
        { key:'npcIdleFPS',           label:'Idle FPS',           min:1,   max:12,  step:1    },
        { key:'npcRunFPS',            label:'Run FPS',            min:1,   max:24,  step:1    },
        { key:'npcShockTime',         label:'Shocked (s)',        min:0,   max:3,   step:0.1  },
        { key:'npcWalkFPS',           label:'Walk FPS',           min:1,   max:20,  step:1    },
        { key:'npcTalkReach',         label:'Talk Reach (px)',    min:20,  max:240, step:5    },
        { key:'npcTalkDepth',         label:'Talk Depth (px)',    min:8,   max:120, step:2    },
    ],
};

// ── Left panel ─────────────────────────────────────────────────────────────────
let _currentFocusMode = 'player';

function buildDebugLeftPanel() {
    const panel = document.getElementById('debug-left-panel');
    // Sorted so the list is scannable. ENEMY_DEFS is ordered by stage, which is
    // the right order to read that table in and the wrong one to hunt a name in.
    const enemyOptions = Object.keys(ENEMY_DEFS)
        .sort((a, b) => a.localeCompare(b))
        .map(k => `<option value="${k}">${k}</option>`)
        .join('');

    panel.innerHTML = `
        <div id="dbg-title">DEBUG FOCUS</div>
        <select id="dbg-focus-select" class="dbg-focus-dropdown">
            <option value="player">&#9654; Player Mode</option>
            <option value="enemy">&#9654; Enemy Mode</option>
            <option value="object">&#9654; Object Mode</option>
        </select>
        <div id="dbg-focus-content"></div>

        <div class="dbg-section">SANDBOX</div>
        <div class="dbg-subsection">ENEMY</div>
        <select class="dbg-enemy-select" id="dbg-enemy-select">${enemyOptions}</select>
        <button class="dbg-spawn-btn" id="dbg-spawn-enemy">&#9654; SPAWN ENEMY</button>
        <div class="dbg-status" id="dbg-enemy-status">ready</div>

        <div class="dbg-subsection">OBJECT</div>
        <button class="dbg-spawn-btn" id="dbg-spawn-obj">&#9654; SPAWN OBJECT</button>
        <div class="dbg-status" id="dbg-obj-status">ready</div>
    `;

    _renderFocusContent(_currentFocusMode);

    document.getElementById('dbg-focus-select').addEventListener('change', e => {
        _currentFocusMode = e.target.value;
        _renderFocusContent(_currentFocusMode);
    });
    document.getElementById('dbg-spawn-enemy').addEventListener('click', () =>
        spawnDebugEnemy(document.getElementById('dbg-enemy-select').value));
    document.getElementById('dbg-spawn-obj').addEventListener('click', () => {
        spawnDebugObject();
        document.getElementById('dbg-obj-status').textContent = 'object spawned';
    });
    makeDebugPanelResizable(panel, 'left');
}

function _renderFocusContent(mode) {
    const container = document.getElementById('dbg-focus-content');
    if (!container) return;
    const rows = _DEBUG_FOCUS_ROWS[mode] || [];
    let html = '';
    for (const r of rows) {
        if (r.section) { html += `<div class="dbg-section">${r.section}</div>`; continue; }
        // An on/off value is a checkbox, as the right panel's toggles are.
        if (r.toggle) {
            html += `<label class="dbg-toggle"><input type="checkbox" class="dbg-focus-toggle" data-key="${r.key}"${CFG[r.key] ? ' checked' : ''}> ${r.label}</label>`;
            continue;
        }
        const v = CFG[r.key];
        html += `<div class="dbg-row">
            <span class="dbg-label">${r.label}</span>
            <input type="range" class="dbg-slider dbg-focus-slider" data-key="${r.key}"
                   min="${r.min}" max="${r.max}" step="${r.step}" value="${v}">
            <input type="number" class="dbg-val" id="dbg-v-${r.key}"
                   min="${r.min}" max="${r.max}" step="${r.step}" value="${v}">
        </div>`;
    }
    const exportLabels = {
        player: '&#x2B07; Export configuration.json',
        enemy:  '&#x2B07; Export enemies.json',
        object: '&#x2B07; Export objects.json',
    };
    html += `<button class="dbg-focus-export" data-mode="${mode}">${exportLabels[mode]}</button>`;
    const resetLabel = `&#x21BA; Reset ${mode[0].toUpperCase() + mode.slice(1)} to Defaults`;
    html += `<button class="dbg-reset dbg-focus-reset">${resetLabel}</button>`;
    html += '<div class="dbg-status" id="dbg-focus-reset-status"></div>';
    container.innerHTML = html;

    container.querySelectorAll('.dbg-focus-toggle').forEach(box => {
        box.addEventListener('change', () => { CFG[box.dataset.key] = box.checked; });
    });
    container.querySelectorAll('.dbg-focus-slider').forEach(slider => {
        slider.addEventListener('input', () => {
            const k = slider.dataset.key;
            CFG[k] = Number(slider.value);
            const valEl = document.getElementById(`dbg-v-${k}`);
            if (valEl) valEl.value = slider.value;
        });
    });
    container.querySelectorAll('.dbg-val').forEach(numInput => {
        numInput.addEventListener('change', () => {
            const k = numInput.id.replace('dbg-v-', '');
            const slider = container.querySelector(`.dbg-focus-slider[data-key="${k}"]`);
            const min = slider ? Number(slider.min) : -Infinity;
            const max = slider ? Number(slider.max) : Infinity;
            const clamped = Math.min(max, Math.max(min, Number(numInput.value)));
            numInput.value = clamped;
            CFG[k] = clamped;
            if (slider) slider.value = clamped;
        });
    });
    container.querySelector('.dbg-focus-export').addEventListener('click', () => {
        if      (mode === 'player') exportConfig();
        else if (mode === 'enemy')  exportEnemies();
        else if (mode === 'object') exportObjects();
    });
    const keys = rows.filter(r => r.key).map(r => r.key);
    _wireResetButton(container.querySelector('.dbg-focus-reset'), resetLabel, () => {
        _afterReset(resetCfgToDefaults(keys), 'dbg-focus-reset-status');
    });
}

function exportEnemies() {
    const ENEMY_KEYS = [
        'enemyWalkFPS','enemyIdleFPS','enemyAttackDuration','enemyAttackFrameHold',
        'enemyAttackFPS','enemyHurtFlashFPS','enemyHurtTime','enemyCloseEnough','enemyAtkCheckDist',
        'enemyAtkDepthTol','enemyAtkCooldown','enemyFlankRadius','enemyFlankSpeed',
        'enemyStaticAtkRange','enemyStaticAtkCooldown','enemySeparationSpeed','enemyWalkMinSpeed',
        'enemyEngageDelayMin','enemyEngageDelayMax','enemyReengageMin','enemyReengageRange',
        'enemyGetupReengageMin','enemyAtkHitDelay','enemyKnockbackDist',
        'enemyLaunchKnockbackDist','enemyDmgMultiplier','enemySpeedMultiplier',
        'enemyHealthMultiplier','enemyKnockdownTime','enemyGetupTime',
        'defeatScaleX','defeatScaleY','defeatRotation','defeatOffsetX','defeatOffsetY','defeatFadeDelay',
    ];
    const out = {};
    for (const k of ENEMY_KEYS) if (k in CFG) out[k] = CFG[k];
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'config/enemies.json';
    a.click();
    URL.revokeObjectURL(a.href);
}

function exportObjects() {
    const OBJ_KEYS = [
        'objBlockDepthExpand','objCollisionRange','objCollisionOverlap','objCollisionDepthTol',
        'objBreakDropChance','objBreakHits','objHitShakeTime','objHitShakeDist',
        'objBreakFxCount','objBreakFxTime','pickupRange','pickupDepthTol',
        'enterDepthTol','enterHoldTime','enterFadeTime','levelAnimateFPS','levelRotateCycle',
    ];
    const out = {};
    for (const k of OBJ_KEYS) if (k in CFG) out[k] = CFG[k];
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'config/objects.json';
    a.click();
    URL.revokeObjectURL(a.href);
}

// ── Arena / spawn helpers ──────────────────────────────────────────────────────
function _resetDebugPlayfield(stageData, stageLabel) {
    score = 0;
    scoreEl.textContent = '000000';
    currentStageIdx = -1;
    currentStageData = stageData;
    stageEl.textContent = stageLabel;
    cam.x = 0; cam.power = 0;
    enemies    = [];
    effects    = [];
    breakables = [];
    pickups    = [];
    levelMgr   = null;
    levelRuntime = null;
    clearLevelDirector();
    hideOverlay();
    _hideBossHUD();
    _updateComboHUD(0);
    gameState = 'playing';
}

function initDebugArena() {
    _resetDebugPlayfield(DEBUG_ARENA_STAGE, 'DBG');
    player = new Player(180, 450);
    currentStageData = DEBUG_ARENA_STAGE;
    _hpHUD(player);
    livesEl.textContent = player.lives;
    debugRestart = initDebugArena;
    gameState = 'playing';
}

function initDebugLevel() {
    _resetDebugPlayfield(DEBUG_LEVEL_STAGE, 'LVL');
    player = new Player(120, 445);
    const spawn = sampleStageEntityPosition(DEBUG_LEVEL_STAGE, player.w, player.h, {
        minX: 60,
        maxX: 220,
    });
    if (spawn) {
        player.x = spawn.x;
        player.y = spawn.y;
    }
    hideOverlay();
    _hpHUD(player);
    livesEl.textContent = player.lives;
    debugRestart = initDebugLevel;
}

function spawnDebugEnemy(typeId) {
    enemies = []; effects = [];
    const def = ENEMY_DEFS[typeId] || ENEMY_DEFS.crimeguy;
    const stageData = (typeof getCurrentStageData === 'function') ? getCurrentStageData() : null;
    const spawn = stageHasField(stageData)
        ? sampleStageEntityPosition(stageData, def.w, def.h, {
            minX: player.x + player.w * 0.5 + 120,
            maxX: player.x + player.w * 0.5 + 280,
            minY: player.y + player.h - 60,
            maxY: player.y + player.h + 60,
        }) || sampleStageEntityPosition(stageData, def.w, def.h)
        : null;
    if (spawn) enemies.push(new Enemy(spawn.x, spawn.y, typeId));
    else enemies.push(new Enemy(player.x + 280, player.y, typeId));
    _updateDebugStatus();
}

function spawnDebugObject() {
    // A fresh crate replaces the last one, but pieces of the level itself (a
    // gate arm cut from the level SVG) stay where the level put them.
    breakables = breakables.filter(obj => obj instanceof LevelBreakable);
    pickups = [];
    const stageData = (typeof getCurrentStageData === 'function') ? getCurrentStageData() : null;
    const spawn = stageHasField(stageData)
        ? sampleStageObjectPosition(stageData, 48, 56, {
            minX: player.x + player.w * 0.5 + 80,
            maxX: player.x + player.w * 0.5 + 220,
            minY: player.y + player.h - 40,
            maxY: player.y + player.h + 60,
        }) || sampleStageObjectPosition(stageData, 48, 56)
        : null;
    if (spawn) breakables.push(new BreakableObj(spawn.x, spawn.y));
    else breakables.push(new BreakableObj(player.x + 160, 490));
}

function _updateDebugStatus() {
    const el = document.getElementById('dbg-enemy-status');
    if (!el) return;
    if (enemies.length === 0) { el.textContent = 'defeated — spawn next'; return; }
    const e = enemies[0];
    el.textContent = `${e.typeId}  [${e.state}]  ${e.hp}/${e.maxHp} hp`;
}
