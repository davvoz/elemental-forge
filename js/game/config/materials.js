/**
 * The base materials: what the land gives (gathered by extractors on its
 * nodes) and what fallen enemies leave (Essence). Everything else is made at
 * the forge from these, and from what was made from them.
 *
 * @typedef {Object} BaseMaterial
 * @property {string} id
 * @property {Record<string, number>} props
 * @property {string} colour
 * @property {string|null} node the map node an extractor gathers it from
 */

/** @type {readonly BaseMaterial[]} */
export const BASE_MATERIALS = Object.freeze([
    { id: 'wood', props: { life: 3, fuel: 2, hard: 1, mass: 1 }, colour: '#c08a4e', node: 'tree' },
    { id: 'stone', props: { hard: 3, mass: 4 }, colour: '#a59ca6', node: 'rock' },
    { id: 'iron', props: { hard: 4, mass: 3, conduct: 3 }, colour: '#8d99a8', node: 'iron' },
    { id: 'water', props: { flow: 4, conduct: 1 }, colour: '#4aa8f0', node: 'spring' },
    { id: 'fire', props: { heat: 4 }, colour: '#ff7a2f', node: 'vent' },
    { id: 'crystal', props: { resonance: 3, hard: 2 }, colour: '#b59cf2', node: 'crystal' },
    { id: 'essence', props: { arcane: 4 }, colour: '#c95cff', node: null },
]);

/** @type {Readonly<Record<string, BaseMaterial>>} */
export const BASE = Object.freeze(Object.fromEntries(BASE_MATERIALS.map((m) => [m.id, m])));

/**
 * Mixtures with a name of their own, by their strongest property and the
 * second ('heat' alone, or 'charge+hard'): the id of the name (its words are
 * in js/game/text/). Any other mixture is named from its properties' words
 * (see sim/alchemy.js): these only make a few nicer.
 */
export const SPECIAL_NAMES = Object.freeze({
    pressure: 'steam',
    'pressure+conduct': 'liveSteam',
    cold: 'ice',
    'cold+hard': 'glacierShard',
    'cold+flow': 'slush',
    'charge+hard': 'piezoSteel',
    'hard+charge': 'piezoSteel',
    'mass+hard': 'bedrock',
    'heat+hard': 'magmaRock',
    'life+mass': 'heartwood',
    'life+hard': 'ironbark',
    'arcane+charge': 'stormrune',
    'charge+flow': 'electrolyte',
});

/** The grade of a mixture whose second property is weak, by the strength of its first. */
export const INTENSITY = Object.freeze([
    { upTo: 3, id: 'faint' },
    { upTo: 5, id: 'raw' },
    { upTo: 7, id: 'strong' },
    { upTo: 9, id: 'pure' },
]);
