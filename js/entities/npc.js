// js/entities/npc.js - friendly and neutral characters in a level
//
// A character who does not fight: a bartender behind his counter, a bar's
// regulars. Its art and settings come from config/npc-assets.json
// (js/sprites/npcs.js, NPC_DEFS); what it does is a level design's.
//
// Its poses are idle and walk, picked the way an enemy's are (walking while it
// moves, idle once it has been still for a moment), run, while it runs off at
// its runSpeed (a conversation's pass or fail, js/ui/talk.js), and shocked,
// held a moment when it is startled. One without run frames walks; one without
// shocked frames idles. It walks steps the way an enemy walks out of a door:
// the same queueScript, with walk, wait, face and call steps. Those are the
// enemy's own methods, not copies.
//
// It stays in its own area: the first field-npc layer that names it, else the
// first that names its type, else #field (npcArea). It is held there by the
// same movement helpers as everyone else, given a view of the stage whose field
// is that area, so a negative-space hole inside it is a hole for it too.
//
// It is not in the fight. It is never in enemies, so attacks pass through it,
// enemies pay it no mind and nothing collides with it. It is drawn in the
// depth sort by its feet, with the player, the enemies and the rest.

// npcArea - the field-npc entry of a scene's map a character stands in: the
// first that names it, else the first that names its type, else null, which
// means #field.
function npcArea(scene, name, type) {
    const areas = scene?.map?.npcFields || [];
    const lower = String(name || '').toLowerCase();
    return areas.find(area => area.who.names.some(who => who.toLowerCase() === lower))
        || areas.find(area => area.who.types.includes(type))
        || null;
}

const _npcAreaStages = new WeakMap();   // stage -> Map(area id -> stage view)

// npcAreaStage - the stage as a character's movement sees it: the same scene
// with its area as the field. The stage itself when the area is #field, or
// when the area has no outline to move on.
function npcAreaStage(stageData, name, type) {
    const scene = stageData?.scene;
    const area = npcArea(scene, name, type);
    if (!area || (area.normalizedPoints || []).length < 3) return stageData;
    let views = _npcAreaStages.get(stageData);
    if (!views) _npcAreaStages.set(stageData, views = new Map());
    if (!views.has(area.id)) {
        const points = area.normalizedPoints;
        const xs = points.map(p => p.x);
        const ys = points.map(p => p.y);
        const field = {
            normalizedPoints: points,
            normalizedBounds: { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) },
        };
        views.set(area.id, { ...stageData, scene: { ...scene, field }, npcArea: area });
    }
    return views.get(area.id);
}

class Npc extends Entity {
    // stage is the stage data of the scene it is in, kept with it: a
    // character stays in its scene while the player comes and goes.
    // options.group is the level design group it came in with.
    constructor(x, y, name, stage, { group = null } = {}) {
        const id = npcDefId(name);
        const def = NPC_DEFS[id];
        super(x, y, def.w, def.h);
        this.id     = id;
        this.def    = def;
        this.name   = def.img;
        this.type   = def.type;
        this.speed  = def.spd;
        this.runSpeed = def.runSpd || def.spd * 2.5;
        // running: steps are run, not walked, and drawn so. shocked: startled,
        // drawn in that pose until it runs.
        this.running = false;
        this.shocked = false;
        this.group  = group;
        this.stage  = stage;
        this.area   = npcArea(stage?.scene, def.img, def.type);
        // Time since it last moved, for the walk to idle settle (_walkOrIdle).
        this.stillT = 0;
        // Steps it is walking: as Enemy.queueScript.
        this.script  = null;
        this.scripts = [];
        // What it does while nobody is talking to it, { name, update(npc, dt,
        // player) } (npcBehavior), and what that is doing now, for the debug
        // label. engaged is set while the player talks to it, and it stands.
        this.behavior = null;
        this.doing    = '';
        this.engaged  = false;
        this.lastLine = -1;            // the line it said last, never said twice running (js/ui/talk.js)
        // A "..." over its head, while it stands with another as if talking.
        this.bubble   = false;
        // Set while it walks out of a door into its area, as an enemy is
        // not held to the field until it is in it.
        this.unheld   = false;
    }

    // areaStage - its stage, with its own area as the field.
    get areaStage() {
        return npcAreaStage(this.stage, this.name, this.type);
    }

    clampToStageField(fromX = this.x, fromY = this.y) {
        const projected = projectStageEntityPosition(this.areaStage, this.x, this.y, this.w, this.h, fromX, fromY);
        this.x = projected.x;
        this.y = projected.y;
    }

    // _runScript - the enemy's, held to its area on the way: a step that
    // would take it out of its area stops at the edge instead. Not while it
    // is walking in out of a door (unheld).
    _runScript(dt, player) {
        const fromX = this.x;
        const fromY = this.y;
        Enemy.prototype._runScript.call(this, dt, player);
        if (!this.unheld) this.clampToStageField(fromX, fromY);
    }

    // isScripted - whether it is walking steps rather than left to itself.
    get isScripted() {
        return !!this.script || this.scripts.length > 0;
    }

    // stopScript - drop every step, and stand where it is.
    stopScript() {
        this.script = null;
        this.scripts.length = 0;
        this.vx = this.vy = 0;
    }

    // update - its behavior decides first, and may drop the steps it is on
    // (the bartender stops pacing to come over); then the steps run, or it
    // stands.
    update(dt, player) {
        this.stepState(dt);
        // The game only runs with no window open, so a character still marked
        // as talking had its conversation closed from outside: it is free.
        if (this.engaged && !(typeof GameUI !== 'undefined' && GameUI.isOpen())) this.engaged = false;
        if (this.behavior) this.behavior.update(this, dt, player);
        if (this.script) {
            this._runScript(dt, player);
            return;
        }
        this.vx = this.vy = 0;
        this._walkOrIdle(dt);
    }

    // _onStateEnd - its poses have no timers; nothing to end.
    _onStateEnd() {}

    getImg() {
        const idle = _enemyPickFrame(this.name, 'idle', this.animT, { fps: CFG.npcIdleFPS });
        const frames = state => (ENEMY_CHARS[this.name]?.animations?.[state]?.frames || []).length > 0;
        if (this.shocked && frames('shocked')) return _enemyPickFrame(this.name, 'shocked', this.animT, { fps: CFG.npcIdleFPS }) || idle;
        if (this.state === 'walk') {
            const walk = _enemyPickFrame(this.name, 'walk', this.animT, { fps: CFG.npcWalkFPS }) || idle;
            if (this.running && frames('run')) return _enemyPickFrame(this.name, 'run', this.animT, { fps: CFG.npcRunFPS }) || walk;
            return walk;
        }
        return idle;
    }

    // pose - what it is drawn as: idle, walk, run or shocked.
    get pose() {
        if (this.shocked) return 'shocked';
        return this.state === 'walk' ? (this.running ? 'run' : 'walk') : 'idle';
    }

    // draw - as an enemy standing is drawn: its shadow, then the frame at its
    // drawn size, flipped by facing, its feet on the bottom of its box.
    draw() {
        this.drawShadow();
        const img = this.getImg();
        if (!img || img.naturalWidth === 0) return;
        const size = _enemyDrawSize(this.name, img);
        const dw = size.w || this.w;
        const dh = size.h || this.h;
        ctx.save();
        ctx.translate(this.screenX + this.w / 2, this.drawY + this.h);
        ctx.scale(this.facing, 1);
        ctx.drawImage(img, _enemyDrawLeft(this.name, img, dw), -dh, dw, dh);
        ctx.restore();
        if (this.bubble) this._drawBubble(this.drawY + this.h - dh);
    }

    // _drawBubble - a small "..." over its head; top is the top of its art.
    _drawBubble(top) {
        const cx = this.screenX + this.w / 2 + this.facing * 10;
        const y = top - 18;
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.strokeStyle = 'rgba(20,20,28,0.9)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(cx - 16, y - 9, 32, 18, 8);
        ctx.moveTo(cx - 4, y + 9);
        ctx.lineTo(cx - this.facing * 2, y + 15);
        ctx.lineTo(cx + 4, y + 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(20,20,28,0.95)';
        for (const dx of [-7, 0, 7]) {
            ctx.beginPath();
            ctx.arc(cx + dx, y, 2, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    // debugLabel - "BadBartender pace: walking".
    debugLabel() {
        const moving = this.pose === 'run' ? 'running' : this.pose === 'shocked' ? 'shocked' : this.state === 'walk' ? 'walking' : 'idle';
        const what = this.behavior ? `${this.behavior.name}: ${this.doing || moving}` : moving;
        return `${this.name} ${what}`;
    }

    // drawDebug - its box and label, in the friendly or neutral color.
    drawDebug() {
        const color = this.type === 'friendly' ? 'rgba(120,255,160,0.9)' : 'rgba(255,210,120,0.9)';
        ctx.strokeStyle = color;
        ctx.strokeRect(this.screenX, this.drawY, this.w, this.h);
        ctx.fillStyle = color.replace(/0\.9\)$/, '0.08)');
        ctx.fillRect(this.screenX, this.drawY, this.w, this.h);
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.fillText(this.debugLabel(), this.screenX + this.w / 2, this.drawY - 4);
    }
}

// Walking steps and choosing walk or idle work the same way as an enemy's, so
// they are the enemy's own methods.
for (const method of ['queueScript', '_nextScript', '_faceTowards', '_walkOrIdle']) {
    Npc.prototype[method] = Enemy.prototype[method];
}

// ── What they do ──────────────────────────────────────────────────────────────
// A friendly or neutral group's "then" in a level design is what each member
// does while nobody is talking to it (npcBehavior):
//
//   pace    back and forth along a lane by the side of its area nearest the
//           room, stopping now and then, and coming over to a player who waits
//           across from it: a bartender behind his counter
//   wander  walk, stop, idle, and now and then stand with another neutral as
//           if talking: a bar's regulars
//   stand   stay where it is, idle, facing the room
//
// Each decides from a random seeded per character for the run
// (levelSeededRandom), so one run plays the same way twice.
const NPC_BEHAVIOR_WORDS = ['pace', 'wander', 'stand'];

// Pacing: seconds stopped at an end, facing the room; seconds of the stop one
// leg in three makes partway instead; seconds a player has to wait across the
// lane before the pacer comes over, and be out of reach before it goes back.
const NPC_PACE_STOP    = [1.5, 3.5];
const NPC_PACE_PARTWAY = [3, 6];
const NPC_PACE_OVER    = 0.5;
const NPC_PACE_BACK    = 1;

// Wandering: what a free regular does next, by weight; how far a walk goes at
// least, and how far its end stays from the player; how long it stops after a
// walk, idles, and stands with another; how long a pair waits to meet again,
// how far apart they stand (in widths), and how often the "..." changes sides.
const NPC_WANDER_WEIGHTS = { walk: 55, idle: 30, meet: 15 };
const NPC_WANDER_MIN_WALK     = 80;
const NPC_WANDER_PLAYER_CLEAR = 40;
const NPC_WANDER_STOP    = [0.6, 1.5];
const NPC_WANDER_IDLE    = [2, 5];
const NPC_WANDER_MEET    = [3, 6];
const NPC_WANDER_REMEET  = 10;
const NPC_WANDER_APART   = 1.3;
const NPC_WANDER_BUBBLE  = 1.5;

function _npcBetween(random, [lo, hi]) {
    return lo + (hi - lo) * random();
}

function _npcFeet(entity) {
    return { x: entity.x + entity.w * 0.5, y: entity.y + entity.h };
}

// _npcBoxAt - the hit box's top-left for a character whose feet are at feet.
function _npcBoxAt(npc, feet) {
    return { x: feet.x - npc.w * 0.5, y: feet.y - npc.h };
}

function _npcInRect(p, r) {
    return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

// _npcStandable - whether feet can stand at p in a stage's field: inside it,
// outside its holes, and clear of the padding its edges keep.
function _npcStandable(stage, p) {
    const polygon = stageFieldPolygon(stage);
    if (!polygon) return true;
    if (!_pointInPolygon(p.x, p.y, polygon) || _pointInStageHole(p.x, p.y, stageFieldHoles(stage))) return false;
    return stageFieldHorizontalSpans(stage, p.y).some(span => p.x >= span.minX - 0.5 && p.x <= span.maxX + 0.5);
}

// _npcClearPath - whether a straight walk between two feet points stays where
// feet can stand, and out of every rect in avoid, the whole way.
function _npcClearPath(stage, a, b, avoid = []) {
    const steps = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 8));
    for (let i = 1; i <= steps; i++) {
        const p = { x: a.x + (b.x - a.x) * i / steps, y: a.y + (b.y - a.y) * i / steps };
        if (!_npcStandable(stage, p) || avoid.some(rect => _npcInRect(p, rect))) return false;
    }
    return true;
}

// npcWayOut - the places in the scene the player is in that a character keeps
// out of, in world px: each door's reach (and the gap below it), and the strip
// an interior is left by.
function npcWayOut(runtime) {
    return (runtime?.hotspots || []).filter(spot => spot.kind === 'enter').map(spot => {
        const r = spot.rect;
        return { x: r.x - 8, y: r.y, w: r.w + 16, h: r.h + (spot.gap || 0) + CFG.enterDepthTol + 12 };
    });
}

// npcRoomSide - which way the room is from a character, or from x when given:
// towards the middle of its scene's #field, -1 left or 1 right.
function npcRoomSide(npc, x = npc.x + npc.w * 0.5) {
    const bounds = stageFieldBounds(npc.stage);
    if (!bounds) return npc.facing;
    const mid = (bounds.minX + bounds.maxX) * 0.5;
    return mid < x ? -1 : 1;
}

// _npcPlayerStill - whether the player stands still, free to talk: on the
// ground, not busy, and in the same place as last frame.
function _npcPlayerStill(player, last) {
    if (!player || player.hidden || player.busy || player.script || player.z > 0) return false;
    return !!last && Math.hypot(player.x - last.x, player.y - last.y) < 0.5;
}

// npcPaceLane - the lane a pacer walks, as { a, b, room, upright } with a and b
// feet points at its ends: along the longer side of its area. Upright, for a
// tall area such as the floor behind a counter, it runs near the side closest
// to #field, set in by half the character's drawn width past the padding the
// edge keeps, so the art never stands over the counter; wide, it runs across
// at the middle depth. Null when the area has nowhere to stand.
function npcPaceLane(npc) {
    const stage = npc.areaStage;
    const bounds = stageFieldBounds(stage);
    if (!bounds) return null;
    const ref = typeof _enemyReferenceFrame === 'function' ? _enemyReferenceFrame(npc.name) : null;
    const half = (ref ? _enemyDrawSize(npc.name, ref).w : npc.w) * 0.5 || npc.w * 0.5;
    // From the middle of the area, wherever the character stands now.
    const room = npcRoomSide(npc, (bounds.minX + bounds.maxX) * 0.5);
    const upright = bounds.maxY - bounds.minY >= bounds.maxX - bounds.minX;
    if (upright) {
        const margin = CFG.fieldBorderPadding + 4;
        const at = y => {
            const spans = stageFieldHorizontalSpans(stage, y);
            if (!spans.length) return null;
            const span = room < 0 ? spans[0] : spans[spans.length - 1];
            const edge = room < 0 ? span.minX + half : span.maxX - half;
            return { x: Math.max(span.minX, Math.min(span.maxX, edge)), y };
        };
        const a = at(bounds.minY + margin);
        const b = at(bounds.maxY - margin);
        return a && b ? { a, b, room, upright } : null;
    }
    const y = (bounds.minY + bounds.maxY) * 0.5;
    const spans = stageFieldHorizontalSpans(stage, y);
    if (!spans.length) return null;
    const span = spans.reduce((best, s) => (s.maxX - s.minX > best.maxX - best.minX ? s : best));
    return { a: { x: span.minX + half, y }, b: { x: span.maxX - half, y }, room, upright };
}

// _npcLanePoint - the point t of the way along a lane, 0 at a and 1 at b.
function _npcLanePoint(lane, t) {
    const k = Math.max(0, Math.min(1, t));
    return { x: lane.a.x + (lane.b.x - lane.a.x) * k, y: lane.a.y + (lane.b.y - lane.a.y) * k };
}

// _npcLaneT - how far along a lane is nearest a feet point: by depth for an
// upright lane, across for a wide one.
function _npcLaneT(lane, p) {
    const span = lane.upright ? lane.b.y - lane.a.y : lane.b.x - lane.a.x;
    if (!span) return 0;
    return Math.max(0, Math.min(1, ((lane.upright ? p.y : p.x) - (lane.upright ? lane.a.y : lane.a.x)) / span));
}

// npcAcrossLane - whether the player stands across from a lane, within
// CFG.npcTalkReach of it: for an upright lane, at a depth the lane reaches,
// with the gap between the player's box and the pacer's (were it on the lane
// there) no wider than the reach; for a wide one, in front of it within reach.
function npcAcrossLane(npc, lane, player) {
    const feet = _npcFeet(player);
    const there = _npcLanePoint(lane, _npcLaneT(lane, feet));
    if (lane.upright) {
        const depth = CFG.npcTalkDepth;
        if (feet.y < lane.a.y - depth || feet.y > lane.b.y + depth) return false;
        const gap = lane.room < 0
            ? (there.x - npc.w * 0.5) - (player.x + player.w)
            : player.x - (there.x + npc.w * 0.5);
        return gap <= CFG.npcTalkReach && gap > -npc.w;
    }
    const lo = Math.min(lane.a.x, lane.b.x) - CFG.npcTalkReach;
    const hi = Math.max(lane.a.x, lane.b.x) + CFG.npcTalkReach;
    return feet.x >= lo && feet.x <= hi && Math.abs(feet.y - there.y) <= CFG.npcTalkReach;
}

class NpcPace {
    constructor(npc, { random }) {
        this.name   = 'pace';
        this.random = random;
        this.lane   = null;            // worked out on its first update
        this.end    = random() < 0.5 ? 0 : 1;
        this.over   = false;           // came over to the player
        this.near   = 0;               // seconds the player has waited across
        this.away   = 0;               // seconds the player has been out of reach
        this.last   = null;            // the player's place last frame
        this.overAt = null;            // the depth it came over to
    }

    update(npc, dt, player) {
        if (!this.lane) this.lane = npcPaceLane(npc);
        const lane = this.lane;
        const still = _npcPlayerStill(player, this.last);
        this.last = player ? { x: player.x, y: player.y } : null;
        if (!lane || npc.engaged) return;
        const across = !!player && npcAcrossLane(npc, lane, player);

        if (!this.over) {
            this.near = across && still ? this.near + dt : 0;
            if (this.near >= NPC_PACE_OVER) {
                this.over = true;
                this.away = 0;
                this.overAt = null;
                npc.stopScript();
            } else {
                if (!npc.isScripted) this._leg(npc);
                return;
            }
        }
        this.away = across ? 0 : this.away + dt;
        if (this.away >= NPC_PACE_BACK) {
            this.over = false;
            this.near = 0;
            npc.stopScript();
            return;
        }
        // Along the lane to the player's depth, as near as the lane allows,
        // and again if they move along the counter; then facing them.
        const feet = _npcFeet(player);
        const target = _npcLanePoint(lane, _npcLaneT(lane, feet));
        if (this.overAt === null || (!npc.isScripted && Math.abs(target.y - this.overAt.y) + Math.abs(target.x - this.overAt.x) > 20)) {
            this.overAt = target;
            npc.stopScript();
            npc.doing = 'coming over';
            npc.queueScript({ walk: _npcBoxAt(npc, target), speed: npc.speed, face: 'travel' });
            npc.queueScript({ face: () => player });
            npc.queueScript({ call: n => { n.doing = 'waiting on the player'; } });
        } else if (!npc.isScripted) {
            npc._faceTowards(player);
        }
    }

    // _leg - walk to a point in the last quarter of the lane at the next end,
    // then stop facing the room; one leg in three stops partway instead, for
    // longer, and the end it was going to is the next one still.
    _leg(npc) {
        const partway = this.random() < 1 / 3;
        const t = partway ? 0.3 + 0.4 * this.random()
                : this.end === 1 ? 0.75 + 0.25 * this.random() : 0.25 * this.random();
        if (!partway) this.end = 1 - this.end;
        const point = _npcLanePoint(this.lane, t);
        npc.queueScript({ call: n => { n.doing = 'walking'; } });
        npc.queueScript({ walk: _npcBoxAt(npc, point), speed: npc.speed, face: 'travel' });
        npc.queueScript({ face: this.lane.room });
        npc.queueScript({ call: n => { n.doing = partway ? 'pausing' : 'stopped'; } });
        npc.queueScript({ wait: _npcBetween(this.random, partway ? NPC_PACE_PARTWAY : NPC_PACE_STOP) });
    }
}

class NpcStand {
    constructor() {
        this.name  = 'stand';
        this.faced = false;
    }

    update(npc) {
        if (npc.engaged) return;
        if (!this.faced && !npc.isScripted) {
            npc.facing = npcRoomSide(npc);
            this.faced = true;
        }
        npc.doing = 'standing';
    }
}

// NpcWander - see "wander" above. A meet is shared by the two who meet:
// { a, b, phase: 'approach' | 'talk', t, until }, a walking over to b, who
// waits; then both face each other, and a "..." changes sides every
// NPC_WANDER_BUBBLE seconds.
class NpcWander {
    constructor(npc, { random, runtime }) {
        this.name    = 'wander';
        this.random  = random;
        this.runtime = runtime;
        this.time    = 0;
        this.meet    = null;
        this.metAt   = new Map();      // the other's name -> when they last met
    }

    update(npc, dt, player) {
        this.time += dt;
        if (npc.engaged) return;
        if (this.meet) {
            this._updateMeet(npc, dt);
            return;
        }
        if (npc.isScripted) return;
        const roll = this.random() * (NPC_WANDER_WEIGHTS.walk + NPC_WANDER_WEIGHTS.idle + NPC_WANDER_WEIGHTS.meet);
        if (roll >= NPC_WANDER_WEIGHTS.walk + NPC_WANDER_WEIGHTS.idle && this._startMeet(npc)) return;
        if (roll < NPC_WANDER_WEIGHTS.walk && this._walk(npc, player)) return;
        this._idle(npc);
    }

    // _walk - to a spot in its area at least NPC_WANDER_MIN_WALK away, kept
    // NPC_WANDER_PLAYER_CLEAR from the player and out of the way out, by a
    // straight walk that stays where feet can stand; then a short stop.
    _walk(npc, player) {
        const stage = npc.areaStage;
        const from = _npcFeet(npc);
        const avoid = npcWayOut(this.runtime);
        const others = (this.runtime ? this.runtime.npcs(npc.stage?.scene) : []).filter(other => other !== npc);
        for (let i = 0; i < 24; i++) {
            const spot = sampleStageFieldPoint(stage);
            if (!spot || Math.hypot(spot.x - from.x, spot.y - from.y) < NPC_WANDER_MIN_WALK) continue;
            if (player) {
                const pf = _npcFeet(player);
                if (Math.abs(spot.x - pf.x) < NPC_WANDER_PLAYER_CLEAR + (npc.w + player.w) * 0.5
                    && Math.abs(spot.y - pf.y) < NPC_WANDER_PLAYER_CLEAR) continue;
            }
            if (others.some(o => { const f = _npcFeet(o); return Math.abs(f.x - spot.x) < (npc.w + o.w) * 0.6 && Math.abs(f.y - spot.y) < 20; })) continue;
            if (!_npcStandable(stage, spot) || avoid.some(rect => _npcInRect(spot, rect))) continue;
            if (!_npcClearPath(stage, from, spot, avoid)) continue;
            npc.queueScript({ call: n => { n.doing = 'walking'; } });
            npc.queueScript({ walk: _npcBoxAt(npc, spot), speed: npc.speed, face: 'travel' });
            npc.queueScript({ call: n => { n.doing = 'stopped'; } });
            npc.queueScript({ wait: _npcBetween(this.random, NPC_WANDER_STOP) });
            return true;
        }
        return false;
    }

    // _idle - stand where it is a while, maybe turning round halfway.
    _idle(npc) {
        const t = _npcBetween(this.random, NPC_WANDER_IDLE);
        npc.queueScript({ call: n => { n.doing = 'idle'; } });
        if (this.random() < 0.5) {
            npc.queueScript({ wait: t * 0.5 });
            npc.queueScript({ face: -npc.facing });
            npc.queueScript({ wait: t * 0.5 });
        } else {
            npc.queueScript({ wait: t });
        }
    }

    // _startMeet - walk over to another neutral that is free, which waits:
    // to stand beside it at its depth, NPC_WANDER_APART widths away on the
    // nearer side (the other side when that one is out of reach). False when
    // nobody is free, or the two met less than NPC_WANDER_REMEET ago.
    _startMeet(npc) {
        if (!this.runtime) return false;
        const others = this.runtime.npcs(npc.stage?.scene).filter(other => other !== npc && other.type === 'neutral'
            && other.behavior instanceof NpcWander && !other.behavior.meet && !other.engaged);
        const stage = npc.areaStage;
        const avoid = npcWayOut(this.runtime);
        const from = _npcFeet(npc);
        for (const other of others) {
            const last = this.metAt.get(other.name);
            if (last !== undefined && this.time - last < NPC_WANDER_REMEET) continue;
            const at = _npcFeet(other);
            const apart = Math.max(npc.w, other.w) * NPC_WANDER_APART;
            const nearer = from.x < at.x ? -1 : 1;
            const spot = [nearer, -nearer].map(side => ({ x: at.x + side * apart, y: at.y }))
                .find(p => _npcStandable(stage, p) && !avoid.some(rect => _npcInRect(p, rect)) && _npcClearPath(stage, from, p, avoid));
            if (!spot) continue;
            const meet = { a: npc, b: other, phase: 'approach', t: 0, until: _npcBetween(this.random, NPC_WANDER_MEET) };
            this.meet = meet;
            other.behavior.meet = meet;
            other.stopScript();
            other.doing = `waiting for ${npc.name}`;
            other._faceTowards(npc);
            npc.stopScript();
            npc.doing = `going over to ${other.name}`;
            npc.queueScript({ walk: _npcBoxAt(npc, spot), speed: npc.speed, face: 'travel' });
            npc.queueScript({ call: () => { meet.phase = 'talk'; } });
            return true;
        }
        return false;
    }

    // _updateMeet - run by both of a meet; the one who walked over keeps time.
    _updateMeet(npc, dt) {
        const meet = this.meet;
        const other = meet.a === npc ? meet.b : meet.a;
        if (meet.phase === 'approach') {
            if (meet.b === npc) npc._faceTowards(other);
            return;
        }
        npc._faceTowards(other);
        npc.doing = `chatting with ${other.name}`;
        if (meet.a !== npc) return;
        meet.t += dt;
        const speaker = Math.floor(meet.t / NPC_WANDER_BUBBLE) % 2;
        meet.a.bubble = speaker === 0;
        meet.b.bubble = speaker === 1;
        if (meet.t >= meet.until) npcEndMeet(npc);
    }
}

// npcEndMeet - the meet a character is in is over: both wander again, and
// remember when they met. Talking to either ends it (js/ui/talk.js).
function npcEndMeet(npc) {
    const meet = npc?.behavior?.meet;
    if (!meet) return;
    for (const one of [meet.a, meet.b]) {
        const behavior = one.behavior;
        if (!(behavior instanceof NpcWander) || behavior.meet !== meet) continue;
        behavior.meet = null;
        behavior.metAt.set((one === meet.a ? meet.b : meet.a).name, behavior.time);
        one.bubble = false;
        if (one.doing.startsWith('chatting') || one.doing.startsWith('waiting for') || one.doing.startsWith('going over')) one.doing = '';
    }
    if (meet.phase === 'approach') meet.a.stopScript();
}

// npcFrontSpot - where a character alone in its field-npc area stands
// ("stand"): at the front of the area, the edge nearest #field, in its
// middle, as feet. Behind a desk, near enough to talk to across it
// (CFG.npcTalkDepth). Null without an area.
function npcFrontSpot(npc) {
    if (!npc.area) return null;
    const area = stageFieldBounds(npc.areaStage);
    const field = stageFieldBounds(npc.stage);
    if (!area || !field) return null;
    const ax = (area.minX + area.maxX) * 0.5, ay = (area.minY + area.maxY) * 0.5;
    const pad = CFG.fieldBorderPadding + 2;
    const half = npc.w * 0.5 + pad;
    const spots = {
        bottom: { out: { x: ax, y: area.maxY + 2 }, feet: { x: ax, y: area.maxY - pad } },
        top:    { out: { x: ax, y: area.minY - 2 }, feet: { x: ax, y: area.minY + pad } },
        right:  { out: { x: area.maxX + 2, y: ay }, feet: { x: area.maxX - half, y: ay } },
        left:   { out: { x: area.minX - 2, y: ay }, feet: { x: area.minX + half, y: ay } },
    };
    // The edge with #field just beyond it, bottom first; else the side
    // facing #field's middle.
    const polygon = stageFieldPolygon(npc.stage);
    const beyond = polygon && Object.values(spots).find(spot => _pointInPolygon(spot.out.x, spot.out.y, polygon));
    if (beyond) return beyond.feet;
    const fx = (field.minX + field.maxX) * 0.5, fy = (field.minY + field.maxY) * 0.5;
    if (Math.abs(fy - ay) >= Math.abs(fx - ax)) return fy > ay ? spots.bottom.feet : spots.top.feet;
    return fx > ax ? spots.right.feet : spots.left.feet;
}

// npcBehavior - a "then" word as what one character does: pace, wander or
// stand. context is { runtime, seed }: the run's runtime, which knows who else
// is in the scene and where its way out is, and the text its random is
// seeded with.
function npcBehavior(word, npc, context = {}) {
    const random = levelSeededRandom(String(context.seed ?? npc.name));
    const shared = { random, runtime: context.runtime || null };
    if (word === 'pace') return new NpcPace(npc, shared);
    if (word === 'wander') return new NpcWander(npc, shared);
    return new NpcStand(npc, shared);
}
