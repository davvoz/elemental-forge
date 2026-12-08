import { INK } from '../config/palette.js';

/**
 * The cartoon look in a few helpers: a shape is filled flat, gets one shade
 * (a darker crescent on the side away from the light, which comes from the
 * top left), and a fine ink outline. No glow anywhere: depth comes from
 * shade, outline and shadows.
 */
export const LINE = 3;

/**
 * How thick the ink is drawn, as a share of the widths the drawings ask for
 * (`LINE`, `style.line`): one knob for the whole valley's outline.
 */
export const INK_WEIGHT = 0.62;

/** A width for an ink stroke drawn by hand (legs, rings, the dark under a beam), weighed like the outlines. */
export const inked = (width) => width * INK_WEIGHT;

export function makeCanvas(width, height = width) {
    if (globalThis.OffscreenCanvas) return new OffscreenCanvas(width, height);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
}

/**
 * Builds a Path2D with a callback (so it can be filled, shaded and stroked)
 * and draws it the cartoon way.
 * @param {CanvasRenderingContext2D} ctx
 * @param {(path: Path2D) => void} build adds the shape to the path
 * @param {{x: number, y: number, w: number, h: number}} box rough bounds, for the shade's size
 * @param {string} fill
 * @param {object} [style] as for `ink`
 */
export function shape(ctx, build, box, fill, style = {}) {
    const path = new Path2D();
    build(path);
    path.box = box;
    ctx.save();
    ctx.fillStyle = fill;
    ctx.fill(path);
    if (style.shade) {
        ctx.save();
        ctx.clip(path);
        ctx.fillStyle = style.shade;
        ctx.fill(path);
        ctx.translate(-box.w * (style.offset ?? 0.22) * 0.35, -box.h * (style.offset ?? 0.22) * 0.35);
        ctx.fillStyle = fill;
        ctx.fill(path);
        ctx.restore();
    }
    const line = (style.line ?? LINE) * INK_WEIGHT;
    if (line > 0) {
        ctx.lineWidth = line;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.strokeStyle = style.ink ?? INK;
        ctx.stroke(path);
    }
    ctx.restore();
    return path;
}

/** An ellipse, the cartoon way. */
export function blob(ctx, x, y, rx, ry, fill, style = {}) {
    return shape(ctx, (p) => p.ellipse(x, y, rx, ry, style.rotation ?? 0, 0, Math.PI * 2), { x: x - rx, y: y - ry, w: rx * 2, h: ry * 2 }, fill, style);
}

/** A rounded rectangle, the cartoon way. */
export function box(ctx, x, y, w, h, r, fill, style = {}) {
    return shape(ctx, (p) => p.roundRect(x, y, w, h, r), { x, y, w, h }, fill, style);
}

/** A polygon from flat [x, y, x, y, ...] points, the cartoon way. */
export function poly(ctx, points, fill, style = {}) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < points.length; i += 2) {
        minX = Math.min(minX, points[i]);
        maxX = Math.max(maxX, points[i]);
        minY = Math.min(minY, points[i + 1]);
        maxY = Math.max(maxY, points[i + 1]);
    }
    return shape(ctx, (p) => {
        p.moveTo(points[0], points[1]);
        for (let i = 2; i < points.length; i += 2) p.lineTo(points[i], points[i + 1]);
        p.closePath();
    }, { x: minX, y: minY, w: maxX - minX, h: maxY - minY }, fill, style);
}

/** A shadow on the ground. */
export function groundShadow(ctx, x, y, rx, alpha = 0.26) {
    ctx.save();
    ctx.fillStyle = `rgba(15, 8, 30, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, rx * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

/** Cartoon eyes: white, ink outline, a pupil looking `look` (-1..1, x), a shine. */
export function eye(ctx, x, y, r, look = 0.3, pupil = INK) {
    blob(ctx, x, y, r, r * 1.1, '#ffffff', { line: Math.max(2, r * 0.32) });
    ctx.fillStyle = pupil;
    ctx.beginPath();
    ctx.arc(x + look * r * 0.35, y + r * 0.1, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + look * r * 0.35 - r * 0.18, y - r * 0.12, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
}

/** A five-pointed star (sparkles, ratings). */
export function starPoints(x, y, outer, inner, rotation = -Math.PI / 2) {
    const points = [];
    for (let i = 0; i < 10; i++) {
        const r = i % 2 ? inner : outer;
        const a = rotation + (i * Math.PI) / 5;
        points.push(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    return points;
}

/** Begins a path through the points, broken after each one marked `jump` (a shot into a moongate, until it comes out of the twin). */
export function traceWay(ctx, points) {
    ctx.beginPath();
    points.forEach((p, i) => (i === 0 || points[i - 1].jump ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
}
