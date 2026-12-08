/**
 * What happens when properties meet at the forge. Reactions are written on
 * properties, never on materials, so they hold for every material that has
 * them, the ones made at the forge included: learn one and it is true
 * everywhere.
 *
 * They are tried once each, in this order, on the blend of the ingredients
 * (sim/alchemy.js). A reaction happens when every property in `needs` is
 * there and none in `without`; its amount is the weakest of the `needs`.
 * Each property in `uses` loses that amount; each one in `makes` gains it,
 * times the factor. `*strongest` is the strongest property that is not one
 * of the `needs`.
 *
 * @typedef {Object} Reaction
 * @property {string} id
 * @property {string} name
 * @property {string} text the rule, as the Codex tells it
 * @property {string[]} needs
 * @property {string[]} [without]
 * @property {string[]} uses
 * @property {Record<string, number>} makes
 */

export const STRONGEST = '*strongest';

/** @type {readonly Reaction[]} */
export const REACTIONS = Object.freeze([
    {
        id: 'combustion', name: 'Combustion', text: 'Fuel feeds the flame: Fuel becomes Heat, half as much again.',
        needs: ['fuel', 'heat'], uses: ['fuel'], makes: { heat: 1.5 },
    },
    {
        id: 'scorch', name: 'Scorch', text: 'Heat burns Life away.',
        needs: ['life', 'heat'], uses: ['life'], makes: {},
    },
    {
        id: 'thaw', name: 'Thaw', text: 'Heat and Frost cancel each other out.',
        needs: ['heat', 'cold'], uses: ['heat', 'cold'], makes: {},
    },
    {
        id: 'steam', name: 'Steam', text: 'Heat boils Fluidity into Pressure.',
        needs: ['heat', 'flow'], uses: ['heat', 'flow'], makes: { pressure: 1.5 },
    },
    {
        id: 'temper', name: 'Tempering', text: 'Heat tempers a conductor: the Heat becomes Hardness.',
        needs: ['heat', 'conduct'], uses: ['heat'], makes: { hard: 1 },
    },
    {
        id: 'freeze', name: 'Crystallise', text: 'Resonance orders Fluidity into Frost.',
        needs: ['resonance', 'flow'], without: ['heat'], uses: ['resonance', 'flow'], makes: { cold: 1.5 },
    },
    {
        id: 'piezo', name: 'Piezo Spark', text: 'Resonance in a conductor turns into Charge.',
        needs: ['resonance', 'conduct'], uses: ['resonance'], makes: { charge: 1.5 },
    },
    {
        id: 'plasma', name: 'Plasma', text: 'Charge and Heat ignite into Arcana.',
        needs: ['charge', 'heat'], uses: ['charge', 'heat'], makes: { arcane: 1.5 },
    },
    {
        id: 'growth', name: 'Growth', text: 'Fluidity feeds Life.',
        needs: ['life', 'flow'], uses: ['flow'], makes: { life: 1 },
    },
    {
        id: 'electrolyte', name: 'Electrolyte', text: 'Charge runs through Fluidity: the Fluidity becomes Charge.',
        needs: ['charge', 'flow'], uses: ['flow'], makes: { charge: 1 },
    },
    {
        id: 'douse', name: 'Douse', text: 'Fluidity washes Fuel away.',
        needs: ['flow', 'fuel'], uses: ['fuel'], makes: {},
    },
    {
        id: 'focus', name: 'Focus', text: 'Resonance pours itself into the strongest property.',
        needs: ['resonance'], uses: ['resonance'], makes: { [STRONGEST]: 1 },
    },
    {
        id: 'infuse', name: 'Infusion', text: 'Arcana empowers the strongest property, by half its own.',
        needs: ['arcane'], uses: [], makes: { [STRONGEST]: 0.5 },
    },
]);

/** @type {Readonly<Record<string, Reaction>>} */
export const REACTION = Object.freeze(Object.fromEntries(REACTIONS.map((r) => [r.id, r])));
