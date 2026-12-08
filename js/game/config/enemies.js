/**
 * The enemies. `resist` multiplies each kind of damage (0 immune, 2 double;
 * missing: 1). `armor` is taken off every physical hit. Every one of them
 * has a weakness the forge can find.
 *
 * Their names, and their weakness in a line, are in js/game/text/.
 *
 * @typedef {Object} EnemyType
 * @property {number} hp
 * @property {number} speed tiles a second
 * @property {number} size radius in tiles (drawing and splash)
 * @property {number} armor
 * @property {Record<string, number>} resist
 * @property {number} leak the Heart's health it takes if it gets there
 * @property {number} essence what it leaves when beaten
 * @property {boolean} [flying] roots miss it
 * @property {boolean} [metal] shocks jump through it
 * @property {boolean} [hot] water hurts it; it sets oily towers on fire
 * @property {number} [knockResist] 0..1, how much of a knockback it ignores
 * @property {{range: number, damage: number, rate: number}} [smash] hits buildings near its way
 */

/** @type {Readonly<Record<string, EnemyType>>} */
export const ENEMIES = Object.freeze({
    slime: {
        hp: 48, speed: 0.55, size: 0.3, armor: 0,
        resist: { physical: 0.5, fire: 1.7, poison: 0.5 },
        leak: 1, essence: 1,
    },
    ember: {
        hp: 16, speed: 1.45, size: 0.22, armor: 0,
        resist: { fire: 0, cold: 2, poison: 0.5 },
        leak: 1, essence: 1, hot: true,
    },
    beetle: {
        hp: 60, speed: 0.75, size: 0.3, armor: 3,
        resist: { physical: 0.8, shock: 2, fire: 0.8 },
        leak: 1, essence: 1, metal: true, knockResist: 0.5,
    },
    wisp: {
        hp: 34, speed: 1.0, size: 0.26, armor: 0,
        resist: { physical: 0, poison: 0, arcane: 1.6, cold: 0.8 },
        leak: 1, essence: 2, flying: true,
    },
    golem: {
        hp: 220, speed: 0.4, size: 0.42, armor: 4,
        resist: { physical: 0.7, fire: 0.5, shock: 0.6, poison: 0 },
        leak: 4, essence: 4, knockResist: 0.9,
        smash: { range: 1.3, damage: 10, rate: 0.5 },
    },
    colossus: {
        hp: 1200, speed: 0.32, size: 0.6, armor: 5,
        resist: { physical: 0.6, fire: 0.7, cold: 0.8, shock: 0.8, poison: 0.5 },
        leak: 10, essence: 20, knockResist: 1,
        smash: { range: 1.6, damage: 22, rate: 0.6 },
    },
});
