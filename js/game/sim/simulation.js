import { DT } from '../config/tuning.js';
import { updateBuildings } from './buildings.js';
import { buryFallen, updateEnemies } from './enemies.js';
import { updateShots } from './shots.js';
import { updateTowers } from './towers.js';
import { gatesMoved, openWays, updateWaves } from './waves.js';

/**
 * One tick of the world (1/60 s), in a fixed order. Returns what happened,
 * as events, for the screen and the sound. Once the Heart falls, the world stops.
 * Where the path forks at gates, it says when they move between waves.
 * `waveWaits`: the waves stand still (the clock to the next one too), the
 * rest goes on: for a new player being shown round before the first.
 * @param {import('./world.js').State} state
 * @param {{waveWaits?: boolean}} [options]
 * @returns {object[]}
 */
export function step(state, { waveWaits = false } = {}) {
    /** @type {object[]} */
    const events = [];
    if (state.outcome) return events;
    state.tick += 1;
    const gates = openWays(state);
    if (!waveWaits) updateWaves(state, DT, events);
    updateEnemies(state, DT, events);
    updateTowers(state, DT, events);
    updateShots(state, DT, events);
    buryFallen(state, events);
    updateBuildings(state, DT, events);
    gatesMoved(state, gates, events);
    return events;
}
