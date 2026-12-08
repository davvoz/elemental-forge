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
 * @property {string} name
 * @property {string} adjective names a material where this is the second strongest
 * @property {string} noun names a material where this is the strongest
 * @property {string} colour
 * @property {string} family
 * @property {string} text what it does, in a line
 */

/** @type {readonly Property[]} */
export const PROPERTIES = Object.freeze([
    { id: 'charge', name: 'Charge', adjective: 'Charged', noun: 'Cell', colour: '#ffd93b', family: 'energy', text: 'Stored lightning: shocks, stuns, doubles on the wet.' },
    { id: 'pressure', name: 'Pressure', adjective: 'Pressurised', noun: 'Steam', colour: '#dfe9f2', family: 'technology', text: 'Pent-up force: faster mechanisms, knockback.' },
    { id: 'arcane', name: 'Arcana', adjective: 'Arcane', noun: 'Rune', colour: '#c95cff', family: 'magic', text: 'Ignores resistances. The only thing spirits fear.' },
    { id: 'resonance', name: 'Resonance', adjective: 'Resonant', noun: 'Prism', colour: '#6fe3f2', family: 'magic', text: 'Focuses whatever it meets. More range, critical hits.' },
    { id: 'cold', name: 'Frost', adjective: 'Frozen', noun: 'Frost', colour: '#a8e6ff', family: 'element', text: 'Slows. Freezes the wet. The frozen shatter.' },
    { id: 'life', name: 'Life', adjective: 'Living', noun: 'Sap', colour: '#6cd65a', family: 'biology', text: 'Grows: heals structures, poisons enemies.' },
    { id: 'heat', name: 'Heat', adjective: 'Burning', noun: 'Ember', colour: '#ff6b2c', family: 'element', text: 'Burns over time. Oiled enemies flare.' },
    { id: 'fuel', name: 'Fuel', adjective: 'Oily', noun: 'Pitch', colour: '#7b5236', family: 'chemistry', text: 'Feeds fire. Oils enemies; oily towers can burn.' },
    { id: 'flow', name: 'Fluidity', adjective: 'Liquid', noun: 'Tonic', colour: '#3f9df5', family: 'chemistry', text: 'Soaks enemies and sprays wide.' },
    { id: 'conduct', name: 'Conductivity', adjective: 'Conductive', noun: 'Wire', colour: '#e8a33d', family: 'physics', text: 'Carries charge. Links neighbouring towers.' },
    { id: 'mass', name: 'Mass', adjective: 'Heavy', noun: 'Ballast', colour: '#a08472', family: 'physics', text: 'Weight: heavy hits, toughness, knockback.' },
    { id: 'hard', name: 'Hardness', adjective: 'Hard', noun: 'Alloy', colour: '#bcc4cf', family: 'physics', text: 'Solid: sturdy structures, piercing hits.' },
]);

/** @type {readonly string[]} */
export const PROPERTY_IDS = Object.freeze(PROPERTIES.map((p) => p.id));

/** @type {Readonly<Record<string, Property>>} */
export const PROPERTY = Object.freeze(Object.fromEntries(PROPERTIES.map((p) => [p.id, p])));

/** The most a property can be. */
export const MAX_VALUE = 9;
/** A material keeps only its strongest few properties: mixing everything dilutes. */
export const KEEP = 4;
