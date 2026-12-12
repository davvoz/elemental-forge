import { enemyCard, enemyLegend, enemyPageNote } from '../app/describe.js';
import { CODEX } from '../app/layout.js';
import { ENEMIES } from '../config/enemies.js';
import { GLASS, PALETTE, TEXT } from '../config/palette.js';
import { t } from '../text/i18n.js';
import { drawIcon } from './icons.js';
import { drawEnemyIcon } from './SpriteArt.js';
import { roundBox, wrapLines } from './ui.js';

/**
 * The codex's page of enemies: a card each, three to a row.
 *
 * A card reads top down: the portrait, the name and the numbers that matter
 * most (health, armour, what it takes from the Heart); what it is like; then
 * a table of the damage it takes, the same six columns on every card so that
 * two enemies compare at a glance (a weakness on a green ground, less in red,
 * nothing in grey), and under it how it smashes buildings, if it does.
 */

const GRID = Object.freeze({ top: CODEX.y + 84, side: 24, bottom: 16, gap: 16, rowGap: 14, columns: 3, rows: 2 });
const CARD_W = (CODEX.w - 2 * GRID.side - (GRID.columns - 1) * GRID.gap) / GRID.columns;
const CARD_H = (CODEX.h - (GRID.top - CODEX.y) - GRID.bottom - (GRID.rows - 1) * GRID.rowGap) / GRID.rows;
const PAD = 16;
const PORTRAIT = 68;
/** The table's cells, one per kind of damage across the card; the smashing's pills under it. */
const CELL_GAP = 5;
const CELL = Object.freeze({ w: (CARD_W - 2 * PAD - 5 * CELL_GAP) / 6, h: 40 });
const PILL_H = 26;
/** The smallest words (the numbers' names, the headings): as small as stays readable. */
const SMALL = 13.5;
/** Where, down a card, each part starts. */
const AT = Object.freeze({ stats: 46, lore: 98, rule: 142, table: 168, smash: 240 });
const FLYING_BLUE = '#cfe3ff';
const HAIRLINE = 'rgba(255, 255, 255, 0.08)';
/** A cell's ground, by what the damage does: a weakness stands out, the rest stay quiet. */
const CELL_GROUND = Object.freeze({
    weak: 'rgba(143, 216, 132, 0.16)', even: 'rgba(255, 255, 255, 0.04)',
    resists: 'rgba(240, 144, 138, 0.08)', immune: 'rgba(255, 255, 255, 0.02)',
});

/** The page under the codex's title: the note and the legend, then the cards. */
export function drawEnemyPage(ctx, font, time) {
    drawNote(ctx, font, CODEX.x + 26, CODEX.y + 56);
    Object.keys(ENEMIES).forEach((type, i) => {
        const x = CODEX.x + GRID.side + (i % GRID.columns) * (CARD_W + GRID.gap);
        const y = GRID.top + Math.floor(i / GRID.columns) * (CARD_H + GRID.rowGap);
        drawCard(ctx, font, enemyCard(type), x, y, time);
    });
}

/** How health grows, then a dot of each of the table's colours and its word. */
function drawNote(ctx, font, x, y) {
    const note = enemyPageNote();
    font.draw(ctx, note, x, y, { size: 14, color: TEXT.soft, outline: null });
    let cx = x + font.measure(ctx, note, 14) + 24;
    for (const { colour, word } of enemyLegend()) {
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.arc(cx + 5, y + 8, 5, 0, Math.PI * 2);
        ctx.fill();
        font.draw(ctx, word, cx + 15, y, { size: 14, color: TEXT.soft, outline: null });
        cx += 15 + font.measure(ctx, word, 14) + 18;
    }
}

function drawCard(ctx, font, card, x, y, time) {
    roundBox(ctx, { x, y, w: CARD_W, h: CARD_H }, 14, GLASS.card, GLASS.cardEdge);
    drawPortrait(ctx, card.type, x + PAD, y + PAD, time);
    const tx = x + PAD + PORTRAIT + 16;
    const right = x + CARD_W - PAD;
    const tagW = card.flying ? drawTag(ctx, font, 'wing', t('threat.flies'), right, y + PAD) + 8 : 0;
    font.draw(ctx, card.name, tx, y + PAD, { size: 22, color: PALETTE.gold, outline: null, maxWidth: right - tx - tagW });
    drawStats(ctx, font, card.stats, tx, y + AT.stats, right - tx);
    drawLore(ctx, font, card.text, x + PAD, y + AT.lore, CARD_W - 2 * PAD);
    ctx.fillStyle = HAIRLINE;
    ctx.fillRect(x + PAD, y + AT.rule, CARD_W - 2 * PAD, 1);
    drawTaken(ctx, font, card.taken, x + PAD, y + AT.table);
    if (card.smash.length) drawSmash(ctx, font, card.smash, x + PAD, y + AT.smash);
}

/** The enemy on a darker well, standing on its own soft shadow (the art is drawn up from its feet). */
function drawPortrait(ctx, type, x, y, time) {
    roundBox(ctx, { x, y, w: PORTRAIT, h: PORTRAIT }, 14, GLASS.deep);
    const cx = x + PORTRAIT / 2;
    const ground = y + PORTRAIT - 13;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(cx, ground, 18, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    drawEnemyIcon(ctx, type, cx, ground, 19, time);
}

/** A small outlined label at the card's top right (it flies). Returns its width. */
function drawTag(ctx, font, icon, word, right, y) {
    const w = 32 + font.measure(ctx, word, SMALL);
    roundBox(ctx, { x: right - w, y, w, h: 26 }, 13, 'rgba(207, 227, 255, 0.1)', 'rgba(207, 227, 255, 0.35)');
    drawIcon(ctx, icon, right - w + 14, y + 13, 6.5, FLYING_BLUE, 1.7);
    font.draw(ctx, word, right - w + 24, y + 6, { size: SMALL, color: FLYING_BLUE, outline: null });
    return w;
}

/** The numbers in a row of blocks: the word for it on top, then its picture and the number; closer together if the row is long. */
function drawStats(ctx, font, stats, x, y, width) {
    const blocks = stats.map((stat) => {
        // a label of its own: a capital first, as the headings
        const word = stat.word.charAt(0).toLocaleUpperCase() + stat.word.slice(1);
        return { ...stat, word, w: Math.max(font.measure(ctx, word, SMALL), 19 + font.measure(ctx, stat.value, 20)) };
    });
    const room = width - blocks.reduce((sum, b) => sum + b.w, 0);
    const gap = blocks.length > 1 ? Math.max(10, Math.min(20, room / (blocks.length - 1))) : 0;
    let cx = x;
    for (const stat of blocks) {
        font.draw(ctx, stat.word, cx, y - 2, { size: SMALL, color: TEXT.muted, outline: null });
        drawIcon(ctx, stat.icon, cx + 7, y + 28, 7.5, stat.colour, 2);
        font.draw(ctx, stat.value, cx + 19, y + 18, { size: 20, color: '#ffffff', outline: null });
        cx += stat.w + gap;
    }
}

/** What it is like: two lines at most. */
function drawLore(ctx, font, text, x, y, width) {
    wrapLines(ctx, font, text, 14, width).slice(0, 2).forEach((line, i) => {
        font.draw(ctx, line, x, y + i * font.line(14, 5), { size: 14, color: TEXT.soft, outline: null });
    });
}

/** The table of damage taken: a heading, then a cell for each kind of damage, across the card. */
function drawTaken(ctx, font, cells, x, y) {
    drawHeading(ctx, font, t('codex.damageTaken'), x, y - 20);
    cells.forEach((cell, i) => {
        const left = x + i * (CELL.w + CELL_GAP);
        roundBox(ctx, { x: left, y, w: CELL.w, h: CELL.h }, 8, CELL_GROUND[cell.verdict]);
        drawIcon(ctx, cell.icon, left + CELL.w / 2, y + 12, 7.5, cell.colour, 1.9);
        font.draw(ctx, cell.text, left + CELL.w / 2, y + 21, { size: 14, color: cell.tone, outline: null, align: 'center', maxWidth: CELL.w - 4 });
    });
}

/** How it smashes buildings, under the table: what a blow takes, how often, how far, as pills in a row. */
function drawSmash(ctx, font, chips, x, y) {
    drawHeading(ctx, font, t('codex.smashes'), x, y - 20);
    let left = x;
    for (const chip of chips) {
        const w = 32 + font.measure(ctx, chip.text, 14);
        roundBox(ctx, { x: left, y, w, h: PILL_H }, PILL_H / 2, CELL_GROUND.resists);
        drawIcon(ctx, chip.icon, left + 14, y + PILL_H / 2, 7, TEXT.bad, 1.9);
        font.draw(ctx, chip.text, left + 25, y + 6, { size: 14, color: TEXT.body, outline: null });
        left += w + 6;
    }
}

function drawHeading(ctx, font, text, x, y) {
    font.draw(ctx, text, x, y, { size: SMALL, color: TEXT.muted, outline: null });
}
