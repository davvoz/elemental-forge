import { BASE_MATERIALS } from '../../js/game/config/materials.js';
import { ENEMIES } from '../../js/game/config/enemies.js';
import { COSTS, TERRITORY, TICK_RATE } from '../../js/game/config/tuning.js';
import { combine } from '../../js/game/sim/alchemy.js';
import { buildExtractor, buildOutpost, buildTower, forge, specOf, towerCost } from '../../js/game/sim/commands.js';
import { gridFor, pathTiles, routeOf } from '../../js/game/sim/grid.js';
import { effectiveDps } from '../../js/game/sim/matchup.js';
import { step } from '../../js/game/sim/simulation.js';
import { canAfford, costOf } from '../../js/game/sim/stock.js';
import { towerSpec } from '../../js/game/sim/towerSpec.js';
import { worldOf } from '../../js/game/config/worlds.js';
import { wavePlan } from '../../js/game/sim/waves.js';
import { createWorld, inTerritory, siteKind } from '../../js/game/sim/world.js';

/**
 * Players for the balance checks, using only the commands a player has.
 * Both choose each tower to cover what the coming waves resist: `plain`
 * from the base materials only, `smith` also from whatever one mix at the
 * forge would make. The gap between them is what the forge is worth.
 */

const NODE_ORDER = ['rock', 'tree', 'iron', 'vent', 'spring', 'crystal'];
const BASE_IDS = BASE_MATERIALS.map((m) => m.id);
const ENEMY_TYPES = Object.keys(ENEMIES);

function tiles(state, wanted) {
    const grid = gridFor(state.mapId);
    const out = [];
    for (let y = 0; y < grid.height; y++) {
        for (let x = 0; x < grid.width; x++) if (siteKind(state, x, y) === wanted) out.push({ x, y, node: grid.tiles[y][x].node });
    }
    return out;
}

/** How much of the path a tower here would reach. */
function coverage(state, site, range = 3) {
    return pathTiles(gridFor(state.mapId)).filter((p) => Math.hypot(p.x - site.x, p.y - site.y) <= range).length;
}

function buildExtractors(state, events) {
    const nodes = tiles(state, 'extractor').sort((a, b) => NODE_ORDER.indexOf(a.node) - NODE_ORDER.indexOf(b.node));
    for (const n of nodes) {
        if (!canAfford(state.stock, COSTS.extractor)) return;
        buildExtractor(state, n.x, n.y, events);
    }
}

function nodesOf(state, node) {
    const grid = gridFor(state.mapId);
    const out = [];
    for (let y = 0; y < grid.height; y++) for (let x = 0; x < grid.width; x++) if (grid.tiles[y][x].node === node) out.push({ x, y });
    return out;
}

/**
 * Reaches out for a material not gathered yet: an outpost on the free site
 * nearest one of its nodes outside the land, if one is near enough to claim it.
 */
function buildOutposts(state, events) {
    if (!state.unlocked.outpost || !canAfford(state.stock, COSTS.outpost)) return;
    const gathered = new Set(state.buildings.filter((b) => b.kind === 'extractor').map((b) => b.material));
    const wanted = NODE_ORDER.filter((node) => !gathered.has(BASE_MATERIALS.find((m) => m.node === node).id));
    const sites = tiles(state, 'site');
    for (const node of wanted) {
        const far = nodesOf(state, node).filter((n) => !inTerritory(state, n.x, n.y));
        const options = sites.flatMap((s) => far.map((n) => ({ s, d: Math.hypot(n.x - s.x, n.y - s.y) }))).filter((o) => o.d <= TERRITORY.outpost);
        const best = options.sort((a, b) => a.d - b.d)[0];
        if (best) return void buildOutpost(state, best.s.x, best.s.y, events);
    }
}

/** How much of the coming enemies' health each type is (the next two waves). */
function threat(state) {
    const weights = Object.fromEntries(ENEMY_TYPES.map((t) => [t, 0]));
    for (const n of [state.wave.number + 1, state.wave.number + 2]) {
        for (const g of wavePlan(worldOf(state.worldId), n)) weights[g.enemy] += ENEMIES[g.enemy].hp * g.count;
    }
    const total = Object.values(weights).reduce((a, b) => a + b, 0);
    for (const t of ENEMY_TYPES) weights[t] /= total;
    return weights;
}

/** The defence's damage a second against each type, as it stands. */
function teamDps(state) {
    const team = Object.fromEntries(ENEMY_TYPES.map((t) => [t, 0]));
    for (const b of state.buildings) if (b.kind === 'tower') for (const t of ENEMY_TYPES) team[t] += effectiveDps(b.spec, t);
    return team;
}

/**
 * The materials the bot may choose from: what is in stock, and (for the
 * smith) what one mix of what is in stock would make, with its recipe.
 */
function candidates(state, style) {
    const list = Object.keys(state.stock).filter((id) => state.stock[id] > 0 && state.materials[id]);
    const out = list.filter((id) => style === 'smith' || BASE_IDS.includes(id)).map((id) => ({ id, props: state.materials[id].props, recipe: null }));
    if (style !== 'smith') return out;
    const seen = new Set(out.map((c) => c.id));
    const pairs = list.flatMap((a, i) => list.slice(i).map((b) => [a, b]));
    for (const recipe of pairs.filter((r) => canAfford(state.stock, costOf(r)))) {
        const { material } = combine(recipe.map((id) => state.materials[id].props));
        if (seen.has(material.id)) continue;
        seen.add(material.id);
        out.push({ id: material.id, props: material.props, recipe });
    }
    return out;
}

function score(spec, weights, team) {
    let total = 0;
    for (const t of ENEMY_TYPES) total += weights[t] * Math.log1p(team[t] + effectiveDps(spec, t));
    return total + spec.hp * 0.0005;
}

/** The best tower to add: structure among the sturdiest few, any mechanism, any core. */
function bestDesign(state, style) {
    const pool = candidates(state, style);
    const weights = threat(state);
    const team = teamDps(state);
    const sturdy = [...pool].sort((a, b) => towerSpec(b.props, {}, {}).hp - towerSpec(a.props, {}, {}).hp).slice(0, 3);
    let best = null;
    const triples = sturdy.flatMap((s) => pool.flatMap((m) => pool.map((c) => [s, m, c])));
    for (const parts of triples) {
        const value = score(towerSpec(parts[0].props, parts[1].props, parts[2].props), weights, team);
        if (!best || value > best.value) best = { value, parts };
    }
    return best?.parts ?? null;
}

/** All a design takes from the stores: the tower, and the ingredients of what must be forged for it. */
function planCost(state, parts) {
    const cost = towerCost(state, parts.map((p) => p.id));
    for (const part of parts) {
        if (!part.recipe || state.stock[part.id] > 0) continue;
        cost[part.id] -= 1;
        for (const id of part.recipe) cost[id] = (cost[id] ?? 0) + 1;
    }
    return cost;
}

/** Forges what the design needs; the ids, or null when it cannot all be had now. */
function realise(state, parts, events) {
    if (!canAfford(state.stock, planCost(state, parts))) return null;
    const ids = [];
    for (const part of parts) {
        if (part.recipe && (state.stock[part.id] ?? 0) <= 0) {
            if (!forge(state, part.recipe, events).ok) return null;
        }
        ids.push(part.id);
    }
    return canAfford(state.stock, towerCost(state, ids)) ? ids : null;
}

function buildTowers(state, style, events) {
    const reserve = tiles(state, 'extractor').length > 0;
    if (reserve && !canAfford(state.stock, { wood: COSTS.extractor.wood + 1, stone: COSTS.extractor.stone + 3 })) return;
    const site = tiles(state, 'site').map((s) => ({ ...s, value: coverage(state, s) })).sort((a, b) => b.value - a.value)[0];
    if (!site || site.value === 0) return;
    if (!canAfford(state.stock, towerCost(state, []))) return;
    const parts = bestDesign(state, style);
    const ids = parts && realise(state, parts, events);
    if (ids) buildTower(state, site.x, site.y, ids, events);
}

/** One decision of the bot. */
export function think(state, style, events = []) {
    buildExtractors(state, events);
    buildOutposts(state, events);
    buildTowers(state, style, events);
}

/**
 * Plays a whole game: the bot thinks once a second of game time.
 * @returns {{wave: number, won: boolean, lost: boolean, heart: number, towers: number, kinds: string[], kills: number, reach: number[]}}
 *   `reach`: how far along the path each wave's enemies got, in percent (100: one got to the Heart)
 */
export function playGame(style, { seed = 1, worldId = 'valley', maxWave = 15, maxSeconds = 2400 } = {}) {
    const state = createWorld({ seed, worldId });
    const reach = [];
    const grid = gridFor(state.mapId);
    for (let t = 0; t < maxSeconds * TICK_RATE; t++) {
        if (t % TICK_RATE === 0) think(state, style);
        for (const e of step(state)) if (e.type === 'leaked') reach[state.wave.number] = 1;
        for (const e of state.enemies) reach[e.wave] = Math.max(reach[e.wave] ?? 0, e.s / routeOf(grid, e).length);
        if (state.outcome || state.won || state.wave.number > maxWave + 5) break;
    }
    const towers = state.buildings.filter((b) => b.kind === 'tower');
    return {
        wave: state.wave.number,
        won: state.won,
        lost: state.outcome === 'lost',
        heart: state.heart.hp,
        towers: towers.length,
        kinds: [...new Set(towers.map((b) => specOf(state, b.materials).kind))],
        kills: state.stats.kills,
        reach: reach.slice(1).map((r) => Math.round((r ?? 0) * 100)),
    };
}
