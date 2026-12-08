import { LEGEND, MAPS } from '../config/map.js';

/**
 * The map's ground, read from its letters, and the enemies' ways: from each
 * portal, a route to the Heart, as tile centres, with the distance walked at
 * each (two routes may meet and share the rest). Derived from the map's id,
 * never saved. Pure.
 *
 * @typedef {{x: number, y: number}} Point
 * @typedef {{ground: string, node: string|null, wet: boolean}} Tile
 * @typedef {Object} Route one portal's way to the Heart
 * @property {Point} portal
 * @property {Point[]} path tile centres, portal to the tile before the Heart, then the Heart
 * @property {number[]} along distance walked at each point of the path
 * @property {number} length the whole way, tiles
 * @typedef {Object} Grid
 * @property {string} id
 * @property {number} width
 * @property {number} height
 * @property {Tile[][]} tiles [y][x]
 * @property {Point} heart
 * @property {Route[]} routes one for each portal, in reading order (left to right, top to bottom)
 */

const STEPS = Object.freeze([{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]);
const cache = new Map();

/** @param {string} mapId @returns {Grid} */
export function gridFor(mapId) {
    if (!cache.has(mapId)) cache.set(mapId, buildGrid(mapId));
    return cache.get(mapId);
}

function readTiles(rows) {
    let heart = null;
    const portals = [];
    const tiles = rows.map((row, y) => [...row].map((letter, x) => {
        const entry = LEGEND[letter];
        if (!entry) throw new Error(`unknown map letter "${letter}" at ${x},${y}`);
        if (entry.ground === 'heart') heart = { x, y };
        if (entry.portal) portals.push({ x, y });
        return { ground: entry.ground, node: entry.node ?? null, wet: Boolean(entry.wet) };
    }));
    if (!heart || portals.length === 0) throw new Error('a map needs a portal (P) and a Heart (H)');
    return { tiles, heart, portals };
}

/** The shortest walk on path tiles from the portal to the Heart (breadth first). */
function findPath(tiles, portal, heart) {
    const key = (p) => `${p.x},${p.y}`;
    const from = new Map([[key(portal), null]]);
    const queue = [portal];
    while (queue.length > 0) {
        const at = queue.shift();
        if (at.x === heart.x && at.y === heart.y) break;
        for (const step of STEPS) {
            const next = { x: at.x + step.x, y: at.y + step.y };
            const ground = tiles[next.y]?.[next.x]?.ground;
            if ((ground === 'path' || ground === 'heart') && !from.has(key(next))) {
                from.set(key(next), at);
                queue.push(next);
            }
        }
    }
    if (!from.has(key(heart))) throw new Error('the path does not reach the Heart');
    const path = [];
    for (let p = heart; p; p = from.get(key(p))) path.unshift(p);
    return path;
}

/** @returns {Route} */
function routeFrom(tiles, portal, heart) {
    const path = findPath(tiles, portal, heart);
    const along = [0];
    for (let i = 1; i < path.length; i++) along.push(along[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y));
    return { portal, path, along, length: along.at(-1) };
}

function buildGrid(mapId) {
    const map = MAPS[mapId];
    if (!map) throw new Error(`unknown map ${mapId}`);
    const { tiles, heart, portals } = readTiles(map.rows);
    const routes = portals.map((portal) => routeFrom(tiles, portal, heart));
    return { id: mapId, width: tiles[0].length, height: tiles.length, tiles, heart, routes };
}

/** An enemy's route (games saved before there were two have none: the first). @param {Grid} grid @param {{route?: number}} enemy */
export function routeOf(grid, enemy) {
    return grid.routes[enemy.route ?? 0] ?? grid.routes[0];
}

/** How far an enemy still has to walk to the Heart. @param {Grid} grid @param {{route?: number, s: number}} enemy */
export function leftToWalk(grid, enemy) {
    return routeOf(grid, enemy).length - enemy.s;
}

/** Every tile some route walks over, each once. @param {Grid} grid @returns {Point[]} */
export function pathTiles(grid) {
    const seen = new Map();
    for (const route of grid.routes) for (const p of route.path) seen.set(`${p.x},${p.y}`, p);
    return [...seen.values()];
}

/** The point `s` tiles along a route (clamped to its ends). @param {Route} route @returns {Point} */
export function pointAlong(route, s) {
    const { path, along } = route;
    if (s <= 0) return { ...path[0] };
    if (s >= route.length) return { ...path.at(-1) };
    let i = 1;
    while (along[i] < s) i++;
    const t = (s - along[i - 1]) / (along[i] - along[i - 1]);
    return { x: path[i - 1].x + (path[i].x - path[i - 1].x) * t, y: path[i - 1].y + (path[i].y - path[i - 1].y) * t };
}

/** @param {Grid} grid @returns {Tile|null} */
export function tileAt(grid, x, y) {
    return grid.tiles[y]?.[x] ?? null;
}
