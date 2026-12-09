/**
 * The numbers of the settlement: costs, rates, the Heart, the territory,
 * what unlocks when. Data only.
 */

/** Simulation ticks a second. */
export const TICK_RATE = 60;
export const DT = 1 / TICK_RATE;

/** What the player starts with. */
export const START_STOCK = Object.freeze({ wood: 6, stone: 6, iron: 3, water: 3, fire: 3, crystal: 2 });
/** The most of one material the stores hold. */
export const STOCK_CAP = 99;

export const HEART = Object.freeze({ hp: 20 });

/** Seconds before the first wave, and between a wave's last enemy setting out and the next wave. */
export const FIRST_WAVE_IN = 75;
export const WAVE_GAP = 28;
/** Calling a wave early pays a point of Essence for every `earlyPerEssence` seconds left. */
export const EARLY_PER_ESSENCE = 10;

/** Building costs, in base materials. */
export const COSTS = Object.freeze({
    extractor: Object.freeze({ wood: 2, stone: 2 }),
    outpost: Object.freeze({ stone: 4, wood: 3, iron: 2 }),
});

/**
 * A tower's frame, on top of its three materials: Stone, one more for every
 * `framePer` towers already standing. Many towers cost more and more: what
 * goes into them matters more than how many there are.
 */
export const FRAME = Object.freeze({ material: 'stone', base: 1, framePer: 2 });

/** An extractor gathers one of its node's material every so many seconds. */
export const EXTRACT_EVERY = 8;

/**
 * The Heart keeps the settlement able to start again: while the stores hold
 * less Wood or Stone than an extractor costs, it gives one of each that is
 * short every `every` seconds. Extractors on other nodes never strand a player.
 */
export const HEART_SUPPLY = Object.freeze({ every: EXTRACT_EVERY, upTo: COSTS.extractor });
export const EXTRACTOR_HP = 40;
export const OUTPOST_HP = 80;

/** The land the player may build on: so far round the Heart, so far round each outpost (tiles). */
export const TERRITORY = Object.freeze({ heart: 5.5, outpost: 3.5 });

/** What opens when a wave starts (the wave's number); what it says is in js/game/text/. */
export const UNLOCKS = Object.freeze([
    { wave: 3, id: 'outpost' },
    { wave: 5, id: 'thirdSlot' },
]);

/** Burning buildings: damage a second, and for how long. */
export const BUILDING_FIRE = Object.freeze({ dps: 4, seconds: 5 });

/** Statuses on enemies. */
export const STATUS = Object.freeze({
    burnSeconds: 3,
    poisonSeconds: 4,
    chillSeconds: 2,
    maxSlow: 0.6,
    freezeSeconds: 1.6,
    stunSeconds: 0.5,
    /** a frozen enemy struck by a physical blow takes this much more, and thaws */
    shatter: 2.5,
    /** a wet enemy shocked takes this much more, and the shock jumps to the wet round it */
    conduct: 2,
    conductRange: 1.6,
    /** an oiled enemy set alight burns this much hotter, and lights the ones round it */
    flare: 2,
    flareRange: 1.1,
    /** water on a hot enemy: damage per point of soak */
    quench: 3,
    /** seconds an enemy stays wet after walking out of flooded path */
    bogSoak: 3,
});
