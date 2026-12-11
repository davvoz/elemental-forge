import { ENEMIES } from '../config/enemies.js';
import { PALETTE, TEXT } from '../config/palette.js';
import { PROPERTIES } from '../config/properties.js';
import { REACTIONS } from '../config/reactions.js';
import { bodyChips, costChips, damageChips, effectChips, enemyCard, enemyLegend, frameText, shortfallText, statChips, toughChips } from '../app/describe.js';
import { PANEL, TOWER_SLOT_Y, slotRects } from '../app/layout.js';
import { forgeSlots, towerCost } from '../sim/commands.js';
import { costOf } from '../sim/stock.js';
import { previewForge } from '../sim/codex.js';
import { matchups } from '../sim/matchup.js';
import { coreOf, mechanismOf, structureOf, towerSpec } from '../sim/towerSpec.js';
import { drawGlyph, drawMaterial } from './MaterialArt.js';
import { drawIcon } from './icons.js';
import { drawEnemyIcon } from './SpriteArt.js';
import { chipWidth, drawChip, drawChips, drawPanel, drawPropertyBars, wrapLines } from './ui.js';
import {
    fmt, materialName, mechanismName, mechanismText, propertyName, propertyText, reactionName, reactionText, t,
} from '../text/i18n.js';

/**
 * The big panels over the valley (the forge, the tower, the codex). The
 * pressable parts are drawn from the widgets; these draw everything around
 * them.
 */
const VIOLET = TEXT.reaction;

function title(ctx, font, text, sub) {
    font.draw(ctx, text, PANEL.x + 26, PANEL.y + 20, { size: 26, color: PALETTE.gold });
    if (sub) font.draw(ctx, sub, PANEL.x + 26, PANEL.y + 56, { size: 13, color: TEXT.soft, outline: null, maxWidth: PANEL.w - 110 });
}

/** Words wrapped within a width; returns the y under them. */
export function paragraph(ctx, font, text, x, y, width, colour = TEXT.body, size = 13) {
    let yy = y;
    for (const line of wrapLines(ctx, font, text, size, width)) {
        font.draw(ctx, line, x, yy, { size, color: colour, outline: null });
        yy += size + 7;
    }
    return yy;
}

/** The forge: the slots, '+' between them, '=' and the result; the blend, the reactions, the result's properties. */
function drawForge(ctx, font, app) {
    title(ctx, font, t('forge.title'));
    const count = forgeSlots(app.state);
    const slots = slotRects(count);
    const ids = app.ui.forgeSlots.slice(0, count).filter(Boolean);
    const last = slots.at(-1);
    for (let i = 0; i < count - 1; i++) font.draw(ctx, '+', slots[i].x + slots[i].w + 28, slots[i].y + 36, { size: 30, align: 'center' });
    font.draw(ctx, '=', last.x + last.w + 28, last.y + 36, { size: 30, align: 'center' });
    const result = { x: last.x + last.w + 56, y: last.y, w: last.w, h: last.h };
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.roundRect(result.x, result.y, result.w, result.h, 14);
    ctx.fill();
    ctx.restore();
    const top = PANEL.y + 230;
    if (ids.length < 2) {
        drawForgeExamples(ctx, font, app.state.materials, PANEL.x + 30, top);
        drawLastForge(ctx, font, app, top + 110);
        return;
    }
    const preview = previewForge(app.state, ids);
    drawBlend(ctx, font, preview, PANEL.x + 30, top);
    drawResult(ctx, font, app, preview, result, PANEL.x + 460, top);
    drawShortfall(ctx, font, shortfallText(app.state, costOf(ids)), PANEL.y + PANEL.h - 44);
}

/**
 * While the forge is empty, two sums drawn with the stores' own gems: two
 * alike make the same a little stronger (an arrow up), two different may
 * react (a question mark).
 */
const FORGE_EXAMPLES = Object.freeze([
    { ids: ['wood', 'wood'], result: 'wood', word: 'forge.same' },
    { ids: ['water', 'fire'], result: null, word: 'forge.react' },
]);
const EXAMPLE_GEM = 30;
const EXAMPLE_STEP = 46;

function drawForgeExamples(ctx, font, materials, x, y) {
    FORGE_EXAMPLES.forEach(({ ids, result, word }, row) => {
        const cy = y + 18 + row * EXAMPLE_STEP;
        drawMaterial(ctx, materials[ids[0]], x + 15, cy, EXAMPLE_GEM);
        font.draw(ctx, '+', x + 45, cy - 11, { size: 20, align: 'center' });
        drawMaterial(ctx, materials[ids[1]], x + 75, cy, EXAMPLE_GEM);
        font.draw(ctx, '=', x + 105, cy - 11, { size: 20, align: 'center' });
        if (result) {
            drawMaterial(ctx, materials[result], x + 135, cy, EXAMPLE_GEM);
            drawIcon(ctx, 'up', x + 157, cy - 4, 8, PALETTE.gold, 3);
        } else {
            font.draw(ctx, '?', x + 135, cy - 15, { size: 26, align: 'center', color: PALETTE.gold });
        }
        font.draw(ctx, t(word), x + 180, cy - 8, { size: 14, color: TEXT.body, outline: null });
    });
}

/** What the stores lack for the button beside it, in red, so a grey button never goes unexplained. */
function drawShortfall(ctx, font, text, y) {
    if (text) font.draw(ctx, text, PANEL.x + 30, y, { size: 13, color: TEXT.bad, maxWidth: 440 });
}

function drawBlend(ctx, font, preview, x, y) {
    font.draw(ctx, t('forge.blend'), x, y, { size: 16, color: '#ffffff' });
    let yy = y + 30 + drawPropertyBars(ctx, font, preview.blended, x, y + 30, 380);
    yy += 12;
    for (const r of preview.reactions) {
        font.draw(ctx, reactionName(r.id), x, yy, { size: 14, color: VIOLET });
        yy = paragraph(ctx, font, reactionText(r.id), x + 4, yy + 20, 380, TEXT.soft, 12) + 4;
    }
    if (preview.unknown > 0) {
        font.draw(ctx, t('forge.unknown', { n: preview.unknown }), x, yy, { size: 14, color: PALETTE.gold, outline: null });
    }
}

function drawResult(ctx, font, app, preview, box, x, y) {
    if (!preview.result) {
        font.draw(ctx, '?', box.x + box.w / 2, box.y + 30, { size: 46, align: 'center', color: PALETTE.gold });
        return;
    }
    drawMaterial(ctx, preview.result, box.x + box.w / 2, box.y + box.h / 2, 70);
    font.draw(ctx, materialName(preview.result), x, y, { size: 18, color: '#ffffff', maxWidth: 300 });
    if (preview.isNew) font.draw(ctx, t('forge.new'), x + 380, y + 2, { size: 13, color: PALETTE.gold, align: 'right' });
    const yy = y + 30 + drawPropertyBars(ctx, font, preview.result.props, x, y + 30, 380, { ghost: preview.blended });
    font.draw(ctx, t('forge.asMechanism', { name: mechanismName(mechanismOf(preview.result.props).kind) }), x, yy + 10, { size: 13, color: PALETTE.gold, outline: null });
    drawLastForge(ctx, font, app, yy + 40, x);
}

function drawLastForge(ctx, font, app, y, x = PANEL.x + 30) {
    const last = app.ui.lastForge;
    if (!last) return;
    const material = app.state.materials[last.material];
    drawMaterial(ctx, material, x + 14, y + 12, 26);
    font.draw(ctx, t(last.isNew ? 'forge.madeNew' : 'forge.made', { name: materialName(material) }), x + 34, y + 4, { size: 14, color: last.isNew ? PALETTE.gold : '#ffffff', maxWidth: 340 });
    const fresh = last.newReactions.map((id) => reactionName(id));
    if (fresh.length) font.draw(ctx, t('forge.found', { names: fresh.join(', ') }), x + 34, y + 26, { size: 12, color: VIOLET, outline: null });
}

/** What one slot of a tower makes of its material: the structure's toughness and the core's damage as chips, the mechanism's name. */
function slotSummary(index, props) {
    if (index === 0) return toughChips(structureOf(props));
    if (index === 1) return mechanismName(mechanismOf(props).kind);
    return damageChips(coreOf(props).split);
}

/** Chips on one line, centred on `cx`. */
function drawChipsCentred(ctx, font, chips, cx, y, size) {
    const widths = chips.map((chip) => chipWidth(ctx, font, chip, size));
    let x = cx - (widths.reduce((a, b) => a + b, 0) + 5 * (chips.length - 1)) / 2;
    chips.forEach((chip, i) => {
        drawChip(ctx, font, chip, x, y, size);
        x += widths[i] + 5;
    });
}

/**
 * What each slot reads in a material, as pictures, under the slot while it
 * is empty: the structure's Hardness and Mass make it sturdy, Life heals it,
 * Fuel burns it; the mechanism takes the strongest property; the core's
 * properties are the damage and its effects.
 * @type {{glyphs?: string[], bars?: boolean, word: string}[][]}
 */
const SLOT_LEGEND = Object.freeze([
    [{ glyphs: ['hard', 'mass'], word: 'legend.sturdy' }, { glyphs: ['life'], word: 'legend.heals' }, { glyphs: ['fuel'], word: 'legend.burns' }],
    [{ bars: true, word: 'legend.strongest' }],
    [{ glyphs: ['heat', 'cold', 'charge', 'life'], word: 'legend.damage' }],
]);
const LEGEND_GLYPH = 18;
const LEGEND_ROW = 24;

/** Three bars, the tallest in gold: the strongest property. Returns the width used. */
function drawStrongestBars(ctx, x, y) {
    const heights = [0.5, 1, 0.7];
    ctx.save();
    heights.forEach((k, i) => {
        ctx.fillStyle = k === 1 ? PALETTE.gold : 'rgba(255,255,255,0.35)';
        ctx.fillRect(x + i * 7, y + 8 - k * 16, 5, k * 16);
    });
    ctx.restore();
    return 3 * 7;
}

/** One line of a slot's legend, centred on `cx`: its pictures, then a word or two. */
function drawLegendLine(ctx, font, line, cx, y) {
    const word = t(line.word);
    const art = line.bars ? 3 * 7 : line.glyphs.length * (LEGEND_GLYPH + 2);
    const width = art + 6 + font.measure(ctx, word, 12);
    const left = cx - width / 2;
    if (line.bars) drawStrongestBars(ctx, left, y);
    else line.glyphs.forEach((id, k) => drawGlyph(ctx, id, left + LEGEND_GLYPH / 2 + k * (LEGEND_GLYPH + 2), y, LEGEND_GLYPH));
    font.draw(ctx, word, left + art + 6, y - 7, { size: 12, color: TEXT.body, outline: null });
}

/** Under each slot: what its material makes once there, or while empty, what the slot reads in one. */
function drawSlotNotes(ctx, font, app, slots, ids) {
    slots.forEach((rect, i) => {
        const cx = rect.x + rect.w / 2;
        if (ids[i]) {
            const summary = slotSummary(i, app.state.materials[ids[i]].props);
            if (typeof summary === 'string') font.draw(ctx, summary, cx, rect.y + rect.h + 30, { size: 11, color: TEXT.body, align: 'center', outline: null, maxWidth: 160 });
            else drawChipsCentred(ctx, font, summary, cx, rect.y + rect.h + 27, 10);
            return;
        }
        SLOT_LEGEND[i].forEach((line, k) => drawLegendLine(ctx, font, line, cx, rect.y + rect.h + 44 + k * LEGEND_ROW));
    });
}

function drawTowerPanel(ctx, font, app) {
    title(ctx, font, t('tower.title'));
    const slots = slotRects(3, TOWER_SLOT_Y, 96, 70);
    const ids = app.ui.towerSlots;
    drawSlotNotes(ctx, font, app, slots, ids);
    drawTowerCost(ctx, font, app, ids.filter(Boolean));
    if (!ids.every(Boolean)) return;
    const spec = towerSpec(...ids.map((id) => app.state.materials[id].props));
    drawSpec(ctx, font, spec, PANEL.y + 294);
}

/** From the first tap: what the tower takes so far (the frame, then each part), each against the stores, and why the frame costs what it does. */
function drawTowerCost(ctx, font, app, filled) {
    const x = PANEL.x + 30;
    const y = PANEL.y + PANEL.h - 86;
    font.draw(ctx, t('tower.costLabel'), x, y + 4, { size: 13, color: '#ffffff' });
    const label = font.measure(ctx, t('tower.costLabel'), 13) + 10;
    const h = drawChips(ctx, font, costChips(app.state, towerCost(app.state, filled)), x + label, y, 470 - label, 12);
    font.draw(ctx, frameText(app.state), x, y + h + 6, { size: 11, color: TEXT.muted, outline: null, maxWidth: 470 });
}

function drawSpec(ctx, font, spec, y) {
    const x1 = PANEL.x + 30;
    const x2 = PANEL.x + 310;
    const x3 = PANEL.x + 590;
    font.draw(ctx, mechanismName(spec.kind), x1, y, { size: 18, color: PALETTE.gold });
    const yy = paragraph(ctx, font, mechanismText(spec.kind), x1, y + 28, 250, TEXT.soft, 12);
    drawChips(ctx, font, statChips(spec), x1, yy + 4, 250, 13);
    font.draw(ctx, t('spec.delivers'), x2, y, { size: 16 });
    const h = drawChips(ctx, font, damageChips(spec.split), x2, y + 28, 260);
    drawChips(ctx, font, effectChips(spec.effects), x2, y + 34 + h, 260);
    font.draw(ctx, t('spec.body'), x3, y, { size: 16 });
    drawChips(ctx, font, bodyChips(spec), x3, y + 28, 250);
    drawMatchups(ctx, font, spec, y + 176);
}

function drawMatchups(ctx, font, spec, y) {
    font.draw(ctx, t('spec.against'), PANEL.x + 30, y, { size: 13, color: TEXT.soft, outline: null });
    const scores = matchups(spec);
    const best = Math.max(1, ...Object.values(scores));
    Object.keys(ENEMIES).forEach((type, i) => {
        const x = PANEL.x + 60 + i * 132;
        drawEnemyIcon(ctx, type, x, y + 70, 12, 0);
        const value = scores[type];
        const w = 70 * (value / best);
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.fillRect(x + 22, y + 46, 70, 12);
        ctx.fillStyle = value === 0 ? TEXT.off : PALETTE.hp;
        ctx.fillRect(x + 22, y + 46, w, 12);
        font.draw(ctx, value === 0 ? t('spec.none') : fmt(value, 0), x + 22, y + 64, { size: 12, color: value === 0 ? TEXT.bad : '#ffffff', outline: null });
    });
}

/**
 * The codex: what was found (this game's, or every game's from the home),
 * or the enemies.
 * @param {{reactions: string[], materials: string[]}} codex
 */
function drawCodex(ctx, font, app, codex = app.state.codex) {
    if (app.ui.codexPage === 'enemies') {
        drawEnemyPage(ctx, font, app.time ?? 0);
        return;
    }
    title(ctx, font, t('codex.title'), t('codex.sub', { found: codex.reactions.length, total: REACTIONS.length, made: codex.materials.length }));
    const top = PANEL.y + 92;
    const x = PANEL.x + 30;
    font.draw(ctx, t('codex.reactions'), x, top, { size: 16 });
    REACTIONS.forEach((r, i) => {
        const y = top + 30 + i * CODEX_ROW;
        if (!codex.reactions.includes(r.id)) {
            font.draw(ctx, '???', x + 46, y + 6, { size: 13, color: TEXT.faint, outline: null });
            return;
        }
        r.needs.forEach((id, k) => drawGlyph(ctx, id, x + 8 + k * 18, y + 9, 14));
        codexEntry(ctx, font, { name: reactionName(r.id), text: reactionText(r.id), colour: VIOLET }, x + 46, y, 380);
    });
    const px = PANEL.x + 470;
    font.draw(ctx, t('codex.properties'), px, top, { size: 16 });
    PROPERTIES.forEach((p, i) => {
        const y = top + 30 + i * CODEX_ROW;
        drawGlyph(ctx, p.id, px + 10, y + 9, 16);
        codexEntry(ctx, font, { name: propertyName(p.id), text: propertyText(p.id), colour: p.colour }, px + 28, y, 350);
    });
}

const CODEX_ROW = 39;
const ENEMY_COLUMNS = 2;
const ENEMY_CELL = Object.freeze({ w: 404, h: 184 });

/** The codex's enemies: each with its weaknesses and what it does to the valley. */
function drawEnemyPage(ctx, font, time) {
    title(ctx, font, t('codex.title'));
    drawEnemyLegend(ctx, font, PANEL.x + 26, PANEL.y + 56);
    Object.keys(ENEMIES).forEach((type, i) => {
        const x = PANEL.x + 30 + (i % ENEMY_COLUMNS) * (ENEMY_CELL.w + 16);
        const y = PANEL.y + 90 + Math.floor(i / ENEMY_COLUMNS) * ENEMY_CELL.h;
        drawEnemyEntry(ctx, font, enemyCard(type), x, y, time);
    });
}

function drawEnemyEntry(ctx, font, card, x, y, time) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.beginPath();
    ctx.roundRect(x - 8, y - 6, ENEMY_CELL.w, ENEMY_CELL.h - 10, 12);
    ctx.fill();
    ctx.restore();
    drawEnemyIcon(ctx, card.type, x + 20, y + 30, 16, time);
    const tx = x + 48;
    const width = ENEMY_CELL.w - 64;
    font.draw(ctx, card.name, tx, y, { size: 15, color: PALETTE.gold, maxWidth: width });
    let yy = y + 22 + drawChips(ctx, font, card.hp, tx, y + 22, width, 10);
    yy = lines(ctx, font, card.text, tx, yy, width, TEXT.body);
    yy += 2 + drawChips(ctx, font, card.chips, tx, yy + 2, width, 10);
    drawChips(ctx, font, card.threats, tx, yy + 2, width, 10);
}

/** On one line under the title: each picture of the enemies' chips, and the word for it. */
function drawEnemyLegend(ctx, font, x, y) {
    let cx = x;
    for (const { chip, word } of enemyLegend()) {
        cx += drawChip(ctx, font, chip, cx, y, 10) + 4;
        font.draw(ctx, word, cx, y + 4, { size: 11, color: TEXT.soft, outline: null });
        cx += font.measure(ctx, word, 11) + 8;
    }
}

/** Small words wrapped within a width; returns the y under them. */
function lines(ctx, font, words, x, y, width, colour) {
    let yy = y;
    for (const line of wrapLines(ctx, font, words, 11, width)) {
        font.draw(ctx, line, x, yy, { size: 11, color: colour, outline: null });
        yy += 15;
    }
    return yy;
}

/** A codex line: the name, with its one-line description underneath. */
function codexEntry(ctx, font, entry, x, y, width) {
    font.draw(ctx, entry.name, x, y, { size: 13, color: entry.colour });
    font.draw(ctx, entry.text, x, y + 19, { size: 10, color: TEXT.body, outline: null, maxWidth: width });
}

/** The open panel, if any. */
export function drawOpenPanel(ctx, font, app) {
    const draw = { forge: drawForge, tower: drawTowerPanel, codex: drawCodex }[app.ui.panel];
    if (!draw) return;
    drawPanel(ctx, PANEL, { radius: 20 });
    draw(ctx, font, app);
}

/** The codex's panel with a codex of its own (every game's, from the home). @param {{reactions: string[], materials: string[]}} codex */
export function drawCodexPanel(ctx, font, app, codex) {
    drawPanel(ctx, PANEL, { radius: 20 });
    drawCodex(ctx, font, app, codex);
}
