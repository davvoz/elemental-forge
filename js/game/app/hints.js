/**
 * The next thing to try, for a new player: one line under the valley,
 * gone once the player has done each of the first steps.
 * @param {import('../sim/world.js').State} state
 * @param {import('./uiState.js').UiState} ui
 * @returns {string|null}
 */
export function hintFor(state, ui) {
    if (ui.panel) return null;
    const has = (kind) => state.buildings.some((b) => b.kind === kind);
    if (!has('extractor')) return 'Tap a resource on your land (trees, rocks, the vein...) and build an extractor.';
    if (state.stats.forged === 0) return 'Open the Forge and mix two materials: see what they make.';
    if (!has('tower')) return 'Tap free grass by the path and build a tower from three materials.';
    if (state.wave.number === 0) return 'Ready? Call the first wave early for Essence.';
    return null;
}
