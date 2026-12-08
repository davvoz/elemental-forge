import { ENEMIES } from '../config/enemies.js';
import { STATUS } from '../config/tuning.js';

/**
 * How well a tower does against an enemy, roughly: damage a second through
 * its resistances and armour, its burning and poison, more for towers that
 * strike many at once, nothing where it cannot strike at all. For the tower
 * panel ("good against...") and for the balance players. Pure.
 *
 * It leaves out what depends on the moment (wet + shock, frozen + blow):
 * those are for the player to find.
 */

/** About how many enemies a strike that hits several meets. */
const CROWD = 1.6;

function perHit(spec, kind) {
    let total = 0;
    for (const [type, share] of Object.entries(spec.split)) {
        let value = spec.damage * share;
        if (type === 'physical') value = Math.max(value * 0.15, value - kind.armor);
        total += value * (kind.resist[type] ?? 1);
    }
    return total;
}

function overTime(spec, kind) {
    const burn = (spec.effects.burn ?? 0) * (kind.resist.fire ?? 1);
    const poison = (spec.effects.poison ?? 0) * (kind.resist.poison ?? 1);
    const quench = kind.hot ? (spec.effects.soak ?? 0) * STATUS.quench * spec.rate : 0;
    return burn + poison + quench;
}

function crowdFactor(spec) {
    if (spec.area || spec.splash > 0 || spec.cone > 0) return CROWD;
    if (spec.chain > 0) return 1 + spec.chain * 0.4;
    return 1;
}

/**
 * @param {import('./towerSpec.js').TowerSpec} spec
 * @param {string} type an enemy type
 * @returns {number} damage a second
 */
export function effectiveDps(spec, type) {
    const kind = ENEMIES[type];
    if (spec.ground && kind.flying) return 0;
    const crit = 1 + (spec.effects.crit ?? 0);
    const ramp = spec.ramp > 0 ? 1 + spec.ramp * 2 : 1;
    return (perHit(spec, kind) * spec.rate * crit * ramp + overTime(spec, kind)) * crowdFactor(spec);
}

/** Against each enemy type. @param {import('./towerSpec.js').TowerSpec} spec @returns {Record<string, number>} */
export function matchups(spec) {
    return Object.fromEntries(Object.keys(ENEMIES).map((type) => [type, Math.round(effectiveDps(spec, type) * 10) / 10]));
}
