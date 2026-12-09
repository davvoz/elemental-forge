import { BASE_MATERIALS } from '../config/materials.js';
import { COSTS, EARLY_PER_ESSENCE, EXTRACT_EVERY, EXTRACTOR_HP, FRAME, OUTPOST_HP } from '../config/tuning.js';
import { combine } from './alchemy.js';
import { learnMaterial, learnReactions } from './codex.js';
import { gridFor, tileAt } from './grid.js';
import { canAfford, costOf, give, pay } from './stock.js';
import { towerSpec } from './towerSpec.js';
import { openUnlocks } from './unlocks.js';
import { startWave, waveOn } from './waves.js';
import { newId, siteKind } from './world.js';

/**
 * Everything the player can do, as functions on the state. Each answers
 * {ok: true} or {ok: false, reason, params} (the reason's id: the screen
 * says it in the player's language, js/game/text/), and tells what happened
 * in `events`.
 *
 * @typedef {{ok: true} | {ok: false, reason: string, params?: Record<string, number>}} Result
 * @typedef {import('./world.js').State} State
 */

const OK = Object.freeze({ ok: true });
const no = (reason, params = {}) => ({ ok: false, reason, params });
const MATERIAL_OF_NODE = Object.fromEntries(BASE_MATERIALS.filter((m) => m.node).map((m) => [m.node, m.id]));

/** How many ingredients the forge takes now. @param {State} state */
export function forgeSlots(state) {
    return state.unlocked.thirdSlot ? 3 : 2;
}

/**
 * Mixes materials at the forge: one of each goes in, one of the result comes out.
 * @param {State} state @param {string[]} ids @param {object[]} events
 * @returns {Result}
 */
export function forge(state, ids, events) {
    const max = forgeSlots(state);
    if (ids.length < 2 || ids.length > max) return max === 2 ? no('forgeTwo') : no('forgeRange', { max });
    if (ids.some((id) => !state.materials[id])) return no('unknownMaterial');
    const cost = costOf(ids);
    if (!canAfford(state.stock, cost)) return no('notEnough');
    const { material, fired } = combine(ids.map((id) => state.materials[id].props));
    pay(state.stock, cost);
    const learnt = learnMaterial(state, material);
    const newReactions = learnReactions(state, fired);
    give(state.stock, learnt.material.id);
    state.stats.forged += 1;
    events.push({ type: 'forged', material: learnt.material.id, isNew: learnt.isNew, fired, newReactions });
    return OK;
}

/** @param {State} state @param {object[]} events @returns {Result} */
export function buildExtractor(state, x, y, events) {
    if (siteKind(state, x, y) !== 'extractor') return no('extractorSite');
    if (!canAfford(state.stock, COSTS.extractor)) return no('notEnough');
    pay(state.stock, COSTS.extractor);
    const node = tileAt(gridFor(state.mapId), x, y).node;
    const building = { id: newId(state), kind: 'extractor', x, y, hp: EXTRACTOR_HP, maxHp: EXTRACTOR_HP, burning: 0, material: MATERIAL_OF_NODE[node], timer: EXTRACT_EVERY };
    state.buildings.push(building);
    events.push({ type: 'built', id: building.id, kind: 'extractor', x, y });
    openUnlocks(state, events);
    return OK;
}

/** @param {State} state @param {object[]} events @returns {Result} */
export function buildOutpost(state, x, y, events) {
    if (!state.unlocked.outpost) return no('outpostLocked');
    if (siteKind(state, x, y) !== 'site') return no('outpostSite');
    if (!canAfford(state.stock, COSTS.outpost)) return no('notEnough');
    pay(state.stock, COSTS.outpost);
    const building = { id: newId(state), kind: 'outpost', x, y, hp: OUTPOST_HP, maxHp: OUTPOST_HP, burning: 0 };
    state.buildings.push(building);
    events.push({ type: 'built', id: building.id, kind: 'outpost', x, y });
    return OK;
}

/** A tower's numbers from its materials. @param {State} state @param {string[]} materials */
export function specOf(state, materials) {
    const [structure, mechanism, core] = materials.map((id) => state.materials[id].props);
    return towerSpec(structure, mechanism, core);
}

/** The frame of the next tower: Stone, more for every few towers standing. @param {State} state */
export function frameCost(state) {
    const towers = state.buildings.filter((b) => b.kind === 'tower').length;
    return { [FRAME.material]: FRAME.base + Math.floor(towers / FRAME.framePer) };
}

/** What the next tower made of these materials costs: the materials and its frame. @param {State} state @param {string[]} materials */
export function towerCost(state, materials) {
    const cost = costOf(materials);
    for (const [id, n] of Object.entries(frameCost(state))) cost[id] = (cost[id] ?? 0) + n;
    return cost;
}

/**
 * Builds a tower from three materials: structure, mechanism, core.
 * @param {State} state @param {string[]} materials @param {object[]} events
 * @returns {Result}
 */
export function buildTower(state, x, y, materials, events) {
    if (materials.length !== 3 || materials.some((id) => !state.materials[id])) return no('towerParts');
    if (siteKind(state, x, y) !== 'site') return no('towerSite');
    const cost = towerCost(state, materials);
    if (!canAfford(state.stock, cost)) return no('notEnough');
    pay(state.stock, cost);
    const spec = specOf(state, materials);
    const building = {
        id: newId(state), kind: 'tower', x, y, hp: spec.hp, maxHp: spec.hp, burning: 0,
        materials: [...materials], spec, cooldown: 0, target: null, held: 0, auraTimer: 0,
    };
    state.buildings.push(building);
    events.push({ type: 'built', id: building.id, kind: 'tower', x, y });
    return OK;
}

/**
 * What taking a building down gives back: what it was made of (a tower's
 * frame is lost). @param {import('./world.js').Building} building
 * @returns {Record<string, number>}
 */
export function refundOf(building) {
    return building.kind === 'tower' ? costOf(building.materials) : { ...COSTS[building.kind] };
}

/**
 * Takes a building down and gives back what it was made of (a tower's frame
 * is lost): experimenting costs little.
 * @param {State} state @param {number} id @param {object[]} events @returns {Result}
 */
export function dismantle(state, id, events) {
    const index = state.buildings.findIndex((b) => b.id === id);
    if (index < 0) return no('nothingToTakeDown');
    const [building] = state.buildings.splice(index, 1);
    const refund = refundOf(building);
    for (const [material, n] of Object.entries(refund)) give(state.stock, material, n);
    events.push({ type: 'dismantled', id, kind: building.kind, x: building.x, y: building.y, refund });
    return OK;
}

/** Brings the next wave now, for a bonus of Essence: one at a time, when the last is over. @param {State} state @param {object[]} events @returns {Result} */
export function callWave(state, events) {
    if (state.outcome) return no('gameOver');
    if (waveOn(state)) return no('waveOn');
    const bonus = Math.floor(state.wave.timer / EARLY_PER_ESSENCE);
    if (bonus > 0) give(state.stock, 'essence', bonus);
    startWave(state, events);
    events.push({ type: 'called', bonus });
    return OK;
}
