import { INK, PALETTE, TEXT } from '../config/palette.js';
import { pinned } from '../app/layout.js';
import { shownStep, tutorialCard } from '../app/tutorial.js';
import { t } from '../text/i18n.js';
import { drawPanel, wrapLines } from './ui.js';

/**
 * The first game's guide on screen (app/tutorial.js): its card (under the
 * widgets, its buttons being some), and a ring and a bobbing arrow on what
 * to press (over the widgets, the target often being one).
 */

const TEXT_SIZE = 14;
/** How far above a tile's middle the arrow points (over what stands there). */
const TILE_LIFT = 44;
/** A target wider than this (the stores) is plain enough with its ring alone. */
const ARROW_UP_TO = 200;

/** Under the words, the room the card's buttons take (they keep to its bottom). */
const BUTTON_ROOM = 56;

/** The card: the step's number, what to do; taller upwards when the words need it, its bottom (and buttons) where they were. */
function drawCard(ctx, font, app, step) {
    const { rect, anchor } = tutorialCard(app);
    const lines = wrapLines(ctx, font, step.text, TEXT_SIZE, rect.w - 32);
    const line = font.line(TEXT_SIZE, 6);
    const h = Math.max(rect.h, 36 + lines.length * line + BUTTON_ROOM);
    const box = { ...rect, x: rect.x + pinned(app.width, anchor), y: rect.y + rect.h - h, h };
    // solid: over the column it hides what the column says beneath
    drawPanel(ctx, box, { fill: 'rgb(30, 24, 44)', radius: 14 });
    ctx.save();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(box.x + 1, box.y + 1, box.w - 2, box.h - 2, 13);
    ctx.stroke();
    ctx.restore();
    const title = t('tutorial.title', { n: step.number, total: step.total });
    font.draw(ctx, title, box.x + 16, box.y + 12, { size: 13.5, color: PALETTE.gold, outline: null });
    lines.forEach((text, i) => {
        font.draw(ctx, text, box.x + 16, box.y + 36 + i * line, { size: TEXT_SIZE, color: TEXT.body, outline: null });
    });
}

/** The rectangle of a target on screen, or null for a tile (drawn on the field) or a widget not there. */
function targetRect(app, target) {
    if ('rect' in target) return { ...target.rect, x: target.rect.x + pinned(app.width, target.anchor) };
    const widgets = app.widgets();
    const found = 'widget' in target ? widgets.find((w) => w.id === target.widget) : widgets.find((w) => w.action?.type === target.action);
    return found?.rect ?? null;
}

/** A gold ring round a rectangle, breathing. */
function drawRing(ctx, rect, pulse) {
    const grow = 4 + pulse * 3;
    ctx.save();
    ctx.globalAlpha = 0.55 + pulse * 0.45;
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(rect.x - grow, rect.y - grow, rect.w + grow * 2, rect.h + grow * 2, 12);
    ctx.stroke();
    ctx.restore();
}

/** A tile's diamond outlined in gold, breathing, on the field. */
function drawTileRing(ctx, iso, tile, pulse) {
    const { ring } = iso.corners(tile.x, tile.y);
    ctx.save();
    iso.lens(ctx);
    ctx.globalAlpha = 0.55 + pulse * 0.45;
    ctx.fillStyle = 'rgba(234, 196, 84, 0.25)';
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ring.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
}

/** Which way an arrow points: its turn from pointing down. */
const POINTING = Object.freeze({ down: 0, right: -Math.PI / 2, up: Math.PI });

/** An arrow pointing at (x, y) the way `pointing` says, bobbing towards it. */
function drawArrow(ctx, x, y, bob, pointing = POINTING.down) {
    const tip = -(6 + bob * 6);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(pointing);
    ctx.fillStyle = PALETTE.gold;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, tip);
    for (const [dx, dy] of [[-14, -16], [-6, -16], [-6, -32], [6, -32], [6, -16], [14, -16]]) ctx.lineTo(dx, tip + dy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
}

/** The arrow at a rectangle: from the left in the column (its words are above), from below at the top, else from above. */
function arrowAt(ctx, app, rect, bob) {
    if (rect.x >= app.map.w) drawArrow(ctx, rect.x - 8, rect.y + rect.h / 2, bob, POINTING.right);
    else if (rect.y < 50) drawArrow(ctx, rect.x + rect.w / 2, rect.y + rect.h + 8, bob, POINTING.up);
    else drawArrow(ctx, rect.x + rect.w / 2, rect.y - 8, bob);
}

/** The ring and the arrow on the step's target. */
function drawPointer(ctx, app, target, time) {
    const pulse = (Math.sin(time * 5) + 1) / 2;
    const bob = (Math.sin(time * 6) + 1) / 2;
    if ('tile' in target) {
        drawTileRing(ctx, app.iso, target.tile, pulse);
        const p = app.iso.seen(target.tile.x, target.tile.y);
        drawArrow(ctx, p.x, p.y - TILE_LIFT * app.iso.zoom, bob);
        return;
    }
    const rect = targetRect(app, target);
    if (!rect) return;
    drawRing(ctx, rect, pulse);
    if (rect.w <= ARROW_UP_TO) arrowAt(ctx, app, rect, bob);
}

/** The card, with the game's view. */
export function drawTutorialCard(ctx, font, app) {
    const step = shownStep(app);
    if (step) drawCard(ctx, font, app, step);
}

/** The ring and the arrow, over everything but the answers to a press. */
export function drawTutorialPointer(ctx, app, time) {
    const target = shownStep(app)?.target;
    if (target) drawPointer(ctx, app, target, time);
}
