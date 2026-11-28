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

const TALK_PLAIN = { friendly: 'They nod and get back to work.', neutral: 'They ignore you.' };
const TALK_BYE   = { say: 'That is all.', reply: '' };
const TALK_RESUME = 1;   // seconds the character waits before going back to what it was doing
const TALK_ASK_MAX = 3;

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

// npcTalk - talk to a character. False when it cannot be done now (another
// window is open, or there is nobody).
function npcTalk(npc, p) {
    if (!npc || !p || GameUI.isOpen()) return false;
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
    const say = extra => GameUI.message({
        name: talkSpeakerName(npc),
        art: npc.getImg(),
        tick: dt => {
            npc.animT += dt;
            GameUI.setArt(npc.getImg());
        },
        ...extra,
    });
    const end = () => _talkEnd(npc);

    const lines = found ? talkLines(found.entry) : null;
    const talk = found ? talkConversation(found.entry) : null;
    if (lines?.length) {
        say({ text: _talkPickLine(npc, lines), onChoose: end });
        return true;
    }
    if (!talk) {
        say({ text: TALK_PLAIN[npc.type] || TALK_PLAIN.neutral, onChoose: end });
        return true;
    }
    const asked = new Set();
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
                asked.add(choice);
                if (ask.set && typeof ask.set === 'object' && typeof levelDirector !== 'undefined' && levelDirector) {
                    levelDirector.setCases(ask.set);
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
