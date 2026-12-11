import { GLASS, PALETTE, TEXT } from '../config/palette.js';
import { PROPERTIES } from '../config/properties.js';
import { REACTIONS } from '../config/reactions.js';
import { reactionCard } from '../app/describe.js';
import { CODEX } from '../app/layout.js';
import { drawEnemyPage } from './EnemyCards.js';
import { drawGlyph } from './MaterialArt.js';
import { drawIcon } from './icons.js';
import { drawPanel, roundBox, wrapLines } from './ui.js';
import { propertyName, propertyText, t } from '../text/i18n.js';

/**
 * The codex, over the whole screen: what was found (this game's, or every
 * game's from the home), or the enemies. The tabs and the close button are
 * drawn from the widgets.
 *
 * What was found is two grids of cards: the reactions, each with its recipe
 * drawn (the properties it needs, an arrow, what it makes), the ones not
 * found yet face down (how many properties they take, no more); and the properties, each with its sign.
 */

const VIOLET = TEXT.reaction;
const GAP = 10;
const TOP = CODEX.y + 96;
const BOTTOM = CODEX.y + CODEX.h - 18;
/** The two sections side by side: the reactions take the wider. */
const REACTION_AREA = Object.freeze({ x: CODEX.x + 24, w: 640, columns: 2, rows: 7 });
const PROPERTY_AREA = Object.freeze({ x: REACTION_AREA.x + REACTION_AREA.w + 24, w: CODEX.w - 72 - REACTION_AREA.w, columns: 2, rows: 6 });
/** Under a section's heading, where its cards start. */
const CARDS_TOP = TOP + 30;
const PAD = 14;
const GLYPH = 17;
/** How wide each part of a recipe is. */
const PART_W = Object.freeze({ glyph: 22, plus: 16, arrow: 22 });

/** @param {{reactions: string[], materials: string[]}} codex */
export function drawCodexPanel(ctx, font, app, codex) {
    drawPanel(ctx, CODEX, { radius: 20 });
    font.draw(ctx, t('codex.title'), CODEX.x + 26, CODEX.y + 20, { size: 26, color: PALETTE.gold });
    if (app.ui.codexPage === 'enemies') drawEnemyPage(ctx, font, app.time ?? 0);
    else drawFound(ctx, font, codex);
}

function drawFound(ctx, font, codex) {
    const sub = t('codex.sub', { made: codex.materials.length });
    font.draw(ctx, sub, CODEX.x + 26, CODEX.y + 56, { size: 14, color: TEXT.soft, outline: null, maxWidth: CODEX.w - 420 });
    drawHeading(ctx, font, t('codex.reactions'), `${codex.reactions.length} / ${REACTIONS.length}`, REACTION_AREA);
    REACTIONS.forEach((reaction, i) => {
        drawReaction(ctx, font, reactionCard(reaction, codex.reactions.includes(reaction.id)), cardRect(REACTION_AREA, i));
    });
    drawHeading(ctx, font, t('codex.properties'), String(PROPERTIES.length), PROPERTY_AREA);
    PROPERTIES.forEach((property, i) => drawProperty(ctx, font, property, cardRect(PROPERTY_AREA, i)));
}

/** The `i`th card of a section's grid, filled row by row. */
function cardRect(area, i) {
    const w = (area.w - (area.columns - 1) * GAP) / area.columns;
    const h = (BOTTOM - CARDS_TOP - (area.rows - 1) * 8) / area.rows;
    return { x: area.x + (i % area.columns) * (w + GAP), y: CARDS_TOP + Math.floor(i / area.columns) * (h + 8), w, h };
}

/** A section's name on the left, how many on the right, a hairline under them. */
function drawHeading(ctx, font, word, count, area) {
    font.draw(ctx, word.toLocaleUpperCase(), area.x + 2, TOP, { size: 13, color: TEXT.muted, outline: null });
    font.draw(ctx, count, area.x + area.w - 2, TOP, { size: 13, color: PALETTE.gold, outline: null, align: 'right' });
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(area.x, TOP + 21, area.w, 1);
}

/** A reaction: its name, its recipe on the right, what it does; face down while not found. */
function drawReaction(ctx, font, card, rect) {
    const { x, y, w, h } = rect;
    roundBox(ctx, x, y, w, h, 12, card.known ? GLASS.card : 'rgba(255, 255, 255, 0.02)', GLASS.cardEdge);
    const recipeW = drawRecipe(ctx, font, card, x + w - PAD, y + 20);
    const name = card.known ? card.name : '???';
    font.draw(ctx, name, x + PAD, y + 11, { size: 15, color: card.known ? VIOLET : TEXT.faint, outline: null, maxWidth: w - 2 * PAD - recipeW - 10 });
    if (card.known) lines(ctx, font, card.text, { x: x + PAD, y: y + 34, width: w - 2 * PAD, max: 2, colour: TEXT.body });
}

/** The recipe, right-aligned on `right`: each property needed, '+' between, an arrow, what comes of it. Returns its width. */
function drawRecipe(ctx, font, card, right, cy) {
    const parts = card.needs.flatMap((id, i) => (i ? [{ kind: 'plus' }, { kind: 'glyph', id }] : [{ kind: 'glyph', id }]));
    parts.push({ kind: 'arrow' }, ...outcome(card));
    const width = parts.reduce((sum, part) => sum + partWidth(part), 0);
    let x = right - width;
    for (const part of parts) {
        const w = partWidth(part);
        drawPart(ctx, font, part, x + w / 2, cy);
        x += w;
    }
    return width;
}

const partWidth = (part) => PART_W[part.kind] ?? PART_W.glyph;

/** What a reaction makes, as parts of its recipe: its properties, the strongest one grown, or nothing. */
function outcome(card) {
    if (!card.known) return [{ kind: 'glyph', id: null }];
    if (card.strongest) return [{ kind: 'strongest' }];
    if (card.makes.length === 0) return [{ kind: 'nothing' }];
    return card.makes.map((id) => ({ kind: 'glyph', id }));
}

function drawPart(ctx, font, part, cx, cy) {
    if (part.kind === 'plus') font.draw(ctx, '+', cx, cy - 8, { size: 14, color: TEXT.muted, outline: null, align: 'center' });
    else if (part.kind === 'arrow') drawArrow(ctx, cx, cy);
    else if (part.kind === 'strongest') drawIcon(ctx, 'up', cx, cy, 7, PALETTE.gold, 2.2);
    else if (part.kind === 'nothing') drawIcon(ctx, 'close', cx, cy, 5, TEXT.muted, 2);
    else if (part.id) drawGlyph(ctx, part.id, cx, cy, GLYPH);
    else font.draw(ctx, '?', cx, cy - 8, { size: 14, color: TEXT.faint, outline: null, align: 'center' });
}

/** An arrow right: becomes. */
function drawArrow(ctx, cx, cy) {
    ctx.save();
    ctx.strokeStyle = TEXT.muted;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy);
    ctx.lineTo(cx + 6, cy);
    ctx.moveTo(cx + 2, cy - 4);
    ctx.lineTo(cx + 6, cy);
    ctx.lineTo(cx + 2, cy + 4);
    ctx.stroke();
    ctx.restore();
}

/** A property: its sign on a dark well, its name in its colour, what it does. */
function drawProperty(ctx, font, property, rect) {
    const { x, y, w } = rect;
    roundBox(ctx, x, y, w, rect.h, 12, GLASS.card, GLASS.cardEdge);
    const well = 36;
    roundBox(ctx, x + 12, y + 12, well, well, 10, GLASS.deep);
    drawGlyph(ctx, property.id, x + 12 + well / 2, y + 12 + well / 2, 20);
    const tx = x + 12 + well + 12;
    font.draw(ctx, propertyName(property.id), tx, y + 11, { size: 15, color: property.colour, outline: null, maxWidth: x + w - tx - 10 });
    lines(ctx, font, propertyText(property.id), { x: tx, y: y + 32, width: x + w - tx - 10, max: 3, colour: TEXT.body });
}

/** Words wrapped within a width, `max` lines at most. */
function lines(ctx, font, text, { x, y, width, max, colour }) {
    wrapLines(ctx, font, text, 12, width).slice(0, max).forEach((line, i) => {
        font.draw(ctx, line, x, y + i * 16, { size: 12, color: colour, outline: null });
    });
}
