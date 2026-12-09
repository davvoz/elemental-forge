import { ENEMIES } from '../config/enemies.js';
import { WAVE_GAP } from '../config/tuning.js';
import { HP_GROWTH } from '../config/waves.js';
import { worldOf } from '../config/worlds.js';
import { gridFor } from './grid.js';
import { openUnlocks } from './unlocks.js';
import { newId } from './world.js';

/**
 * The waves: when the next one comes, who sets out when, what unlocks.
 * After the last written wave they keep coming, the later ones again, tougher.
 */

/** The world a game is played in. @param {import('./world.js').State} state */
const worldIn = (state) => worldOf(state.worldId);

/** The wave that, once beaten, wins the world (play goes on after it). @param {import('./world.js').State} state */
export function finalWave(state) {
    return worldIn(state).waves.length;
}

/** The groups of a world's wave `n` (1 = the first). @param {import('../config/worlds.js').World} world @param {number} n */
export function wavePlan(world, n) {
    const { waves, endlessFrom } = world;
    if (n <= waves.length) return waves[n - 1];
    const loop = waves.length - endlessFrom + 1;
    return waves[endlessFrom - 1 + ((n - waves.length - 1) % loop)];
}

/** How much tougher wave `n`'s enemies are than the first's. */
export function hpScale(n) {
    return 1 + HP_GROWTH * (n - 1);
}

/** Seconds from a wave's start to its last enemy setting out. */
function spawnTime(groups) {
    return Math.max(...groups.map((g) => (g.delay ?? 0) + (g.count - 1) * (g.every ?? 1)));
}

/** @param {import('./world.js').State} state @param {object[]} events */
export function startWave(state, events) {
    const wave = state.wave;
    wave.number += 1;
    const groups = wavePlan(worldIn(state), wave.number);
    const scale = hpScale(wave.number);
    for (const g of groups) wave.spawns.push({ enemy: g.enemy, left: g.count, every: g.every ?? 1, wait: g.delay ?? 0, scale, wave: wave.number, from: g.from ?? 0 });
    wave.timer = spawnTime(groups) + WAVE_GAP;
    events.push({ type: 'wave', number: wave.number });
    openUnlocks(state, events);
}

/**
 * An enemy out of a portal (`route`: which one, as the map lists them).
 * @param {import('./world.js').State} state @param {string} type @param {number} scale @param {number} [waveNumber] @param {number} [route]
 */
export function spawnEnemy(state, type, scale, events, waveNumber = 0, route = 0) {
    const kind = ENEMIES[type];
    const start = gridFor(state.mapId).routes[route].path[0];
    const hp = Math.round(kind.hp * scale);
    const enemy = { id: newId(state), type, wave: waveNumber, route, hp, maxHp: hp, s: 0, x: start.x, y: start.y, status: {}, smashTimer: 0 };
    state.enemies.push(enemy);
    events.push({ type: 'spawned', id: enemy.id, enemy: type });
    return enemy;
}

function updateSpawns(state, dt, events) {
    for (const group of state.wave.spawns) {
        group.wait -= dt;
        while (group.wait <= 0 && group.left > 0) {
            spawnEnemy(state, group.enemy, group.scale, events, group.wave, group.from ?? 0);
            group.left -= 1;
            group.wait += group.every;
        }
    }
    state.wave.spawns = state.wave.spawns.filter((g) => g.left > 0);
}

/** Every enemy of the written waves set out and fell (the endless ones after them do not count). */
function finalCleared(state) {
    const early = (n) => n > 0 && n <= finalWave(state);
    return !state.wave.spawns.some((g) => early(g.wave)) && !state.enemies.some((e) => early(e.wave));
}

/**
 * A wave is on while some of it has still to set out or is still walking:
 * the next can be called early only once it is over.
 * @param {import('./world.js').State} state
 */
export function waveOn(state) {
    return state.wave.spawns.length > 0 || state.enemies.length > 0;
}

/**
 * The waves after the last written one wait until it is beaten: the final
 * battle is fought alone. @param {import('./world.js').State} state
 */
export function holdingWaves(state) {
    return !state.won && state.wave.number >= finalWave(state);
}

/** @param {import('./world.js').State} state @param {number} dt @param {object[]} events */
export function updateWaves(state, dt, events) {
    if (!holdingWaves(state)) state.wave.timer -= dt;
    if (state.wave.timer <= 0) startWave(state, events);
    updateSpawns(state, dt, events);
    if (!state.won && state.wave.number >= finalWave(state) && finalCleared(state)) {
        state.won = true;
        events.push({ type: 'victory', wave: state.wave.number });
    }
}
