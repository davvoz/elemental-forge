import { DT } from '../config/tuning.js';
import { updateBuildings } from './buildings.js';
import { buryFallen, updateEnemies } from './enemies.js';
import { updateShots } from './shots.js';
import { updateTowers } from './towers.js';
import { updateWaves } from './waves.js';

/**
 * One tick of the world (1/60 s), in a fixed order. Returns what happened,
 * as events, for the screen and the sound. Once the Heart falls, the world stops.
 * @param {import('./world.js').State} state
 * @returns {object[]}
 */
export function step(state) {
    /** @type {object[]} */
    const events = [];
    if (state.outcome) return events;
    state.tick += 1;
    updateWaves(state, DT, events);
    updateEnemies(state, DT, events);
    updateTowers(state, DT, events);
    updateShots(state, DT, events);
    buryFallen(state, events);
    updateBuildings(state, DT, events);
    return events;
}
