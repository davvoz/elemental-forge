import {
    CORE_DAMAGE, CORE_EFFECTS, CORE_POTENCY, DAMAGE_TYPES, MECHANISM_MODS, MECHANISM_OF, MECHANISM_POWER, MECHANISMS, STRUCTURE, UNTYPED_CORE,
} from '../config/towers.js';
import { ranked } from './alchemy.js';

/**
 * A tower from its three materials, pure: structure, mechanism, core.
 * Everything the tower does is read here, so it can be shown before it is
 * built (the tower panel's preview) and tested without a world.
 *
 * @typedef {import('./alchemy.js').Props} Props
 * @typedef {Record<string, number>} Numbers
 * @typedef {Object} TowerSpec
 * @property {string} kind the mechanism's kind (config/towers.js MECHANISMS)
 * @property {string} name
 * @property {number} range tiles
 * @property {number} rate strikes a second
 * @property {number} damage per strike
 * @property {string} shot
 * @property {number} speed projectile speed (0: instant)
 * @property {number} splash
 * @property {number} cone
 * @property {number} chain
 * @property {number} ramp
 * @property {boolean} area
 * @property {boolean} ground
 * @property {Numbers} split each damage kind's share of a hit (they add up to 1)
 * @property {Numbers} effects burn, chill, soak, oil, poison, stun, knock, crit
 * @property {number} hp
 * @property {number} regen health a second
 * @property {boolean} flammable
 * @property {boolean} linkable
 * @property {Numbers} aura burn, chill, zap round the tower
 */

const round2 = (value) => Math.round(value * 100) / 100;

/** Adds `values` times `factor` into `into`. */
function addScaled(into, values, factor) {
    for (const [key, value] of Object.entries(values)) into[key] = (into[key] ?? 0) + value * factor;
}

/** The sum of each property's numbers in `table`, times its intensity. @param {Props} props */
function tally(props, table) {
    /** @type {Numbers} */
    const out = {};
    for (const [id, value] of Object.entries(props)) addScaled(out, table[id] ?? {}, value);
    return out;
}

/** The mechanism: its kind from the strongest property, tuned by all of them. @param {Props} props */
export function mechanismOf(props) {
    const first = ranked(props)[0] ?? 'hard';
    const kind = MECHANISM_OF[first];
    const base = MECHANISMS[kind];
    const mods = tally(props, MECHANISM_MODS);
    const power = MECHANISM_POWER.base + MECHANISM_POWER.perPoint * (props[first] ?? 0);
    const area = 1 + (mods.area ?? 0);
    return {
        kind,
        name: base.name,
        shot: base.shot,
        range: base.range + (mods.range ?? 0),
        rate: base.rate * Math.max(0.3, 1 + (mods.rate ?? 0)),
        damage: base.damage * power * (1 + (mods.damage ?? 0)),
        speed: base.speed ?? 0,
        splash: (base.splash ?? 0) * area,
        cone: (base.cone ?? 0) * area,
        chain: (base.chain ?? 0) + Math.floor(mods.chain ?? 0),
        ramp: base.ramp ?? 0,
        area: Boolean(base.area),
        ground: Boolean(base.ground),
        areaRange: base.area ? area : 1,
    };
}

/** The core: how a hit splits into kinds of damage, its potency and its effects. @param {Props} props */
export function coreOf(props) {
    const weights = tally(props, CORE_DAMAGE);
    const total = DAMAGE_TYPES.reduce((sum, type) => sum + (weights[type] ?? 0), 0);
    const points = Object.values(props).reduce((sum, v) => sum + v, 0);
    /** @type {Numbers} */
    const split = {};
    if (total > 0) {
        for (const type of DAMAGE_TYPES) if (weights[type] > 0) split[type] = round2(weights[type] / total);
    } else {
        split.physical = 1;
    }
    const potency = (1 + CORE_POTENCY * points) * (total > 0 ? 1 : UNTYPED_CORE);
    const effects = tally(props, CORE_EFFECTS);
    for (const key of Object.keys(effects)) effects[key] = round2(effects[key]);
    return { split, potency, effects };
}

/** The structure: health, healing, what it adds to the tower and its auras. @param {Props} props */
export function structureOf(props) {
    let hp = STRUCTURE.hp;
    for (const [id, value] of Object.entries(props)) hp += value * (STRUCTURE.hpPer[id] ?? STRUCTURE.hpOther);
    const aura = tally(props, STRUCTURE.aura);
    for (const key of Object.keys(aura)) aura[key] = round2(aura[key]);
    return {
        hp: Math.round(hp),
        regen: round2((props.life ?? 0) * STRUCTURE.regenPerLife),
        range: (props.resonance ?? 0) * STRUCTURE.rangePerResonance,
        rate: (props.pressure ?? 0) * STRUCTURE.ratePerPressure,
        flammable: (props.fuel ?? 0) > 0 && (props.flow ?? 0) < STRUCTURE.fireproofAt,
        linkable: (props.conduct ?? 0) >= STRUCTURE.linkAt,
        aura,
    };
}

/**
 * @param {Props} structure @param {Props} mechanism @param {Props} core
 * @returns {TowerSpec}
 */
export function towerSpec(structure, mechanism, core) {
    const body = structureOf(structure);
    const how = mechanismOf(mechanism);
    const what = coreOf(core);
    const { areaRange, ...shape } = how;
    const range = how.range * areaRange + body.range;
    return {
        ...shape,
        range: round2(range),
        rate: round2(how.rate * (1 + body.rate)),
        damage: round2(how.damage * what.potency),
        splash: round2(how.splash),
        cone: round2(how.cone),
        split: what.split,
        effects: what.effects,
        hp: body.hp,
        regen: body.regen,
        flammable: body.flammable,
        linkable: body.linkable,
        aura: body.aura,
    };
}

/** Damage a second against an enemy that resists nothing (for the panels). @param {TowerSpec} spec */
export function dps(spec) {
    return round2(spec.damage * spec.rate);
}
