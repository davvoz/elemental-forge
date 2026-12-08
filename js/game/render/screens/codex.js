import { CODEX_SHIFT } from '../../app/menuLayout.js';
import { drawCodexPanel } from '../Panels.js';
import { drawBackdrop } from './menuKit.js';

/** The Codex from the home: the game's panel in the middle, with what every game has found. */

/** @type {import('./index.js').View} */
export const CODEX_VIEW = (ctx, scene, app, entry, time) => {
    drawBackdrop(ctx, scene, app, time);
    const { progress } = app;
    ctx.save();
    ctx.translate(CODEX_SHIFT.x, CODEX_SHIFT.y);
    drawCodexPanel(ctx, scene.fonts.body, app, { reactions: progress.reactions, materials: progress.materials.map((m) => m.id) });
    ctx.restore();
};
