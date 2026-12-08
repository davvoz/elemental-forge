import { REACTION } from '../config/reactions.js';
import { combine } from './alchemy.js';

/**
 * What the player has found: the materials made and the reactions seen.
 * A reaction once seen is a rule the player knows, so the forge can tell in
 * advance what any mixture that triggers only known reactions will make.
 */

const NUMERALS = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'];

/**
 * Adds a material to the ones known, if it is new. Two different materials
 * may come out with the same name: the later one gets a numeral.
 * @param {import('./world.js').State} state
 * @param {import('./alchemy.js').Material} material
 * @returns {{material: import('./alchemy.js').Material, isNew: boolean}}
 */
export function learnMaterial(state, material) {
    const known = state.materials[material.id];
    if (known) return { material: known, isNew: false };
    const names = new Set(Object.values(state.materials).map((m) => m.name));
    let n = 0;
    while (names.has(material.name + (NUMERALS[n] ?? ` ${n + 1}`))) n++;
    const named = { ...material, name: material.name + (NUMERALS[n] ?? ` ${n + 1}`) };
    state.materials[named.id] = named;
    state.codex.materials.push(named.id);
    return { material: named, isNew: true };
}

/** Records reactions seen. @returns {string[]} the ones seen for the first time */
export function learnReactions(state, fired) {
    const fresh = fired.map((f) => f.id).filter((id) => !state.codex.reactions.includes(id));
    state.codex.reactions.push(...fresh);
    return fresh;
}

/**
 * What the forge can tell before mixing: the blend always; the result when
 * every reaction it triggers is known (or the very material was made before).
 * @param {import('./world.js').State} state
 * @param {string[]} ids
 */
export function previewForge(state, ids) {
    const { material, blended, fired } = combine(ids.map((id) => state.materials[id].props));
    const unknown = fired.filter((f) => !state.codex.reactions.includes(f.id)).length;
    const known = state.materials[material.id] ?? null;
    const visible = unknown === 0 || known !== null;
    return {
        blended,
        unknown,
        reactions: fired.filter((f) => state.codex.reactions.includes(f.id)).map((f) => ({ ...f, name: REACTION[f.id].name })),
        result: visible ? (known ?? material) : null,
        isNew: known === null,
    };
}
