import { INK } from '../config/palette.js';
import { PROPERTY } from '../config/properties.js';
import { ranked } from '../sim/alchemy.js';
import { mixColour } from './colour.js';
import { blob, inked, poly, shape } from './ink.js';

/**
 * The look of materials and properties. Every property has a small glyph
 * (a flame, a drop, a bolt...); a material is a gem in its own colour with
 * its strongest property's glyph on it, so two materials that do alike
 * look alike.
 */

const TAU = Math.PI * 2;

function line(ctx, points, width, colour = INK) {
    ctx.save();
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
    ctx.restore();
}

const GLYPHS = {
    heat: (ctx, x, y, r, c, w) => shape(ctx, (p) => {
        p.moveTo(x, y - r);
        p.bezierCurveTo(x + r * 0.9, y - r * 0.1, x + r * 0.8, y + r, x, y + r);
        p.bezierCurveTo(x - r * 0.8, y + r, x - r * 0.9, y - r * 0.1, x, y - r);
    }, { x: x - r, y: y - r, w: r * 2, h: r * 2 }, c, { line: w }),
    flow: (ctx, x, y, r, c, w) => shape(ctx, (p) => {
        p.moveTo(x, y - r);
        p.quadraticCurveTo(x + r * 0.85, y + r * 0.1, x + r * 0.6, y + r * 0.5);
        p.arc(x, y + r * 0.35, r * 0.62, 0.2, Math.PI - 0.2);
        p.quadraticCurveTo(x - r * 0.85, y + r * 0.1, x, y - r);
    }, { x: x - r, y: y - r, w: r * 2, h: r * 2 }, c, { line: w }),
    cold: (ctx, x, y, r, c, w) => {
        for (let i = 0; i < 3; i++) {
            const a = (i * Math.PI) / 3;
            line(ctx, [[x - Math.cos(a) * r, y - Math.sin(a) * r], [x + Math.cos(a) * r, y + Math.sin(a) * r]], w + inked(2.5));
            line(ctx, [[x - Math.cos(a) * r, y - Math.sin(a) * r], [x + Math.cos(a) * r, y + Math.sin(a) * r]], w, c);
        }
    },
    charge: (ctx, x, y, r, c, w) => poly(ctx, [x + r * 0.2, y - r, x - r * 0.6, y + r * 0.15, x, y + r * 0.15, x - r * 0.2, y + r, x + r * 0.6, y - r * 0.15, x, y - r * 0.15], c, { line: w }),
    life: (ctx, x, y, r, c, w) => shape(ctx, (p) => {
        p.moveTo(x - r * 0.8, y + r * 0.8);
        p.quadraticCurveTo(x - r, y - r, x + r * 0.8, y - r * 0.8);
        p.quadraticCurveTo(x + r, y + r, x - r * 0.8, y + r * 0.8);
    }, { x: x - r, y: y - r, w: r * 2, h: r * 2 }, c, { line: w }),
    fuel: (ctx, x, y, r, c, w) => {
        blob(ctx, x, y + r * 0.2, r * 0.75, r * 0.75, c, { line: w });
        blob(ctx, x - r * 0.25, y - r * 0.05, r * 0.2, r * 0.2, 'rgba(255,255,255,0.5)', { line: 0 });
    },
    resonance: (ctx, x, y, r, c, w) => poly(ctx, [x, y - r, x + r * 0.7, y, x, y + r, x - r * 0.7, y], c, { line: w }),
    arcane: (ctx, x, y, r, c, w) => {
        const pts = [];
        for (let i = 0; i < 10; i++) {
            const rr = i % 2 ? r * 0.42 : r;
            const a = -Math.PI / 2 + (i * Math.PI) / 5;
            pts.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        }
        poly(ctx, pts, c, { line: w });
    },
    pressure: (ctx, x, y, r, c, w) => {
        blob(ctx, x - r * 0.4, y + r * 0.2, r * 0.5, r * 0.45, c, { line: w });
        blob(ctx, x + r * 0.35, y + r * 0.1, r * 0.55, r * 0.5, c, { line: w });
        blob(ctx, x, y - r * 0.35, r * 0.5, r * 0.45, c, { line: w });
    },
    conduct: (ctx, x, y, r, c, w) => {
        const wave = [[x - r, y], [x - r * 0.5, y - r * 0.6], [x, y], [x + r * 0.5, y + r * 0.6], [x + r, y]];
        line(ctx, wave, w + inked(3));
        line(ctx, wave, w + 0.5, c);
    },
    mass: (ctx, x, y, r, c, w) => poly(ctx, [x - r * 0.8, y + r * 0.8, x - r * 0.55, y - r * 0.5, x + r * 0.55, y - r * 0.5, x + r * 0.8, y + r * 0.8], c, { line: w }),
    hard: (ctx, x, y, r, c, w) => shape(ctx, (p) => {
        p.moveTo(x, y - r);
        p.lineTo(x + r * 0.8, y - r * 0.55);
        p.quadraticCurveTo(x + r * 0.7, y + r * 0.6, x, y + r);
        p.quadraticCurveTo(x - r * 0.7, y + r * 0.6, x - r * 0.8, y - r * 0.55);
        p.closePath();
    }, { x: x - r, y: y - r, w: r * 2, h: r * 2 }, c, { line: w }),
};

/** A property's glyph, centred, `size` across. */
export function drawGlyph(ctx, id, x, y, size, colour = PROPERTY[id]?.colour ?? '#ffffff') {
    const draw = GLYPHS[id];
    if (draw) draw(ctx, x, y, size / 2, colour, Math.max(1.5, size * 0.09));
}

/**
 * A material: a gem in its colour, its strongest property's glyph on it.
 * @param {{props: Record<string, number>, colour: string, base?: boolean}} material
 */
export function drawMaterial(ctx, material, x, y, size) {
    const r = size / 2;
    const fill = material.colour;
    const points = [];
    const sides = material.base ? 6 : 8;
    for (let i = 0; i < sides; i++) {
        const a = -Math.PI / 2 + (i * TAU) / sides;
        points.push(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.92);
    }
    poly(ctx, points, fill, { line: Math.max(2, size * 0.07), shade: mixColour(fill, INK, 0.25) });
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.3, y - r * 0.45, r * 0.32, r * 0.14, -0.5, 0, TAU);
    ctx.fill();
    ctx.restore();
    const first = ranked(material.props)[0];
    if (first) drawGlyph(ctx, first, x, y + r * 0.05, size * 0.46, mixColour(PROPERTY[first].colour, '#ffffff', 0.25));
}
