/**
 * The waves. Each is a few groups: `count` of an enemy, one every `every`
 * seconds, starting `delay` seconds into the wave, out of portal `from`
 * (0, the first the map lists, if not said), through the gate of way `way`
 * where the path forks (0 if not said). After the last written wave
 * they keep coming (sim/waves.js): the later ones again, tougher.
 *
 * @typedef {{enemy: string, count: number, every?: number, delay?: number, from?: number, way?: number}} Group
 */

/** The Ember Vale's waves (config/worlds.js gives each world its own). @type {readonly Group[][]} */
export const WAVES = Object.freeze([
    [{ enemy: 'slime', count: 5, every: 2 }],
    [{ enemy: 'slime', count: 7, every: 1.5 }, { enemy: 'ember', count: 4, every: 0.9, delay: 7 }],
    [{ enemy: 'beetle', count: 6, every: 1.6 }, { enemy: 'slime', count: 3, every: 2, delay: 6 }],
    [{ enemy: 'ember', count: 10, every: 0.6 }, { enemy: 'slime', count: 6, every: 1.5, delay: 4 }],
    [{ enemy: 'wisp', count: 6, every: 1.5 }, { enemy: 'beetle', count: 4, every: 1.5, delay: 5 }],
    [{ enemy: 'golem', count: 1 }, { enemy: 'beetle', count: 6, every: 1.2, delay: 3 }],
    [{ enemy: 'wisp', count: 10, every: 1 }, { enemy: 'ember', count: 8, every: 0.6, delay: 5 }],
    [{ enemy: 'beetle', count: 10, every: 1 }, { enemy: 'golem', count: 2, every: 6, delay: 6 }],
    [{ enemy: 'slime', count: 14, every: 0.8 }, { enemy: 'wisp', count: 8, every: 1, delay: 4 }],
    [{ enemy: 'golem', count: 3, every: 5 }, { enemy: 'ember', count: 14, every: 0.5, delay: 3 }],
    [{ enemy: 'wisp', count: 12, every: 0.8 }, { enemy: 'beetle', count: 10, every: 0.9, delay: 2 }],
    [{ enemy: 'ember', count: 20, every: 0.4 }, { enemy: 'golem', count: 3, every: 4, delay: 5 }],
    [{ enemy: 'slime', count: 16, every: 0.6 }, { enemy: 'beetle', count: 12, every: 0.7, delay: 3 }, { enemy: 'wisp', count: 8, every: 1, delay: 8 }],
    [{ enemy: 'golem', count: 6, every: 3 }, { enemy: 'wisp', count: 12, every: 0.8, delay: 4 }],
    [{ enemy: 'colossus', count: 1 }, { enemy: 'beetle', count: 8, every: 1, delay: 4 }, { enemy: 'ember', count: 12, every: 0.5, delay: 10 }],
]);

/**
 * The Marsh of Two Portals' waves: from the west portal (0) and the east one
 * (1), often both at once, so neither way can be left bare.
 * @type {readonly Group[][]}
 */
export const MARSH_WAVES = Object.freeze([
    [{ enemy: 'slime', count: 3, every: 2 }, { enemy: 'slime', count: 3, every: 2, delay: 3, from: 1 }],
    [{ enemy: 'slime', count: 4, every: 1.5 }, { enemy: 'slime', count: 4, every: 1.5, from: 1 }, { enemy: 'ember', count: 4, every: 0.9, delay: 7 }],
    [{ enemy: 'beetle', count: 3, every: 1.6 }, { enemy: 'beetle', count: 3, every: 1.6, from: 1 }, { enemy: 'slime', count: 3, every: 2, delay: 6 }],
    [{ enemy: 'ember', count: 6, every: 0.6 }, { enemy: 'ember', count: 6, every: 0.6, delay: 2, from: 1 }, { enemy: 'slime', count: 4, every: 1.5, delay: 4, from: 1 }],
    [{ enemy: 'wisp', count: 4, every: 1.5 }, { enemy: 'wisp', count: 3, every: 1.5, from: 1 }, { enemy: 'beetle', count: 4, every: 1.5, delay: 5 }],
    [{ enemy: 'golem', count: 1, from: 1 }, { enemy: 'beetle', count: 4, every: 1.2, delay: 3 }, { enemy: 'beetle', count: 3, every: 1.2, delay: 5, from: 1 }],
    [{ enemy: 'wisp', count: 6, every: 1 }, { enemy: 'wisp', count: 5, every: 1, from: 1 }, { enemy: 'ember', count: 8, every: 0.6, delay: 5 }],
    [{ enemy: 'beetle', count: 6, every: 1 }, { enemy: 'beetle', count: 5, every: 1, from: 1 }, { enemy: 'golem', count: 1, delay: 6 }, { enemy: 'golem', count: 1, delay: 9, from: 1 }],
    [{ enemy: 'slime', count: 8, every: 0.8 }, { enemy: 'slime', count: 8, every: 0.8, from: 1 }, { enemy: 'wisp', count: 8, every: 1, delay: 4 }],
    [{ enemy: 'golem', count: 2, every: 5 }, { enemy: 'golem', count: 1, delay: 3, from: 1 }, { enemy: 'ember', count: 8, every: 0.5, delay: 3, from: 1 }, { enemy: 'ember', count: 7, every: 0.5, delay: 6 }],
    [{ enemy: 'wisp', count: 7, every: 0.8 }, { enemy: 'wisp', count: 6, every: 0.8, from: 1 }, { enemy: 'beetle', count: 6, every: 0.9, delay: 2, from: 1 }, { enemy: 'beetle', count: 5, every: 0.9, delay: 4 }],
    [{ enemy: 'ember', count: 10, every: 0.4 }, { enemy: 'ember', count: 10, every: 0.4, from: 1 }, { enemy: 'golem', count: 2, every: 4, delay: 5 }, { enemy: 'golem', count: 1, delay: 7, from: 1 }],
    [
        { enemy: 'slime', count: 9, every: 0.6 }, { enemy: 'slime', count: 8, every: 0.6, from: 1 },
        { enemy: 'beetle', count: 7, every: 0.7, delay: 3 }, { enemy: 'beetle', count: 6, every: 0.7, delay: 3, from: 1 },
        { enemy: 'wisp', count: 8, every: 1, delay: 8, from: 1 },
    ],
    [{ enemy: 'golem', count: 3, every: 3 }, { enemy: 'golem', count: 3, every: 3, delay: 1.5, from: 1 }, { enemy: 'wisp', count: 7, every: 0.8, delay: 4 }, { enemy: 'wisp', count: 6, every: 0.8, delay: 4, from: 1 }],
    [
        { enemy: 'colossus', count: 1, from: 1 },
        { enemy: 'beetle', count: 5, every: 1, delay: 4 }, { enemy: 'beetle', count: 4, every: 1, delay: 4, from: 1 },
        { enemy: 'ember', count: 7, every: 0.5, delay: 10 }, { enemy: 'ember', count: 6, every: 0.5, delay: 10, from: 1 },
    ],
]);

/**
 * The Gorge of Gates' waves: each takes one way of the fork, west (0) or
 * east (1), its gate open and the other shut; the order is not a plain
 * back and forth, so both ways need holding.
 * @type {readonly [number, Group[]][]}
 */
const GORGE_PLAN = Object.freeze([
    [0, [{ enemy: 'slime', count: 5, every: 2 }]],
    [1, [{ enemy: 'slime', count: 7, every: 1.5 }, { enemy: 'ember', count: 4, every: 0.9, delay: 7 }]],
    [0, [{ enemy: 'beetle', count: 6, every: 1.6 }, { enemy: 'slime', count: 3, every: 2, delay: 6 }]],
    [1, [{ enemy: 'ember', count: 10, every: 0.6 }, { enemy: 'slime', count: 6, every: 1.5, delay: 4 }]],
    [1, [{ enemy: 'wisp', count: 6, every: 1.5 }, { enemy: 'beetle', count: 4, every: 1.5, delay: 5 }]],
    [0, [{ enemy: 'golem', count: 1 }, { enemy: 'beetle', count: 6, every: 1.2, delay: 3 }]],
    [1, [{ enemy: 'wisp', count: 10, every: 1 }, { enemy: 'ember', count: 8, every: 0.6, delay: 5 }]],
    [0, [{ enemy: 'beetle', count: 10, every: 1 }, { enemy: 'golem', count: 2, every: 6, delay: 6 }]],
    [0, [{ enemy: 'slime', count: 14, every: 0.8 }, { enemy: 'wisp', count: 8, every: 1, delay: 4 }]],
    [1, [{ enemy: 'golem', count: 3, every: 5 }, { enemy: 'ember', count: 14, every: 0.5, delay: 3 }]],
    [0, [{ enemy: 'wisp', count: 12, every: 0.8 }, { enemy: 'beetle', count: 10, every: 0.9, delay: 2 }]],
    [1, [{ enemy: 'ember', count: 20, every: 0.4 }, { enemy: 'golem', count: 3, every: 4, delay: 5 }]],
    [1, [{ enemy: 'slime', count: 16, every: 0.6 }, { enemy: 'beetle', count: 12, every: 0.7, delay: 3 }, { enemy: 'wisp', count: 8, every: 1, delay: 8 }]],
    [0, [{ enemy: 'golem', count: 4, every: 3.5 }, { enemy: 'wisp', count: 10, every: 0.9, delay: 4 }]],
    [1, [{ enemy: 'colossus', count: 1 }, { enemy: 'beetle', count: 6, every: 1, delay: 4 }, { enemy: 'ember', count: 10, every: 0.5, delay: 10 }]],
]);

/** @type {readonly Group[][]} */
export const GORGE_WAVES = Object.freeze(GORGE_PLAN.map(([way, groups]) => groups.map((g) => Object.freeze({ ...g, way }))));

/** Every wave's enemies have this much more health than the wave before's, as a fraction of their own. */
export const HP_GROWTH = 0.3;
/** After the written waves, which ones come round again. */
export const ENDLESS_FROM = 10;
