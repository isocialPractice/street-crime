// js/entities/level-objects.js - live pieces of a level, built from its map
//
// The level map (js/level/level-map.js) says where a piece of level art is and
// what it is. The classes here are what the game draws and plays with.

// ── Animated level art (ANIMATE-<asset-name>) ────────────────────────────────
const LEVEL_ANIM_MODES = ['hold', 'loop', 'yoyo', 'sequence'];

// levelAnimFrameIndex - the frame a piece of level art shows at time t, in
// seconds. The modes mean what they mean for enemies (the "Animation modes"
// notes in js/sprites/enemies.js, and Enemy._enemyPickFrame): hold keeps the
// first frame, loop cycles, and yoyo runs out and back without repeating either
// end, so three frames play 0 1 2 1 and then 0 again. sequence plays once and
// holds the last frame, so t is counted from when it started. It is a
// separate helper because the enemy picker reads enemy state that level art
// does not have.
function levelAnimFrameIndex(count, mode, t, fps) {
    if (count <= 1 || !(fps > 0) || mode === 'hold') return 0;
    const step = Math.floor(Math.max(0, t) * fps);
    if (mode === 'sequence') return Math.min(count - 1, step);
    if (mode === 'yoyo') {
        const span = (count - 1) * 2;
        const i = step % span;
        return i < count ? i : span - i;
    }
    return step % count;
}

// levelAnimCycleSteps - frames shown in one full cycle, or 0 for art that never
// cycles (one frame, or held).
function levelAnimCycleSteps(count, mode) {
    if (count <= 1 || mode === 'hold') return 0;
    if (mode === 'sequence') return count;
    return mode === 'yoyo' ? (count - 1) * 2 : count;
}

const _levelAnimModeWarned = new Set();

// levelAnimSettings - how one piece plays in a stage, as { mode, fps }. A
// mode() beside it in the art wins. Then the stage's levelMap.animate config
// is read most specific first: the piece's own name, the name its frames were
// found under, then "default", then CFG. An unknown mode falls back to the CFG
// one with a warning, rather than freezing the piece on its first frame the
// way an unknown enemy mode holds.
function levelAnimSettings(stageData, anim) {
    const config = stageData?.levelMap?.animate || {};
    const settings = { ...config.default, ...config[anim.frameName], ...config[anim.assetName] };

    let mode = anim.mode || (typeof settings.mode === 'string' ? settings.mode : CFG.levelAnimateMode);
    if (!LEVEL_ANIM_MODES.includes(mode)) {
        if (!_levelAnimModeWarned.has(mode)) {
            _levelAnimModeWarned.add(mode);
            console.warn('[level-map] Unknown animation mode "%s"; use one of %s',
                         mode, LEVEL_ANIM_MODES.join(', '));
        }
        mode = LEVEL_ANIM_MODES.includes(CFG.levelAnimateMode) ? CFG.levelAnimateMode : 'loop';
    }
    const fps = Number.isFinite(settings.fps) && settings.fps > 0 ? settings.fps : CFG.levelAnimateFPS;
    return { mode, fps };
}

// LevelAnimation - one ANIMATE piece: its frames and the world rect they are
// drawn into. It keeps no clock of its own; the caller passes the time, so
// every piece in a level stays in step and pausing leaves them running.
class LevelAnimation {
    constructor(entry) {
        this.id        = entry.id;
        this.assetName = entry.assetName;
        this.frameName = entry.frameName;
        this.rect      = entry.drawWorld;
        this.mode      = entry.mode || null;   // a mode() beside it in the art
        // The animated door or trigger it waits in, if any: not drawn until
        // that plays it (js/level/level-runtime.js, containerTime).
        this.container = entry.container || null;
        // Wall-clock seconds it started at, for a sequence, which plays once:
        // when its scene is entered (js/level/level-runtime.js).
        this.startT    = 0;
        // The map read every frame file while finding them, so this is a cache
        // hit rather than another request. Each frame is drawn through the
        // viewBox the map measured, which may be wider than the file's own.
        this.frames = entry.frames.map(path =>
            loadSvgImg(levelMapFrameMarkup(loadSvgText(path), entry.frameViewBox)));
    }

    // cycleSeconds - how long one full cycle takes, or 0 when it never cycles.
    cycleSeconds(mode, fps) {
        const steps = levelAnimCycleSteps(this.frames.length, mode);
        return steps > 0 && fps > 0 ? steps / fps : 0;
    }

    // Under prefers-reduced-motion nothing flashes: a loop or a yoyo holds
    // the middle of its run (an alarm's faint frame, between its brightest
    // and its off), a sequence its end.
    draw(t, settings, offsetX) {
        const { x, y, w, h } = this.rect;
        const sx = x - offsetX;
        if (sx > W || sx + w < 0) return;
        const at = settings.mode === 'sequence' ? t - this.startT : t;
        const count = this.frames.length;
        const still = levelEffectReducedMotion() && count > 1 && settings.mode !== 'hold';
        const index = !still ? levelAnimFrameIndex(count, settings.mode, at, settings.fps)
                    : settings.mode === 'sequence' ? count - 1 : Math.floor((count - 1) / 2);
        const img = this.frames[index];
        if (img && img.naturalWidth) ctx.drawImage(img, sx, y, w, h);
    }
}

// ── Breakable level art (BREAKABLE-<name>) ───────────────────────────────────
// levelSceneBreakableSprites - each breakable's images, keyed by id, decoded
// the first time a scene asks and kept on it. Breakables themselves are made
// fresh for every run (a restart puts a broken gate back), but the 80 KB of
// cut-out markup behind each one is only turned into an image once.
function levelSceneBreakableSprites(scene) {
    if (!scene?.map) return {};
    if (!scene.breakableSprites) {
        scene.breakableSprites = {};
        for (const entry of scene.map.breakables) {
            const state = path => (path ? loadSvgImg(loadSvgText(path)) : null);
            scene.breakableSprites[entry.id] = {
                intact:  loadSvgImg(entry.markup),
                damaged: state(entry.states.damaged),
                broken:  state(entry.states.broken),
            };
        }
    }
    return scene.breakableSprites;
}

// LevelBreakable - a piece of level art that breaks the way a crate does: it
// blocks movement, takes CFG.objBreakHits blows, jolts on each, and bursts on
// the last one in splinters of its own colors. Only where it is, what it looks
// like and how deep it reaches differ from BreakableObj, so that is all this
// overrides. y is its bottom edge, as for a crate.
class LevelBreakable extends BreakableObj {
    constructor(entry, sprites) {
        super(entry.world.x, entry.world.y + entry.world.h);
        this.w = entry.world.w;
        this.h = entry.world.h;
        this.id   = entry.id;
        this.name = entry.name;
        this.breakColors = entry.colors;
        this.sprites = sprites;
        // The cut-out sprite carries a margin for its strokes, so it is drawn
        // into its own slightly larger rect rather than the hit box.
        this.spriteWorld = entry.spriteWorld;
    }

    // Damaged falls back to the piece as it is, which still shakes; broken
    // falls back to nothing at all.
    get img() {
        if (this.broken)   return this.sprites.broken;
        if (this.hits > 0) return this.sprites.damaged || this.sprites.intact;
        return this.sprites.intact;
    }

    // A crate is hit from level with its bottom edge. A piece that spans depth,
    // such as theStreets' gate arm across the lane, can be hit anywhere along
    // that span; with the crate's rule only its last 55 px could.
    inHitDepth(feetY, tol) {
        return feetY > this.y - this.h - tol && feetY < this.y + tol;
    }

    draw() {
        const img = this.img;
        if (!img || !img.naturalWidth) return;
        const ox = this._shakeOffset();
        if (img === this.sprites.intact) {
            const r = this.spriteWorld;
            ctx.drawImage(img, r.x - cam.x + ox, r.y, r.w, r.h);
        } else {
            ctx.drawImage(img, this.x - cam.x + ox, this.y - this.h, this.w, this.h);
        }
    }
}

// ── Items lying in level art (INVENTORY-<item>) ───────────────────────────────
// levelSceneItemSprites - the cut-out art of each item a scene draws itself,
// keyed by id, made once per scene like a breakable's. Items whose layer is
// empty have none: the catalog's art is drawn for them.
function levelSceneItemSprites(scene) {
    if (!scene?.map) return {};
    if (!scene.itemSprites) {
        scene.itemSprites = {};
        for (const entry of scene.map.items || []) {
            if (entry.markup) scene.itemSprites[entry.id] = loadSvgImg(entry.markup);
        }
    }
    return scene.itemSprites;
}

// levelMapItems - fresh items for one run of a scene, as WorldItems
// (js/entities/items.js), each the catalog item its layer names (a
// numbered copy, "coin-2", is a coin). notify hears about a name the item
// catalog does not have; the item still lies there, under its own name.
function levelMapItems(scene, notify = null) {
    const sprites = levelSceneItemSprites(scene);
    return (scene?.map?.items || []).map(entry => {
        const item = typeof itemFor === 'function' ? itemFor(entry.name) : null;
        if (!item && notify) notify(`${entry.id}: the item catalog has no "${entry.name}"`);
        return new WorldItem({
            item: item || entry.name, id: entry.id, box: entry.world,
            x: entry.world.x + entry.world.w * 0.5, y: entry.world.y + entry.world.h,
            sprite: sprites[entry.id] || null, spriteWorld: entry.spriteWorld,
            waiting: entry.container?.kind === 'trigger',
        });
    });
}

// levelMapBreakables - fresh breakables for one run of a scene.
function levelMapBreakables(scene) {
    const sprites = levelSceneBreakableSprites(scene);
    return (scene?.map?.breakables || []).map(entry => new LevelBreakable(entry, sprites[entry.id]));
}

// ── Art that stands on the ground (DEPTH-<name>) ─────────────────────────────
// LevelDepthArt - a piece of level art cut out of the background and drawn in
// the depth sort with the characters (draw() in js/rendering/draw.js), so
// whoever's feet are above its bottom edge is drawn behind it, and whoever's
// are below it in front. y is that edge, the line it sorts by, as a crate's
// bottom is. Nothing about it changes in play, so a scene keeps its pieces.
class LevelDepthArt {
    constructor(entry) {
        this.id   = entry.id;
        this.name = entry.name;
        this.y    = entry.line;
        this.spriteWorld = entry.spriteWorld;
        this.sprite = loadSvgImg(entry.markup);
    }

    draw() {
        const img = this.sprite;
        if (!img || !img.naturalWidth) return;
        const r = this.spriteWorld;
        const sx = r.x - cam.x;
        if (sx > W || sx + r.w < 0) return;
        ctx.drawImage(img, sx, r.y, r.w, r.h);
    }
}

// levelSceneDepthArt - a scene's DEPTH- pieces, made the first time they are
// asked for and kept on the scene, like its animations.
function levelSceneDepthArt(scene) {
    if (!scene?.map?.depths?.length) return [];
    if (!scene.depthArt) scene.depthArt = scene.map.depths.map(entry => new LevelDepthArt(entry));
    return scene.depthArt;
}

// levelSceneAnimations - a scene's animated pieces, built the first time they
// are asked for and kept on the scene, so a cached scene does not decode its
// frames again on every restart.
function levelSceneAnimations(scene) {
    if (!scene?.map) return [];
    if (!scene.animations) {
        scene.animations = scene.map.animations
            .filter(entry => entry.frames.length && entry.drawWorld)
            .map(entry => new LevelAnimation(entry));
    }
    return scene.animations;
}

// ── Moving level art (a level design's "animate-layers") ─────────────────────
// How a layer travels from where it is to where it was sent, by the names
// LEVEL_DESIGN_VOCAB.values.ease allows. p and the result run 0 to 1.
const LEVEL_LAYER_EASES = {
    'linear':      p => p,
    'ease-in':     p => p * p * p,
    'ease-out':    p => 1 - (1 - p) ** 3,
    'ease-in-out': p => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2),
};

function levelLayerEase(type, p) {
    return (LEVEL_LAYER_EASES[type] || LEVEL_LAYER_EASES.linear)(Math.max(0, Math.min(1, p)));
}

// ── Effects (ANIMATE.opacity(...), ANIMATE.rotate(...)) ───────────────────────
// What one effect shows at a time t, in seconds of wall clock, as ANIMATE-
// frames are: a lamp keeps swinging under the pause screen. The map read the
// effect (js/level/level-map.js); its slab draws it (LevelLayerSlab below).

// No beat of a blink or flicker is shorter than this, whatever the fps: never
// more than three flashes a second (WCAG 2.3.1).
const LEVEL_EFFECT_MIN_BEAT = 1 / 6;

// A flicker's beats come in a run this long, drawn once per layer and fps,
// then played over and over.
const LEVEL_EFFECT_FLICKER_BEATS = 12;

// levelEffectSettings - how one effect plays in a stage, as { fps, duration }.
// Its own arguments come first (fps:, duration:), then the stage's
// levelMap.animate entry for its name, then "default", then CFG, the way
// ANIMATE- frames read theirs.
function levelEffectSettings(stageData, effect) {
    const config = stageData?.levelMap?.animate || {};
    const settings = { ...config.default, ...config[effect.name] };
    const given = value => (Number.isFinite(value) && value > 0 ? value : null);
    return {
        fps:      given(effect.args.fps) ?? given(settings.fps) ?? CFG.levelAnimateFPS,
        duration: given(effect.args.duration) ?? given(settings.duration) ?? CFG.levelRotateCycle,
    };
}

// levelEffectReducedMotion - whether the player asked for less motion, in
// which case effects hold still at rest.
function levelEffectReducedMotion() {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// levelSeededRandom - a small random seeded by text (mulberry32), so what it
// draws is the same on every run and a check page can draw it too: how a
// flicker's beats fall, how a bar's regulars wander (js/entities/npc.js).
function levelSeededRandom(text) {
    let seed = 2166136261;
    for (let i = 0; i < text.length; i++) seed = Math.imul(seed ^ text.charCodeAt(i), 16777619);
    return () => {
        seed = (seed + 0x6D2B79F5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// levelEffectChanged - a layer's opacity after a change of amount points,
// from base (both 0 to 100). A positive amount raises it, except on a layer at
// 100, which cannot go higher, so there it lowers it; a negative one always
// lowers. The result stays between 0 and 100.
function levelEffectChanged(base, amount) {
    const delta = amount > 0 && base >= 100 ? -amount : amount;
    return Math.max(0, Math.min(100, base + delta));
}

const _levelEffectBeatCache = new WeakMap();

// levelEffectBeats - an opacity effect's beats at an fps, as { frames, values,
// total, beat }: frames[i] is how many frames beat i lasts, values[i] its
// opacity in points, total the frames of the whole run, beat the plain beat.
// A beat is 2/5 of the fps in whole frames, at least 1 and never under
// LEVEL_EFFECT_MIN_BEAT. Beats alternate the layer's own opacity and the
// changed one. One range value blinks: two even beats. Two flicker: each
// change drawn between them, each beat half to one and a half beats long, from
// a random seeded by the layer's id.
function levelEffectBeats(effect, fps) {
    let byFps = _levelEffectBeatCache.get(effect);
    if (!byFps) _levelEffectBeatCache.set(effect, byFps = new Map());
    if (byFps.has(fps)) return byFps.get(fps);

    const base = (effect.baseOpacity ?? 1) * 100;
    const range = effect.args.range || [0];
    const least = Math.max(1, Math.ceil(fps * LEVEL_EFFECT_MIN_BEAT - 1e-9));
    const beat = Math.max(least, Math.round(fps * 2 / 5));
    const frames = [];
    const values = [];
    if (range.length < 2) {
        frames.push(beat, beat);
        values.push(base, levelEffectChanged(base, range[0]));
    } else {
        const random = levelSeededRandom(effect.id);
        const lo = Math.min(range[0], range[1]);
        const hi = Math.max(range[0], range[1]);
        for (let i = 0; i < LEVEL_EFFECT_FLICKER_BEATS; i++) {
            frames.push(Math.max(least, Math.round(beat * (0.5 + random()))));
            values.push(i % 2 === 0 ? base : levelEffectChanged(base, lo + (hi - lo) * random()));
        }
    }
    const beats = { frames, values, total: frames.reduce((sum, n) => sum + n, 0), beat };
    byFps.set(fps, beats);
    return beats;
}

// levelEffectOpacity - an opacity effect's opacity at time t, 0 to 1. The
// clock is counted in whole frames, so it changes in hard steps.
function levelEffectOpacity(effect, t, fps) {
    const { frames, values, total } = levelEffectBeats(effect, fps);
    let frame = Math.floor(t * fps) % total;
    for (let i = 0; i < frames.length; i++) {
        if (frame < frames[i]) return values[i] / 100;
        frame -= frames[i];
    }
    return values[0] / 100;
}

// levelEffectAngle - a rotation's angle at time t, in degrees, clockwise
// positive. both swings out and back either side, slow at the ends (0, +d, 0,
// -d, 0); clock and counter swing out one way and back; 360 or more turns
// round and round at a steady speed. One cycle lasts cycle seconds.
function levelEffectAngle(effect, t, cycle) {
    const degrees = effect.args.degrees || 0;
    if (!(cycle > 0) || !degrees) return 0;
    const phase = ((t / cycle) % 1 + 1) % 1;
    const way = effect.args.direction === 'counter' ? -1 : 1;
    if (degrees >= 360) return way * 360 * phase;
    if (effect.args.direction !== 'clock' && effect.args.direction !== 'counter') {
        return degrees * Math.sin(phase * Math.PI * 2);
    }
    return way * degrees * (1 - Math.cos(phase * Math.PI * 2)) / 2;
}

// ── Scale and zoom (ANIMATE.scale(...), ANIMATE.zoom(...)) ───────────────────
// Both play once from when they start: inside an animated door when the door
// is used, inside a trigger when it fires, anywhere else when the scene is
// entered (js/level/level-runtime.js, effectTime). t is seconds since then.

// levelEffectProgress - how far a scale or a zoom has got at t, 0 (as drawn)
// to 1 (its end), eased: sequence (the default) plays once and holds the end,
// loop starts over, yoyo goes back and forth, hold never moves. A zoom with no
// ease of its own eases in and out, as a camera does.
function levelEffectProgress(effect, t) {
    const duration = effect.timing?.duration;
    if (!(duration > 0) || effect.inactive || !(t > 0)) return 0;
    const p = t / duration;
    const mode = effect.timing?.mode || 'sequence';
    let q;
    if (mode === 'hold') q = 0;
    else if (mode === 'loop') q = p % 1;
    else if (mode === 'yoyo') { const r = p % 2; q = r <= 1 ? r : 2 - r; }
    else q = Math.min(1, p);
    return levelLayerEase(effect.args.ease || (effect.effect === 'zoom' ? 'ease-in-out' : 'linear'), q);
}

// levelEffectScales - a scale's size across and down, as multiples of the
// drawn size, at progress k: one way for 1d, both for 2d.
function levelEffectScales(effect, k) {
    const f = 1 + ((effect.args.factor ?? 1) - 1) * k;
    if (effect.args.type === '1d') return effect.args.orientation === 'y' ? { fx: 1, fy: f } : { fx: f, fy: 1 };
    return { fx: f, fy: f };
}

// levelEffectZoom - how much bigger a zoom shows things at progress k.
function levelEffectZoom(effect, k) {
    return 1 + ((effect.args.factor ?? 1) - 1) * k;
}

// levelEffectCycleSeconds - how long one full cycle of an effect takes: two
// beats of a blink, a flicker's whole run, one swing or turn. 0 for a
// rotation of 0 degrees, which never moves.
function levelEffectCycleSeconds(effect, settings) {
    if (effect.effect === 'rotate') return effect.args.degrees ? settings.duration : 0;
    // A scale gets there once, its delay and duration after it starts; a
    // zoom draws nothing and reports nothing.
    if (effect.effect === 'scale') return effect.inactive ? 0 : (effect.timing?.delay || 0) + (effect.timing?.duration || 0);
    if (effect.effect !== 'opacity') return 0;
    return levelEffectBeats(effect, settings.fps).total / settings.fps;
}

// LevelLayerSlab - one slab of moving layers (see "Moving layers" in
// js/level/level-map.js): the art under them, each layer, and the art above
// each, every image drawn into the slab's one world rect. A layer is a
// design's moved layer, drawn offset, or one of the map's effects, drawn faded
// or turned. scale is the map's, world px per unit of the art.
class LevelLayerSlab {
    constructor(slab, effects = [], scale = { x: 1, y: 1 }) {
        this.rect    = slab.world;
        this.layers  = slab.layers;
        this.slices  = slab.slices.map(markup => (markup ? loadSvgImg(markup) : null));
        this.sprites = slab.sprites.map(markup => loadSvgImg(markup));
        this.effects = new Map(effects.filter(effect => slab.layers.includes(effect.id))
                                      .map(effect => [effect.id, effect]));
        this.scale   = scale;
    }

    images() {
        return [...this.slices, ...this.sprites].filter(Boolean);
    }

    // draw - over the background, in paint order. offsets maps a layer id to
    // { x, y }, how far it is from where the art draws it, in world px. A layer
    // never leaves the rect, since the rect was sized to the furthest it goes.
    // clock is { t, still, settings(effect), timeOf(effect) }: the wall-clock
    // time, whether effects hold at rest, how each one plays, and the seconds
    // each has been playing, null for one waiting at rest (one in an animated
    // door that has not been used, or in a trigger that has not fired).
    draw(offsets, offsetX, clock = null) {
        const { x, y, w, h } = this.rect;
        const sx = x - offsetX;
        if (sx > W || sx + w < 0) return;
        const put = (img, dx = 0, dy = 0) => {
            if (img && img.naturalWidth) ctx.drawImage(img, sx + dx, y + dy, w, h);
        };
        put(this.slices[0]);
        this.layers.forEach((id, i) => {
            const effect = this.effects.get(id);
            if (effect) {
                this._drawEffect(effect, this.sprites[i], sx, offsetX, clock);
            } else {
                const offset = offsets?.get(id);
                put(this.sprites[i], offset?.x || 0, offset?.y || 0);
            }
            put(this.slices[i + 1]);
        });
    }

    // _drawEffect - one effect's sprite, cut out at full opacity: at its own
    // opacity or the beat's, and turned about its pivot in the art's own
    // units, so a lamp keeps its shape although the game draws the art wider
    // than it is drawn. A turned sprite is clipped to the slab's rect.
    _drawEffect(effect, img, sx, offsetX, clock) {
        if (!img || !img.naturalWidth) return;
        const { y, w, h } = this.rect;
        const time = clock ? (clock.timeOf ? clock.timeOf(effect) : clock.t) : null;
        const still = !clock || clock.still || time === null;
        const settings = clock ? clock.settings(effect) : null;
        ctx.save();
        if (effect.effect === 'opacity') {
            ctx.globalAlpha *= still ? (effect.baseOpacity ?? 1) : levelEffectOpacity(effect, time, settings.fps);
        } else if (effect.effect === 'scale') {
            // Resized about its pivot, in world px: a scale only stretches
            // along the axes, so the art's own units need no care. Under
            // reduced motion one that has started shows its end at once.
            const k = time === null ? 0 : clock.still ? 1 : levelEffectProgress(effect, time);
            const { fx, fy } = levelEffectScales(effect, k);
            if (fx !== 1 || fy !== 1) {
                const px = effect.pivotWorld.x - offsetX;
                const py = effect.pivotWorld.y;
                ctx.beginPath();
                ctx.rect(sx, y, w, h);
                ctx.clip();
                ctx.translate(px, py);
                ctx.scale(fx, fy);
                ctx.translate(-px, -py);
            }
        } else if (effect.effect === 'rotate') {
            const angle = still ? 0 : levelEffectAngle(effect, time, settings.duration);
            if (angle) {
                const { x: kx, y: ky } = this.scale;
                const px = effect.pivotWorld.x - offsetX;
                const py = effect.pivotWorld.y;
                ctx.beginPath();
                ctx.rect(sx, y, w, h);
                ctx.clip();
                ctx.translate(px, py);
                ctx.scale(kx, ky);
                ctx.rotate(angle * Math.PI / 180);
                ctx.scale(1 / kx, 1 / ky);
                ctx.translate(-px, -py);
            }
        }
        ctx.drawImage(img, sx, y, w, h);
        ctx.restore();
    }
}

// levelSceneLayerSlabs - a scene's slabs, turned into images the first time
// they are asked for and kept on the scene, as breakable sprites are.
function levelSceneLayerSlabs(scene) {
    if (!scene?.map?.slabs?.length) return [];
    if (!scene.layerSlabs) {
        scene.layerSlabs = scene.map.slabs.map(slab =>
            new LevelLayerSlab(slab, scene.map.effects || [], scene.map.scale));
    }
    return scene.layerSlabs;
}

// levelSceneLayerImages - every image a scene's slabs draw, to wait on before
// the scene is first shown.
function levelSceneLayerImages(scene) {
    return levelSceneLayerSlabs(scene).flatMap(slab => slab.images());
}
