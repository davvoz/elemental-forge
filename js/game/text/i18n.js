import { EN } from './en.js';
import { IT } from './it.js';

/**
 * The game's words in the player's language. The sim never holds text: it
 * names things by id (a reaction, an enemy kind, a refused command's reason,
 * how a material is named) and this module turns ids into words, in the
 * language set last. English fills any gap a language leaves.
 *
 * @typedef {import('../sim/alchemy.js').Naming} Naming
 */

export const LANGUAGES = Object.freeze({ en: EN, it: IT });
export const DEFAULT_LANGUAGE = 'en';

let current = EN;

/** Switches the language (an unknown code means English). @returns {string} the code now in use */
export function setLanguage(code) {
    current = LANGUAGES[code] ?? EN;
    return current.code;
}

export function language() {
    return current.code;
}

/** The language after this one, for a button that goes round them all. */
export function nextLanguage(code = current.code) {
    const codes = Object.keys(LANGUAGES);
    return codes[(codes.indexOf(code) + 1) % codes.length];
}

/** The first of the player's languages the game speaks (`navigator.languages`), or English. @param {readonly string[]} preferred */
export function pickLanguage(preferred = []) {
    for (const tag of preferred) {
        const code = String(tag).toLowerCase().split('-')[0];
        if (LANGUAGES[code]) return code;
    }
    return DEFAULT_LANGUAGE;
}

/** A sentence of the screen, its `{placeholders}` filled from `params`. @param {string} key @param {Record<string, string|number>} [params] */
export function t(key, params = {}) {
    const template = current.ui[key] ?? EN.ui[key] ?? key;
    return template.replace(/\{(\w+)\}/g, (whole, name) => (name in params ? String(params[name]) : whole));
}

/** A number with `digits` decimals, written the language's way. */
export function fmt(value, digits = 0) {
    const text = value.toFixed(digits);
    return current.decimal === '.' ? text : text.replace('.', current.decimal);
}

/** An entry of one of the language's tables, or the English one. */
function entry(table, id) {
    return current[table][id] ?? EN[table][id];
}

export const propertyName = (id) => entry('properties', id).name;
export const propertyText = (id) => entry('properties', id).text;
export const reactionName = (id) => entry('reactions', id).name;
export const reactionText = (id) => entry('reactions', id).text;
export const mechanismName = (kind) => entry('mechanisms', kind).name;
export const mechanismText = (kind) => entry('mechanisms', kind).text;
export const enemyName = (type) => entry('enemies', type).name;
export const enemyText = (type) => entry('enemies', type).text;
export const damageName = (type) => entry('damage', type) ?? type;
export const auraName = (kind) => entry('auras', kind) ?? kind;
export const nodeName = (node) => entry('nodes', node);
export const unlockText = (id) => entry('unlocks', id);
export const worldName = (id) => entry('worlds', id).name;
/** A world's words: `text` (what it is), `twist` (what it brings that is new), `won` (when it is won). */
export const worldWords = (id) => entry('worlds', id);
/** The word over an enemy when the field's chemistry happens, or undefined. */
export const fieldWord = (id) => entry('words', id);

const NUMERALS = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'];

/** How a naming reads in the language. @param {Naming} naming */
export function namingText(naming) {
    switch (naming.kind) {
        case 'base': return entry('materials', naming.id);
        case 'special': return entry('names', naming.id);
        case 'pair': return current.pair(naming.adjective, naming.noun);
        case 'graded': return current.graded(naming.grade, naming.noun);
        default: return '?';
    }
}

/** A material's name: its naming, and a numeral when an earlier material was named alike. */
export function materialName(material) {
    const numeral = material.numeral ?? 0;
    return namingText(material.naming) + (NUMERALS[numeral] ?? ` ${numeral + 1}`);
}

/** A language's name in itself ("Italiano", "English"), so anyone can find their own. */
export const languageName = (code) => (LANGUAGES[code] ?? EN).name;
