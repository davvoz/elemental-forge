import { ENEMIES } from '../config/enemies.js';
import { REACTION } from '../config/reactions.js';
import { FINAL_WAVE } from '../config/waves.js';

/**
 * What the world's events say on screen: the short messages at the top of
 * the valley (discoveries, waves, alarms), and the sound each event makes.
 */

const GOLD = '#ffcf3f';
const RED = '#ff8a8a';
const VIOLET = '#d9a8ff';

/** The messages for one event (most say nothing). @returns {{text: string, colour: string}[]} */
export function messagesFor(state, event) {
    switch (event.type) {
        case 'forged': return forgedMessages(state, event);
        case 'wave': return [{ text: event.number > FINAL_WAVE ? `Wave ${event.number}: they keep coming` : `Wave ${event.number} of ${FINAL_WAVE}`, colour: '#ffffff' }];
        case 'unlocked': return [{ text: event.text, colour: GOLD }];
        case 'called': return event.bonus > 0 ? [{ text: `Called early: +${event.bonus} Essence`, colour: VIOLET }] : [];
        case 'leaked': return [{ text: 'The Heart is hit!', colour: RED }];
        case 'destroyed': return event.kind === 'tower' ? [{ text: 'A tower fell! Its materials are lost.', colour: RED }] : [{ text: `An ${event.kind} fell!`, colour: RED }];
        case 'ignited': return [{ text: 'An oily tower caught fire!', colour: '#ff9a3c' }];
        case 'victory': return [{ text: 'The valley holds!', colour: GOLD }];
        case 'spawned': return firstSighting(state, event);
        default: return [];
    }
}

function forgedMessages(state, event) {
    const out = [];
    for (const id of event.newReactions) out.push({ text: `Reaction found: ${REACTION[id].name}. ${REACTION[id].text}`, colour: VIOLET });
    if (event.isNew) out.push({ text: `New material: ${state.materials[event.material].name}!`, colour: GOLD });
    return out;
}

const seen = new WeakMap();
/** The first of each kind of enemy in a game is announced, with its weakness. */
function firstSighting(state, event) {
    if (!seen.has(state)) seen.set(state, new Set());
    const known = seen.get(state);
    if (known.has(event.enemy)) return [];
    known.add(event.enemy);
    const kind = ENEMIES[event.enemy];
    return [{ text: `${kind.name}: ${kind.text}`, colour: RED }];
}

/** The sound of each event (by name, config/sounds.js), or null. */
const CUES = Object.freeze({
    forged: 'forge',
    wave: 'wave',
    unlocked: 'unlock',
    built: 'build',
    dismantled: 'back',
    gathered: null,
    killed: 'pop',
    leaked: 'alarm',
    destroyed: 'crumble',
    ignited: 'ignite',
    victory: 'victory',
    defeat: 'defeat',
    arc: 'zap',
    burst: 'boom',
    nova: 'whoosh',
    roots: 'rustle',
    spray: 'splash',
    smash: 'thud',
});

const SHOTS = Object.freeze({ bolt: 'twang', pellet: 'tick', shell: 'lob' });
const REACTION_CUES = Object.freeze({ shatter: 'shatter', conduct: 'zap', freeze: 'chill', flare: 'ignite', steam: 'hiss', quench: 'hiss', crit: 'clang' });

/** @returns {string|null} */
export function cueFor(event) {
    if (event.type === 'launched') return SHOTS[event.kind] ?? null;
    if (event.type === 'reaction') return REACTION_CUES[event.id] ?? null;
    if (event.type === 'forged') return event.isNew || event.newReactions.length > 0 ? 'discover' : 'forge';
    return CUES[event.type] ?? null;
}
