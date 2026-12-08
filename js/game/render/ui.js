import { BUTTON_COLOURS, GLASS, INK, PALETTE } from '../config/palette.js';
import { PROPERTY } from '../config/properties.js';
import { ranked } from '../sim/alchemy.js';
import { drawGlyph } from './MaterialArt.js';
import { propertyName } from '../text/i18n.js';
import { mixColour } from './colour.js';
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

/** A button: shadow, lip, face, label. */
export function drawButton(ctx, font, rect, { label, style = 'secondary', enabled = true, hover = false }) {
    const colours = enabled ? BUTTON_COLOURS[style] : BUTTON_COLOURS.disabled;
    const y = rect.y - (hover && enabled ? 1 : 0);
    const { x, w, h } = rect;
    drawKey(ctx, { x, y, w, h }, colours, enabled);
    const size = Math.round(Math.min(18, (h - LIP) * 0.38));
    font.draw(ctx, label, x + w / 2, y + (h - LIP) / 2 - size / 2, { size, color: colours.text, align: 'center', outline: null, maxWidth: w - 16 });
}

/** A round arrow about (0, 0), turning clockwise; mirrored for the other way. */
function turnArrow(ctx, s) {
    const end = Math.PI * 0.35;
    ctx.arc(0, 0, s, -Math.PI * 0.95, end);
    ctx.stroke();
    const tip = { x: Math.cos(end) * s, y: Math.sin(end) * s };
    const along = { x: -Math.sin(end), y: Math.cos(end) };
    const out = { x: Math.cos(end), y: Math.sin(end) };
    const k = s * 0.6;
    ctx.beginPath();
    ctx.moveTo(tip.x + along.x * k * 0.6, tip.y + along.y * k * 0.6);
    ctx.lineTo(tip.x - along.x * k * 0.5 + out.x * k, tip.y - along.y * k * 0.5 + out.y * k);
    ctx.lineTo(tip.x - along.x * k * 0.5 - out.x * k, tip.y - along.y * k * 0.5 - out.y * k);
    ctx.closePath();
    ctx.fill();
}

/** A small round-ish icon button (pause, play, close, arrows, turns). */
export function drawIconButton(ctx, rect, name, { enabled = true, hover = false } = {}) {
    const colours = enabled ? BUTTON_COLOURS.secondary : BUTTON_COLOURS.disabled;
    const y = rect.y - (hover && enabled ? 1 : 0);
    drawKey(ctx, { x: rect.x, y, w: rect.w, h: rect.h }, colours, enabled);
    const cx = rect.x + rect.w / 2;
    const cy = y + (rect.h - LIP) / 2;
    const s = Math.min(rect.w, rect.h) * 0.22;
    ctx.save();
    ctx.fillStyle = colours.text;
    ctx.strokeStyle = colours.text;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (name === 'pause') {
        ctx.roundRect(cx - s, cy - s, s * 0.7, s * 2, 2);
        ctx.roundRect(cx + s * 0.3, cy - s, s * 0.7, s * 2, 2);
        ctx.fill();
    } else if (name === 'play') {
        ctx.moveTo(cx - s * 0.7, cy - s);
        ctx.lineTo(cx + s, cy);
        ctx.lineTo(cx - s * 0.7, cy + s);
        ctx.closePath();
        ctx.fill();
    } else if (name === 'turnLeft' || name === 'turnRight') {
        ctx.translate(cx, cy);
        ctx.scale(name === 'turnLeft' ? -1 : 1, 1);
        ctx.lineWidth = 2.5;
        turnArrow(ctx, s * 1.1);
    } else if (name === 'close') {
        ctx.moveTo(cx - s, cy - s);
        ctx.lineTo(cx + s, cy + s);
        ctx.moveTo(cx + s, cy - s);
        ctx.lineTo(cx - s, cy + s);
        ctx.stroke();
    } else {
        const d = name === 'left' ? -1 : 1;
        ctx.moveTo(cx - d * s * 0.5, cy - s);
        ctx.lineTo(cx + d * s * 0.6, cy);
        ctx.lineTo(cx - d * s * 0.5, cy + s);
        ctx.stroke();
    }
    ctx.restore();
}

/** A coloured pill with a word. Returns its width. */
export function drawChip(ctx, font, text, x, y, colour, size = 11) {
    const w = font.measure(ctx, text, size) + 14;
    box(ctx, x, y, w, size + 10, 7, colour, { line: 0 });
    font.draw(ctx, text, x + 7, y + 5, { size, color: INK, outline: null });
    return w;
}

/** Chips in rows within a width. Returns the height used. */
export function drawChips(ctx, font, chips, x, y, maxWidth, size = 11) {
    let cx = x;
    let cy = y;
    for (const chip of chips) {
        const w = font.measure(ctx, chip.text, size) + 14;
        if (cx + w > x + maxWidth && cx > x) {
            cx = x;
            cy += size + 15;
        }
        drawChip(ctx, font, chip.text, cx, cy, chip.colour, size);
        cx += w + 6;
    }
    return chips.length ? cy - y + size + 12 : 0;
}

/**
 * A material's properties as bars: glyph, name, a bar of up to 9 pips.
 * `ghost` (other properties) draws dashed pips where they differ.
 * @returns {number} the height used
 */
export function drawPropertyBars(ctx, font, props, x, y, width, { rowH = 22, ghost = null } = {}) {
    const ids = ranked(props);
    const extra = ghost ? ranked(ghost).filter((id) => !ids.includes(id)) : [];
    const all = [...ids, ...extra];
    const pip = Math.min(14, (width - 128) / 9 - 2);
    all.forEach((id, row) => {
        const ry = y + row * rowH;
        drawGlyph(ctx, id, x + 9, ry + rowH / 2, 15);
        font.draw(ctx, propertyName(id), x + 22, ry + rowH / 2 - 6, { size: 12, color: '#ffffff', outline: null, maxWidth: 96 });
        const value = props[id] ?? 0;
        const before = ghost?.[id] ?? value;
        for (let i = 0; i < 9; i++) {
            const px = x + 124 + i * (pip + 2);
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
