import { WORLDS, worldOf } from '../config/worlds.js';

/**
 * What the player keeps from game to game: the worlds won, and the Codex
 * (the reactions seen and the materials made), which every world shares.
 * Plain data, saved apart from the game.
 *
 * @typedef {import('./alchemy.js').Material} Material
 * @typedef {{won: string[], reactions: string[], materials: Material[]}} Progress
 */

/** @returns {Progress} */
export function createProgress() {
    return { won: [], reactions: [], materials: [] };
}

/** Progress from a save, or a fresh one when it is not one. @param {any} data @returns {Progress} */
export function progressFromSave(data) {
    const fresh = createProgress();
    if (!data || typeof data !== 'object') return fresh;
    const strings = (list) => (Array.isArray(list) ? list.filter((x) => typeof x === 'string') : []);
    const materials = Array.isArray(data.materials) ? data.materials.filter((m) => m && typeof m.id === 'string' && m.props && m.naming) : [];
    return { won: strings(data.won).filter((id) => worldOf(id)), reactions: strings(data.reactions), materials };
}

/**
 * Takes in what a game found, and the world if it was won. Returns true
 * when anything was new (worth saving).
 * @param {Progress} progress @param {import('./world.js').State} state
 */
export function recordGame(progress, state) {
    let changed = false;
    for (const id of state.codex.reactions) {
        if (progress.reactions.includes(id)) continue;
        progress.reactions.push(id);
        changed = true;
    }
    const kept = new Set(progress.materials.map((m) => m.id));
    for (const id of state.codex.materials) {
        if (kept.has(id) || !state.materials[id]) continue;
        progress.materials.push(structuredClone(state.materials[id]));
        changed = true;
    }
    if (state.won && !progress.won.includes(state.worldId)) {
        progress.won.push(state.worldId);
        changed = true;
    }
    return changed;
}

/**
 * How much of the game is done, 0 to 100: the worlds won among those that
 * can be played. A world added later lowers it, as there is more to do.
 * @param {Progress} progress
 */
export function completedPercent(progress) {
    const playable = WORLDS.filter((w) => !w.soon);
    const won = playable.filter((w) => progress.won.includes(w.id)).length;
    return playable.length ? Math.round((100 * won) / playable.length) : 0;
}

/** Can the world be played: open from the start, or the one before it won (and not still being made)? */
export function isOpen(progress, world) {
    return !world.soon && (world.after === null || progress.won.includes(world.after));
}

/** The worlds a win opens (to announce them). @param {Progress} progress @param {string} wonId */
export function openedBy(progress, wonId) {
    return WORLDS.filter((w) => w.after === wonId && isOpen(progress, w));
}

/** What a new game starts knowing. @param {Progress} progress */
export function knownFrom(progress) {
    return { reactions: progress.reactions, materials: progress.materials };
}
