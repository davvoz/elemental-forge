import { PALETTE, TEXT } from '../../config/palette.js';
import { t } from '../../text/i18n.js';
import { fillScreen } from './menuKit.js';

/**
 * A phone held upright: over the whole screen, a phone turning on its side
 * and the request to turn it. Drawn in a square of its own, fitted to the
 * screen's narrow side, as the world would be too small to read.
 */

const FRAME = 400;
/** A turn, then a rest, in seconds. */
const CYCLE = 2.4;

/** The phone's tilt: upright, turning a quarter, resting on its side. */
function tilt(time) {
    const phase = (time % CYCLE) / CYCLE;
    const turning = Math.min(1, Math.max(0, (phase - 0.25) / 0.35));
    const eased = turning * turning * (3 - 2 * turning);
    return -eased * (Math.PI / 2);
}

function drawPhone(ctx, cx, cy, angle) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.lineWidth = 6;
    ctx.strokeStyle = PALETTE.gold;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.beginPath();
    ctx.roundRect(-42, -72, 84, 144, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(0, 56, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

/** @param {{title: import('../../../render/Font.js').Font, body: import('../../../render/Font.js').Font}} fonts @param {number} time seconds */
export function drawRotate(ctx, fonts, time) {
    fillScreen(ctx, '#1c1426');
    const { width, height } = ctx.canvas;
    const scale = Math.min(width, height) / FRAME;
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, (width - FRAME * scale) / 2, (height - FRAME * scale) / 2);
    drawPhone(ctx, FRAME / 2, 130, tilt(time));
    fonts.title.draw(ctx, t('rotate.title'), FRAME / 2, 250, { size: 30, color: PALETTE.gold, align: 'center', maxWidth: FRAME - 40 });
    fonts.body.draw(ctx, t('rotate.text'), FRAME / 2, 300, { size: 16, color: TEXT.soft, align: 'center', outline: null, maxWidth: FRAME - 40 });
    ctx.restore();
}
