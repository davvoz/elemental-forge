/**
 * The base materials: what the land gives (gathered by extractors on its
 * nodes) and what fallen enemies leave (Essence). Everything else is made at
 * the forge from these, and from what was made from them.
 *
 * @typedef {Object} BaseMaterial
 * @property {string} id
 * @property {string} name
 * @property {Record<string, number>} props
 * @property {string} colour
 * @property {string|null} node the map node an extractor gathers it from
 */

/** @type {readonly BaseMaterial[]} */
export const BASE_MATERIALS = Object.freeze([
    { id: 'wood', name: 'Wood', props: { life: 3, fuel: 2, hard: 1, mass: 1 }, colour: '#c08a4e', node: 'tree' },
    { id: 'stone', name: 'Stone', props: { hard: 3, mass: 4 }, colour: '#a59ca6', node: 'rock' },
    { id: 'iron', name: 'Iron', props: { hard: 4, mass: 3, conduct: 3 }, colour: '#8d99a8', node: 'iron' },
    { id: 'water', name: 'Water', props: { flow: 4, conduct: 1 }, colour: '#4aa8f0', node: 'spring' },
    { id: 'fire', name: 'Fire', props: { heat: 4 }, colour: '#ff7a2f', node: 'vent' },
    { id: 'crystal', name: 'Crystal', props: { resonance: 3, hard: 2 }, colour: '#b59cf2', node: 'crystal' },
    { id: 'essence', name: 'Essence', props: { arcane: 4 }, colour: '#c95cff', node: null },
]);

/** @type {Readonly<Record<string, BaseMaterial>>} */
export const BASE = Object.freeze(Object.fromEntries(BASE_MATERIALS.map((m) => [m.id, m])));

/**
 * Names for some mixtures, by their strongest property and the second
 * ('heat' alone, or 'charge+hard'). Any other mixture is named from its
 * properties' words (see sim/alchemy.js): these only make a few nicer.
 */
export const SPECIAL_NAMES = Object.freeze({
    pressure: 'Steam',
    'pressure+conduct': 'Live Steam',
    cold: 'Ice',
    'cold+hard': 'Glacier Shard',
    'cold+flow': 'Slush',
    'charge+hard': 'Piezo Steel',
    'hard+charge': 'Piezo Steel',
    'mass+hard': 'Bedrock',
    'heat+hard': 'Magma Rock',
    'life+mass': 'Heartwood',
    'life+hard': 'Ironbark',
    'arcane+charge': 'Stormrune',
    'charge+flow': 'Electrolyte',
});

/** The words for a mixture whose second property is weak, by the strength of its first. */
export const INTENSITY_WORDS = Object.freeze([
    { upTo: 3, word: 'Faint' },
    { upTo: 5, word: 'Raw' },
    { upTo: 7, word: 'Strong' },
    { upTo: 9, word: 'Pure' },
]);
