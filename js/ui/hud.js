// js/ui/hud.js — HUD helper functions and overlay control
// All functions manipulate DOM elements declared in js/core/canvas.js.
// CSS transitions on health bar width handle smooth shrink animation automatically.

function _hpHUD(p) {
    healthFill.style.width = (p.hp / p.maxHp * 100) + '%';
}

// Update the power charge (the running kick's gauge, PWR). The bar gets a
// "depleted" look once the configured per-level / per-game recharge limit has
// been hit.
function _powerHUD(p) {
    const pct = Math.max(0, Math.min(1, p.power)) * 100;
    if (powerFill) powerFill.style.width = pct + '%';
    if (powerBar) powerBar.classList.toggle('depleted', _powerRechargeBlocked(p));
}

// Returns true if no further recharges are permitted under the active
// CFG.powerLimitMode (0 = unlimited, 1 = per-level, 2 = per-game).
function _powerRechargeBlocked(p) {
    const mode = CFG.powerLimitMode | 0;
    if (mode === 0) return false;
    const limit = CFG.powerLimitCount | 0;
    const count = (mode === 1) ? p.rechargeCountLevel : p.rechargeCountGame;
    return count >= limit;
}

// The stamina meter (STA): green, amber below 30, and blinking while the
// player is exhausted (under prefers-reduced-motion it dims and reads EMPTY
// instead; style.css). Hidden with CFG.staminaOn off.
const STAMINA_LOW = 30;
function _staminaHUD(p) {
    if (staminaGroup) staminaGroup.hidden = !CFG.staminaOn;
    if (!staminaBar || !CFG.staminaOn) return;
    const value = Math.max(0, Math.min(100, p.stamina));
    staminaFill.style.width = value + '%';
    staminaBar.setAttribute('aria-valuenow', Math.round(value));
    staminaBar.classList.toggle('low', p.stamina < STAMINA_LOW);
    staminaBar.classList.toggle('exhausted', !!p.exhausted);
}

let _bossRef = null;

function _showBossHUD(name, entity) {
    _bossRef = entity;
    bossNameEl.textContent = name;
    bossHud.classList.remove('hidden');
    bossFill.style.width = '100%';
}

function _hideBossHUD() {
    bossHud.classList.add('hidden');
    _bossRef = null;
}

function _updateBossBar(e) {
    if (!e) return;
    bossFill.style.width = (e.hp / e.maxHp * 100) + '%';
}

function _updateComboHUD(n) {
    if (n < 2) { comboDisplay.classList.add('hidden'); return; }
    comboEl.textContent = n;
    comboDisplay.classList.remove('hidden');
    // CSS animation restart trick: setting animation to 'none', reading offsetWidth
    // (forces a reflow), then restoring causes the browser to restart the keyframes.
    comboDisplay.style.animation = 'none';
    void comboDisplay.offsetWidth;
    comboDisplay.style.animation = '';
}

function showOverlay(title, sub) {
    overlayTitle.textContent = title;
    overlaySub.textContent   = sub;
    overlay.classList.remove('hidden');
}

function hideOverlay() { overlay.classList.add('hidden'); }
