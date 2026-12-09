import { UNLOCKS } from '../config/tuning.js';

/**
 * What opens as the game goes on (see UNLOCKS): once open, it stays open,
 * whatever falls or is taken down later.
 *
 * @typedef {import('./world.js').State} State
 */

/** Has the game come as far as the unlock asks? @param {State} state @param {typeof UNLOCKS[number]} unlock */
function due(state, unlock) {
    if (unlock.wave !== undefined) return state.wave.number >= unlock.wave;
    const gathered = new Set(state.buildings.filter((b) => b.kind === 'extractor').map((b) => b.material));
    return (unlock.extractors ?? []).every((material) => gathered.has(material));
}

/** Opens what is due and not yet open, and says so. @param {State} state @param {object[]} events */
export function openUnlocks(state, events) {
    for (const unlock of UNLOCKS) {
        if (state.unlocked[unlock.id] || !due(state, unlock)) continue;
        state.unlocked[unlock.id] = true;
        events.push({ type: 'unlocked', id: unlock.id });
    }
}
