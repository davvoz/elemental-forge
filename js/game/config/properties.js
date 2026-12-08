/**
 * The properties every material is made of. A material is nothing but an
 * intensity (1..9) for some of these; everything the game does with a
 * material (how it reacts at the forge, what it does in a tower) is read from
 * them. A new family of materials (biology, technology...) adds properties
 * here and reactions in `reactions.js`: nothing else needs to know.
 *
 * The order matters: on a tie the property listed first wins (it names the
 * material, it stays when a material keeps only its strongest few). The
 * rarer, more surprising properties come first.
 *
 * @typedef {Object} Property
 * @property {string} id
 * @property {string} colour
 * @property {string} family
 *
 * Their names and the words that name materials are in js/game/text/.
 */

/** @type {readonly Property[]} */
export const PROPERTIES = Object.freeze([
    { id: 'charge', colour: '#ffd93b', family: 'energy' },
    { id: 'pressure', colour: '#dfe9f2', family: 'technology' },
    { id: 'arcane', colour: '#c95cff', family: 'magic' },
    { id: 'resonance', colour: '#6fe3f2', family: 'magic' },
    { id: 'cold', colour: '#a8e6ff', family: 'element' },
    { id: 'life', colour: '#6cd65a', family: 'biology' },
    { id: 'heat', colour: '#ff6b2c', family: 'element' },
    { id: 'fuel', colour: '#7b5236', family: 'chemistry' },
    { id: 'flow', colour: '#3f9df5', family: 'chemistry' },
    { id: 'conduct', colour: '#e8a33d', family: 'physics' },
    { id: 'mass', colour: '#a08472', family: 'physics' },
    { id: 'hard', colour: '#bcc4cf', family: 'physics' },
]);

/** @type {readonly string[]} */
export const PROPERTY_IDS = Object.freeze(PROPERTIES.map((p) => p.id));

/** @type {Readonly<Record<string, Property>>} */
export const PROPERTY = Object.freeze(Object.fromEntries(PROPERTIES.map((p) => [p.id, p])));

/** The most a property can be. */
export const MAX_VALUE = 9;
/** A material keeps only its strongest few properties: mixing everything dilutes. */
export const KEEP = 4;
