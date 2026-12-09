import { BUILDING_FIRE, EXTRACT_EVERY } from '../config/tuning.js';
import { give } from './stock.js';

/**
 * The buildings' step: extractors gather, fires burn, living towers heal,
 * and what is broken falls (a tower's materials are lost with it).
 *
 * @typedef {import('./world.js').State} State
 */

function gather(state, building, dt, events) {
    building.timer -= dt;
    if (building.timer > 0) return;
    building.timer += EXTRACT_EVERY;
    if (give(state.stock, building.material) > 0) events.push({ type: 'gathered', id: building.id, material: building.material, x: building.x, y: building.y });
}

/** @param {State} state @param {number} dt @param {object[]} events */
export function updateBuildings(state, dt, events) {
    for (const b of state.buildings) {
        if (b.kind === 'extractor') gather(state, b, dt, events);
        if (b.burning > 0) {
            b.hp -= BUILDING_FIRE.dps * dt;
            b.hitBy = 'fire';
            b.burning = Math.max(0, b.burning - dt);
        }
        if (b.kind === 'tower' && b.spec.regen > 0) b.hp = Math.min(b.maxHp, b.hp + b.spec.regen * dt);
    }
    if (!state.buildings.some((b) => b.hp <= 0)) return;
    for (const b of state.buildings) {
        if (b.hp <= 0) events.push({ type: 'destroyed', id: b.id, kind: b.kind, x: b.x, y: b.y, by: b.hitBy ?? null });
    }
    state.buildings = state.buildings.filter((b) => b.hp > 0);
}
