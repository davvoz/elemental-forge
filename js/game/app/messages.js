import { TEXT } from '../config/palette.js';
import { finalWave } from '../sim/waves.js';
import { enemyName, enemyText, materialName, reactionName, reactionText, t, unlockText } from '../text/i18n.js';

/**
 * What the world's events say on screen: the short messages at the top of
 * the valley (discoveries, waves, alarms), in the player's language, and
 * the sound each event makes.
 */

const GOLD = TEXT.gold;
const RED = TEXT.bad;
const VIOLET = TEXT.reaction;

/** The messages for one event (most say nothing). @returns {{text: string, colour: string}[]} */
export function messagesFor(state, event) {
    switch (event.type) {
        case 'forged': return forgedMessages(state, event);
        case 'wave': return [{ text: waveText(state, event.number), colour: '#ffffff' }];
        case 'unlocked': return [{ text: unlockText(event.id), colour: GOLD }];
        case 'called': return event.bonus > 0 ? [{ text: t('msg.called', { n: event.bonus }), colour: VIOLET }] : [];
        case 'leaked': return [{ text: t('msg.leaked'), colour: RED }];
        case 'destroyed': return [{ text: fellText(event), colour: RED }];
        case 'dismantled': return [{ text: t('msg.dismantled', { cost: refundText(state, event.refund) }), colour: TEXT.good }];
        case 'ignited': return [{ text: t('msg.ignited'), colour: '#ff9a3c' }];
        case 'gates': return [{ text: t('msg.gates'), colour: GOLD }];
        case 'victory': return [{ text: t('msg.victory'), colour: GOLD }];
        case 'spawned': return firstSighting(state, event);
        default: return [];
    }
}

/** "2 Wood, 2 Stone". */
function refundText(state, refund) {
    return Object.entries(refund).map(([id, n]) => `${n} ${materialName(state.materials[id])}`).join(', ');
}

const FELL = Object.freeze({ tower: 'msg.towerFell', extractor: 'msg.extractorFell', outpost: 'msg.outpostFell' });

/** A building fell: which, and what brought it down (an enemy, or fire), when known. */
function fellText(event) {
    const fell = t(FELL[event.kind] ?? 'msg.towerFell');
    if (!event.by) return fell;
    const name = event.by === 'fire' ? t('msg.byFire') : enemyName(event.by);
    return `${fell} ${t('msg.culprit', { name })}`;
}

function waveText(state, number) {
    const total = finalWave(state);
    return number > total ? t('msg.waveEndless', { n: number }) : t('msg.wave', { n: number, total });
}

function forgedMessages(state, event) {
    const out = [];
    for (const id of event.newReactions) out.push({ text: t('msg.reaction', { name: reactionName(id), text: reactionText(id) }), colour: VIOLET });
    if (event.isNew) out.push({ text: t('msg.newMaterial', { name: materialName(state.materials[event.material]) }), colour: GOLD });
    return out;
}

const seen = new WeakMap();
/** The first of each kind of enemy in a game is announced, with its weakness. */
function firstSighting(state, event) {
    if (!seen.has(state)) seen.set(state, new Set());
    const known = seen.get(state);
    if (known.has(event.enemy)) return [];
    known.add(event.enemy);
    return [{ text: t('msg.sighting', { name: enemyName(event.enemy), text: enemyText(event.enemy) }), colour: RED }];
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
    gates: 'clang',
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
