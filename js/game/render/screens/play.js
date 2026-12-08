import { MAP } from '../../app/layout.js';
import { drawHud } from '../Hud.js';
import { drawOpenPanel } from '../Panels.js';
import { drawSky } from './menuKit.js';

/** The game: the sky, the valley, a red edge when the Heart is hit, the column on the right, the open panel. */

function drawHeartFlash(ctx, flash) {
    if (flash <= 0) return;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 70, 90, ${flash * 0.7})`;
    ctx.lineWidth = 24;
    ctx.strokeRect(MAP.x, MAP.y, MAP.w, MAP.h);
    ctx.restore();
}

/** @type {import('./index.js').View} */
export const PLAY_VIEW = (ctx, scene, app, entry, time) => {
    const body = scene.fonts.body;
    drawSky(ctx);
    scene.world.draw(ctx, app, scene.effects, body, time);
    drawHeartFlash(ctx, scene.effects.heartFlash);
    drawHud(ctx, body, app, time);
    drawOpenPanel(ctx, body, app);
};
