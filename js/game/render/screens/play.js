import { ANCHOR, pinned } from '../../app/layout.js';
import { drawHud } from '../Hud.js';
import { drawOpenPanel } from '../Panels.js';
import { drawTutorialCard } from '../Tutorial.js';
import { shiftedBy } from '../ui.js';
import { drawSky, fillScreen } from './menuKit.js';

/**
 * The game: the sky, the valley, a red edge when the Heart is hit, the
 * column on the right, the open panel (in the valley's middle; the codex
 * over everything, the game dimmed), and the
 * first game's guide's card (its pointer goes over the widgets: Renderer).
 */

function drawHeartFlash(ctx, map, flash) {
    if (flash <= 0) return;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 70, 90, ${flash * 0.7})`;
    ctx.lineWidth = 24;
    ctx.strokeRect(map.x, map.y, map.w, map.h);
    ctx.restore();
}

/** @type {import('./index.js').View} */
export const PLAY_VIEW = (ctx, scene, app, entry, time) => {
    const body = scene.fonts.body;
    drawSky(ctx);
    // enlarged, the valley stays in its area: the column keeps clear of it
    const { map } = app;
    ctx.save();
    ctx.beginPath();
    ctx.rect(map.x, map.y, map.w, map.h);
    ctx.clip();
    scene.world.draw(ctx, app, scene.effects, body, time);
    ctx.restore();
    drawHeartFlash(ctx, app.map, scene.effects.heartFlash);
    drawHud(ctx, body, app, time);
    // the codex covers the column too: the game dims under it, on a wider screen at its sides as well
    if (app.ui.panel === 'codex') fillScreen(ctx, 'rgba(16, 12, 24, 0.6)');
    shiftedBy(ctx, pinned(app.width, ANCHOR.middle), () => drawOpenPanel(ctx, body, app));
    drawTutorialCard(ctx, body, app);
};
