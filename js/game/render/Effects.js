import { INK, PALETTE, DAMAGE_COLOURS, TEXT } from '../config/palette.js';
import { inked } from './ink.js';
import { TILE_H, TILE_W } from './iso.js';
import { drawMaterial } from './MaterialArt.js';
import { fieldWord } from '../text/i18n.js';

/**
 * What the world's events look like for a moment: lightning, sprays,
 * bursts, puffs, and the words of the reactions over the enemies
 * ("Shatter!", "Conduct!", in the player's language), so every rule at
 * work shows itself.
 * Positions are kept on the grid and projected when drawn.
 */

/** The colour of each reaction's word over the enemies. */
const WORD_COLOURS = Object.freeze({
    shatter: '#bdf0ff', conduct: '#ffd93b', freeze: '#a8e6ff', flare: '#ff9a3c', steam: '#ffffff',
    thaw: '#ffb0a0', doused: '#7fd0ff', quench: '#7fd0ff', stun: '#fff36b', crit: '#6fe3f2',
});
const WORD_GAP = 0.3;
const MAX_ITEMS = 220;

export class Effects {
    /** @type {object[]} */
    #items = [];
    #lastWord = new Map();
    #time = 0;

    /** @param {object} event @param {import('../sim/world.js').State} state */
    add(event, state) {
        const make = this.#makers[event.type];
        if (make && this.#items.length < MAX_ITEMS) make(event, state);
    }

    update(dt) {
        this.#time += dt;
        for (const item of this.#items) item.age += dt;
        this.#items = this.#items.filter((item) => item.age < item.life);
    }

    #push(item) {
        this.#items.push({ age: 0, ...item });
    }

    #makers = {
        reaction: (e) => {
            const colour = WORD_COLOURS[e.id];
            if (!colour || this.#time - (this.#lastWord.get(e.id) ?? -1) < WORD_GAP) return;
            this.#lastWord.set(e.id, this.#time);
            this.#push({ kind: 'word', x: e.x, y: e.y, life: 1, text: fieldWord(e.id), colour });
        },
        hurt: (e) => {
            if (e.amount >= 1) this.#push({ kind: 'spark', x: e.x, y: e.y, life: 0.18, colour: DAMAGE_COLOURS[e.kind] ?? '#ffffff' });
        },
        arc: (e) => this.#push({ kind: 'arc', points: e.points, life: e.small ? 0.12 : 0.2, seed: Math.random() }),
        spray: (e, state) => {
            const tower = state.buildings.find((b) => b.id === e.tower);
            if (tower) this.#push({ kind: 'spray', x: tower.x, y: tower.y, angle: e.angle, range: e.range, cone: e.cone, life: 0.25, colour: this.#coreColour(state, tower) });
        },
        nova: (e, state) => this.#push({ kind: 'ring', x: e.x, y: e.y, range: e.range, life: 0.35, colour: this.#towerColour(state, e.tower) }),
        roots: (e) => this.#push({ kind: 'roots', x: e.x, y: e.y, range: e.range, life: 0.4 }),
        burst: (e) => this.#push({ kind: 'ring', x: e.x, y: e.y, range: Math.max(0.5, e.radius), life: 0.3, colour: PALETTE.fireMid }),
        killed: (e) => this.#push({ kind: 'poof', x: e.x, y: e.y, life: 0.6, essence: e.essence }),
        gathered: (e, state) => this.#push({ kind: 'gathered', x: e.x, y: e.y, life: 0.9, material: state.materials[e.material] }),
        built: (e) => this.#push({ kind: 'dust', x: e.x, y: e.y, life: 0.45 }),
        dismantled: (e, state) => {
            this.#push({ kind: 'dust', x: e.x, y: e.y, life: 0.45 });
            const back = Object.entries(e.refund ?? {}).map(([id, n]) => ({ material: state.materials[id], n }));
            this.#push({ kind: 'refund', x: e.x, y: e.y, life: 1.4, back });
        },
        destroyed: (e) => this.#push({ kind: 'dust', x: e.x, y: e.y, life: 0.8 }),
        smash: (e) => {
            this.#push({ kind: 'dust', x: e.x, y: e.y, life: 0.3 });
            this.#push({ kind: 'slam', x: e.x, y: e.y, from: e.from, damage: e.damage, life: 0.9 });
        },
        leaked: () => this.#push({ kind: 'flash', x: 0, y: 0, life: 0.5 }),
    };

    #coreColour(state, tower) {
        return state.materials[tower.materials[2]]?.colour ?? '#ffffff';
    }

    #towerColour(state, id) {
        const tower = state.buildings.find((b) => b.id === id);
        return tower ? this.#coreColour(state, tower) : '#ffffff';
    }

    /** @param {CanvasRenderingContext2D} ctx @param {import('./iso.js').Iso} iso */
    draw(ctx, iso, font) {
        for (const item of this.#items) this.#draw[item.kind]?.(ctx, iso, item, font);
    }

    /** True while the Heart was just hit (the screen's edge flashes red). */
    get heartFlash() {
        const flash = this.#items.find((i) => i.kind === 'flash');
        return flash ? 1 - flash.age / flash.life : 0;
    }

    #draw = {
        word: (ctx, iso, item, font) => {
            const p = iso.toScreen(item.x, item.y);
            const k = item.age / item.life;
            ctx.save();
            ctx.globalAlpha = 1 - k * k;
            font.draw(ctx, item.text, p.x, p.y - 40 - k * 22, { size: 14, color: item.colour, align: 'center', outline: INK });
            ctx.restore();
        },
        spark: (ctx, iso, item) => {
            const p = iso.toScreen(item.x, item.y);
            const k = item.age / item.life;
            ctx.save();
            ctx.globalAlpha = 1 - k;
            ctx.fillStyle = item.colour;
            ctx.beginPath();
            ctx.arc(p.x, p.y - 12, 4 + k * 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        },
        arc: (ctx, iso, item) => drawLightning(ctx, item.points.map((q) => iso.toScreen(q.x, q.y)), item.seed, 1 - item.age / item.life),
        spray: (ctx, iso, item) => {
            const c = iso.toScreen(item.x, item.y);
            const k = item.age / item.life;
            ctx.save();
            ctx.globalAlpha = 0.55 * (1 - k);
            ctx.fillStyle = item.colour;
            ctx.beginPath();
            ctx.moveTo(c.x, c.y - 14);
            for (let i = 0; i <= 8; i++) {
                const a = item.angle - item.cone + (2 * item.cone * i) / 8;
                const q = iso.toScreen(item.x + Math.cos(a) * item.range * (0.5 + k * 0.5), item.y + Math.sin(a) * item.range * (0.5 + k * 0.5));
                ctx.lineTo(q.x, q.y - 8);
            }
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        },
        ring: (ctx, iso, item) => {
            const c = iso.toScreen(item.x, item.y);
            const k = item.age / item.life;
            const r = item.range * (0.3 + 0.7 * k);
            ctx.save();
            ctx.globalAlpha = 1 - k;
            ctx.strokeStyle = item.colour;
            ctx.lineWidth = 6 * (1 - k) + 1;
            ctx.beginPath();
            ctx.ellipse(c.x, c.y, (r * TILE_W) / Math.SQRT2, (r * TILE_H) / Math.SQRT2, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        },
        roots: (ctx, iso, item) => {
            const k = item.age / item.life;
            ctx.save();
            ctx.globalAlpha = 1 - k;
            for (let i = 0; i < 7; i++) {
                const a = (i / 7) * Math.PI * 2;
                const q = iso.toScreen(item.x + Math.cos(a) * item.range * 0.7, item.y + Math.sin(a) * item.range * 0.7);
                ctx.fillStyle = PALETTE.leafShade;
                ctx.strokeStyle = INK;
                ctx.lineWidth = inked(2);
                ctx.beginPath();
                ctx.moveTo(q.x - 4, q.y);
                ctx.lineTo(q.x, q.y - 14 * Math.sin(k * Math.PI));
                ctx.lineTo(q.x + 4, q.y);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
            }
            ctx.restore();
        },
        poof: (ctx, iso, item, font) => {
            const p = iso.toScreen(item.x, item.y);
            const k = item.age / item.life;
            ctx.save();
            ctx.globalAlpha = 1 - k;
            ctx.fillStyle = '#ffffff';
            for (let i = 0; i < 5; i++) {
                const a = (i / 5) * Math.PI * 2;
                ctx.beginPath();
                ctx.arc(p.x + Math.cos(a) * 14 * k, p.y - 10 + Math.sin(a) * 7 * k, 5 * (1 - k) + 1, 0, Math.PI * 2);
                ctx.fill();
            }
            if (item.essence) font.draw(ctx, `+${item.essence}`, p.x, p.y - 30 - k * 16, { size: 11, color: PALETTE.arcane, align: 'center', outline: INK });
            ctx.restore();
        },
        gathered: (ctx, iso, item) => {
            const p = iso.toScreen(item.x, item.y);
            const k = item.age / item.life;
            ctx.save();
            ctx.globalAlpha = 1 - k;
            drawMaterial(ctx, item.material, p.x, p.y - 50 - k * 18, 14);
            ctx.restore();
        },
        refund: (ctx, iso, item, font) => drawRefund(ctx, iso, item, font),
        slam: (ctx, iso, item, font) => drawSlam(ctx, iso, item, font),
        dust: (ctx, iso, item) => {
            const p = iso.toScreen(item.x, item.y);
            const k = item.age / item.life;
            ctx.save();
            ctx.globalAlpha = 0.7 * (1 - k);
            ctx.fillStyle = '#d9c9b0';
            for (const s of [-1, 1]) {
                ctx.beginPath();
                ctx.arc(p.x + s * (8 + 14 * k), p.y - 2 - 6 * k, 7 * (1 - k) + 2, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        },
    };
}

const SLAM_RED = '#ff4a3d';
const SLAM_SWING = 0.35;

/**
 * An enemy hitting a building: a swipe from the enemy to it (while the blow
 * lands), a burst on the building, and the damage rising from it.
 */
/** Spacing of the materials a building gives back, rising from its tile. */
const REFUND_STEP = 40;

/** What a building taken down gives back: each material with its count, rising and fading. */
function drawRefund(ctx, iso, item, font) {
    const p = iso.toScreen(item.x, item.y);
    const k = item.age / item.life;
    const left = p.x - ((item.back.length - 1) * REFUND_STEP) / 2;
    const y = p.y - 44 - k * 26;
    ctx.save();
    ctx.globalAlpha = Math.min(1, 2.5 * (1 - k));
    item.back.forEach(({ material, n }, i) => {
        const x = left + i * REFUND_STEP;
        drawMaterial(ctx, material, x, y, 14);
        font.draw(ctx, `+${n}`, x, y + 14, { size: 12, color: TEXT.good, align: 'center', outline: INK });
    });
    ctx.restore();
}

function drawSlam(ctx, iso, item, font) {
    const to = iso.toScreen(item.x, item.y);
    const k = item.age / item.life;
    ctx.save();
    drawTileMark(ctx, iso, item.x, item.y, 1 - k);
    if (item.from && item.age < SLAM_SWING) {
        const from = iso.toScreen(item.from.x, item.from.y);
        ctx.globalAlpha = 1 - item.age / SLAM_SWING;
        ctx.lineCap = 'round';
        for (const [colour, width] of [[INK, 5 + inked(4)], [SLAM_RED, 5]]) {
            ctx.strokeStyle = colour;
            ctx.lineWidth = width;
            ctx.beginPath();
            ctx.moveTo(from.x, from.y - 22);
            ctx.quadraticCurveTo((from.x + to.x) / 2, Math.min(from.y, to.y) - 52, to.x, to.y - 26);
            ctx.stroke();
        }
    }
    ctx.globalAlpha = Math.max(0, 1 - k * 1.6);
    ctx.fillStyle = SLAM_RED;
    ctx.strokeStyle = INK;
    ctx.lineWidth = inked(2);
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
        const r = (i % 2 ? 7 : 16) * (0.7 + k);
        const a = (i / 16) * Math.PI * 2;
        ctx.lineTo(to.x + Math.cos(a) * r, to.y - 26 + Math.sin(a) * r * 0.7);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = 1 - k * k;
    if (item.damage) font.draw(ctx, `-${item.damage}`, to.x + 30, to.y - 50 - k * 20, { size: 16, color: SLAM_RED, align: 'center', outline: INK });
    ctx.restore();
}

/** The struck building's tile, ringed in red. */
function drawTileMark(ctx, iso, x, y, alpha) {
    const corners = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([dx, dy]) => iso.toScreen(x + dx, y + dy));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(255, 74, 61, 0.35)';
    ctx.strokeStyle = SLAM_RED;
    ctx.lineWidth = 3;
    ctx.beginPath();
    corners.forEach((c, i) => (i === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
}

/** A jagged bolt through points, the same jags for the whole of its life. */
export function drawLightning(ctx, points, seed, alpha) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.lineJoin = 'round';
    for (const [colour, width] of [[INK, 3 + inked(3)], [PALETTE.spark, 3]]) {
        ctx.strokeStyle = colour;
        ctx.lineWidth = width;
        ctx.beginPath();
        let s = seed;
        points.forEach((p, i) => {
            const y = p.y - 14;
            if (i === 0) {
                ctx.moveTo(p.x, y - 10);
                return;
            }
            const prev = points[i - 1];
            for (let j = 1; j <= 3; j++) {
                s = (s * 9301 + 49297) % 233280;
                const t = j / 3;
                const jag = j < 3 ? ((s / 233280) - 0.5) * 12 : 0;
                ctx.lineTo(prev.x + (p.x - prev.x) * t + jag, prev.y - 14 + (y - prev.y + 14) * t + jag);
            }
        });
        ctx.stroke();
    }
    ctx.restore();
}
