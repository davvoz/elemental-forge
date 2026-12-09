import { MAPS } from '../config/map.js';
import { INK, PALETTE, TEXT } from '../config/palette.js';
import { blob, box, poly, groundShadow, inked } from './ink.js';
import { CLIFF, TILE_H, TILE_W } from './iso.js';

/**
 * The valley's ground (drawn once into a picture, again when the land the
 * player holds changes) and the things that stand on it: trees, rocks,
 * veins, springs, vents, crystals, the portals, the gates and the Heart.
 */

function fillDiamond(ctx, corners, fill, stroke = null, width = 1) {
    ctx.beginPath();
    corners.ring.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.stroke();
    }
}

function drawCliff(ctx, iso, grid) {
    const { left, right, bottom } = iso.outline(grid.width, grid.height);
    poly(ctx, [left.x, left.y, bottom.x, bottom.y, bottom.x, bottom.y + CLIFF, left.x, left.y + CLIFF], PALETTE.cliffLeft, { line: 3 });
    poly(ctx, [bottom.x, bottom.y, right.x, right.y, right.x, right.y + CLIFF, bottom.x, bottom.y + CLIFF], PALETTE.cliffRight, { line: 3 });
    ctx.save();
    ctx.strokeStyle = PALETTE.cliffLine;
    ctx.lineWidth = 2;
    for (const k of [0.4, 0.72]) {
        ctx.beginPath();
        ctx.moveTo(left.x, left.y + CLIFF * k);
        ctx.lineTo(bottom.x, bottom.y + CLIFF * k);
        ctx.lineTo(right.x, right.y + CLIFF * k);
        ctx.stroke();
    }
    ctx.restore();
}

/** A map's grass: its own look, or the palette's. */
const lookOf = (grid) => ({ grass: PALETTE.grass, grassShade: PALETTE.grassShade, grassTuft: PALETTE.grassTuft, ...MAPS[grid.id]?.look });

function tileFill(tile, x, y, look) {
    const even = (x + y) % 2 === 0;
    if (tile.wet) return even ? PALETTE.bog : PALETTE.bogAlt;
    if (tile.ground === 'path') return even ? PALETTE.path : PALETTE.pathAlt;
    if (tile.ground === 'pond') return PALETTE.pond;
    return even ? look.grass : look.grassShade;
}

function edgeOf(tile) {
    if (tile.wet) return PALETTE.bogShade;
    return tile.ground === 'path' ? PALETTE.pathShade : 'rgba(0,0,0,0.06)';
}

function drawTile(ctx, iso, tile, x, y, look) {
    const corners = iso.corners(x, y);
    fillDiamond(ctx, corners, tileFill(tile, x, y, look), edgeOf(tile), 1);
    const c = iso.toScreen(x, y);
    if (tile.ground === 'path' && !tile.wet && (x * 7 + y * 3) % 4 === 0) blob(ctx, c.x + 6, c.y + 2, 2.5, 1.5, PALETTE.pathPebble, { line: 0 });
    if (tile.ground === 'pond' || tile.wet) {
        ctx.strokeStyle = PALETTE.ripple;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, 8, 3, 0, 0, Math.PI);
        ctx.stroke();
    }
    if (tile.ground === 'grass' && !tile.node && (x * 5 + y * 11) % 7 === 0) {
        ctx.strokeStyle = look.grassTuft;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(c.x - 4, c.y + 3);
        ctx.lineTo(c.x - 2, c.y - 2);
        ctx.moveTo(c.x + 1, c.y + 3);
        ctx.lineTo(c.x + 3, c.y - 3);
        ctx.stroke();
    }
}

/** The four sides of a tile: the neighbour across each, and the side's two corners. */
const SIDES = Object.freeze([
    [0, -1, [-0.5, -0.5], [0.5, -0.5]],
    [1, 0, [0.5, -0.5], [0.5, 0.5]],
    [0, 1, [0.5, 0.5], [-0.5, 0.5]],
    [-1, 0, [-0.5, 0.5], [-0.5, -0.5]],
]);

function drawEdgesOf(ctx, iso, x, y, held) {
    for (const [dx, dy, a, b] of SIDES) {
        if (held(x + dx, y + dy)) continue;
        const p = iso.toScreen(x + a[0], y + a[1]);
        const q = iso.toScreen(x + b[0], y + b[1]);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(q.x, q.y);
        ctx.stroke();
    }
}

/** The edge of the held land: a gold line between a held tile and one that is not. */
function drawClaimEdges(ctx, iso, grid, held) {
    ctx.save();
    ctx.strokeStyle = PALETTE.claim;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    for (let y = 0; y < grid.height; y++) {
        for (let x = 0; x < grid.width; x++) {
            if (held(x, y)) drawEdgesOf(ctx, iso, x, y, held);
        }
    }
    ctx.restore();
}

/**
 * The whole ground: cliff, tiles, the land outside the player's darker, the
 * edge of the held land.
 * @param {(x: number, y: number) => boolean} held is a tile the player's
 */
export function drawGround(ctx, iso, grid, held) {
    drawCliff(ctx, iso, grid);
    const look = lookOf(grid);
    for (let sum = 0; sum < grid.width + grid.height; sum++) {
        for (let x = 0; x < grid.width; x++) {
            const y = sum - x;
            if (y >= 0 && y < grid.height) drawTile(ctx, iso, grid.tiles[y][x], x, y, look);
        }
    }
    for (let y = 0; y < grid.height; y++) {
        for (let x = 0; x < grid.width; x++) if (!held(x, y)) fillDiamond(ctx, iso.corners(x, y), PALETTE.outside);
    }
    drawClaimEdges(ctx, iso, grid, (x, y) => x >= 0 && y >= 0 && x < grid.width && y < grid.height && held(x, y));
}

/** A highlighted tile (hover, selection). */
export function drawTileMark(ctx, iso, x, y, fill, stroke) {
    fillDiamond(ctx, iso.corners(x, y), fill, stroke, 2.5);
}

/** A circle on the ground (a tower's reach): ellipses in this projection. */
export function drawGroundCircle(ctx, iso, x, y, r, fill, stroke) {
    const c = iso.toScreen(x, y);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, (r * TILE_W) / Math.SQRT2, (r * TILE_H) / Math.SQRT2, 0, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.stroke();
    ctx.restore();
}

function tree(ctx, x, y, s) {
    poly(ctx, [x - 2 * s, y, x - 2 * s, y - 10 * s, x + 2 * s, y - 10 * s, x + 2 * s, y], PALETTE.wood, { line: 2 });
    blob(ctx, x, y - 16 * s, 9 * s, 9 * s, PALETTE.leaf, { line: 2.5, shade: PALETTE.leafShade });
    blob(ctx, x - 5 * s, y - 22 * s, 6 * s, 6 * s, PALETTE.leaf, { line: 2.5, shade: PALETTE.leafShade });
}

const NODE_ART = {
    tree: (ctx, x, y) => {
        tree(ctx, x - 8, y + 2, 0.85);
        tree(ctx, x + 7, y + 4, 1);
    },
    rock: (ctx, x, y) => {
        blob(ctx, x - 5, y - 3, 11, 9, PALETTE.rock, { line: 2.5, shade: PALETTE.rockShade });
        blob(ctx, x + 8, y, 8, 6, PALETTE.rock, { line: 2.5, shade: PALETTE.rockShade });
    },
    iron: (ctx, x, y) => {
        blob(ctx, x, y - 3, 13, 9, PALETTE.rockShade, { line: 2.5, shade: '#6b616b' });
        for (const [dx, dy] of [[-5, -5], [4, -2], [-1, 1]]) poly(ctx, [x + dx, y + dy - 3, x + dx + 3, y + dy, x + dx, y + dy + 3, x + dx - 3, y + dy], PALETTE.ironShine, { line: 1.5 });
    },
    spring: (ctx, x, y, t) => {
        blob(ctx, x, y, 14, 6, PALETTE.spring, { line: 2.5 });
        const k = (t * 1.5) % 1;
        ctx.strokeStyle = `rgba(255,255,255,${1 - k})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(x, y, 4 + 8 * k, 2 + 3 * k, 0, 0, Math.PI * 2);
        ctx.stroke();
    },
    vent: (ctx, x, y, t) => {
        blob(ctx, x, y, 12, 6, PALETTE.vent, { line: 2.5 });
        const flick = Math.sin(t * 9) * 1.5;
        blob(ctx, x, y - 6, 5 + flick * 0.3, 8 + flick, PALETTE.ventFire, { line: 2 });
        blob(ctx, x, y - 4, 2.5, 4, PALETTE.fireCore, { line: 0 });
    },
    crystal: (ctx, x, y) => {
        for (const [dx, h, w] of [[-7, 16, 5], [6, 12, 4], [0, 22, 6]]) {
            poly(ctx, [x + dx - w, y, x + dx - w, y - h + 4, x + dx, y - h, x + dx + w, y - h + 4, x + dx + w, y], PALETTE.crystal, { line: 2, shade: PALETTE.crystalShade });
        }
    },
};

/** A resource node's look. @param {string} node */
export function drawNode(ctx, node, x, y, time) {
    groundShadow(ctx, x, y + 2, 14, 0.2);
    NODE_ART[node]?.(ctx, x, y, time);
}

/** The portal the enemies come out of: a swirling arch. */
export function drawPortal(ctx, x, y, time) {
    poly(ctx, [x - 16, y + 2, x - 14, y - 30, x, y - 40, x + 14, y - 30, x + 16, y + 2], PALETTE.portalShade, { line: 3 });
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y - 16, 10, 15, 0, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.portal;
    ctx.fill();
    ctx.strokeStyle = '#c9a3ff';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(x, y - 16, 3 + i * 3, 5 + i * 4, time * 2 + i, 0, Math.PI * 1.3);
        ctx.stroke();
    }
    ctx.restore();
}

const GATE_HEIGHT = 40;
const GATE_BARS = Object.freeze([0.2, 0.4, 0.6, 0.8]);

/** A gate's post: a stone pillar standing at p. */
function gatePost(ctx, p) {
    box(ctx, p.x - 6, p.y - GATE_HEIGHT, 12, GATE_HEIGHT + 3, 3, PALETTE.rock, { line: 3, shade: PALETTE.rockShade });
}

/** The grille between the posts, its foot `drop` below the beam. */
function gateGrille(ctx, at, drop) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const [colour, width] of [[INK, 6], [PALETTE.ironVein, 3.5]]) {
        ctx.strokeStyle = colour;
        ctx.lineWidth = width;
        ctx.beginPath();
        for (const f of GATE_BARS) {
            const from = at(f, -GATE_HEIGHT);
            ctx.moveTo(from.x, from.y);
            ctx.lineTo(from.x, from.y + drop);
        }
        for (const k of [0.45, 0.9]) {
            const low = at(0.15, -GATE_HEIGHT + drop * k);
            const high = at(0.85, -GATE_HEIGHT + drop * k);
            ctx.moveTo(low.x, low.y);
            ctx.lineTo(high.x, high.y);
        }
        ctx.stroke();
    }
    ctx.restore();
}

/**
 * A gate across a path: two stone posts (`a`, `b`, where they stand on
 * screen), a beam over them and an iron grille that hangs down shut and is
 * drawn up open (`lift`, 0 shut to 1 open); a lamp on the beam, green open,
 * red shut.
 */
export function drawGate(ctx, a, b, lift) {
    const [far, near] = a.y <= b.y ? [a, b] : [b, a];
    const at = (f, dy) => ({ x: far.x + (near.x - far.x) * f, y: far.y + (near.y - far.y) * f + dy });
    const span = Math.hypot(near.x - far.x, near.y - far.y) || 1;
    groundShadow(ctx, (a.x + b.x) / 2, (a.y + b.y) / 2 + 2, span / 2 + 8, 0.2);
    gatePost(ctx, far);
    gateGrille(ctx, at, 6 + (1 - lift) * (GATE_HEIGHT - 8));
    gatePost(ctx, near);
    const out = 9 / span;
    const [e1, e2] = [at(-out, -GATE_HEIGHT - 2), at(1 + out, -GATE_HEIGHT - 2)];
    poly(ctx, [e1.x, e1.y - 4, e2.x, e2.y - 4, e2.x, e2.y + 4, e1.x, e1.y + 4], PALETTE.wood, { line: 3, shade: PALETTE.woodShade });
    const lamp = at(0.5, -GATE_HEIGHT - 12);
    blob(ctx, lamp.x, lamp.y, 6, 6, lift > 0.5 ? TEXT.good : TEXT.bad, { line: 2.5 });
}

/** The Heart: a crystal heart on a stone plinth, beating faster when hurt. */
export function drawHeart(ctx, x, y, time, fraction) {
    groundShadow(ctx, x, y + 3, 22, 0.3);
    poly(ctx, [x - 20, y, x - 16, y - 10, x + 16, y - 10, x + 20, y, x + 16, y + 6, x - 16, y + 6], PALETTE.rock, { line: 3, shade: PALETTE.rockShade });
    const beat = 1 + Math.max(0, Math.sin(time * (3 + (1 - fraction) * 6))) * 0.08;
    const r = 15 * beat;
    const cy = y - 30;
    ctx.save();
    const path = new Path2D();
    path.moveTo(x, cy + r);
    path.bezierCurveTo(x - r * 1.4, cy - r * 0.1, x - r * 0.7, cy - r * 1.2, x, cy - r * 0.4);
    path.bezierCurveTo(x + r * 0.7, cy - r * 1.2, x + r * 1.4, cy - r * 0.1, x, cy + r);
    ctx.fillStyle = PALETTE.heart;
    ctx.fill(path);
    ctx.lineWidth = inked(3);
    ctx.strokeStyle = INK;
    ctx.stroke(path);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.45, cy - r * 0.35, r * 0.25, r * 0.13, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

