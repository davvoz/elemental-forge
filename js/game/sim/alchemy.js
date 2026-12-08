import { BASE_MATERIALS, INTENSITY, SPECIAL_NAMES } from '../config/materials.js';
import { KEEP, MAX_VALUE, PROPERTY, PROPERTY_IDS } from '../config/properties.js';
import { REACTIONS, STRONGEST } from '../config/reactions.js';
import { mixColours } from './colourMix.js';

/**
 * The forge's chemistry, pure. Any materials can be mixed with any others:
 *
 * 1. blend: their properties add up and dilute (the more ingredients, the
 *    thinner each one);
 * 2. react: the reactions (config/reactions.js) are tried in order on the blend;
 * 3. keep the strongest few properties, and name the result from them
 *    (as data: the words are the language's, js/game/text/).
 *
 * The same ingredients, in any order, always give the same material; two
 * different recipes that land on the same properties give the same material.
 *
 * @typedef {Record<string, number>} Props a property's id to its intensity (1..9)
 * @typedef {{id: string, amount: number}} Fired a reaction that happened, and how much
 * @typedef {Object} Material
 * @property {string} id the base material's id, or the signature of the properties
 * @property {Naming} naming
 * @property {number} numeral 0, or how many materials were named alike before it (codex.js)
 * @property {Props} props
 * @property {string} colour
 * @property {boolean} base
 *
 * How a material is named: a base material's own name, a mixture's own name
 * (config/materials.js SPECIAL_NAMES), its second property as an adjective on
 * its first's noun, or a grade on the first's noun.
 * @typedef {{kind: 'base', id: string} | {kind: 'special', id: string}
 *   | {kind: 'pair', adjective: string, noun: string} | {kind: 'graded', grade: string, noun: string}} Naming
 */

const clamp = (value) => Math.max(0, Math.min(MAX_VALUE, value));

/** Only the properties above zero, in the registry's order. @param {Props} props @returns {Props} */
function tidy(props) {
    /** @type {Props} */
    const out = {};
    for (const id of PROPERTY_IDS) {
        const value = clamp(Math.round(props[id] ?? 0));
        if (value > 0) out[id] = value;
    }
    return out;
}

/**
 * The ingredients' properties added up and diluted: twice the sum over one
 * more than the number of ingredients (two alike come out a little stronger).
 * @param {Props[]} ingredients
 * @returns {Props}
 */
export function blend(ingredients) {
    const n = ingredients.length;
    /** @type {Props} */
    const sum = {};
    for (const props of ingredients) {
        for (const [id, value] of Object.entries(props)) sum[id] = (sum[id] ?? 0) + value;
    }
    for (const id of Object.keys(sum)) sum[id] = (sum[id] * 2) / (n + 1);
    return tidy(sum);
}

/** The properties sorted strongest first (ties: the registry's order). @param {Props} props @returns {string[]} */
export function ranked(props) {
    return PROPERTY_IDS.filter((id) => props[id] > 0).sort((a, b) => props[b] - props[a] || PROPERTY_IDS.indexOf(a) - PROPERTY_IDS.indexOf(b));
}

/** The strongest property outside `exclude`, or null. */
function strongest(props, exclude) {
    return ranked(props).find((id) => !exclude.includes(id)) ?? null;
}

/**
 * How much of a reaction happens on these properties (0: none).
 * @param {Props} props @param {import('../config/reactions.js').Reaction} reaction
 */
export function reactionAmount(props, reaction) {
    if (reaction.without?.some((id) => props[id] > 0)) return 0;
    if (STRONGEST in reaction.makes && strongest(props, reaction.needs) === null) return 0;
    return Math.min(...reaction.needs.map((id) => props[id] ?? 0));
}

/** One reaction applied (a copy). @returns {Props} */
function apply(props, reaction, amount) {
    const out = { ...props };
    const target = strongest(props, reaction.needs);
    for (const id of reaction.uses) out[id] = (out[id] ?? 0) - amount;
    for (const [id, factor] of Object.entries(reaction.makes)) {
        const into = id === STRONGEST ? target : id;
        out[into] = (out[into] ?? 0) + amount * factor;
    }
    return tidy(out);
}

/**
 * The reactions tried once each, in order, on a blend.
 * @param {Props} props
 * @param {readonly import('../config/reactions.js').Reaction[]} [reactions]
 * @returns {{props: Props, fired: Fired[]}}
 */
export function react(props, reactions = REACTIONS) {
    let current = tidy(props);
    /** @type {Fired[]} */
    const fired = [];
    for (const reaction of reactions) {
        const amount = reactionAmount(current, reaction);
        if (amount <= 0) continue;
        current = apply(current, reaction, amount);
        fired.push({ id: reaction.id, amount });
    }
    return { props: current, fired };
}

/** Only the strongest few properties. @param {Props} props @returns {Props} */
export function keepStrongest(props) {
    const kept = new Set(ranked(props).slice(0, KEEP));
    return tidy(Object.fromEntries(Object.entries(props).filter(([id]) => kept.has(id))));
}

/** A stable key for a set of properties: equal properties, equal key. @param {Props} props */
export function signature(props) {
    return PROPERTY_IDS.filter((id) => props[id] > 0).map((id) => `${id}${props[id]}`).join('.');
}

const BASE_BY_SIGNATURE = new Map(BASE_MATERIALS.map((m) => [signature(tidy(m.props)), m]));

/** How a mixture is named, from its properties ("Charged Alloy", "Strong Ember" in English). @param {Props} props @returns {Naming} */
export function nameOf(props) {
    const [first, second] = ranked(props);
    if (!first) return { kind: 'special', id: 'dust' };
    const strongSecond = Boolean(second) && props[second] >= 2;
    const special = strongSecond ? SPECIAL_NAMES[`${first}+${second}`] : SPECIAL_NAMES[first];
    if (special) return { kind: 'special', id: special };
    if (strongSecond) return { kind: 'pair', adjective: second, noun: first };
    const grade = INTENSITY.find((g) => props[first] <= g.upTo)?.id ?? 'pure';
    return { kind: 'graded', grade, noun: first };
}

/** The material that has exactly these properties. @param {Props} props @returns {Material} */
export function identify(props) {
    const clean = tidy(props);
    const key = signature(clean);
    const base = BASE_BY_SIGNATURE.get(key);
    if (base) return { id: base.id, naming: { kind: 'base', id: base.id }, numeral: 0, props: clean, colour: base.colour, base: true };
    const colour = mixColours(ranked(clean).map((id) => ({ colour: PROPERTY[id].colour, weight: clean[id] })));
    return { id: key, naming: nameOf(clean), numeral: 0, props: clean, colour, base: false };
}

/** The base materials as materials. @returns {Material[]} */
export function baseMaterials() {
    return BASE_MATERIALS.map((m) => identify(m.props));
}

/**
 * Mixes materials (two or more, any order, the same one twice allowed).
 * @param {Props[]} ingredients
 * @returns {{material: Material, blended: Props, fired: Fired[]}}
 */
export function combine(ingredients) {
    if (ingredients.length < 2) throw new RangeError('combine() needs at least two ingredients');
    const blended = blend(ingredients);
    const { props, fired } = react(blended);
    return { material: identify(keepStrongest(props)), blended, fired };
}
