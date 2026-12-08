import { INK, PALETTE } from '../config/palette.js';
import { mixColour } from './colour.js';
import { blob, box, eye, groundShadow, inked, poly } from './ink.js';
import { drawMaterial } from './MaterialArt.js';

/**
 * Towers, buildings and enemies. A tower shows what it is made of: its
 * body in the structure's colour, the mechanism's shape in the mechanism's
 * colour, and the core's gem on top. Enemies wear their troubles: drops
 * when wet, flames when burning, a block of ice when frozen.
 */

const shade = (c) => mixColour(c, INK, 0.3);
/** Towers are drawn larger than the rest, so their three parts read at a glance. */
const TOWER_SCALE = 1.35;

/** A block standing on a tile: two faces and a top. */
function block(ctx, x, y, w, h, colour) {
    const d = w / 2;
    poly(ctx, [x - w, y - d / 2, x, y, x, y - h, x - w, y - h - d / 2], shade(colour), { line: 2.5 });
    poly(ctx, [x, y, x + w, y - d / 2, x + w, y - h - d / 2, x, y - h], mixColour(colour, INK, 0.15), { line: 2.5 });
    poly(ctx, [x - w, y - h - d / 2, x, y - h - d, x + w, y - h - d / 2, x, y - h], colour, { line: 2.5 });
}

const MECHANISM_ART = {
    bolt: (ctx, x, y, c) => {
        box(ctx, x - 3, y - 14, 6, 14, 2, c, { line: 2 });
        ctx.save();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2 + inked(2);
        ctx.beginPath();
        ctx.arc(x, y - 4, 13, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
        ctx.strokeStyle = c;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
    },
    mortar: (ctx, x, y, c) => {
        poly(ctx, [x - 9, y, x - 6, y - 16, x + 8, y - 18, x + 10, y], c, { line: 2.5, shade: shade(c) });
        blob(ctx, x + 1, y - 17, 7, 3, INK, { line: 0 });
    },
    spray: (ctx, x, y, c) => {
        blob(ctx, x, y - 6, 8, 7, c, { line: 2.5, shade: shade(c) });
        poly(ctx, [x + 4, y - 10, x + 16, y - 15, x + 16, y - 5, x + 4, y - 4], c, { line: 2.5 });
    },
    repeater: (ctx, x, y, c) => {
        for (const dy of [-14, -9, -4]) box(ctx, x - 4, y + dy - 2, 18, 5, 2, c, { line: 2 });
        blob(ctx, x - 4, y - 8, 7, 8, shade(c), { line: 2.5 });
    },
    beam: (ctx, x, y, c) => {
        box(ctx, x - 2, y - 12, 4, 12, 2, shade(c), { line: 2 });
        blob(ctx, x, y - 18, 9, 9, c, { line: 3 });
        blob(ctx, x, y - 18, 4.5, 4.5, 'rgba(255,255,255,0.7)', { line: 0 });
    },
    arc: (ctx, x, y, c) => {
        for (let i = 0; i < 3; i++) blob(ctx, x, y - 3 - i * 6, 8 - i, 3, c, { line: 2 });
        blob(ctx, x, y - 22, 5, 5, PALETTE.spark, { line: 2 });
    },
    roots: (ctx, x, y, c) => {
        poly(ctx, [x - 8, y, x - 4, y - 14, x + 4, y - 14, x + 8, y], c, { line: 2.5, shade: shade(c) });
        for (const dx of [-10, 10]) blob(ctx, x + dx, y - 2, 4, 2.5, PALETTE.leaf, { line: 1.5 });
        blob(ctx, x, y - 16, 6, 4, PALETTE.leaf, { line: 2 });
    },
    nova: (ctx, x, y, c, time) => {
        const bob = Math.sin(time * 3) * 2;
        blob(ctx, x, y - 14 + bob, 8, 8, c, { line: 2.5, shade: shade(c) });
        ctx.save();
        ctx.strokeStyle = INK;
        ctx.lineWidth = inked(3);
        ctx.beginPath();
        ctx.ellipse(x, y - 14 + bob, 13, 4, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    },
};

/**
 * @param {{spec: object, materials: string[], burning: number, hp: number, maxHp: number}} tower
 * @param {Record<string, {colour: string, props: object}>} materials
 */
export function drawTower(ctx, x, y, tower, materials, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(TOWER_SCALE, TOWER_SCALE);
    drawTowerAt(ctx, 0, 0, tower, materials, time);
    ctx.restore();
}

function drawTowerAt(ctx, x, y, tower, materials, time) {
    const [structure, mechanism, core] = tower.materials.map((id) => materials[id]);
    const height = 12 + Math.min(16, tower.maxHp / 18);
    groundShadow(ctx, x, y + 2, 20, 0.3);
    block(ctx, x, y + 4, 17, height, structure.colour);
    const top = y + 4 - height - 8;
    MECHANISM_ART[tower.spec.kind](ctx, x, top + 4, mechanism.colour, time);
    drawMaterial(ctx, core, x - 13, top + 6, 15);
    if (tower.spec.linkable) blob(ctx, x + 13, top + 10, 2.5, 2.5, PALETTE.spark, { line: 1.5 });
    if (tower.burning > 0) drawFlames(ctx, x, y - height / 2, time, 1.2);
    if (tower.hp < tower.maxHp) drawHealth(ctx, x, top - 24, tower.hp / tower.maxHp, PALETTE.hp);
}

/** An extractor: a little rig on its node, a bobbing piston. */
export function drawExtractor(ctx, x, y, building, materials, time) {
    const bob = Math.abs(Math.sin(time * 4 + building.id)) * 4;
    poly(ctx, [x - 14, y + 4, x - 10, y - 18, x + 10, y - 18, x + 14, y + 4], PALETTE.wood, { line: 2.5, shade: PALETTE.woodShade });
    box(ctx, x - 3, y - 26 + bob, 6, 16, 2, '#8d99a8', { line: 2 });
    drawMaterial(ctx, materials[building.material], x, y - 34, 14);
    if (building.burning > 0) drawFlames(ctx, x, y - 8, time, 1);
    if (building.hp < building.maxHp) drawHealth(ctx, x, y - 48, building.hp / building.maxHp, PALETTE.hp);
}

/** An outpost: a banner on a pole and a low wall. */
export function drawOutpost(ctx, x, y, building, time) {
    groundShadow(ctx, x, y + 2, 18, 0.3);
    block(ctx, x, y + 4, 14, 8, PALETTE.rock);
    box(ctx, x - 2, y - 40, 4, 36, 2, PALETTE.wood, { line: 2 });
    const wave = Math.sin(time * 3) * 3;
    poly(ctx, [x + 2, y - 40, x + 22, y - 36 + wave, x + 2, y - 28], PALETTE.gold, { line: 2.5 });
    if (building.hp < building.maxHp) drawHealth(ctx, x, y - 52, building.hp / building.maxHp, PALETTE.hp);
}

/** A small health bar. */
export function drawHealth(ctx, x, y, fraction, colour) {
    const w = 28;
    ctx.save();
    ctx.fillStyle = INK;
    ctx.fillRect(x - w / 2 - 1.5, y - 1.5, w + 3, 7);
    ctx.fillStyle = PALETTE.hpLost;
    ctx.fillRect(x - w / 2, y, w, 4);
    ctx.fillStyle = colour;
    ctx.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, fraction)), 4);
    ctx.restore();
}

export function drawFlames(ctx, x, y, time, scale = 1) {
    for (let i = 0; i < 3; i++) {
        const dx = (i - 1) * 7 * scale;
        const h = (8 + Math.sin(time * 12 + i * 2) * 3) * scale;
        blob(ctx, x + dx, y - h / 2, 4 * scale, h, PALETTE.fire, { line: 2 });
        blob(ctx, x + dx, y - h / 3, 2 * scale, h / 2, PALETTE.fireCore, { line: 0 });
    }
}

const ENEMY_ART = {
    slime: (ctx, x, y, r, t) => {
        const squish = Math.sin(t * 6) * 0.08;
        blob(ctx, x, y - r * (0.9 - squish), r * (1.15 + squish), r * (0.9 - squish), '#7bd86a', { line: 2.5, shade: '#58b24c' });
        eye(ctx, x - r * 0.35, y - r, r * 0.25, 0.4);
        eye(ctx, x + r * 0.35, y - r, r * 0.25, 0.4);
    },
    ember: (ctx, x, y, r, t) => {
        const flick = Math.sin(t * 14) * 0.1;
        blob(ctx, x, y - r * 1.1, r * 0.9, r * (1.2 + flick), PALETTE.fire, { line: 2.5 });
        blob(ctx, x, y - r * 0.8, r * 0.5, r * 0.6, PALETTE.fireCore, { line: 0 });
        eye(ctx, x - r * 0.3, y - r * 1.2, r * 0.22, 0.5);
        eye(ctx, x + r * 0.3, y - r * 1.2, r * 0.22, 0.5);
    },
    beetle: (ctx, x, y, r, t) => {
        ctx.save();
        ctx.strokeStyle = INK;
        ctx.lineWidth = inked(3);
        for (const s of [-1, 1]) {
            for (const k of [-0.5, 0, 0.5]) {
                ctx.beginPath();
                ctx.moveTo(x + s * r * 0.5, y - r * 0.5 + k * r * 0.6);
                ctx.lineTo(x + s * r * 1.3, y - r * 0.2 + k * r * 0.6 + Math.sin(t * 16 + k * 4) * 2);
                ctx.stroke();
            }
        }
        ctx.restore();
        blob(ctx, x, y - r * 0.7, r * 1.05, r * 0.75, '#8d99a8', { line: 2.5, shade: '#5d6b7a' });
        ctx.strokeStyle = INK;
        ctx.lineWidth = inked(2);
        ctx.beginPath();
        ctx.moveTo(x, y - r * 1.4);
        ctx.lineTo(x, y - r * 0.05);
        ctx.stroke();
        eye(ctx, x - r * 0.3, y - r * 1.25, r * 0.18, 0.5, '#d63a3a');
        eye(ctx, x + r * 0.3, y - r * 1.25, r * 0.18, 0.5, '#d63a3a');
    },
    wisp: (ctx, x, y, r, t) => {
        const float = Math.sin(t * 3) * r * 0.3;
        ctx.save();
        ctx.globalAlpha = 0.85;
        blob(ctx, x, y - r * 2 + float, r * 0.85, r * 1.1, '#d8f3ff', { line: 2.5, shade: '#a8d8ee' });
        poly(ctx, [x - r * 0.7, y - r * 1.8 + float, x, y - r * 0.5 + float, x + r * 0.7, y - r * 1.8 + float], '#d8f3ff', { line: 2.5 });
        ctx.restore();
        eye(ctx, x - r * 0.3, y - r * 2.1 + float, r * 0.22, 0.4);
        eye(ctx, x + r * 0.3, y - r * 2.1 + float, r * 0.22, 0.4);
    },
    golem: (ctx, x, y, r, t) => golem(ctx, x, y, r, t, PALETTE.rock, PALETTE.rockShade),
    colossus: (ctx, x, y, r, t) => {
        golem(ctx, x, y, r, t, '#8a6fb0', '#5e4685');
        poly(ctx, [x - r * 0.5, y - r * 2.15, x - r * 0.5, y - r * 2.55, x - r * 0.25, y - r * 2.35, x, y - r * 2.6, x + r * 0.25, y - r * 2.35, x + r * 0.5, y - r * 2.55, x + r * 0.5, y - r * 2.15], PALETTE.gold, { line: 2 });
    },
};

function golem(ctx, x, y, r, t, fill, dark) {
    const sway = Math.sin(t * 2.5) * r * 0.08;
    for (const s of [-1, 1]) blob(ctx, x + s * r * 0.95, y - r * 0.9 + sway * s, r * 0.35, r * 0.6, fill, { line: 2.5, shade: dark });
    poly(ctx, [x - r * 0.8, y, x - r * 0.9, y - r * 1.6, x - r * 0.4, y - r * 2.1, x + r * 0.4, y - r * 2.1, x + r * 0.9, y - r * 1.6, x + r * 0.8, y], fill, { line: 3, shade: dark });
    eye(ctx, x - r * 0.3, y - r * 1.55, r * 0.17, 0.4, '#ff7a2f');
    eye(ctx, x + r * 0.3, y - r * 1.55, r * 0.17, 0.4, '#ff7a2f');
}

function drawStatus(ctx, x, y, r, status, time) {
    if (status.frozen > 0) {
        ctx.save();
        ctx.globalAlpha = 0.65;
        box(ctx, x - r * 1.3, y - r * 2.4, r * 2.6, r * 2.5, 4, PALETTE.frost, { line: 2.5 });
        ctx.restore();
    }
    if (status.burnTime > 0) drawFlames(ctx, x, y - r * 1.2, time, 0.6);
    if (status.wet > 0) for (const dx of [-0.7, 0.8]) blob(ctx, x + dx * r, y - r * (1.8 + ((time * 2 + dx) % 1) * -0.6), 2.5, 3.5, PALETTE.drop, { line: 1.5 });
    if (status.oiled > 0) blob(ctx, x - r * 0.6, y - r * 0.4, 3.5, 2.5, PALETTE.oil, { line: 1.5 });
    if (status.poisonTime > 0) blob(ctx, x + r * 0.8, y - r * (1.5 + ((time * 1.5) % 1)), 2.5, 2.5, PALETTE.poison, { line: 1.5 });
    if (status.slow > 0 && (status.frozen ?? 0) <= 0) blob(ctx, x, y - r * 2.4, 3, 3, PALETTE.frost, { line: 1.5 });
    if (status.stunned > 0) {
        for (let i = 0; i < 3; i++) {
            const a = time * 6 + (i * Math.PI * 2) / 3;
            blob(ctx, x + Math.cos(a) * r, y - r * 2.6 + Math.sin(a) * r * 0.3, 2.5, 2.5, PALETTE.spark, { line: 1.5 });
        }
    }
}

/**
 * @param {{type: string, id: number, hp: number, maxHp: number, status: object}} enemy
 * @param {number} r its size on screen
 */
export function drawEnemy(ctx, x, y, enemy, r, time, selected) {
    groundShadow(ctx, x, y, r * 1.1, 0.3);
    if (selected) {
        ctx.save();
        ctx.strokeStyle = PALETTE.gold;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(x, y, r * 1.5, r * 0.6, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }
    ENEMY_ART[enemy.type](ctx, x, y, r, time + enemy.id * 0.37);
    drawStatus(ctx, x, y, r, enemy.status, time);
    if (enemy.hp < enemy.maxHp) drawHealth(ctx, x, y - r * 2.8 - 8, enemy.hp / enemy.maxHp, PALETTE.enemy);
}

/** An enemy alone, for panels and cards. */
export function drawEnemyIcon(ctx, type, x, y, r, time = 0) {
    ENEMY_ART[type](ctx, x, y, r, time);
}
