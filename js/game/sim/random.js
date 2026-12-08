import { Rng } from '../../core/Rng.js';

/**
 * The game's random choices, from the generator kept in the state (so a
 * saved game goes on as it would have).
 */
const rng = new Rng(1);

/** @param {{rng: number}} state @param {number} probability */
export function chance(state, probability) {
    if (probability <= 0) return false;
    rng.state = state.rng;
    const yes = rng.chance(probability);
    state.rng = rng.state;
    return yes;
}
