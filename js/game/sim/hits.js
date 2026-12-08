import { ENEMIES } from '../config/enemies.js';
import { STATUS } from '../config/tuning.js';
import { chance } from './random.js';

/**
 * What a hit does to an enemy: the damage, kind by kind, through its
 * resistances; the effects the core carries; and how they meet what the
 * enemy already suffers. The chemistry of the battlefield, in one place:
 *
 * | Meets                    | Result |
 * |--------------------------|--------|
 * | shock + wet              | double, and it jumps to the wet round it |
 * | physical blow + frozen   | shatters: much more damage, and it thaws |
 * | fire + wet               | only dries it (steam) |
 * | fire + frozen            | thaws it |
 * | fire + oiled             | flares: hotter, and lights the ones round it |
 * | frost + wet              | frozen solid |
 * | water + burning          | put out |
 * | water + a hot enemy      | hurts it |
 *
 * @typedef {import('./world.js').State} State
 * @typedef {import('./world.js').Enemy} Enemy
 * @typedef {Object} Hit
 * @property {number} damage
 * @property {Record<string, number>} split each kind's share
 * @property {Record<string, number>} effects
 */

const resistOf = (enemy, type) => ENEMIES[enemy.type].resist[type] ?? 1;

/** Damage straight to an enemy (no effects), told as an event. */
export function hurt(enemy, amount, kind, events) {
    if (amount <= 0 || enemy.hp <= 0) return;
    enemy.hp -= amount;
    events.push({ type: 'hurt', id: enemy.id, amount, kind, x: enemy.x, y: enemy.y });
}

/** The wet enemies near one that is shocked take half the shock (no further jumps). */
function conductFrom(state, enemy, amount, events) {
    for (const other of state.enemies) {
        if (other === enemy || other.hp <= 0 || (other.status.wet ?? 0) <= 0) continue;
        if (Math.hypot(other.x - enemy.x, other.y - enemy.y) > STATUS.conductRange) continue;
        hurt(other, amount * 0.5 * resistOf(other, 'shock'), 'shock', events);
        events.push({ type: 'arc', points: [{ x: enemy.x, y: enemy.y }, { x: other.x, y: other.y }], small: true });
    }
}

/** One kind of damage, through the enemy's state and resistance. */
function damageOfKind(state, enemy, type, amount, events) {
    const kind = ENEMIES[enemy.type];
    let value = amount;
    if (type === 'physical') {
        if (enemy.status.frozen > 0) {
            value *= STATUS.shatter;
            enemy.status.frozen = 0;
            events.push({ type: 'reaction', id: 'shatter', x: enemy.x, y: enemy.y });
        }
        value = Math.max(value * 0.15, value - kind.armor);
    }
    if (type === 'shock' && enemy.status.wet > 0) {
        value *= STATUS.conduct;
        events.push({ type: 'reaction', id: 'conduct', x: enemy.x, y: enemy.y });
        conductFrom(state, enemy, value, events);
    }
    return value * resistOf(enemy, type);
}

function applySoak(enemy, soak, events) {
    const status = enemy.status;
    if (ENEMIES[enemy.type].hot) {
        hurt(enemy, STATUS.quench * soak, 'cold', events);
        events.push({ type: 'reaction', id: 'quench', x: enemy.x, y: enemy.y });
    }
    if (status.burnTime > 0) {
        status.burnTime = 0;
        events.push({ type: 'reaction', id: 'doused', x: enemy.x, y: enemy.y });
    }
    status.wet = Math.max(status.wet ?? 0, soak);
}

/** Sets an enemy burning at `dps` (through its resistance). */
function ignite(enemy, dps) {
    const value = dps * resistOf(enemy, 'fire');
    if (value <= 0) return;
    enemy.status.burn = Math.max(enemy.status.burn ?? 0, value);
    enemy.status.burnTime = STATUS.burnSeconds;
}

function applyBurn(state, enemy, burn, events) {
    const status = enemy.status;
    if (status.wet > 0) {
        status.wet = 0;
        events.push({ type: 'reaction', id: 'steam', x: enemy.x, y: enemy.y });
        return;
    }
    if (status.frozen > 0) {
        status.frozen = 0;
        events.push({ type: 'reaction', id: 'thaw', x: enemy.x, y: enemy.y });
        return;
    }
    if ((status.oiled ?? 0) <= 0) {
        ignite(enemy, burn);
        return;
    }
    status.oiled = 0;
    ignite(enemy, burn * STATUS.flare);
    events.push({ type: 'reaction', id: 'flare', x: enemy.x, y: enemy.y });
    for (const other of state.enemies) {
        if (other !== enemy && Math.hypot(other.x - enemy.x, other.y - enemy.y) <= STATUS.flareRange) ignite(other, burn);
    }
}

function applyChill(enemy, chill, events) {
    const status = enemy.status;
    if (status.wet > 0) {
        status.wet = 0;
        status.frozen = STATUS.freezeSeconds;
        events.push({ type: 'reaction', id: 'freeze', x: enemy.x, y: enemy.y });
        return;
    }
    status.slow = Math.min(STATUS.maxSlow, (status.slow ?? 0) + chill * resistOf(enemy, 'cold'));
    status.chillTime = STATUS.chillSeconds;
}

function applyEffects(state, enemy, effects, events) {
    const status = enemy.status;
    if (effects.soak) applySoak(enemy, effects.soak, events);
    if (effects.oil) status.oiled = Math.max(status.oiled ?? 0, effects.oil);
    if (effects.burn) applyBurn(state, enemy, effects.burn, events);
    if (effects.chill) applyChill(enemy, effects.chill, events);
    if (effects.poison) {
        status.poison = Math.max(status.poison ?? 0, effects.poison * resistOf(enemy, 'poison'));
        status.poisonTime = STATUS.poisonSeconds;
    }
    if (effects.stun && chance(state, effects.stun)) {
        status.stunned = STATUS.stunSeconds;
        events.push({ type: 'reaction', id: 'stun', x: enemy.x, y: enemy.y });
    }
    if (effects.knock) enemy.s = Math.max(0, enemy.s - effects.knock * (1 - (ENEMIES[enemy.type].knockResist ?? 0)));
}

/**
 * A hit on an enemy: its damage shared out by kind, then its effects.
 * @param {State} state @param {Enemy} enemy @param {Hit} hit @param {object[]} events
 */
export function strike(state, enemy, hit, events) {
    if (enemy.hp <= 0) return;
    let damage = hit.damage;
    if (hit.effects.crit && chance(state, hit.effects.crit)) {
        damage *= 2;
        events.push({ type: 'reaction', id: 'crit', x: enemy.x, y: enemy.y });
    }
    let total = 0;
    let main = 'physical';
    let biggest = -1;
    for (const [type, share] of Object.entries(hit.split)) {
        const value = damageOfKind(state, enemy, type, damage * share, events);
        total += value;
        if (value > biggest) [main, biggest] = [type, value];
    }
    hurt(enemy, total, main, events);
    applyEffects(state, enemy, hit.effects, events);
}

/** Burning, poison and the timers, one step. @param {Enemy} enemy */
export function tickStatus(enemy, dt, events) {
    const s = enemy.status;
    if (s.burnTime > 0) {
        enemy.hp -= s.burn * dt;
        s.burnTime -= dt;
    }
    if (s.poisonTime > 0) {
        enemy.hp -= s.poison * dt;
        s.poisonTime -= dt;
    }
    for (const key of ['wet', 'oiled', 'frozen', 'stunned', 'chillTime']) if (s[key] > 0) s[key] = Math.max(0, s[key] - dt);
    if ((s.chillTime ?? 0) <= 0) s.slow = 0;
    if (enemy.hp <= 0 && (s.burnTime > 0 || s.poisonTime > 0)) events.push({ type: 'hurt', id: enemy.id, amount: 0, kind: 'fire', x: enemy.x, y: enemy.y });
}

/** How fast an enemy goes now (0 while frozen or stunned). @param {Enemy} enemy */
export function speedOf(enemy) {
    const s = enemy.status;
    if (s.frozen > 0 || s.stunned > 0) return 0;
    return ENEMIES[enemy.type].speed * (1 - (s.slow ?? 0));
}
