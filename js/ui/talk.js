// js/ui/talk.js - talking to friendly and neutral characters
//
// E: TALK beside one (js/level/level-runtime.js), or TALK on the command line
// (js/ui/parser.js), opens this. The character stops what it is doing, faces
// the player and idles; the player turns to face it; the game stops under the
// message window, which steps the speaker's idle each frame so it keeps
// breathing. "talk:<group>" is reported every time, so a level design can
// wait on it. Afterwards the character waits a second and goes back to what
// it was doing.
//
// What it says is the level design's "talk", keyed by a group name, else a
// character name (any case), else a type, the most specific winning:
//
//   "talk": {
//     "corner-clerk": {
//       "greet": "Help you?",
//       "ask": [{ "say": "Seen anything odd?", "reply": "Only you.", "set": { "asked-clerk": true } }],
//       "bye":  { "say": "Just looking.", "reply": "Suit yourself." }
//     },
//     "neutral": ["Busy.", "Not now."]
//   }
//
// A list of lines: one of them, picked at random, never the same twice
// running for that character. A conversation: the greeting, then the
// questions and the "bye" line, one per line (Up / Down, E to pick, Esc for
// bye); a question's reply, with the question dim above it, and the choices
// again, the ones asked dimmed; a question's "set" gives cases their values
// when it is picked. "bye" types its reply, and confirming closes the window.
//
// A conversation can want its questions asked in order:
//
//   "ask": [{ "name": "boss", "say": "...", "reply": "..." }, ...],
//   "sequence": ["boss", "sent", "key"],
//   "pass": { "reply": "Fine. Wait here.", "fetch": "key", "wait": 1,
//             "give": "Here.", "after": "Go." },
//   "fail": { "reply": "Security!", "flee": "door-secretary" }
//
// The next question in the sequence plays its reply; any other question fails
// at once; "bye" before the end forgets the progress, and nothing has failed.
// The last one asked says pass.reply. Once that window closes the character
// runs off the nearer edge of the view, waits pass.wait seconds (1), runs back
// and says pass.give, handing the item over as taking one does
// ("take:<item>"), then reports "pass:<who>", who its group, else its name.
// With no room it says "Your hands are full." and keeps it; if the player has
// gone when it comes back, it hands it over the next time they talk.
// Afterwards it says pass.after. Asked out of order it says fail.reply in its
// shocked pose, and once that window closes it stands shocked a moment
// (CFG.npcShockTime), runs to the foot of the fail.flee layer and is gone for
// the run, reporting "fail:<who>". While it runs it cannot be talked to; the
// player is free.

const TALK_PLAIN = { friendly: 'They nod and get back to work.', neutral: 'They ignore you.' };
const TALK_BYE   = { say: 'That is all.', reply: '' };
const TALK_RESUME = 1;   // seconds the character waits before going back to what it was doing
const TALK_ASK_MAX = 3;
const TALK_FETCH_WAIT = 1;      // seconds a character fetching something is gone
const TALK_HANDS_FULL = 'Your hands are full.';
const TALK_GIVE = 'Here.';

// talkEntryFor - what a character says, as { key, entry }: the design's
// "talk" entry for its group, else its name (any case), else its type. Null
// when there is none.
function talkEntryFor(talk, npc) {
    if (!talk || typeof talk !== 'object' || Array.isArray(talk) || !npc) return null;
    const keys = Object.keys(talk);
    const named = name => keys.find(key => key.toLowerCase() === String(name || '').toLowerCase());
    const key = (npc.group && keys.includes(npc.group) ? npc.group : null) || named(npc.name) || named(npc.type);
    return key ? { key, entry: talk[key] } : null;
}

// talkLines - an entry's lines, when it is a list of them.
function talkLines(entry) {
    return Array.isArray(entry) ? entry.filter(line => typeof line === 'string' && line.trim()).map(line => line.trim()) : null;
}

// talkConversation - an entry as { greet, ask, bye } when it is a
// conversation, its questions the first TALK_ASK_MAX with a "say", or null.
function talkConversation(entry) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
    const asks = (Array.isArray(entry.ask) ? entry.ask : [])
        .filter(ask => ask && typeof ask === 'object' && typeof ask.say === 'string' && ask.say.trim())
        .slice(0, TALK_ASK_MAX);
    const bye = entry.bye && typeof entry.bye === 'object' && typeof entry.bye.say === 'string' && entry.bye.say.trim()
        ? entry.bye : TALK_BYE;
    return { greet: typeof entry.greet === 'string' ? entry.greet : '', ask: asks, bye };
}

// talkSequence - a conversation's order of questions, and what passing and
// failing it do, as { order, pass, fail }; null for a conversation without
// one.
function talkSequence(entry) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
    const order = Array.isArray(entry.sequence) ? entry.sequence.filter(name => typeof name === 'string' && name.trim()) : [];
    if (!order.length) return null;
    const obj = value => (value && typeof value === 'object' && !Array.isArray(value) ? value : {});
    const text = value => (typeof value === 'string' ? value : '');
    const pass = obj(entry.pass);
    const fail = obj(entry.fail);
    return {
        order,
        pass: { reply: text(pass.reply), fetch: typeof pass.fetch === 'string' && pass.fetch.trim() ? pass.fetch.trim() : null,
                wait: Number.isFinite(pass.wait) && pass.wait >= 0 ? pass.wait : TALK_FETCH_WAIT,
                give: text(pass.give), after: text(pass.after) },
        fail: { reply: text(fail.reply), flee: typeof fail.flee === 'string' && fail.flee.trim() ? fail.flee.trim() : null },
    };
}

// talkSpeakerName - "BAD BARTENDER": the art name in words.
function talkSpeakerName(npc) {
    return commandWords(npc.name).toUpperCase();
}

// _talkPickLine - one of the lines, never the one this character said last.
function _talkPickLine(npc, lines) {
    if (lines.length === 1) return lines[0];
    let i = Math.floor(Math.random() * (lines.length - 1));
    if (i >= npc.lastLine) i++;
    npc.lastLine = i;
    return lines[i];
}

// _talkSay - a line in the message window, the character's name over it and
// its art beside it, breathing.
function _talkSay(npc, extra) {
    GameUI.message({
        name: talkSpeakerName(npc),
        art: npc.getImg(),
        tick: dt => {
            npc.animT += dt;
            GameUI.setArt(npc.getImg());
        },
        ...extra,
    });
}

// npcTalk - talk to a character. False when it cannot be done now (another
// window is open, there is nobody, or it is running off).
function npcTalk(npc, p) {
    if (!npc || !p || GameUI.isOpen() || npc.reaction?.going) return false;
    npcEndMeet(npc);
    npc.stopScript();
    npc.engaged = true;
    npc.bubble = false;
    npc.vx = npc.vy = 0;
    if (npc.state !== 'idle') npc.setState('idle');
    npc._faceTowards(p);
    p.facing = npc.x + npc.w * 0.5 > p.x + p.w * 0.5 ? 1 : -1;
    levelMapEmit('talk', npc.group || npc.name);

    const design = typeof levelDirector !== 'undefined' ? levelDirector?.design : null;
    const found = talkEntryFor(design?.talk, npc);
    const say = extra => _talkSay(npc, extra);
    const end = () => _talkEnd(npc);

    const lines = found ? talkLines(found.entry) : null;
    const talk = found ? talkConversation(found.entry) : null;
    const seq = found ? talkSequence(found.entry) : null;
    // What it came back with while the player was away, or could not hand
    // over for want of room; and what it says once it has.
    if (npc.reaction?.holding) {
        _talkGive(npc, p);
        return true;
    }
    if (seq && npc.reaction?.done === 'pass') {
        say({ text: seq.pass.after || TALK_PLAIN[npc.type] || TALK_PLAIN.neutral, onChoose: end });
        return true;
    }
    if (lines?.length) {
        say({ text: _talkPickLine(npc, lines), onChoose: end });
        return true;
    }
    if (!talk) {
        say({ text: TALK_PLAIN[npc.type] || TALK_PLAIN.neutral, onChoose: end });
        return true;
    }
    const asked = new Set();
    let progress = 0;   // how far into the sequence this conversation is
    const choices = () => [...talk.ask.map(ask => ask.say), talk.bye.say];
    // After a reply, the first question not asked yet is picked to start
    // with, or bye when all have been.
    const firstOpen = () => {
        const i = talk.ask.findIndex((_, n) => !asked.has(n));
        return i >= 0 ? i : talk.ask.length;
    };
    const menu = (text, said) => say({
        text, said, layout: 'list', choices: choices(), marked: [...asked], selected: firstOpen(),
        onChoose: choice => {
            if (choice >= 0 && choice < talk.ask.length) {
                const ask = talk.ask[choice];
                // In order: the next question plays on; the last passes; any
                // other question fails at once, said in the shocked pose.
                if (seq && ask.name !== seq.order[progress]) {
                    npc.shocked = true;
                    say({ said: ask.say, text: seq.fail.reply, onChoose: () => _talkFail(npc, seq) });
                    return;
                }
                asked.add(choice);
                if (ask.set && typeof ask.set === 'object' && typeof levelDirector !== 'undefined' && levelDirector) {
                    levelDirector.setCases(ask.set);
                }
                if (seq && ++progress === seq.order.length) {
                    say({ said: ask.say, text: seq.pass.reply || (typeof ask.reply === 'string' ? ask.reply : ''),
                          onChoose: () => _talkPass(npc, p, seq) });
                    return;
                }
                menu(typeof ask.reply === 'string' ? ask.reply : '', ask.say);
                return;
            }
            if (talk.bye.reply) {
                say({ said: talk.bye.say, text: talk.bye.reply, onChoose: end });
                return;
            }
            end();
        },
    });
    menu(talk.greet, '');
    return true;
}

// _talkEnd - the conversation is over: the character waits a moment, then its
// behavior picks up again.
function _talkEnd(npc) {
    npc.engaged = false;
    npc.queueScript({ wait: TALK_RESUME });
}

// _talkOutcome - "pass:<who>" or "fail:<who>", who the character's group, else
// its name; its own name answers for it too.
function _talkOutcome(npc, kind) {
    if (typeof levelRuntime === 'undefined' || !levelRuntime?.outcome) return;
    levelRuntime.outcome(kind, npc.group || npc.name, npc.group ? [npc.name] : []);
}

// _talkPass - asked in order, the window closed: off it runs to fetch the
// item, off the nearer edge of the view, and back to where it stood, then
// hands it over (_talkGive). With nothing to fetch it has passed at once.
function _talkPass(npc, p, seq) {
    npc.engaged = false;
    if (!seq.pass.fetch) {
        npc.reaction = { done: 'pass' };
        _talkOutcome(npc, 'pass');
        return;
    }
    const home = { x: npc.x, y: npc.y };
    const side = levelDesignNearerSide(npc);
    npc.reaction = { going: true };
    npc.stopScript();
    npc.unheld = true;
    npc.running = true;
    npc.queueScript({ walk: n => levelDesignOffView(n, side), speed: npc.runSpeed, face: 'travel' });
    npc.queueScript({ wait: seq.pass.wait });
    npc.queueScript({ walk: home, speed: npc.runSpeed, face: 'travel' });
    npc.queueScript({ call: n => {
        n.running = false;
        n.unheld = false;
        n.clampToStageField();
        n.reaction = { holding: { item: seq.pass.fetch, give: seq.pass.give } };
        // Back, with the player still in the room: handed over now.
        const who = typeof player !== 'undefined' ? player : null;
        const here = typeof levelRuntime !== 'undefined' && levelRuntime?.stage?.scene === n.stage?.scene;
        if (who && here && !GameUI.isOpen()) _talkGive(n, who);
    } });
}

// _talkGive - the fetched item handed over, as taking one does, then
// "pass:<who>". With no room it says so and keeps it for next time.
function _talkGive(npc, p) {
    const { item, give } = npc.reaction.holding;
    npc.stopScript();
    npc.engaged = true;
    npc._faceTowards(p);
    const def = typeof itemDef === 'function' ? itemDef(item) : null;
    _talkSay(npc, {
        text: give || TALK_GIVE,
        onChoose: () => {
            if (!def || !p.inventory || p.inventory.room(def.id) < 1) {
                _talkSay(npc, { text: TALK_HANDS_FULL, onChoose: () => _talkEnd(npc) });
                return;
            }
            p.inventory.add(def.id, 1);
            levelMapEmit('take', def.id);
            npc.reaction = { done: 'pass' };
            _talkEnd(npc);
            _talkOutcome(npc, 'pass');
        },
    });
}

// _talkFail - asked out of order, the window closed: it stands shocked a
// moment, runs to the foot of its fail.flee layer (or off the view, without
// one) and is gone for the run.
function _talkFail(npc, seq) {
    npc.engaged = false;
    npc.reaction = { going: true };
    npc.stopScript();
    npc.unheld = true;
    const scene = npc.stage?.scene;
    const box = seq.fail.flee && typeof levelMapLayerBox === 'function' ? levelMapLayerBox(scene, seq.fail.flee) : null;
    if (seq.fail.flee && !box) console.warn('[talk] %s: no layer "%s" here to run to, so it runs off the view', npc.name, seq.fail.flee);
    npc.queueScript({ wait: CFG.npcShockTime });
    npc.queueScript({ call: n => {
        n.shocked = false;
        n.running = true;
    } });
    npc.queueScript({
        walk: n => (box ? { x: box.x + box.w * 0.5 - n.w * 0.5, y: box.y + box.h - n.h } : levelDesignOffView(n, levelDesignNearerSide(n))),
        speed: npc.runSpeed, face: 'travel',
    });
    npc.queueScript({ call: n => {
        n.running = false;
        n.reaction = { done: 'fail' };
        if (typeof levelRuntime !== 'undefined' && levelRuntime?.removeNpc) levelRuntime.removeNpc(scene, n);
        _talkOutcome(n, 'fail');
    } });
}
