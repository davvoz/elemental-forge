import { BUTTON_COLOURS, GLASS, INK, PALETTE } from '../config/palette.js';
import { PROPERTY } from '../config/properties.js';
import { ranked } from '../sim/alchemy.js';
import { drawGlyph, drawMaterial } from './MaterialArt.js';
import { propertyName } from '../text/i18n.js';
import { mixColour } from './colour.js';
import { drawIcon } from './icons.js';
import { blob, box } from './ink.js';

/**
 * The interface's pieces: dark matte glass panels with a hairline edge and a
 * soft shadow, flat buttons on a thin lip, plain lettering. No glow: the soft
 * shadows fall down and are dark.
 */
const LIP = 3;

/** A panel: matte glass, a hairline edge, a soft shadow under it. */
export function drawPanel(ctx, { x, y, w, h }, { fill = GLASS.fill, radius = 16 } = {}) {
    ctx.save();
    ctx.shadowColor = GLASS.shadow;
    ctx.shadowBlur = GLASS.blur;
    ctx.shadowOffsetY = GLASS.drop;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = GLASS.edge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, radius);
    ctx.stroke();
    ctx.restore();
}

/** A key's body: a small soft shadow, the lip, the face (a touch lighter at the top), a fine edge. */
function drawKey(ctx, { x, y, w, h }, colours, raised) {
    const r = Math.min(12, h * 0.28);
    ctx.save();
    if (raised) {
        ctx.fillStyle = 'rgba(6, 4, 14, 0.3)';
        ctx.beginPath();
        ctx.roundRect(x, y + 4, w, h, r);
        ctx.fill();
    }
    ctx.fillStyle = colours.lip;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    const face = ctx.createLinearGradient(0, y, 0, y + h - LIP);
    face.addColorStop(0, mixColour(colours.face, '#ffffff', 0.12));
    face.addColorStop(1, colours.face);
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h - LIP, r);
    ctx.fill();
    ctx.strokeStyle = colours.lip;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, r);
    ctx.stroke();
    ctx.restore();
}

/** A button: shadow, lip, face, label; with an icon before the label, and a smaller second line, when it has them. */
export function drawButton(ctx, font, rect, { label, style = 'secondary', enabled = true, hover = false, icon = null, detail = null }) {
    const colours = enabled ? BUTTON_COLOURS[style] : BUTTON_COLOURS.disabled;
    const y = rect.y - (hover && enabled ? 1 : 0);
    const { x, w, h } = rect;
    drawKey(ctx, { x, y, w, h }, colours, enabled);
    if (icon) {
        drawLabelled(ctx, font, { x, y, w, h }, { label, icon, detail, colour: colours.text });
        return;
    }
    const size = Math.round(Math.min(18, (h - LIP) * 0.38));
    font.draw(ctx, label, x + w / 2, y + (h - LIP) / 2 - size / 2, { size, color: colours.text, align: 'center', outline: null, maxWidth: w - 8 });
}

/** A menu button's face: the icon on the left, the words after it, the second line under them. */
function drawLabelled(ctx, font, { x, y, w, h }, { label, icon, detail, colour }) {
    const face = h - LIP;
    const s = Math.min(11, face * 0.2);
    drawIcon(ctx, icon, x + 20 + s, y + face / 2, s, colour, 2.5);
    const left = x + 32 + 2 * s;
    const size = Math.round(Math.min(19, face * 0.36));
    if (!detail) {
        font.draw(ctx, label, left, y + face / 2 - size / 2, { size, color: colour, outline: null, maxWidth: x + w - left - 14 });
        return;
    }
    font.draw(ctx, label, left, y + face / 2 - size + 1, { size, color: colour, outline: null, maxWidth: x + w - left - 14 });
    ctx.save();
    ctx.globalAlpha = 0.72;
    font.draw(ctx, detail, left, y + face / 2 + 4, { size: 12, color: colour, outline: null, maxWidth: x + w - left - 14 });
    ctx.restore();
}

/** A small round-ish icon button (pause, play, close, arrows, turns). */
export function drawIconButton(ctx, rect, name, { enabled = true, hover = false } = {}) {
    const colours = enabled ? BUTTON_COLOURS.secondary : BUTTON_COLOURS.disabled;
    const y = rect.y - (hover && enabled ? 1 : 0);
    drawKey(ctx, { x: rect.x, y, w: rect.w, h: rect.h }, colours, enabled);
    const s = Math.min(rect.w, rect.h) * 0.22;
    drawIcon(ctx, name, rect.x + rect.w / 2, y + (rect.h - LIP) / 2, s, colours.text);
}

/** A switch: a track, gold when on, with its knob at that end and the word for its state at the other. */
export function drawToggle(ctx, font, rect, { on, hover = false, enabled = true, words }) {
    const { x, w, h } = rect;
    const y = rect.y - (hover && enabled ? 1 : 0);
    const r = h / 2;
    ctx.save();
    if (!enabled) ctx.globalAlpha = 0.4;
    ctx.fillStyle = on ? BUTTON_COLOURS.primary.face : 'rgba(255, 255, 255, 0.12)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    ctx.strokeStyle = on ? BUTTON_COLOURS.primary.lip : 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
    const knob = on ? x + w - r : x + r;
    ctx.shadowColor = 'rgba(6, 4, 14, 0.35)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = BUTTON_COLOURS.secondary.face;
    ctx.beginPath();
    ctx.arc(knob, y + r, r - 5, 0, Math.PI * 2);
    ctx.fill();
    const word = on ? words.on : words.off;
    font.draw(ctx, word, on ? x + (w - 2 * r) / 2 + 4 : x + 2 * r + (w - 2 * r) / 2 - 4, y + r - 7, { size: 14, color: on ? INK : '#ffffff', align: 'center', outline: null });
    ctx.restore();
}

/** Draws moved `dx` to the right (a part keeping to its side of a wide screen). */
export function shiftedBy(ctx, dx, draw) {
    ctx.save();
    ctx.translate(dx, 0);
    draw();
    ctx.restore();
}

/**
 * @typedef {{text: string, colour: string, material?: {props: Record<string, number>, colour: string, base?: boolean}, icon?: string}} Chip
 * A chip may lead with a picture: a material's gem, as in the stores (the
 * gem says which material, the words only how many), or an icon saying
 * what the number is (a heart for health, a sword for damage...).
 */

/** How much room a chip's picture takes (none without one). */
const leadRoom = (chip, size) => (chip.material || chip.icon ? size + 9 : 0);

export function chipWidth(ctx, font, chip, size) {
    const drawn = font.readable(size);
    return font.measure(ctx, chip.text, drawn) + 14 + leadRoom(chip, drawn);
}

/** A coloured pill with a word, and its gem or icon first if it has one. Returns its width. @param {Chip} chip */
export function drawChip(ctx, font, chip, x, y, asked = 11) {
    // sized round its words as drawn: raised to the readable minimum
    const size = font.readable(asked);
    const w = chipWidth(ctx, font, chip, size);
    const h = size + 10;
    box(ctx, x, y, w, h, 7, chip.colour, { line: 0 });
    const lead = { x: x + 5 + (size + 6) / 2, y: y + h / 2 };
    if (chip.material) drawMaterial(ctx, chip.material, lead.x, lead.y, size + 6);
    else if (chip.icon) drawIcon(ctx, chip.icon, lead.x, lead.y, size * 0.6, INK, 1.8);
    font.draw(ctx, chip.text, x + 7 + leadRoom(chip, size), y + 5, { size, color: INK, outline: null });
    return w;
}

/** Chips in rows within a width. Returns the height used. @param {Chip[]} chips */
export function drawChips(ctx, font, chips, x, y, maxWidth, asked = 11) {
    const size = font.readable(asked);
    let cx = x;
    let cy = y;
    for (const chip of chips) {
        const w = chipWidth(ctx, font, chip, size);
        if (cx + w > x + maxWidth && cx > x) {
            cx = x;
            cy += size + 15;
        }
        drawChip(ctx, font, chip, cx, cy, size);
        cx += w + 6;
    }
    return chips.length ? cy - y + size + 12 : 0;
}

/**
 * A material's properties as bars: glyph, name, a bar of up to 9 pips.
 * `ghost` (other properties) draws dashed pips where they differ.
 * @returns {number} the height used
 */
/** A property bar's name, as wide as the longest at the computer's smallest text (wider where text is bigger); its pips after it. */
const BAR_NAME_W = 122;
const BAR_NAME_SIZE = 13.5;

export function drawPropertyBars(ctx, font, props, x, y, width, { rowH = 22, ghost = null } = {}) {
    const ids = ranked(props);
    const extra = ghost ? ranked(ghost).filter((id) => !ids.includes(id)) : [];
    const all = [...ids, ...extra];
    const nameSize = font.readable(BAR_NAME_SIZE);
    const nameW = (BAR_NAME_W * nameSize) / BAR_NAME_SIZE;
    const barsAt = 22 + nameW + 6;
    const pip = Math.min(14, (width - barsAt - 4) / 9 - 2);
    all.forEach((id, row) => {
        const ry = y + row * rowH;
        drawGlyph(ctx, id, x + 9, ry + rowH / 2, 15);
        font.draw(ctx, propertyName(id), x + 22, ry + (rowH - nameSize) / 2, { size: nameSize, color: '#ffffff', outline: null, maxWidth: nameW });
        const value = props[id] ?? 0;
        const before = ghost?.[id] ?? value;
        for (let i = 0; i < 9; i++) {
            const px = x + barsAt + i * (pip + 2);
            const filled = i < value;
            ctx.fillStyle = filled ? PROPERTY[id].colour : 'rgba(255,255,255,0.1)';
            ctx.fillRect(px, ry + 5, pip, rowH - 10);
            if (ghost && i < before && !filled) {
                ctx.strokeStyle = 'rgba(255,255,255,0.45)';
                ctx.lineWidth = 1.5;
                ctx.strokeRect(px + 1, ry + 6, pip - 2, rowH - 12);
            }
        }
    });
    return all.length * rowH;
}

/** A health bar. */
export function drawBar(ctx, x, y, w, h, fraction, colour = PALETTE.hp) {
    box(ctx, x, y, w, h, h / 2, PALETTE.hpLost, { line: 2 });
    if (fraction > 0) box(ctx, x, y, Math.max(h, w * Math.min(1, fraction)), h, h / 2, colour, { line: 2 });
}

/** A rounded box over a rect `{ x, y, w, h }`: filled, and edged with a hairline if `edge` is given. */
export function roundBox(ctx, { x, y, w, h }, radius, fill, edge = null) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (edge) {
        ctx.strokeStyle = edge;
        ctx.lineWidth = 1;
        ctx.stroke();
    }
    ctx.restore();
}

/** Splits a text into lines that fit a width. */
export function wrapLines(ctx, font, text, size, maxWidth) {
    const lines = [];
    let current = '';
    for (const word of text.split(' ')) {
        const candidate = current ? `${current} ${word}` : word;
        if (current && font.measure(ctx, candidate, size) > maxWidth) {
            lines.push(current);
            current = word;
        } else {
            current = candidate;
        }
    }
    if (current) lines.push(current);
    return lines;
}

/** A heart (the Heart's health). */
export function drawHeartIcon(ctx, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    const path = new Path2D();
    path.moveTo(0, r * 0.9);
    path.bezierCurveTo(-r * 1.4, -r * 0.1, -r * 0.7, -r * 1.2, 0, -r * 0.4);
    path.bezierCurveTo(r * 0.7, -r * 1.2, r * 1.4, -r * 0.1, 0, r * 0.9);
    ctx.fillStyle = PALETTE.heart;
    ctx.fill(path);
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke(path);
    ctx.restore();
}

/** A little Essence orb. */
export function drawEssence(ctx, x, y, r) {
    blob(ctx, x, y, r, r, PALETTE.arcane, { line: 2 });
}
