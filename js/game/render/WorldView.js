import { ENEMIES } from '../config/enemies.js';
import { INK, PALETTE } from '../config/palette.js';
import { gridFor } from '../sim/grid.js';
import { claims, inTerritory, siteKind } from '../sim/world.js';
import { towerSpec } from '../sim/towerSpec.js';
import { inked, makeCanvas } from './ink.js';
import { drawMaterial } from './MaterialArt.js';
import { drawEnemy, drawExtractor, drawOutpost, drawTower } from './SpriteArt.js';
import { openWays } from '../sim/waves.js';
import { drawGate, drawGround, drawGroundCircle, drawHeart, drawNode, drawPortal, drawTileMark } from './TileArt.js';

/**
 * The valley on screen: the ground (a picture made again only when the
 * held land or the view's turn changes), then everything standing on it from the far end to
 * the near, then what flies, the beams and the effects.
 */
const ENEMY_SCALE = 40;
/** How far a gate's grille goes up or down a second (1: all the way). */
const GATE_SPEED = 1.5;
/** How far from the middle of its tile a gate's posts stand. */
const GATE_HALF = 0.45;
/**
 * The ground's picture is drawn as fine as the screen shows it (device pixels
 * a world unit), in steps of this much so a small change does not redraw it,
 * and no finer than `GROUND_MAX_SHARPNESS` (memory).
 */
const GROUND_SHARPNESS_STEP = 0.25;
const GROUND_MAX_SHARPNESS = 3;

/** How many device pixels a world unit takes under the context's transform, in steps. @param {CanvasRenderingContext2D} ctx */
function sharpnessOf(ctx) {
    const { a, b } = ctx.getTransform();
    const steps = Math.ceil(Math.hypot(a, b) / GROUND_SHARPNESS_STEP);
    return Math.min(GROUND_MAX_SHARPNESS, Math.max(1, steps * GROUND_SHARPNESS_STEP));
}

/** Which way the path runs through a gate: along x, or along y. @param {import('../sim/grid.js').Grid} grid */
function alongX(grid, gate) {
    return [-1, 1].some((dx) => grid.tiles[gate.y]?.[gate.x + dx]?.ground === 'path');
}

export class WorldView {
    #ground = null;
    #groundKey = '';
    /** each gate's grille, 0 down to 1 up, as drawn; and when it last moved */
    #lifts = new Map();
    #liftTime = null;

    /** @param {CanvasRenderingContext2D} ctx @param {import('../app/App.js').App} app */
    draw(ctx, app, effects, font, time) {
        const { state, iso } = app;
        const grid = gridFor(state.mapId);
        const { map } = app;
        ctx.drawImage(this.#groundFor(state, iso, grid, app.ui.angle, map, sharpnessOf(ctx)), map.x, map.y, map.w, map.h);
        ctx.save();
        iso.lens(ctx);
        this.#drawMarks(ctx, app);
        this.#drawSprites(ctx, app, grid, time);
        this.#drawBeams(ctx, app);
        this.#drawShots(ctx, app);
        effects.draw(ctx, iso, font);
        ctx.restore();
    }

    /**
     * The ground's picture, as big as the valley (wider on a long screen), the
     * field enlarged in it, `sharpness` device pixels a world unit.
     */
    #groundFor(state, iso, grid, angle, map, sharpness) {
        const key = `${angle}|${map.w}x${map.h}|${iso.cx},${iso.cy}|${iso.zoom}|${sharpness}|${JSON.stringify(claims(state))}`;
        if (this.#ground && key === this.#groundKey) return this.#ground;
        this.#groundKey = key;
        const [w, h] = [Math.ceil(map.w * sharpness), Math.ceil(map.h * sharpness)];
        if (this.#ground?.width !== w || this.#ground?.height !== h) this.#ground = makeCanvas(w, h);
        const g = this.#ground.getContext('2d');
        g.setTransform(sharpness, 0, 0, sharpness, -map.x * sharpness, -map.y * sharpness);
        g.clearRect(map.x, map.y, map.w, map.h);
        iso.lens(g);
        drawGround(g, iso, grid, (x, y) => inTerritory(state, x, y));
        return this.#ground;
    }

    #drawMarks(ctx, app) {
        const { ui, state, iso } = app;
        if (ui.selection?.kind === 'copy') {
            drawCopyMarks(ctx, app, ui.selection);
            return;
        }
        if (ui.hoverTile) {
            const buildable = siteKind(state, ui.hoverTile.x, ui.hoverTile.y) !== null;
            drawTileMark(ctx, iso, ui.hoverTile.x, ui.hoverTile.y, buildable ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.1)', buildable ? '#ffffff' : null);
        }
        const site = selectedTile(app);
        if (site) drawTileMark(ctx, iso, site.x, site.y, 'rgba(255, 207, 63, 0.35)', PALETTE.gold);
        const tower = selectedTower(app);
        if (tower) drawGroundCircle(ctx, iso, tower.x, tower.y, tower.spec.range, 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0.7)');
    }

    #drawSprites(ctx, app, grid, time) {
        const { state, iso } = app;
        const sprites = [];
        // `bias` breaks ties on one tile: the building over its node, the enemy over the path
        const add = (x, y, draw, bias = 0) => sprites.push({ x, y, depth: iso.depth(x, y) + bias, draw });
        for (let y = 0; y < grid.height; y++) {
            for (let x = 0; x < grid.width; x++) {
                const node = grid.tiles[y][x].node;
                if (node) add(x, y, (p) => drawNode(ctx, node, p.x, p.y, time));
            }
        }
        for (const portal of grid.portals) add(portal.x, portal.y, (p) => drawPortal(ctx, p.x, p.y, time));
        this.#addGates(add, ctx, app, grid, time);
        add(grid.heart.x, grid.heart.y, (p) => drawHeart(ctx, p.x, p.y, time, state.heart.hp / state.heart.maxHp));
        for (const b of state.buildings) add(b.x, b.y, (p) => drawBuilding(ctx, p, b, state, time), 0.01);
        const selected = app.ui.selection?.kind === 'enemy' ? app.ui.selection.id : null;
        for (const e of state.enemies) {
            add(e.x, e.y, (p) => drawEnemy(ctx, p.x, p.y, e, ENEMIES[e.type].size * ENEMY_SCALE, time, e.id === selected), 0.02);
        }
        sprites.sort((a, b) => a.depth - b.depth);
        for (const s of sprites) s.draw(iso.toScreen(s.x, s.y));
    }

    /** The gates, their grilles going up or down towards the ways open now. */
    #addGates(add, ctx, app, grid, time) {
        if (grid.gates.length === 0) return;
        const dt = this.#liftTime === null ? 1 : Math.min(0.1, Math.max(0, time - this.#liftTime));
        this.#liftTime = time;
        const open = openWays(app.state);
        for (const gate of grid.gates) {
            const key = `${grid.id}:${gate.x},${gate.y}`;
            const wanted = open.includes(gate.way) ? 1 : 0;
            const was = this.#lifts.get(key) ?? wanted;
            const lift = was + Math.sign(wanted - was) * Math.min(Math.abs(wanted - was), GATE_SPEED * dt);
            this.#lifts.set(key, lift);
            const [dx, dy] = alongX(grid, gate) ? [0, GATE_HALF] : [GATE_HALF, 0];
            add(gate.x, gate.y, () => drawGate(ctx, app.iso.toScreen(gate.x - dx, gate.y - dy), app.iso.toScreen(gate.x + dx, gate.y + dy), lift));
        }
    }

    #drawBeams(ctx, app) {
        const { state, iso } = app;
        for (const tower of state.buildings) {
            if (tower.kind !== 'tower' || tower.spec.shot !== 'beam' || tower.target === null) continue;
            const enemy = state.enemies.find((e) => e.id === tower.target);
            if (!enemy) continue;
            const a = iso.toScreen(tower.x, tower.y);
            const b = iso.toScreen(enemy.x, enemy.y);
            const colour = state.materials[tower.materials[2]].colour;
            const width = 3 + Math.min(4, tower.held * 1.5);
            ctx.save();
            ctx.lineCap = 'round';
            for (const [c, w] of [[INK, width + inked(4)], [colour, width], ['rgba(255,255,255,0.8)', width / 3]]) {
                ctx.strokeStyle = c;
                ctx.lineWidth = w;
                ctx.beginPath();
                ctx.moveTo(a.x, a.y - 44);
                ctx.lineTo(b.x, b.y - 14);
                ctx.stroke();
            }
            ctx.restore();
        }
    }

    #drawShots(ctx, app) {
        const { state, iso } = app;
        for (const shot of state.shots) {
            const p = iso.toScreen(shot.x, shot.y);
            const tower = state.buildings.find((b) => b.id === shot.from);
            const core = tower ? state.materials[tower.materials[2]] : null;
            if (shot.kind === 'shell') {
                const total = Math.hypot(shot.tx - tower?.x, shot.ty - tower?.y) || 1;
                const left = Math.hypot(shot.tx - shot.x, shot.ty - shot.y);
                const arc = Math.sin(Math.PI * Math.min(1, 1 - left / total)) * 40;
                if (core) drawMaterial(ctx, core, p.x, p.y - 20 - arc, 12);
            } else if (core) {
                drawMaterial(ctx, core, p.x, p.y - 24, shot.kind === 'pellet' ? 7 : 10);
            }
        }
    }
}

function drawBuilding(ctx, p, b, state, time) {
    if (b.kind === 'tower') drawTower(ctx, p.x, p.y, b, state.materials, time);
    else if (b.kind === 'extractor') drawExtractor(ctx, p.x, p.y, b, state.materials, time);
    else drawOutpost(ctx, p.x, p.y, b, time);
}

/** While a tower is held to copy: every free tile in gold, the one under the pointer brighter with the copy's reach. */
function drawCopyMarks(ctx, app, held) {
    const { state, iso, ui } = app;
    const grid = gridFor(state.mapId);
    for (let y = 0; y < grid.height; y++) {
        for (let x = 0; x < grid.width; x++) if (siteKind(state, x, y) === 'site') drawTileMark(ctx, iso, x, y, 'rgba(255, 196, 40, 0.34)', null);
    }
    const at = ui.hoverTile;
    if (!at || siteKind(state, at.x, at.y) !== 'site' || held.materials.some((id) => !state.materials[id])) return;
    drawTileMark(ctx, iso, at.x, at.y, 'rgba(255, 207, 63, 0.6)', PALETTE.gold);
    const spec = towerSpec(...held.materials.map((id) => state.materials[id].props));
    drawGroundCircle(ctx, iso, at.x, at.y, spec.range, 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0.7)');
}

function selectedTile(app) {
    const s = app.ui.selection;
    if (app.ui.panel === 'tower' && app.ui.towerSite) return app.ui.towerSite;
    return s?.kind === 'tile' ? s : null;
}

function selectedTower(app) {
    const s = app.ui.selection;
    if (s?.kind !== 'building') return null;
    const b = app.state.buildings.find((x) => x.id === s.id);
    return b?.kind === 'tower' ? b : null;
}

