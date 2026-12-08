import { MAPS } from '../config/map.js';
import { specOf } from './commands.js';
import { STATE_VERSION } from './world.js';

/**
 * A game to keep and to take up again. The state is plain data; only the
 * towers' numbers are left out, and worked out again from their materials on
 * loading (so a tuned game keeps its towers up to date).
 */

/** @param {import('./world.js').State} state @returns {object} */
export function toSave(state) {
    return {
        ...state,
        buildings: state.buildings.map((b) => {
            const copy = { ...b };
            delete copy.spec;
            return copy;
        }),
    };
}

/**
 * The game in a save, or null when it is not one this version can play.
 * @param {any} data @returns {import('./world.js').State|null}
 */
export function fromSave(data) {
    if (!data || typeof data !== 'object' || data.version !== STATE_VERSION || !MAPS[data.mapId]) return null;
    if (!Array.isArray(data.buildings) || !data.materials || !data.stock) return null;
    const state = structuredClone(data);
    for (const b of state.buildings) {
        if (b.kind !== 'tower') continue;
        if (!b.materials?.every((id) => state.materials[id])) return null;
        b.spec = specOf(state, b.materials);
        b.maxHp = b.spec.hp;
        b.hp = Math.min(b.hp, b.maxHp);
    }
    return state;
}
