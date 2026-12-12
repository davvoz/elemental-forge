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
 * The codex, over the whole screen, a page at a time: the reactions (this
 * game's, or every game's from the home), the properties, or the enemies.
 * The tabs and the close button are drawn from the widgets.
 *
 * The reactions are cards with their recipe drawn (the properties each needs,
 * an arrow, what it makes), the ones not found yet face down (how many
 * properties they take, no more); the properties are cards with their sign.
 */

const VIOLET = TEXT.reaction;
/** The cards' grid, under the page's line, three across. */
const GRID = Object.freeze({ x: CODEX.x + 24, top: CODEX.y + 90, w: CODEX.w - 48, bottom: CODEX.y + CODEX.h - 22, columns: 3, gap: 12 });
const PAD = 16;
const GLYPH = 19;
/** How wide each part of a recipe is. */
const PART_W = Object.freeze({ glyph: 25, plus: 18, arrow: 24 });
/** The cards' words: as small as stays readable, a line apart. */
const WORDS = Object.freeze({ size: 13.5 });

/** @param {{reactions: string[], materials: string[]}} codex */
export function drawCodexPanel(ctx, font, app, codex) {
    drawPanel(ctx, CODEX, { radius: 20 });
    font.draw(ctx, t('codex.title'), CODEX.x + 26, CODEX.y + 20, { size: 26, color: PALETTE.gold });
    if (app.ui.codexPage === 'enemies') drawEnemyPage(ctx, font, app.time ?? 0);
    else if (app.ui.codexPage === 'properties') drawProperties(ctx, font);
    else drawReactions(ctx, font, codex);
}

/** The page's line, under the codex's name. */
function drawSub(ctx, font, text) {
    font.draw(ctx, text, CODEX.x + 26, CODEX.y + 56, { size: 14, color: TEXT.soft, outline: null, maxWidth: CODEX.w - 600 });
}

function drawReactions(ctx, font, codex) {
    drawSub(ctx, font, t('codex.reactionsSub', { found: codex.reactions.length, total: REACTIONS.length, made: codex.materials.length }));
    REACTIONS.forEach((reaction, i) => {
        drawReaction(ctx, font, reactionCard(reaction, codex.reactions.includes(reaction.id)), cardRect(i, REACTIONS.length));
    });
}

function drawProperties(ctx, font) {
    drawSub(ctx, font, t('codex.propertiesSub'));
    PROPERTIES.forEach((property, i) => drawProperty(ctx, font, property, cardRect(i, PROPERTIES.length)));
}

/** The `i`th of `count` cards, filled row by row, the rows sharing the grid's height. */
function cardRect(i, count) {
    const { x, top, w, bottom, columns, gap } = GRID;
    const rows = Math.ceil(count / columns);
    const cw = (w - (columns - 1) * gap) / columns;
    const ch = (bottom - top - (rows - 1) * gap) / rows;
    return { x: x + (i % columns) * (cw + gap), y: top + Math.floor(i / columns) * (ch + gap), w: cw, h: ch };
}

/** A reaction: its name, its recipe on the right, what it does; face down while not found. */
function drawReaction(ctx, font, card, rect) {
    const { x, y, w, h } = rect;
    roundBox(ctx, { x, y, w, h }, 12, card.known ? GLASS.card : 'rgba(255, 255, 255, 0.02)', GLASS.cardEdge);
    const recipeW = drawRecipe(ctx, font, card, x + w - PAD, y + 24);
    const name = card.known ? card.name : '???';
    font.draw(ctx, name, x + PAD, y + 15, { size: 17, color: card.known ? VIOLET : TEXT.faint, outline: null, maxWidth: w - 2 * PAD - recipeW - 10 });
    if (card.known) lines(ctx, font, card.text, { x: x + PAD, y: y + 46, width: w - 2 * PAD, max: Math.floor((h - 52) / font.line(WORDS.size)), colour: TEXT.body });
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
    if (part.kind === 'plus') font.draw(ctx, '+', cx, cy - 8, { size: 15, color: TEXT.muted, outline: null, align: 'center' });
    else if (part.kind === 'arrow') drawArrow(ctx, cx, cy);
    else if (part.kind === 'strongest') drawIcon(ctx, 'up', cx, cy, 7, PALETTE.gold, 2.2);
    else if (part.kind === 'nothing') drawIcon(ctx, 'close', cx, cy, 5, TEXT.muted, 2);
    else if (part.id) drawGlyph(ctx, part.id, cx, cy, GLYPH);
    else font.draw(ctx, '?', cx, cy - 8, { size: 15, color: TEXT.faint, outline: null, align: 'center' });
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
    const { x, y, w, h } = rect;
    roundBox(ctx, { x, y, w, h }, 12, GLASS.card, GLASS.cardEdge);
    const well = 44;
    roundBox(ctx, { x: x + PAD, y: y + PAD, w: well, h: well }, 10, GLASS.deep);
    drawGlyph(ctx, property.id, x + PAD + well / 2, y + PAD + well / 2, 24);
    const tx = x + PAD + well + 14;
    font.draw(ctx, propertyName(property.id), tx, y + 16, { size: 18, color: property.colour, outline: null, maxWidth: x + w - tx - PAD });
    lines(ctx, font, propertyText(property.id), { x: tx, y: y + 46, width: x + w - tx - PAD, max: Math.floor((h - 52) / font.line(WORDS.size)), colour: TEXT.body });
}

/** Words wrapped within a width, `max` lines at most. */
function lines(ctx, font, text, { x, y, width, max, colour }) {
    wrapLines(ctx, font, text, WORDS.size, width).slice(0, max).forEach((line, i) => {
        font.draw(ctx, line, x, y + i * font.line(WORDS.size), { size: WORDS.size, color: colour, outline: null });
    });
}
