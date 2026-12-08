/**
 * How a tower is read from its three materials (sim/towerSpec.js). Every
 * slot takes any material; each slot reads the properties differently:
 *
 * - the STRUCTURE is the body: health, healing, auras, links, weaknesses;
 * - the MECHANISM is how it strikes: its strongest property picks the kind,
 *   and every property tunes it (rate, range, area, chains);
 * - the CORE is what it delivers: the kinds of damage and the effects, each
 *   property in proportion.
 */

/** The damage kinds; enemies resist each differently (config/enemies.js). */
export const DAMAGE_TYPES = Object.freeze(['physical', 'fire', 'cold', 'shock', 'poison', 'arcane']);

/** The mechanism's strongest property picks how the tower strikes. */
export const MECHANISM_OF = Object.freeze({
    hard: 'bolt',
    mass: 'mortar',
    flow: 'spray',
    fuel: 'spray',
    pressure: 'repeater',
    resonance: 'beam',
    arcane: 'beam',
    charge: 'arc',
    conduct: 'arc',
    life: 'roots',
    heat: 'nova',
    cold: 'nova',
});

/**
 * @typedef {Object} Mechanism
 * @property {string} name
 * @property {string} text
 * @property {number} range tiles
 * @property {number} rate strikes a second
 * @property {number} damage per strike, before the mechanism's power
 * @property {string} shot how it looks and travels: bolt, shell, pellet (projectiles), spray, beam, arc, roots, nova (instant)
 * @property {number} [speed] tiles a second, for projectiles
 * @property {number} [splash] radius of the burst where a shell lands
 * @property {number} [cone] half the angle of a spray, radians
 * @property {number} [chain] how many more enemies an arc jumps to
 * @property {number} [ramp] a beam's extra damage for each second on the same enemy, as a fraction
 * @property {boolean} [area] strikes every enemy in range
 * @property {boolean} [ground] misses whoever flies
 */

/** @type {Readonly<Record<string, Mechanism>>} */
export const MECHANISMS = Object.freeze({
    bolt: { name: 'Bolt Thrower', text: 'Fast bolts at one enemy.', range: 3.4, rate: 1.1, damage: 7, shot: 'bolt', speed: 10 },
    mortar: { name: 'Mortar', text: 'Slow shells that burst where they land.', range: 4.4, rate: 0.4, damage: 9, shot: 'shell', speed: 4, splash: 1.1 },
    spray: { name: 'Sprayer', text: 'A cone that hits everyone in front.', range: 2.3, rate: 1.6, damage: 2.4, shot: 'spray', cone: 0.6 },
    repeater: { name: 'Repeater', text: 'A stream of small pellets.', range: 3, rate: 4, damage: 1.8, shot: 'pellet', speed: 12 },
    beam: { name: 'Beam', text: 'A steady ray, stronger the longer it holds.', range: 3.2, rate: 5, damage: 1.1, shot: 'beam', ramp: 0.45 },
    arc: { name: 'Arc Coil', text: 'Lightning that jumps from enemy to enemy.', range: 2.8, rate: 0.8, damage: 5, shot: 'arc', chain: 2 },
    roots: { name: 'Root Snare', text: 'Strikes every enemy on the ground nearby.', range: 1.9, rate: 0.6, damage: 4, shot: 'roots', area: true, ground: true },
    nova: { name: 'Nova', text: 'A burst that hits everyone around.', range: 1.9, rate: 0.55, damage: 4.5, shot: 'nova', area: true },
});

/** The mechanism's strongest property sets its power: damage times (base + perPoint x value). */
export const MECHANISM_POWER = Object.freeze({ base: 0.3, perPoint: 0.18 });

/**
 * What each property of the mechanism adds, per point: rate, damage and
 * area as fractions, range in tiles, chain in jumps.
 */
export const MECHANISM_MODS = Object.freeze({
    pressure: { rate: 0.07 },
    charge: { rate: 0.04 },
    mass: { damage: 0.05, rate: -0.03 },
    hard: { damage: 0.04 },
    heat: { damage: 0.03 },
    resonance: { range: 0.18 },
    arcane: { range: 0.08 },
    flow: { area: 0.08 },
    conduct: { chain: 0.34 },
    life: { area: 0.05 },
    cold: { area: 0.04 },
    fuel: { area: 0.05 },
});

/** The core's properties as kinds of damage: the hit is shared out in proportion. */
export const CORE_DAMAGE = Object.freeze({
    hard: { physical: 1 },
    mass: { physical: 0.7 },
    pressure: { physical: 0.5 },
    heat: { fire: 1 },
    cold: { cold: 0.8 },
    charge: { shock: 1 },
    conduct: { shock: 0.3 },
    life: { poison: 0.8 },
    arcane: { arcane: 1 },
});

/** Each point of the core makes every hit this much stronger. */
export const CORE_POTENCY = 0.07;
/** A core with no kind of damage (only water, say) hits softly, as physical. */
export const UNTYPED_CORE = 0.5;

/**
 * The core's properties as effects on whoever is hit, per point:
 * burn and poison in damage a second, chill as slow, soak and oil in
 * seconds, stun and crit as chances, knock in tiles.
 */
export const CORE_EFFECTS = Object.freeze({
    heat: { burn: 0.7 },
    cold: { chill: 0.07 },
    flow: { soak: 0.7 },
    fuel: { oil: 0.8 },
    life: { poison: 0.5 },
    charge: { stun: 0.04 },
    mass: { knock: 0.04 },
    pressure: { knock: 0.07 },
    resonance: { crit: 0.05 },
});

/** The structure: health, healing and auras. */
export const STRUCTURE = Object.freeze({
    hp: 40,
    /** health per point of these properties; any other property adds `hpOther` */
    hpPer: Object.freeze({ hard: 14, mass: 8, life: 5 }),
    hpOther: 3,
    /** health a second per point of Life */
    regenPerLife: 0.5,
    /** the whole tower's range, per point of Resonance in its body */
    rangePerResonance: 0.1,
    /** the whole tower's rate, per point of Pressure in its body */
    ratePerPressure: 0.04,
    /** Conductivity at least this: linked to the conductive towers next to it */
    linkAt: 3,
    /** damage bonus for each linked neighbour, up to `maxLinks` */
    linkBonus: 0.12,
    maxLinks: 3,
    /** Fuel in the body: it catches fire. Fluidity at least `fireproofAt`: it never does */
    fireproofAt: 2,
    /** auras round the tower, per point: burn and zap in damage a second, chill as slow */
    auraRange: 1.3,
    aura: Object.freeze({ heat: { burn: 0.4 }, cold: { chill: 0.05 }, charge: { zap: 0.9 }, arcane: { zap: 0.6 } }),
});
