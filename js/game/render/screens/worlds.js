import { worldOf } from '../../config/worlds.js';
import { PALETTE, TEXT } from '../../config/palette.js';
import { t, worldName, worldWords } from '../../text/i18n.js';
import { mixColour } from '../colour.js';
import { blob } from '../ink.js';
import { paragraph } from '../Panels.js';
import { drawHeartIcon, drawPanel } from '../ui.js';
import { drawBackdrop, drawTopTitle } from './menuKit.js';

/** The choice of world: the land behind, the heading, and (as widgets) a card each. */

/** @type {import('./index.js').View} */
export const WORLDS_VIEW = (ctx, scene, app, entry, time) => {
    drawBackdrop(ctx, scene, app, time);
    drawTopTitle(ctx, scene.fonts, t('worlds.title'), t('worlds.sub'));
};

const STATUS_COLOURS = Object.freeze({ won: TEXT.good, open: PALETTE.gold, locked: TEXT.muted, soon: TEXT.muted });

/**
 * A world's card: its colour, name, what it is and what it brings, and how
 * it stands (won, open, closed until another is won, coming soon).
 * @param {import('../../app/controls.js').Widget} widget
 */
export function drawWorldCard(ctx, font, widget, hover) {
    const { x, w, h } = widget.rect;
    const playable = widget.enabled !== false;
    const y = widget.rect.y - (hover && playable ? 4 : 0);
    const world = worldOf(widget.world);
    const words = worldWords(widget.world);
    ctx.save();
    if (!playable) ctx.globalAlpha = 0.6;
    drawPanel(ctx, { x, y, w, h }, { radius: 20 });
    const banner = ctx.createLinearGradient(0, y + 14, 0, y + 134);
    banner.addColorStop(0, mixColour(world.colour, '#ffffff', 0.14));
    banner.addColorStop(1, world.colour);
    ctx.fillStyle = banner;
    ctx.beginPath();
    ctx.roundRect(x + 14, y + 14, w - 28, 120, 12);
    ctx.fill();
    drawWorldEmblem(ctx, widget.world, x + w / 2, y + 74);
    font.draw(ctx, worldName(widget.world), x + 22, y + 150, { size: 20, color: '#ffffff', maxWidth: w - 44 });
    paragraph(ctx, font, words.text, x + 22, y + 184, w - 44, TEXT.body, 13);
    font.draw(ctx, words.twist, x + 22, y + h - 92, { size: 13, color: PALETTE.gold, outline: null, maxWidth: w - 44 });
    const status = widget.status === 'locked' ? widget.why : t(`worlds.${widget.status}`);
    font.draw(ctx, status, x + 22, y + h - 48, { size: 14, color: STATUS_COLOURS[widget.status], maxWidth: w - 44 });
    ctx.restore();
}

/**
 * Each world's little picture on its card: a patch of land, its portals and
 * the way from them to the Heart (two ways meet in the marsh). Offsets from
 * the banner's middle.
 */
const EMBLEMS = Object.freeze({
    valley: { portals: [[-58, -20]], join: [-4, 6], heart: [54, 20] },
    marsh: { portals: [[-70, -2], [-12, -32]], join: [8, 6], heart: [58, 22] },
});

/** A world's little picture about (cx, cy). */
export function drawWorldEmblem(ctx, id, cx, cy) {
    const emblem = EMBLEMS[id] ?? EMBLEMS.valley;
    const at = ([dx, dy]) => ({ x: cx + dx, y: cy + dy });
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.beginPath();
    ctx.moveTo(cx - 104, cy);
    ctx.lineTo(cx, cy - 46);
    ctx.lineTo(cx + 104, cy);
    ctx.lineTo(cx, cy + 46);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 244, 220, 0.85)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const join = at(emblem.join);
    const heart = at(emblem.heart);
    ctx.beginPath();
    for (const portal of emblem.portals.map(at)) {
        ctx.moveTo(portal.x, portal.y);
        ctx.lineTo(join.x, join.y);
    }
    ctx.lineTo(heart.x, heart.y);
    ctx.stroke();
    ctx.restore();
    for (const portal of emblem.portals.map(at)) blob(ctx, portal.x, portal.y - 10, 9, 14, PALETTE.portal, { line: 2.5, shade: PALETTE.portalShade });
    drawHeartIcon(ctx, heart.x, heart.y - 6, 11);
}
