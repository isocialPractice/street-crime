// js/core/config.js — Game constants, tunable configuration, and character scale helpers

const GROUND_MIN = 390;   // top of walkable zone (world Y)
const GROUND_MAX = 510;   // bottom of walkable zone

// CFG holds every tunable game value. Debug mode exposes these via sliders and
// exports them to configuration.json. Read CFG in game logic — never hardcode these.
const CFG = {
    // ── Attack ranges (pixels) ──────────────────────────────────────────────
    punchRange:              54,
    kickRange:               66,
    uppercutRange:           46,
    runningKickRange:        86,
    jumpKickRange:           72,
    // ── Attack damage ───────────────────────────────────────────────────────
    punchDmg:                22,
    kickDmg:                 27,
    uppercutDmg:             40,
    runningKickDmg:          35,
    jumpKickDmg:             30,
    // ── Movement ────────────────────────────────────────────────────────────
    playerSpeed:            220,
    playerRunSpeed:         1.3,   // run speed as a multiple of playerSpeed (left and right only; a jump taken from a run keeps it)
    jumpSpeed:              500,
    gravity:                900,
    playerAirControl:      0.75,   // air strafe speed multiplier (fraction of playerSpeed)
    playerAccel:              0,   // seconds from standing to full speed; 0 is at once (slowing down is always at once)
    // ── Animation speeds (frames per second) ────────────────────────────────
    playerWalkFPS:            5,
    playerRunFPS:            12,   // run cycle speed (run0-7); faster than walk so the stride reads as a sprint
    playerIdleFPS:            2,
    playerTransitionTime:  0.35,   // seconds for the whole walk<>run transition (3 frames, ~0.117s each)
    playerInvFlashRate:      12,   // invincibility blink rate (flashes per second)
    enemyWalkFPS:             7,
    enemyIdleFPS:             1,   // enemy idle animation FPS (used when multi-frame idles exist)
    // ── Player hit detection ─────────────────────────────────────────────────
    collisionBodyOverlap:     6,
    collisionDepthTol:       28,
    // ── Character body blocking (player vs enemy) ───────────────────────────
    enemyBlockDepthExpand:    6,   // depth tolerance band for player↔enemy body collision
    // ── Object blocking (body collision stops movement) ──────────────────────
    objBlockDepthExpand:      8,   // expand feet-based blocking zone by this many px on each side
    // ── Object collision (player breaking crates) ────────────────────────────
    objCollisionRange:       72,
    objCollisionOverlap:     15,
    objCollisionDepthTol:    55,
    objBreakDropChance:    0.65,   // probability a smashed crate drops a health pickup
    // A crate absorbs objBreakHits blows before it gives way. The first blow
    // swaps it to the cracked sprite, the last one bursts it. 1 restores the
    // old one-shot behaviour.
    objBreakHits:             3,
    objHitShakeTime:       0.18,   // how long a surviving crate rocks after a blow
    objHitShakeDist:          4,   // peak sideways jolt of that rock, in px
    objBreakFxCount:         16,   // splinters thrown by the break effect
    objBreakFxTime:        0.65,   // seconds those splinters stay on screen
    // ── Pickup collection ────────────────────────────────────────────────────
    pickupRange:             55,
    pickupDepthTol:          60,
    // ── Controls (input feel) ────────────────────────────────────────────────
    // inputBufferTime = seconds an attack/jump press is remembered while the
    // player is busy or on cooldown, so rapid combo inputs are never dropped.
    inputBufferTime:       0.18,
    // ── Block ────────────────────────────────────────────────────────────────
    // Who can put a guard up. Held rather than tapped: the guard stays up for
    // as long as the key is down, and nothing can be thrown from behind it.
    blockForPlayer:        true,
    blockForEnemies:       true,
    // What a guarded blow still costs. With blockNoDamage on it costs nothing.
    // With it off, blockDamageTaken is how much of the blow still lands, on a
    // 1 to 10 scale against the attack's own damage: 10 is the whole hit, 1 is
    // a tenth of it. The toggle wins, so the scale only matters once it is off.
    blockNoDamage:         true,
    blockDamageTaken:         3,
    // Seconds the guard takes to come up, over which the block frames play once
    // before settling on the last of them.
    blockEnterTime:        0.14,
    // How long a guard shudders after turning a blow aside, and how fast it
    // alternates between the pose it settled on and the resist pose while it
    // does. With nothing coming in it simply holds.
    blockResistTime:       0.22,
    blockResistFPS:          14,
    // ── Enemy AI ────────────────────────────────────────────────────────────
    enemyCloseEnough:        72,
    enemyAtkCheckDist:       95,
    enemyAtkDepthTol:        35,
    enemyAtkCooldown:       2.2,
    // ── Enemy static attack (attack from flank/wait position) ────────────────
    // A flanking enemy that has not committed to a rush still attacks when the
    // player walks within enemyStaticAtkRange px of it.
    enemyStaticAtkRange:     80,
    enemyStaticAtkCooldown: 1.6,
    // ── Enemy attack ────────────────────────────────────────────────────────
    enemyAtkHitDelay:       270,
    enemyKnockbackDist:      18,
    enemyLaunchKnockbackDist:70,
    // ── Hit response timings ─────────────────────────────────────────────────
    playerHurtTime:        0.35,   // length of the damage reaction (Player_Damage_0-3)
    playerHurtInvTime:     0.55,
    playerKnockdownTime:    1.5,
    // Shape of a knockdown. The collapse frames play down over
    // playerCollapseTime, the flat pose is held, then the same frames run
    // backward over playerGetUpTime as the player pushes up. Both are scaled
    // down to fit when together they exceed playerKnockdownTime.
    playerCollapseTime:    0.40,
    playerGetUpTime:       0.45,
    // Defeat outro. The collapse plays over playerDefeatTime, the defeat pose
    // is held for playerDefeatHoldTime, and only then is the life spent and the
    // player respawned or the game ended.
    playerDefeatTime:      0.70,
    playerDefeatHoldTime:  1.20,
    enemyKnockdownTime:     1.5,
    enemyGetupTime:        0.55,
    // How long a multi-frame preDefeat collapse takes to play once an enemy is
    // on the ground. Past this the sequence holds its final downed pose for the
    // rest of the knockdown.
    enemyPreDefeatTime:    0.40,
    // Get-ups: a lethal blow only finishes an enemy once its getUps count runs
    // out. Each revive restores this fraction of max HP and stays down for
    // enemyGetUpDownTime, then the enemy taunts for enemyTauntTime if its
    // character maps a taunt animation.
    enemyGetUpHealthFactor: 1.0,
    enemyGetUpDownTime:    0.85,
    enemyTauntTime:        0.80,
    // Power attack reactions on the player. An enemy opts in through the
    // powerAttackEffect property in config/enemy-assets.json, and one that is
    // actually swinging a power attack gets playerFreeze without declaring
    // anything. A value beside powerAttackEffect named after a mode overrides
    // that mode's default here for the enemy that declares it.
    powerAttackFreezeTime:    1.0,   // input disabled and blinking (s)
    powerAttackKnockBackDist:  36,   // px the player is pushed back
    powerAttackDamageBonus:  0.25,   // extra damage as a fraction of the hit
    // ── Defeat sprite display ─────────────────────────────────────────────────
    defeatScaleX:           1.0,
    defeatScaleY:           1.0,
    defeatRotation:           0,
    defeatOffsetX:            0,
    defeatOffsetY:            0,
    // Defeat outro, in three phases. The defeat animation plays over
    // defeatFadeDelay; its final frame is then held on screen and blinked for
    // defeatBlinkTime; finally the body fades out over defeatFadeTime. The
    // three added together are how long a corpse lasts, which is also what a
    // wave waits on before it counts as cleared, so they are retuned together.
    defeatFadeDelay:        0.6,
    defeatBlinkTime:        1.0,
    defeatBlinkFPS:          12,
    defeatBlinkAlpha:      0.15,
    defeatFadeTime:        0.20,
    // ── Hit effects ───────────────────────────────────────────────────────────
    hitFlashAlpha:         0.45,
    // ── Combo ─────────────────────────────────────────────────────────────────
    comboTimeout:           2.5,
    // ── Power charge (the running kick's gauge, PWR on the HUD) ──────────────
    // A running kick empties it; it is not the enemies' power attacks below.
    // powerDelay      = seconds after a run-kick before the bar starts refilling
    // powerRecharge   = seconds it takes to refill from empty to full
    // powerLimitMode  = 0:none (unlimited)  1:per-level  2:per-game
    // powerLimitCount = max number of recharges allowed when mode != 0
    powerDelay:              1.0,
    powerRecharge:           3.0,
    powerLimitMode:            0,
    powerLimitCount:           5,
    // ── Stamina (the player's meter, STA on the HUD, 0 to 100) ───────────────
    // Attacking, running and jumping spend it; it refills to 100 in a straight
    // line, reaching it staminaRefill seconds after the last spend. Reaching 0
    // exhausts the player until it is full again: the actions turned on below
    // cannot start, and damage taken is multiplied by staminaEmptyDamageX. With
    // staminaOn off none of it applies. SETTINGS > CONTROLS > STAMINA sets these
    // for a player's GAME runs (STAMINA_SETTINGS below).
    staminaOn:             true,
    staminaAttack:         true,   // each attack the player starts costs staminaAttackCost
    staminaAttackCost:       15,
    staminaRun:            true,   // running costs staminaRunCost a second
    staminaRunCost:          20,
    staminaJump:           true,   // a take-off costs staminaJumpCost
    staminaJumpCost:         25,
    staminaRefill:            2,   // seconds from the last spend to full again
    staminaEmptyNoAttack:  true,
    staminaEmptyNoRun:     true,   // a run is a walk
    staminaEmptyNoJump:    true,
    staminaEmptyDamage:    true,
    staminaEmptyDamageX:      3,
    staminaImprove:        true,   // each level-up makes the costs smaller (staminaImprove, js/entities/player.js)
    // ── Enemy global multipliers ─────────────────────────────────────────────
    enemyDmgMultiplier:      1.0,
    enemySpeedMultiplier:    1.0,
    enemyHealthMultiplier:   1.0,
    // ── Enemies leaving (level design "then": "flee") ────────────────────────
    enemyFleeDelay:          1.2,   // seconds a fleeing enemy stands once out, before it runs
    enemyFleeSpeed:          1.6,   // its running speed, as a multiple of its walk
    // ── Enemy engagement timing ──────────────────────────────────────────────
    enemyEngageDelayMin:     1.5,
    enemyEngageDelayMax:     2.0,
    enemyReengageMin:        1.3,
    enemyReengageRange:      1.4,
    enemyGetupReengageMin:   0.8,
    // ── Enemy AI movement ────────────────────────────────────────────────────
    enemyFlankRadius:       160,   // orbit radius when flanking player (px)
    enemyFlankSpeed:       0.32,   // fraction of enemy speed used during flanking
    enemySeparationSpeed:   150,   // max px/s an enemy is nudged apart from others
    // Speed below which an enemy counts as standing rather than walking, so it
    // shows its idle pose instead of turning a walk cycle over a creep nobody
    // can see. _approach() ramps down as it closes on a target, so this is the
    // last couple of pixels of an approach. See Enemy._walkOrIdle.
    enemyWalkMinSpeed:       10,   // px/s
    // ── Enemy animation ──────────────────────────────────────────────────────
    enemyAttackDuration:     0.95,
    enemyAttackFrameHold:    0.50,
    enemyAttackFPS:            2,
    enemyHurtFlashFPS:        20,
    // How long the damage run plays for, and with it how long a blow staggers
    // an enemy. Blows landing inside the window extend it rather than restart
    // it, so a combo plays one reaction through instead of replaying its first
    // frame; see Enemy._beginHurt.
    enemyHurtTime:           0.55,
    // ── Score ────────────────────────────────────────────────────────────────
    scoreMultiplier:         1.0,
    // ── Background ambience ──────────────────────────────────────────────────
    // Toggles the animated detail layer drawn over the static stage backgrounds
    // (neon flicker, water shimmer, warning lights, flames and embers).
    bgAmbience:            true,
    // ── Local weather ────────────────────────────────────────────────────────
    // Render layer driven by the weather server directives. See
    // local-weather-style/STYLE.md for the directive to key mapping.
    // Current render: night / hot / stormy.
    weather:              false,
    weatherNight:          true,    // true: moon.svg  false: sun.svg + sky lift
    weatherTone:          'hot',    // 'hot' | 'medium' | 'cold'
    weatherPrecip:     'stormy',    // 'stormy' | 'cloudy' | 'sunny'
    weatherClouds:         true,
    weatherCloudCount:        7,    // clouds per drifting layer
    weatherRainCount:       170,    // simultaneous falling drops
    weatherRainSpeed:       780,    // fall speed (px/s)
    weatherWind:           0.42,    // horizontal drift as a fraction of fall speed
    weatherLightning:      true,
    weatherToneAlpha:      0.10,    // strength of the temperature colour grade
    weatherSkyLift:           0,    // daylight wash over the authored night sky
    // ── Level map (js/level/level-map.js) ────────────────────────────────────
    // How an ANIMATE- piece of level art plays when nothing more specific is
    // configured: 'loop' or 'yoyo' (out and back), at this many frames a second.
    // An ANIMATE.opacity layer blinks on the same fps.
    levelAnimateMode:     'loop',
    levelAnimateFPS:          6,
    levelRotateCycle:       2.4,   // seconds of one ANIMATE.rotate swing, or one turn
    // ── Friendly and neutral characters (js/entities/npc.js) ─────────────────
    npcIdleFPS:               3,   // idle frames a second
    npcWalkFPS:               7,   // walk frames a second
    npcRunFPS:               10,   // run frames a second, for one running off (js/ui/talk.js)
    npcShockTime:           0.8,   // seconds one stands shocked before it runs
    npcTalkReach:           100,   // px across between the player's box and theirs, to talk
    npcTalkDepth:            36,   // px of depth between their feet, to talk
    // ENTER- hotspots (doors). Reach runs this many px past a hotspot's top and
    // bottom edges in depth: a door's bottom is where the walkable stoop under
    // it ends, and the field's border padding stops feet a few px short of it.
    enterDepthTol:           16,
    enterHoldTime:         0.25,   // seconds of pushing into a door (Up) that opens it; E is instant
    enterFadeTime:         0.35,   // seconds to fade out, and again to fade in, going through
    // ── Overlays (js/ui/overlay.js) ──────────────────────────────────────────
    textSpeed:               40,   // characters a second for text that types itself out
    // ── Command line (js/ui/parser.js) ───────────────────────────────────────
    lookRange:               32,   // px from the player's feet LOOK sees things in, to each thing's box
    talkRange:              160,   // px TALK finds an enemy in
    // ── Arena (debug) ────────────────────────────────────────────────────────
    groundMin:             390,
    groundMax:             510,
    fieldBorderPadding:      6,
    // ── Debug flags ─────────────────────────────────────────────────────────
    infiniteHealth:        false,
    infiniteEnemyHealth:   false,
    showHitboxes:           true,
};

// ── Config files ──────────────────────────────────────────────────────────────
// CFG starts as the values above. At boot (game.js) each file in CFG_FILES is
// read from config/ and laid over it, later files winning, and debug mode's
// export buttons write those same files.
//
// config/defaults/ holds the three files as the game ships them, and is what
// debug mode's Reset to Defaults goes back to. Exports never touch it, so it
// stays a known-good starting point however the live files have been tuned.
// To make the current tuning the new default, export and copy the file in.
const CFG_FILES = ['configuration.json', 'enemies.json', 'objects.json'];
const CFG_DEFAULTS_DIR = 'config/defaults/';

// The values above, before any file is laid over them. Every value is a
// number, boolean or string, so a shallow copy is a full one.
const CFG_BUILTIN = Object.freeze({ ...CFG });

// Keys that were renamed. The running kick's gauge was "stamina" until the
// stamina meter came: a configuration file or a SANDBOX TEST cfg that still
// names its keys the old way is read under the new names, with a note.
const CFG_RENAMED = Object.freeze({
    staminaDuration:   'powerDelay',
    staminaRecharge:   'powerRecharge',
    staminaLimitMode:  'powerLimitMode',
    staminaLimitCount: 'powerLimitCount',
});

// cfgRenameOld - values with each old key moved to its new name (a new name
// already there wins). where names the file or test, for the note.
function cfgRenameOld(values, where) {
    if (!values || typeof values !== 'object') return values;
    for (const [old, now] of Object.entries(CFG_RENAMED)) {
        if (!Object.hasOwn(values, old)) continue;
        if (!Object.hasOwn(values, now)) values[now] = values[old];
        delete values[old];
        console.info('[config] %s: "%s" is "%s" now (the power charge); read as that', where, old, now);
    }
    return values;
}

// readCfgFile - one config file as an object, or null when it is missing or
// is not a JSON object. Read synchronously, as the boot needs CFG complete
// before anything runs, and with the cache told to check back, so a file
// edited during a session is what a reset reads.
function readCfgFile(path) {
    try {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', path, false);
        xhr.setRequestHeader('Cache-Control', 'no-cache');
        xhr.send();
        // Status 0 with a body is the only "found" there is over file://.
        const ok = (xhr.status >= 200 && xhr.status < 300) || (xhr.status === 0 && !!xhr.responseText);
        if (!ok || !xhr.responseText) return null;
        const parsed = JSON.parse(xhr.responseText);
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? cfgRenameOld(parsed, path) : null;
    } catch (e) {
        return null;
    }
}

// applyCfgFiles - lay each file in CFG_FILES from one folder over CFG, in
// order. A file that cannot be read is skipped, leaving the values under it.
function applyCfgFiles(dir) {
    for (const file of CFG_FILES) {
        const values = readCfgFile(dir + file);
        if (values) Object.assign(CFG, values);
    }
}

// cfgDefaults - every key's default, as { values, missing }: the built-in
// values with the default files laid over them in boot order. missing lists
// default files that could not be read; their keys keep what the default files
// before them set, or else the built-in value.
function cfgDefaults() {
    const values = { ...CFG_BUILTIN };
    const missing = [];
    for (const file of CFG_FILES) {
        const data = readCfgFile(CFG_DEFAULTS_DIR + file);
        if (data) Object.assign(values, data);
        else missing.push(CFG_DEFAULTS_DIR + file);
    }
    return { values, missing };
}

// resetCfgToDefaults - put CFG keys back to their defaults: the keys listed,
// or every key. Returns { count, missing }, count being how many keys were set.
function resetCfgToDefaults(keys = null) {
    const { values, missing } = cfgDefaults();
    let count = 0;
    for (const key of keys || Object.keys(values)) {
        if (!(key in values)) continue;
        CFG[key] = values[key];
        count++;
    }
    if (missing.length) {
        console.warn('[config] %s could not be read; its keys fell back to the default files before it '
                   + 'and the values in js/core/config.js', missing.join(', '));
    }
    return { count, missing };
}

// ── Player settings ──────────────────────────────────────────────────────────
// What a player picks on the title screen's SETTINGS list, kept apart from CFG:
// CFG is the game's tuning, which debug mode edits and exports to config/, and
// these are one player's choices, kept in their browser (localStorage). A
// private window, or cleared site data, starts from the defaults.
//
// A run reads them once, when it starts (startRunSettings), so a change made
// mid-run waits for the next one. GAME plays at the player's settings; the
// debug modes and SANDBOX TEST play at the defaults, so tuning and tests stay
// reproducible whatever a player has picked.

// Difficulty scales what enemies bring, on top of CFG's multipliers: their
// health when they spawn, and the damage of each hit that lands. staminaStep
// is how much smaller each level-up makes the player's stamina costs
// (staminaImprove, js/entities/player.js).
const DIFFICULTIES = {
    easy:   { label: 'EASY',   health: 0.75, damage: 0.6, staminaStep: 0.10 },
    normal: { label: 'NORMAL', health: 1,    damage: 1,   staminaStep: 0.07 },
    hard:   { label: 'HARD',   health: 1.35, damage: 1.4, staminaStep: 0.05 },
};
const SETTINGS_DEFAULTS = Object.freeze({ difficulty: 'normal' });
const SETTINGS_STORAGE_KEY = 'sc-settings';

// SETTINGS > CONTROLS > MOVEMENT: CFG values a player may set for their own
// GAME runs, each within a range and on a step. One the player never set is
// at what config/ gives (CFG_BOOT), so tuning the game still moves it.
const MOVEMENT_SETTINGS = [
    { key: 'playerSpeed',      label: 'WALK SPEED',   min: 120, max: 400, step: 10   },
    { key: 'playerRunSpeed',   label: 'RUN SPEED',    min: 1,   max: 2,   step: 0.05, unit: 'x' },
    { key: 'jumpSpeed',        label: 'JUMP HEIGHT',  min: 350, max: 700, step: 25   },
    { key: 'playerAirControl', label: 'AIR CONTROL',  min: 0,   max: 1,   step: 0.05 },
    { key: 'playerAccel',      label: 'ACCELERATION', min: 0,   max: 0.5, step: 0.05, unit: 's' },
];

// SETTINGS > CONTROLS > STAMINA: the stamina meter's CFG values, for the
// player's GAME runs as MOVEMENT's are. A toggle is ON or OFF.
const STAMINA_SETTINGS = [
    { key: 'staminaOn',            label: 'STAMINA',            toggle: true },
    { key: 'staminaAttack',        label: 'ATTACKS COST',       toggle: true },
    { key: 'staminaAttackCost',    label: 'ATTACK COST',        min: 0,   max: 100, step: 5 },
    { key: 'staminaRun',           label: 'RUNNING COSTS',      toggle: true },
    { key: 'staminaRunCost',       label: 'RUN COST A SECOND',  min: 0,   max: 100, step: 5 },
    { key: 'staminaJump',          label: 'JUMPS COST',         toggle: true },
    { key: 'staminaJumpCost',      label: 'JUMP COST',          min: 0,   max: 100, step: 5 },
    { key: 'staminaRefill',        label: 'REFILL TIME',        min: 0.5, max: 10,  step: 0.5, unit: 's' },
    { key: 'staminaEmptyNoAttack', label: 'EMPTY: NO ATTACKS',  toggle: true },
    { key: 'staminaEmptyNoRun',    label: 'EMPTY: NO RUNNING',  toggle: true },
    { key: 'staminaEmptyNoJump',   label: 'EMPTY: NO JUMPS',    toggle: true },
    { key: 'staminaEmptyDamage',   label: 'EMPTY: MORE DAMAGE', toggle: true },
    { key: 'staminaEmptyDamageX',  label: 'DAMAGE TIMES',       min: 1,   max: 10,  step: 0.5, unit: 'x' },
    { key: 'staminaImprove',       label: 'BETTER EACH LEVEL',  toggle: true },
];

// settingStep - a number put on its setting's step and within its range.
function settingStep(def, value) {
    const decimals = (String(def.step).split('.')[1] || '').length;
    const stepped = Math.round((value - def.min) / def.step) * def.step + def.min;
    return +Math.min(def.max, Math.max(def.min, stepped)).toFixed(decimals);
}

// checkSettings - the saved values a table allows: a toggle true or false,
// anything else a finite number, put on its step and within its range.
// Anything else is dropped, leaving that setting at its default.
function checkSettings(table, saved) {
    const out = {};
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return out;
    for (const def of table) {
        const v = saved[def.key];
        if (def.toggle) { if (typeof v === 'boolean') out[def.key] = v; }
        else if (typeof v === 'number' && Number.isFinite(v)) out[def.key] = settingStep(def, v);
    }
    return out;
}

// readSettings - the saved settings, each checked: one missing, unknown or
// unreadable is at its default. The key mapping is checked by
// js/core/input.js, which knows the actions.
function readSettings() {
    const settings = { ...SETTINGS_DEFAULTS, controls: { keys: null, movement: {}, stamina: {} } };
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) || 'null'); } catch (e) { saved = null; }
    if (saved && Object.hasOwn(DIFFICULTIES, saved.difficulty)) settings.difficulty = saved.difficulty;
    const controls = saved?.controls;
    if (controls && typeof controls === 'object' && !Array.isArray(controls)) {
        settings.controls.keys = controls.keys ?? null;
        settings.controls.movement = checkSettings(MOVEMENT_SETTINGS, controls.movement);
        settings.controls.stamina  = checkSettings(STAMINA_SETTINGS, controls.stamina);
    }
    return settings;
}

// saveSettings - keep SETTINGS for the next visit. Where the browser will not
// store them, they last until the page is closed.
function saveSettings() {
    try { localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(SETTINGS)); } catch (e) { /* this visit only */ }
}

const SETTINGS = readSettings();       // the player's choices, changed on the SETTINGS list
let runSettings = { ...SETTINGS_DEFAULTS, movement: {}, stamina: {} };   // what the run in progress plays at

// startRunSettings - fix what a run plays at, as it starts: the player's
// settings, or the defaults. The player's movement and stamina settings are
// laid over CFG for the run; leaving it puts CFG back (endRun, game.js). The
// key mapping is not a run setting: it applies at once, in every mode
// (js/core/input.js).
function startRunSettings(useSettings) {
    runSettings = useSettings
        ? { difficulty: SETTINGS.difficulty, movement: { ...SETTINGS.controls.movement }, stamina: { ...SETTINGS.controls.stamina } }
        : { ...SETTINGS_DEFAULTS, movement: {}, stamina: {} };
    // A new GAME after GAME OVER starts without leaving the run, so these
    // keys go back to config's values first: one the player has put back to
    // its default since does not keep the last game's value.
    const boot = typeof CFG_BOOT !== 'undefined' ? CFG_BOOT : null;
    if (useSettings && boot) for (const def of [...MOVEMENT_SETTINGS, ...STAMINA_SETTINGS]) CFG[def.key] = boot[def.key];
    Object.assign(CFG, runSettings.movement, runSettings.stamina);
}

function runDifficulty() {
    return DIFFICULTIES[runSettings.difficulty] || DIFFICULTIES.normal;
}
