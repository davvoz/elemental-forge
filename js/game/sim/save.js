import { FIRST_WORLD, worldOf } from '../config/worlds.js';
import { identify } from './alchemy.js';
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

const ROMAN = Object.freeze({ II: 1, III: 2, IV: 3, V: 4, VI: 5, VII: 6, VIII: 7, IX: 8, X: 9 });

/** The numeral at the end of a version 1 name ("Bedrock II": 1), 0 for none. */
function numeralOf(name) {
    const words = String(name ?? '').split(' ');
    const last = words.at(-1);
    if (words.length < 2) return 0;
    if (ROMAN[last]) return ROMAN[last];
    return /^\d+$/.test(last) ? Number(last) - 1 : 0;
}

/** Version 1 kept each material's English name: name it again from its properties, keeping its numeral. */
function upgradeV1(state) {
    for (const m of Object.values(state.materials)) {
        m.naming = identify(m.props).naming;
        m.numeral = numeralOf(m.name);
        delete m.name;
    }
    state.version = 2;
    return state;
}

/**
 * The game in a save, or null when it is not one this version can play.
 * @param {any} data @returns {import('./world.js').State|null}
 */
export function fromSave(data) {
    if (!data || typeof data !== 'object') return null;
    // games from before the worlds were all in the first one
    const world = worldOf(data.worldId ?? FIRST_WORLD);
    if (!world || world.soon || data.mapId !== world.map) return null;
    if (!Array.isArray(data.buildings) || !data.materials || !data.stock) return null;
    if (data.version !== 1 && data.version !== STATE_VERSION) return null;
    const state = structuredClone(data);
    state.worldId = world.id;
    if (state.version === 1) upgradeV1(state);
    for (const b of state.buildings) {
        if (b.kind !== 'tower') continue;
        if (!b.materials?.every((id) => state.materials[id])) return null;
        b.spec = specOf(state, b.materials);
        b.maxHp = b.spec.hp;
        b.hp = Math.min(b.hp, b.maxHp);
    }
    return state;
}
