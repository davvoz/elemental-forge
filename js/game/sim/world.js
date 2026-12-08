import { HEART, TERRITORY } from '../config/tuning.js';
import { FIRST_WORLD, worldOf } from '../config/worlds.js';
import { baseMaterials } from './alchemy.js';
import { gridFor, tileAt } from './grid.js';

/**
 * The state of one game: plain data, all of it saved as it is (sim/save.js).
 * Everything that changes it lives in sim/; nothing here knows of screens.
 *
 * @typedef {import('./alchemy.js').Material} Material
 * @typedef {Object} Building
 * @property {number} id
 * @property {string} kind 'extractor', 'outpost' or 'tower'
 * @property {number} x
 * @property {number} y
 * @property {number} hp
 * @property {number} maxHp
 * @property {number} burning seconds of fire left
 * @property {string} [hitBy] what hurt it last: an enemy's type, or 'fire'
 * @property {string} [material] an extractor's material
 * @property {number} [timer] an extractor's seconds to the next unit
 * @property {string[]} [materials] a tower's structure, mechanism and core
 * @property {import('./towerSpec.js').TowerSpec} [spec] a tower's numbers (worked out again on loading)
 * @property {number} [cooldown]
 * @property {number|null} [target] a beam's enemy
 * @property {number} [held] seconds a beam has held its enemy
 * @property {number} [auraTimer]
 *
 * @typedef {Object} Enemy
 * @property {number} id
 * @property {string} type
 * @property {number} wave the wave it came with (0: none)
 * @property {number} hp
 * @property {number} maxHp
 * @property {number} [route] the portal it came out of, as the map lists them (none in old saves: the first)
 * @property {number} s distance walked along its route
 * @property {number} x
 * @property {number} y
 * @property {Record<string, number>} status seconds (wet, oiled, frozen, stunned, chilled), and burn/poison/slow strengths
 * @property {number} smashTimer
 *
 * @typedef {Object} State
 * @property {number} version
 * @property {string} worldId the world played (config/worlds.js)
 * @property {string} mapId its map
 * @property {number} seed
 * @property {number} rng the generator's state
 * @property {number} tick
 * @property {{hp: number, maxHp: number}} heart
 * @property {Record<string, number>} stock
 * @property {Record<string, Material>} materials every material known: the base ones and those made
 * @property {{reactions: string[], materials: string[]}} codex what was discovered, in order
 * @property {Building[]} buildings
 * @property {Enemy[]} enemies
 * @property {object[]} shots
 * @property {{number: number, timer: number, spawns: object[]}} wave
 * @property {Record<string, boolean>} unlocked
 * @property {null|'lost'} outcome
 * @property {boolean} won the final wave was beaten (the game goes on)
 * @property {number} nextId
 * @property {{kills: number, forged: number, leaked: number}} stats
 */

/** 2: materials keep how they are named, not an English name. */
export const STATE_VERSION = 2;

/**
 * A new game in a world. What was found in earlier games (`known`: the
 * reactions seen and the materials made) is known from the start; the
 * stores start as the world says.
 * @param {{seed?: number, worldId?: string, known?: {reactions: string[], materials: Material[]}}} [options]
 * @returns {State}
 */
export function createWorld({ seed = 1, worldId = FIRST_WORLD, known = { reactions: [], materials: [] } } = {}) {
    const world = worldOf(worldId);
    if (!world || world.soon) throw new Error(`no world ${worldId} to play`);
    gridFor(world.map);
    const materials = Object.fromEntries(baseMaterials().map((m) => [m.id, m]));
    for (const m of known.materials) materials[m.id] = structuredClone(m);
    return {
        version: STATE_VERSION,
        worldId,
        mapId: world.map,
        seed,
        rng: seed >>> 0 || 1,
        tick: 0,
        heart: { hp: HEART.hp, maxHp: HEART.hp },
        stock: { ...world.startStock },
        materials,
        codex: { reactions: [...known.reactions], materials: known.materials.map((m) => m.id) },
        buildings: [],
        enemies: [],
        shots: [],
        wave: { number: 0, timer: world.firstWaveIn, spawns: [] },
        unlocked: { outpost: false, thirdSlot: false },
        outcome: null,
        won: false,
        nextId: 1,
        stats: { kills: 0, forged: 0, leaked: 0 },
    };
}

/** A new id for a building, an enemy or a shot. @param {State} state */
export function newId(state) {
    const id = state.nextId;
    state.nextId += 1;
    return id;
}

/** @param {State} state @returns {Building|null} */
export function buildingAt(state, x, y) {
    return state.buildings.find((b) => b.x === x && b.y === y) ?? null;
}

/** The centres the land is claimed round, and how far. @param {State} state */
export function claims(state) {
    const grid = gridFor(state.mapId);
    /** @type {{x: number, y: number, r: number}[]} */
    const list = [{ x: grid.heart.x, y: grid.heart.y, r: TERRITORY.heart }];
    for (const b of state.buildings) if (b.kind === 'outpost') list.push({ x: b.x, y: b.y, r: TERRITORY.outpost });
    return list;
}

/** Is this tile the player's land? @param {State} state */
export function inTerritory(state, x, y) {
    return claims(state).some((c) => Math.hypot(c.x - x, c.y - y) <= c.r);
}

/**
 * What may be built on a tile: 'extractor' on a free node, 'site' on free
 * grass (a tower or an outpost), null otherwise. Outside the territory: null.
 * @param {State} state
 */
export function siteKind(state, x, y) {
    const tile = tileAt(gridFor(state.mapId), x, y);
    if (!tile || tile.ground !== 'grass' || buildingAt(state, x, y) || !inTerritory(state, x, y)) return null;
    return tile.node ? 'extractor' : 'site';
}
