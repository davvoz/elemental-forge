import { FIRST_WAVE_IN, START_STOCK } from './tuning.js';
import { ENDLESS_FROM, GORGE_WAVES, MARSH_WAVES, WAVES } from './waves.js';

/**
 * The worlds, in the order they open: each its own map, waves and stores
 * to start with, and the world to win before it opens (`after`). A world
 * still being made (`soon`) shows, closed, so the way ahead can be seen.
 * Their names and words are in js/game/text/.
 *
 * @typedef {Object} World
 * @property {string} id
 * @property {string|null} after the world to win first (null: open from the start)
 * @property {string} colour its card's colour
 * @property {boolean} [soon] still being made: shown, not playable
 * @property {string} [map] the map's id (config/map.js)
 * @property {readonly import('./waves.js').Group[][]} [waves] the written waves; the last one won wins the world
 * @property {number} [endlessFrom] after the written waves, they come round again from this one
 * @property {Readonly<Record<string, number>>} [startStock]
 * @property {number} [firstWaveIn] seconds before the first wave
 */

/** @type {readonly World[]} */
export const WORLDS = Object.freeze([
    Object.freeze({
        id: 'valley', after: null, colour: '#d4874c',
        map: 'valley', waves: WAVES, endlessFrom: ENDLESS_FROM, startStock: START_STOCK, firstWaveIn: FIRST_WAVE_IN,
    }),
    Object.freeze({
        id: 'marsh', after: 'valley', colour: '#4f9a92',
        map: 'marsh', waves: MARSH_WAVES, endlessFrom: ENDLESS_FROM, startStock: START_STOCK, firstWaveIn: FIRST_WAVE_IN,
    }),
    Object.freeze({
        id: 'gorge', after: 'marsh', colour: '#b98a4e',
        map: 'gorge', waves: GORGE_WAVES, endlessFrom: ENDLESS_FROM, startStock: START_STOCK, firstWaveIn: FIRST_WAVE_IN,
    }),
]);

/** The first world: where a new player starts. */
export const FIRST_WORLD = WORLDS[0].id;

/** @param {string} id @returns {World|null} */
export function worldOf(id) {
    return WORLDS.find((w) => w.id === id) ?? null;
}
