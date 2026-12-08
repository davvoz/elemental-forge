import { DIALOG } from '../../app/menuLayout.js';
import { confirmRect, defeatRect, pauseRect, victoryRect } from '../../app/screens/dialogs.js';
import { PALETTE, TEXT } from '../../config/palette.js';
import { openedBy } from '../../sim/progress.js';
import { finalWave } from '../../sim/waves.js';
import { t, worldName, worldWords } from '../../text/i18n.js';
import { centredLines, drawDialog, drawStatTiles } from './menuKit.js';

/** The boxes in the middle: the pause, the end of a game, a question. Their buttons are widgets. */

/** The world and its wave, as the pause and the home say them. */
function waveText(state) {
    const total = finalWave(state);
    return state.wave.number > total ? t('hud.waveEndless', { n: state.wave.number }) : t('hud.wave', { n: state.wave.number, total });
}

const bodyTop = (rect) => rect.y + 84;
const textWidth = (rect) => rect.w - 2 * DIALOG.pad;

/** @type {import('./index.js').View} */
export const PAUSE_VIEW = (ctx, scene, app) => {
    const rect = pauseRect();
    drawDialog(ctx, scene.fonts, rect, t('card.paused'));
    const where = `${worldName(app.state.worldId)} · ${waveText(app.state)}`;
    centredLines(ctx, scene.fonts.body, where, rect.x + rect.w / 2, bodyTop(rect), textWidth(rect), { colour: TEXT.soft });
};

/** How the game went, in numbers. */
function drawStats(ctx, fonts, state, rect, y) {
    drawStatTiles(ctx, fonts, [
        { value: String(state.wave.number), label: t('result.wave') },
        { value: String(state.stats.kills), label: t('result.kills') },
        { value: String(state.codex.materials.length), label: t('result.materials') },
        { value: String(state.codex.reactions.length), label: t('result.reactions') },
    ], { x: rect.x + DIALOG.pad, y, w: textWidth(rect) });
}

/** @type {import('./index.js').View} */
export const VICTORY_VIEW = (ctx, scene, app) => {
    const rect = victoryRect();
    const { state } = app;
    drawDialog(ctx, scene.fonts, rect, t('card.wonTitle'));
    const cx = rect.x + rect.w / 2;
    const y = centredLines(ctx, scene.fonts.body, worldWords(state.worldId).won, cx, bodyTop(rect), textWidth(rect), { size: 14 });
    drawStats(ctx, scene.fonts, state, rect, y + 4);
    const [opened] = openedBy(app.progress, state.worldId);
    if (opened) scene.fonts.body.draw(ctx, t('result.opened', { name: worldName(opened.id) }), cx, y + 90, { size: 14, color: PALETTE.gold, align: 'center', outline: null });
};

/** @type {import('./index.js').View} */
export const DEFEAT_VIEW = (ctx, scene, app) => {
    const rect = defeatRect();
    const { state } = app;
    drawDialog(ctx, scene.fonts, rect, t('card.lostTitle'), TEXT.bad);
    const y = centredLines(ctx, scene.fonts.body, t('card.lost1', { n: state.wave.number }), rect.x + rect.w / 2, bodyTop(rect), textWidth(rect), { size: 14 });
    drawStats(ctx, scene.fonts, state, rect, y + 4);
};

/** @type {import('./index.js').View} */
export const CONFIRM_VIEW = (ctx, scene, app, entry) => {
    const rect = confirmRect();
    drawDialog(ctx, scene.fonts, rect, t(`confirm.${entry.ask}.title`));
    centredLines(ctx, scene.fonts.body, t(`confirm.${entry.ask}.text`), rect.x + rect.w / 2, bodyTop(rect), textWidth(rect));
};
