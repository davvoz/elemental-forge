import { ENEMIES } from '../config/enemies.js';
import { strike } from './hits.js';

/**
 * What flies: bolts and pellets chase their enemy (and fizzle where it was,
 * if it falls first); shells fly to where it stood and burst there.
 *
 * @typedef {import('./world.js').State} State
 */

/** Moves a shot towards a point; true when it got there. */
function travel(shot, tx, ty, dt) {
    const dx = tx - shot.x;
    const dy = ty - shot.y;
    const d = Math.hypot(dx, dy);
    const step = shot.speed * dt;
    if (d <= step) {
        shot.x = tx;
        shot.y = ty;
        return true;
    }
    shot.x += (dx / d) * step;
    shot.y += (dy / d) * step;
    return false;
}

function burst(state, shot, events) {
    for (const enemy of state.enemies) {
        if (enemy.hp <= 0) continue;
        if (Math.hypot(enemy.x - shot.x, enemy.y - shot.y) <= shot.splash + ENEMIES[enemy.type].size) strike(state, enemy, shot.hit, events);
    }
    events.push({ type: 'burst', x: shot.x, y: shot.y, radius: shot.splash });
}

/** One step of one shot; true when it is spent. */
function stepShot(state, shot, dt, events) {
    if (shot.kind === 'shell') {
        if (!travel(shot, shot.tx, shot.ty, dt)) return false;
        burst(state, shot, events);
        return true;
    }
    const target = state.enemies.find((e) => e.id === shot.target && e.hp > 0);
    if (target) {
        shot.tx = target.x;
        shot.ty = target.y;
    }
    if (!travel(shot, shot.tx, shot.ty, dt)) return false;
    if (target) strike(state, target, shot.hit, events);
    return true;
}

/** @param {State} state @param {number} dt @param {object[]} events */
export function updateShots(state, dt, events) {
    state.shots = state.shots.filter((shot) => !stepShot(state, shot, dt, events));
}
