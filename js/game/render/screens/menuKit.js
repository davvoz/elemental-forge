import { MAP, WORLD } from '../../app/layout.js';
import { TOP_BAR } from '../../app/menuLayout.js';
import { PALETTE, TEXT } from '../../config/palette.js';
import { drawPanel, wrapLines } from '../ui.js';

/**
 * What the menus share: the land behind them (the game's own, drifting
 * slowly), the heading across the top, the dark veil under a dialog, a
 * dialog's box and heading, and the tiles of numbers.
 *
 * @typedef {import('./index.js').Scene} Scene
 * @typedef {import('../../app/layout.js').Rect} Rect
 */

/**
 * Paints the whole canvas, past the world's edges (the bars beside it, a
 * notch), whatever the drawing's offset. `paint` is made for the canvas'
 * own pixels: a colour, or `(ctx, width, height) => gradient`.
 */
export function fillScreen(ctx, paint) {
    const { width, height } = ctx.canvas;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = typeof paint === 'function' ? paint(ctx, width, height) : paint;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
}

/** The sky, top to bottom, over the whole screen. */
export function drawSky(ctx) {
    fillScreen(ctx, (c, width, height) => {
        const sky = c.createLinearGradient(0, 0, 0, height);
        sky.addColorStop(0, PALETTE.skyTop);
        sky.addColorStop(1, PALETTE.skyBottom);
        return sky;
    });
}

/**
 * The land behind a menu: the sky, the game's land with its middle moved
 * `shift` to the right (172: the screen's middle) and drifting a little,
 * slowly, and a veil over it, `veil` dark (0..1).
 * @param {Scene} scene
 */
export function drawBackdrop(ctx, scene, app, time, { shift = 172, scale = 1, veil = 0.78 } = {}) {
    drawSky(ctx);
    ctx.save();
    ctx.translate(MAP.cx + shift + Math.sin(time * 0.13) * 10, MAP.cy + Math.sin(time * 0.09) * 6);
    // as big as on a 16:9 screen, however much a longer one enlarges it in the game
    ctx.scale(scale / app.iso.zoom, scale / app.iso.zoom);
    // the land stands where the game puts it (the valley's middle, on a wide screen too)
    ctx.translate(-app.map.cx, -app.map.cy);
    scene.world.draw(ctx, app, scene.effects, scene.fonts.body, time);
    ctx.restore();
    if (veil > 0) fillScreen(ctx, `rgba(16, 12, 24, ${veil})`);
}

/** A menu's heading across the top, and the line under it. */
export function drawTopTitle(ctx, fonts, title, sub = null) {
    fonts.title.draw(ctx, title, WORLD.width / 2, TOP_BAR.titleY, { size: 40, color: PALETTE.gold, align: 'center' });
    if (sub) fonts.body.draw(ctx, sub, WORLD.width / 2, TOP_BAR.subY, { size: 15, color: TEXT.soft, align: 'center', outline: null, maxWidth: 820 });
}

/** The veil under a dialog: the screen beneath stays, darker. */
export function drawScrim(ctx, alpha = 0.66) {
    fillScreen(ctx, `rgba(10, 8, 18, ${alpha})`);
}

/** A dialog: its box and its heading. @param {Rect} rect */
export function drawDialog(ctx, fonts, rect, heading, colour = PALETTE.gold) {
    drawScrim(ctx);
    drawPanel(ctx, rect, { radius: 22 });
    fonts.title.draw(ctx, heading, rect.x + rect.w / 2, rect.y + 30, { size: 32, color: colour, align: 'center', maxWidth: rect.w - 40 });
}

/** Words in the middle of a width, wrapped; returns the y under them. */
export function centredLines(ctx, font, text, cx, y, width, { size = 15, colour = TEXT.body } = {}) {
    let yy = y;
    for (const line of wrapLines(ctx, font, text, size, width)) {
        font.draw(ctx, line, cx, yy, { size, color: colour, align: 'center', outline: null });
        yy += size + 8;
    }
    return yy;
}

/** Tiles of numbers in a row: the number big, what it counts under it. @param {{value: string, label: string}[]} tiles */
export function drawStatTiles(ctx, fonts, tiles, { x, y, w, h = 70 }) {
    const gap = 10;
    const tw = (w - (tiles.length - 1) * gap) / tiles.length;
    tiles.forEach((tile, i) => {
        const tx = x + i * (tw + gap);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.beginPath();
        ctx.roundRect(tx, y, tw, h, 12);
        ctx.fill();
        fonts.title.draw(ctx, tile.value, tx + tw / 2, y + 12, { size: 26, color: '#ffffff', align: 'center', maxWidth: tw - 12 });
        fonts.body.draw(ctx, tile.label, tx + tw / 2, y + h - 22, { size: 11, color: TEXT.muted, align: 'center', outline: null, maxWidth: tw - 12 });
    });
}
