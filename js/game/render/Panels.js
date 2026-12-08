import { ENEMIES } from '../config/enemies.js';
import { DAMAGE_COLOURS, PALETTE, TEXT } from '../config/palette.js';
import { PROPERTIES } from '../config/properties.js';
import { REACTIONS } from '../config/reactions.js';
import { costChips, effectChips, enemyCard, frameText, shortfallText, splitText } from '../app/describe.js';
import { CARD, PANEL, TOWER_SLOT_Y, WORLD, WORLD_CARD, slotRects } from '../app/layout.js';
import { worldOf } from '../config/worlds.js';
import { forgeSlots, towerCost } from '../sim/commands.js';
import { costOf } from '../sim/stock.js';
import { previewForge } from '../sim/codex.js';
import { matchups } from '../sim/matchup.js';
import { coreOf, dps, mechanismOf, structureOf, towerSpec } from '../sim/towerSpec.js';
import { drawGlyph, drawMaterial } from './MaterialArt.js';
import { drawEnemyIcon } from './SpriteArt.js';
import { mixColour } from './colour.js';
import { blob } from './ink.js';
import { drawChips, drawHeartIcon, drawPanel, drawPropertyBars, wrapLines } from './ui.js';
import {
    auraName, damageName, fmt, materialName, mechanismName, mechanismText, propertyName, propertyText, reactionName, reactionText, t, worldName, worldWords,
} from '../text/i18n.js';

/**
 * The big panels over the valley (the forge, the tower, the codex) and the
 * cards in the middle (the title, the menu, the end). The pressable parts
 * are drawn from the widgets; these draw everything around them.
 */
const VIOLET = TEXT.reaction;

function title(ctx, font, text, sub) {
    font.draw(ctx, text, PANEL.x + 26, PANEL.y + 20, { size: 26, color: PALETTE.gold });
    if (sub) font.draw(ctx, sub, PANEL.x + 26, PANEL.y + 56, { size: 13, color: TEXT.soft, outline: null, maxWidth: PANEL.w - 110 });
}

function paragraph(ctx, font, text, x, y, width, colour = TEXT.body, size = 13) {
    let yy = y;
    for (const line of wrapLines(ctx, font, text, size, width)) {
        font.draw(ctx, line, x, yy, { size, color: colour, outline: null });
        yy += size + 7;
    }
    return yy;
}

/** The forge: the slots, '+' between them, '=' and the result; the blend, the reactions, the result's properties. */
function drawForge(ctx, font, app) {
    title(ctx, font, t('forge.title'), t('forge.sub'));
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
        paragraph(ctx, font, t('forge.empty'), PANEL.x + 30, top, 520);
        drawLastForge(ctx, font, app, top + 70);
        return;
    }
    const preview = previewForge(app.state, ids);
    drawBlend(ctx, font, preview, PANEL.x + 30, top);
    drawResult(ctx, font, app, preview, result, PANEL.x + 460, top);
    drawShortfall(ctx, font, shortfallText(app.state, costOf(ids)), PANEL.y + PANEL.h - 44);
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
        const text = preview.unknown === 1 ? t('forge.unknownOne') : t('forge.unknownMany', { n: preview.unknown });
        paragraph(ctx, font, text, x, yy, 380, PALETTE.gold, 14);
    }
}

function drawResult(ctx, font, app, preview, box, x, y) {
    if (!preview.result) {
        font.draw(ctx, '?', box.x + box.w / 2, box.y + 30, { size: 46, align: 'center', color: PALETTE.gold });
        paragraph(ctx, font, t('forge.mystery'), x, y, 380, TEXT.soft);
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

/** As many decimals as a number shown before as it came (`${n}`) needs: 0.5 keeps one, 2 none. */
const decimals = (n) => (Number.isInteger(n) ? 0 : String(n).split('.')[1].length);

/** What one slot of a tower makes of its material, while the others are empty. */
function slotSummary(index, props) {
    if (index === 0) {
        const s = structureOf(props);
        const heals = s.regen ? t('tower.heals', { n: fmt(s.regen, decimals(s.regen)) }) : '';
        return t('tower.health', { hp: s.hp }) + heals + (s.flammable ? t('tower.burns') : '');
    }
    if (index === 1) return mechanismName(mechanismOf(props).kind);
    return splitText(coreOf(props).split);
}

function drawTowerPanel(ctx, font, app) {
    title(ctx, font, t('tower.title'), t('tower.sub'));
    const slots = slotRects(3, TOWER_SLOT_Y, 96, 70);
    const ids = app.ui.towerSlots;
    slots.forEach((rect, i) => {
        if (!ids[i]) return;
        const text = slotSummary(i, app.state.materials[ids[i]].props);
        font.draw(ctx, text, rect.x + rect.w / 2, rect.y + rect.h + 30, { size: 11, color: TEXT.body, align: 'center', outline: null, maxWidth: 160 });
    });
    drawTowerCost(ctx, font, app, ids.filter(Boolean));
    if (!ids.every(Boolean)) {
        paragraph(ctx, font, t('tower.help'), PANEL.x + 30, PANEL.y + 316, PANEL.w - 60);
        return;
    }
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
    let yy = paragraph(ctx, font, mechanismText(spec.kind), x1, y + 28, 250, TEXT.soft, 12);
    const lines = [
        t('spec.damage', { v: fmt(spec.damage, 1) }), t('spec.rate', { v: fmt(spec.rate, 2) }),
        t('spec.range', { v: fmt(spec.range, 1) }), t('spec.dps', { v: fmt(dps(spec), 1) }),
    ];
    if (spec.splash) lines.push(t('spec.splash', { v: fmt(spec.splash, 1) }));
    if (spec.chain) lines.push(t('spec.chain', { n: spec.chain }));
    for (const line of lines) {
        font.draw(ctx, line, x1, yy, { size: 13, color: '#ffffff', outline: null });
        yy += 20;
    }
    font.draw(ctx, t('spec.delivers'), x2, y, { size: 16 });
    const split = Object.entries(spec.split).map(([k, v]) => ({ text: `${Math.round(v * 100)}% ${damageName(k)}`, colour: DAMAGE_COLOURS[k] }));
    const h = drawChips(ctx, font, split, x2, y + 28, 260);
    drawChips(ctx, font, effectChips(spec.effects), x2, y + 34 + h, 260);
    font.draw(ctx, t('spec.body'), x3, y, { size: 16 });
    const body = [{ text: t('spec.health', { hp: spec.hp }), colour: PALETTE.hp }];
    if (spec.regen) body.push({ text: t('spec.heals', { n: fmt(spec.regen, decimals(spec.regen)) }), colour: '#6cd65a' });
    if (spec.flammable) body.push({ text: t('spec.burns'), colour: '#ff6b2c' });
    if (spec.linkable) body.push({ text: t('spec.links'), colour: '#e8a33d' });
    for (const [k, v] of Object.entries(spec.aura)) if (v > 0) body.push({ text: t('spec.aura', { name: auraName(k), v: fmt(v, decimals(v)) }), colour: TEXT.reaction });
    drawChips(ctx, font, body, x3, y + 28, 250);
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

function drawCodex(ctx, font, app) {
    if (app.ui.codexPage === 'enemies') {
        drawEnemyPage(ctx, font, app.time ?? 0);
        return;
    }
    const { codex } = app.state;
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
    title(ctx, font, t('codex.title'), t('codex.enemiesSub'));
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
    font.draw(ctx, card.hp, tx, y + 21, { size: 11, color: TEXT.soft, outline: null, maxWidth: width });
    let yy = lines(ctx, font, card.text, tx, y + 38, width, TEXT.body);
    yy += 3 + drawChips(ctx, font, card.chips, tx, yy + 2, width, 10);
    for (const row of card.threats) yy = lines(ctx, font, row.text, tx, yy, width, row.colour ?? TEXT.body);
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

/** A card in the middle: the heading in the title's letters, the lines in the body's. */
function card(ctx, { font, titleFont }, heading, lines, colour = PALETTE.gold) {
    ctx.save();
    ctx.fillStyle = 'rgba(16, 12, 24, 0.55)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.restore();
    drawPanel(ctx, CARD, { radius: 20 });
    titleFont.draw(ctx, heading, CARD.x + CARD.w / 2, CARD.y + 28, { size: 30, color: colour, align: 'center', maxWidth: CARD.w - 40 });
    let y = CARD.y + 84;
    for (const line of lines) y = paragraph(ctx, font, line, CARD.x + 40, y, CARD.w - 80, TEXT.body, 14) + 4;
}

/** The card in the middle, if one is up. */
export function drawCard(ctx, font, titleFont, app) {
    const { state, ui } = app;
    const fonts = { font, titleFont };
    if (ui.screen === 'title') {
        card(ctx, fonts, 'ELEMENTAL FORGE', [t('card.title1'), t('card.title2')]);
        return;
    }
    if (ui.screen === 'worlds') {
        drawWorldsBackdrop(ctx, font, titleFont);
        return;
    }
    if (state.outcome === 'lost') {
        const lines = [
            t('card.lost1', { n: state.wave.number }),
            t('card.lost2', { kills: state.stats.kills, materials: state.codex.materials.length, reactions: state.codex.reactions.length }),
        ];
        card(ctx, fonts, t('card.lostTitle'), lines, TEXT.bad);
        return;
    }
    if (state.won && !ui.victorySeen) {
        card(ctx, fonts, t('card.wonTitle'), [worldWords(state.worldId).won]);
        return;
    }
    if (ui.panel === 'menu') card(ctx, fonts, t('card.paused'), []);
}

/** Behind the world cards: the valley dimmed, the heading, and what carries over. */
function drawWorldsBackdrop(ctx, font, titleFont) {
    ctx.save();
    ctx.fillStyle = 'rgba(16, 12, 24, 0.78)';
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    ctx.restore();
    titleFont.draw(ctx, t('worlds.title'), WORLD.width / 2, WORLD_CARD.y - 112, { size: 40, color: PALETTE.gold, align: 'center' });
    font.draw(ctx, t('worlds.sub'), WORLD.width / 2, WORLD_CARD.y - 54, { size: 15, color: TEXT.soft, align: 'center', outline: null });
}

const STATUS_COLOURS = Object.freeze({ won: TEXT.good, open: PALETTE.gold, locked: TEXT.muted, soon: TEXT.muted });

/**
 * A world's card: its colour, name, what it is and what it brings, and how
 * it stands (won, open, closed until another is won, coming soon).
 * @param {import('../app/widgets.js').Widget} widget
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

function drawWorldEmblem(ctx, id, cx, cy) {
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

/** The open panel, if any. */
export function drawOpenPanel(ctx, font, app) {
    const draw = { forge: drawForge, tower: drawTowerPanel, codex: drawCodex }[app.ui.panel];
    if (!draw) return;
    drawPanel(ctx, PANEL, { radius: 20 });
    draw(ctx, font, app);
}
