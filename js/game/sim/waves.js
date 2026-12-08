import { ENEMIES } from '../config/enemies.js';
import { UNLOCKS, WAVE_GAP } from '../config/tuning.js';
import { ENDLESS_FROM, FINAL_WAVE, HP_GROWTH, WAVES } from '../config/waves.js';
import { gridFor } from './grid.js';
import { newId } from './world.js';

/**
 * The waves: when the next one comes, who sets out when, what unlocks.
 * After the last written wave they keep coming, the later ones again, tougher.
 */

/** The groups of wave `n` (1 = the first). @param {number} n */
export function wavePlan(n) {
    if (n <= WAVES.length) return WAVES[n - 1];
    const loop = WAVES.length - ENDLESS_FROM + 1;
    return WAVES[ENDLESS_FROM - 1 + ((n - WAVES.length - 1) % loop)];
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
    const groups = wavePlan(wave.number);
    const scale = hpScale(wave.number);
    for (const g of groups) wave.spawns.push({ enemy: g.enemy, left: g.count, every: g.every ?? 1, wait: g.delay ?? 0, scale, wave: wave.number });
    wave.timer = spawnTime(groups) + WAVE_GAP;
    events.push({ type: 'wave', number: wave.number });
    for (const unlock of UNLOCKS) {
        if (unlock.wave === wave.number && !state.unlocked[unlock.id]) {
            state.unlocked[unlock.id] = true;
            events.push({ type: 'unlocked', id: unlock.id });
        }
    }
}

/** @param {import('./world.js').State} state @param {string} type @param {number} scale @param {number} [waveNumber] */
export function spawnEnemy(state, type, scale, events, waveNumber = 0) {
    const kind = ENEMIES[type];
    const start = gridFor(state.mapId).path[0];
    const hp = Math.round(kind.hp * scale);
    const enemy = { id: newId(state), type, wave: waveNumber, hp, maxHp: hp, s: 0, x: start.x, y: start.y, status: {}, smashTimer: 0 };
    state.enemies.push(enemy);
    events.push({ type: 'spawned', id: enemy.id, enemy: type });
    return enemy;
}

function updateSpawns(state, dt, events) {
    for (const group of state.wave.spawns) {
        group.wait -= dt;
        while (group.wait <= 0 && group.left > 0) {
            spawnEnemy(state, group.enemy, group.scale, events, group.wave);
            group.left -= 1;
            group.wait += group.every;
        }
    }
    state.wave.spawns = state.wave.spawns.filter((g) => g.left > 0);
}

/** Every enemy of the written waves set out and fell (the endless ones after them do not count). */
function finalCleared(state) {
    const early = (n) => n > 0 && n <= FINAL_WAVE;
    return !state.wave.spawns.some((g) => early(g.wave)) && !state.enemies.some((e) => early(e.wave));
}

/**
 * The waves after the last written one wait until it is beaten: the final
 * battle is fought alone. @param {import('./world.js').State} state
 */
export function holdingWaves(state) {
    return !state.won && state.wave.number >= FINAL_WAVE;
}

/** @param {import('./world.js').State} state @param {number} dt @param {object[]} events */
export function updateWaves(state, dt, events) {
    if (!holdingWaves(state)) state.wave.timer -= dt;
    if (state.wave.timer <= 0) startWave(state, events);
    updateSpawns(state, dt, events);
    if (!state.won && state.wave.number >= FINAL_WAVE && finalCleared(state)) {
        state.won = true;
        events.push({ type: 'victory', wave: state.wave.number });
    }
}
