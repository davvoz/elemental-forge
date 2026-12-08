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
 * @property {string} id the key of its name and rule in js/game/text/
 * @property {string[]} needs
 * @property {string[]} [without]
 * @property {string[]} uses
 * @property {Record<string, number>} makes
 */

export const STRONGEST = '*strongest';

/** @type {readonly Reaction[]} */
export const REACTIONS = Object.freeze([
    {
        id: 'combustion',
        needs: ['fuel', 'heat'], uses: ['fuel'], makes: { heat: 1.5 },
    },
    {
        id: 'scorch',
        needs: ['life', 'heat'], uses: ['life'], makes: {},
    },
    {
        id: 'thaw',
        needs: ['heat', 'cold'], uses: ['heat', 'cold'], makes: {},
    },
    {
        id: 'steam',
        needs: ['heat', 'flow'], uses: ['heat', 'flow'], makes: { pressure: 1.5 },
    },
    {
        id: 'temper',
        needs: ['heat', 'conduct'], uses: ['heat'], makes: { hard: 1 },
    },
    {
        id: 'freeze',
        needs: ['resonance', 'flow'], without: ['heat'], uses: ['resonance', 'flow'], makes: { cold: 1.5 },
    },
    {
        id: 'piezo',
        needs: ['resonance', 'conduct'], uses: ['resonance'], makes: { charge: 1.5 },
    },
    {
        id: 'plasma',
        needs: ['charge', 'heat'], uses: ['charge', 'heat'], makes: { arcane: 1.5 },
    },
    {
        id: 'growth',
        needs: ['life', 'flow'], uses: ['flow'], makes: { life: 1 },
    },
    {
        id: 'electrolyte',
        needs: ['charge', 'flow'], uses: ['flow'], makes: { charge: 1 },
    },
    {
        id: 'douse',
        needs: ['flow', 'fuel'], uses: ['fuel'], makes: {},
    },
    {
        id: 'focus',
        needs: ['resonance'], uses: ['resonance'], makes: { [STRONGEST]: 1 },
    },
    {
        id: 'infuse',
        needs: ['arcane'], uses: [], makes: { [STRONGEST]: 0.5 },
    },
]);

/** @type {Readonly<Record<string, Reaction>>} */
export const REACTION = Object.freeze(Object.fromEntries(REACTIONS.map((r) => [r.id, r])));
