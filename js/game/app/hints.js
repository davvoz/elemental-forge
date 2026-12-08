import { t } from '../text/i18n.js';

/**
 * The next thing to try, for a new player: one line under the valley,
 * gone once the player has done each of the first steps.
 * @param {import('../sim/world.js').State} state
 * @param {import('./uiState.js').UiState} ui
 * @returns {string|null}
 */
export function hintFor(state, ui) {
    if (ui.panel || ui.paused || state.outcome) return null;
    const has = (kind) => state.buildings.some((b) => b.kind === kind);
    if (!has('extractor')) return t('hint.extractor');
    if (state.stats.forged === 0) return t('hint.forge');
    if (!has('tower')) return t('hint.tower');
    if (state.wave.number === 0) return t('hint.callWave');
    return null;
}
