import { drawCodexPanel } from '../Codex.js';
import { drawBackdrop } from './menuKit.js';

/** The Codex from the home: over the whole screen, with what every game has found. */

/** @type {import('./index.js').View} */
export const CODEX_VIEW = (ctx, scene, app, entry, time) => {
    drawBackdrop(ctx, scene, app, time);
    const { progress } = app;
    drawCodexPanel(ctx, scene.fonts.body, app, { reactions: progress.reactions, materials: progress.materials.map((m) => m.id) });
};
