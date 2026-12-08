import { ENEMIES } from '../config/enemies.js';
import { STRUCTURE } from '../config/towers.js';
import { gridFor, leftToWalk } from './grid.js';
import { hurt, strike } from './hits.js';
import { newId } from './world.js';

/**
 * The towers' step: each picks the enemy furthest along the path within
 * reach and strikes it the way its mechanism does; auras touch whoever
 * passes close; conductive towers side by side strike harder together.
 *
 * @typedef {import('./world.js').State} State
 * @typedef {import('./world.js').Building} Building
 * @typedef {import('./world.js').Enemy} Enemy
 */

const ARC_JUMP = 1.8;
const ARC_FADE = 0.8;
const BEAM_HOLD_CAP = 4;
const AURA_EVERY = 0.5;

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Can this tower strike this enemy? */
function reaches(tower, enemy) {
    if (enemy.hp <= 0) return false;
    if (tower.spec.ground && ENEMIES[enemy.type].flying) return false;
    return distance(tower, enemy) <= tower.spec.range + ENEMIES[enemy.type].size;
}

/** The enemy within reach nearest the Heart, whichever route it walks. */
function pickTarget(state, tower) {
    const grid = gridFor(state.mapId);
    let best = null;
    let bestLeft = Infinity;
    for (const enemy of state.enemies) {
        if (!reaches(tower, enemy)) continue;
        const left = leftToWalk(grid, enemy);
        if (left < bestLeft) [best, bestLeft] = [enemy, left];
    }
    return best;
}

/** How many conductive towers stand next to each conductive tower. @param {State} state */
export function links(state) {
    const towers = state.buildings.filter((b) => b.kind === 'tower' && b.spec.linkable);
    const count = new Map();
    for (const t of towers) {
        const n = towers.filter((o) => o !== t && Math.abs(o.x - t.x) <= 1 && Math.abs(o.y - t.y) <= 1).length;
        count.set(t.id, Math.min(STRUCTURE.maxLinks, n));
    }
    return count;
}

function hitOf(tower, boost) {
    return { damage: tower.spec.damage * boost, split: tower.spec.split, effects: tower.spec.effects };
}

function fireArc(state, tower, target, boost, events) {
    const struck = new Set([target]);
    const points = [{ x: tower.x, y: tower.y }, { x: target.x, y: target.y }];
    let damage = boost;
    strike(state, target, hitOf(tower, damage), events);
    let from = target;
    for (let jump = 0; jump < tower.spec.chain; jump++) {
        const next = state.enemies.find((e) => !struck.has(e) && e.hp > 0 && distance(e, from) <= ARC_JUMP);
        if (!next) break;
        damage *= ARC_FADE;
        struck.add(next);
        points.push({ x: next.x, y: next.y });
        strike(state, next, hitOf(tower, damage), events);
        from = next;
    }
    events.push({ type: 'arc', tower: tower.id, points });
}

function fireSpray(state, tower, target, boost, events) {
    const aim = Math.atan2(target.y - tower.y, target.x - tower.x);
    for (const enemy of state.enemies) {
        if (!reaches(tower, enemy)) continue;
        let off = Math.abs(Math.atan2(enemy.y - tower.y, enemy.x - tower.x) - aim);
        if (off > Math.PI) off = 2 * Math.PI - off;
        if (off <= tower.spec.cone || enemy === target) strike(state, enemy, hitOf(tower, boost), events);
    }
    events.push({ type: 'spray', tower: tower.id, angle: aim, range: tower.spec.range, cone: tower.spec.cone });
}

function fireArea(state, tower, boost, events) {
    for (const enemy of state.enemies) if (reaches(tower, enemy)) strike(state, enemy, hitOf(tower, boost), events);
    events.push({ type: tower.spec.shot, tower: tower.id, x: tower.x, y: tower.y, range: tower.spec.range });
}

function fireBeam(state, tower, target, boost, events) {
    tower.held = tower.target === target.id ? tower.held + 1 / tower.spec.rate : 0;
    tower.target = target.id;
    const ramp = 1 + tower.spec.ramp * Math.min(BEAM_HOLD_CAP, tower.held);
    strike(state, target, hitOf(tower, boost * ramp), events);
}

function launch(state, tower, target, boost, events) {
    const shot = {
        id: newId(state), kind: tower.spec.shot, from: tower.id, x: tower.x, y: tower.y,
        target: target.id, tx: target.x, ty: target.y, speed: tower.spec.speed, splash: tower.spec.splash,
        hit: hitOf(tower, boost),
    };
    state.shots.push(shot);
    events.push({ type: 'launched', tower: tower.id, kind: shot.kind });
}

function fire(state, tower, target, boost, events) {
    switch (tower.spec.shot) {
        case 'arc': fireArc(state, tower, target, boost, events); break;
        case 'spray': fireSpray(state, tower, target, boost, events); break;
        case 'beam': fireBeam(state, tower, target, boost, events); break;
        case 'roots':
        case 'nova': fireArea(state, tower, boost, events); break;
        default: launch(state, tower, target, boost, events);
    }
}

/** Auras: burn, chill and zap whoever passes close, twice a second. */
function pulseAura(state, tower, events) {
    const { burn = 0, chill = 0, zap = 0 } = tower.spec.aura;
    if (burn + chill + zap <= 0) return;
    /** @type {Record<string, number>} */
    const effects = {};
    if (burn) effects.burn = burn;
    if (chill) effects.chill = chill;
    for (const enemy of state.enemies) {
        if (enemy.hp <= 0 || distance(tower, enemy) > STRUCTURE.auraRange) continue;
        if (zap) hurt(enemy, zap * AURA_EVERY, 'shock', events);
        if (burn || chill) strike(state, enemy, { damage: 0, split: {}, effects }, events);
    }
}

/** @param {State} state @param {number} dt @param {object[]} events */
export function updateTowers(state, dt, events) {
    const linked = links(state);
    for (const tower of state.buildings) {
        if (tower.kind !== 'tower') continue;
        tower.auraTimer -= dt;
        if (tower.auraTimer <= 0) {
            tower.auraTimer += AURA_EVERY;
            pulseAura(state, tower, events);
        }
        tower.cooldown = Math.max(0, tower.cooldown - dt);
        const target = pickTarget(state, tower);
        if (!target) tower.target = null;
        if (!target || tower.cooldown > 0) continue;
        const boost = 1 + STRUCTURE.linkBonus * (linked.get(tower.id) ?? 0);
        fire(state, tower, target, boost, events);
        tower.cooldown = 1 / tower.spec.rate;
    }
}
