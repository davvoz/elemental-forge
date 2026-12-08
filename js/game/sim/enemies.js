import { ENEMIES } from '../config/enemies.js';
import { BUILDING_FIRE, STATUS } from '../config/tuning.js';
import { gridFor, pointAlong, routeOf, tileAt } from './grid.js';
import { speedOf, tickStatus } from './hits.js';
import { give } from './stock.js';

/**
 * The enemies' step: they suffer what burns and poisons them, walk their
 * route (flooded path soaks them), smash and set fire to the buildings
 * beside it, and hurt the Heart if they reach it. The fallen leave Essence.
 *
 * @typedef {import('./world.js').State} State
 */

/** How near a hot enemy sets an oily tower alight: beside the path (1 tile), not across a corner. */
const IGNITE_RANGE = 1.2;

function nearestBuilding(state, enemy, range) {
    let best = null;
    let bestDistance = range;
    for (const b of state.buildings) {
        const d = Math.hypot(b.x - enemy.x, b.y - enemy.y);
        if (d <= bestDistance) [best, bestDistance] = [b, d];
    }
    return best;
}

function smash(state, enemy, dt, events) {
    const { smash: attack } = ENEMIES[enemy.type];
    if (!attack || speedOf(enemy) === 0) return;
    enemy.smashTimer -= dt;
    if (enemy.smashTimer > 0) return;
    const target = nearestBuilding(state, enemy, attack.range);
    if (!target) return;
    enemy.smashTimer = 1 / attack.rate;
    target.hp -= attack.damage;
    target.hitBy = enemy.type;
    events.push({ type: 'smash', id: enemy.id, enemy: enemy.type, building: target.id, x: target.x, y: target.y, from: { x: enemy.x, y: enemy.y }, damage: attack.damage });
}

/** A hot enemy sets the oily towers beside it alight. */
function setAlight(state, enemy, events) {
    if (!ENEMIES[enemy.type].hot || enemy.status.wet > 0) return;
    for (const b of state.buildings) {
        if (b.kind !== 'tower' || !b.spec.flammable || b.burning > 0) continue;
        if (Math.hypot(b.x - enemy.x, b.y - enemy.y) > IGNITE_RANGE) continue;
        b.burning = BUILDING_FIRE.seconds;
        b.hitBy = 'fire';
        events.push({ type: 'ignited', building: b.id, x: b.x, y: b.y });
    }
}

/** Walks one enemy on its route; true when it got to the Heart. */
function walk(state, enemy, dt) {
    const grid = gridFor(state.mapId);
    const route = routeOf(grid, enemy);
    enemy.s += speedOf(enemy) * dt;
    const at = pointAlong(route, enemy.s);
    enemy.x = at.x;
    enemy.y = at.y;
    soakInBog(grid, enemy);
    return enemy.s >= route.length;
}

/** Flooded path soaks what walks it (what flies stays dry). */
function soakInBog(grid, enemy) {
    if (ENEMIES[enemy.type].flying || !tileAt(grid, Math.round(enemy.x), Math.round(enemy.y))?.wet) return;
    enemy.status.wet = Math.max(enemy.status.wet ?? 0, STATUS.bogSoak);
}

function leak(state, enemy, events) {
    const { leak: amount } = ENEMIES[enemy.type];
    state.heart.hp = Math.max(0, state.heart.hp - amount);
    state.stats.leaked += 1;
    events.push({ type: 'leaked', id: enemy.id, amount });
    if (state.heart.hp <= 0 && !state.outcome) {
        state.outcome = 'lost';
        events.push({ type: 'defeat' });
    }
}

/** @param {State} state @param {number} dt @param {object[]} events */
export function updateEnemies(state, dt, events) {
    const arrived = new Set();
    for (const enemy of state.enemies) {
        tickStatus(enemy, dt, events);
        if (enemy.hp <= 0) continue;
        if (walk(state, enemy, dt)) {
            arrived.add(enemy);
            continue;
        }
        smash(state, enemy, dt, events);
        setAlight(state, enemy, events);
    }
    for (const enemy of arrived) leak(state, enemy, events);
    if (arrived.size > 0) state.enemies = state.enemies.filter((e) => !arrived.has(e));
}

/** Takes the fallen away; each leaves its Essence. @param {State} state */
export function buryFallen(state, events) {
    if (!state.enemies.some((e) => e.hp <= 0)) return;
    for (const enemy of state.enemies) {
        if (enemy.hp > 0) continue;
        const { essence } = ENEMIES[enemy.type];
        give(state.stock, 'essence', essence);
        state.stats.kills += 1;
        events.push({ type: 'killed', id: enemy.id, enemy: enemy.type, essence, x: enemy.x, y: enemy.y });
    }
    state.enemies = state.enemies.filter((e) => e.hp > 0);
}
