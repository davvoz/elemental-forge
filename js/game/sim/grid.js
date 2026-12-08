import { LEGEND, MAPS } from '../config/map.js';

/**
 * The map's ground, read from its letters, and the enemies' way: the path
 * from the portal to the Heart, as tile centres, with the distance walked at
 * each. Derived from the map's id, never saved. Pure.
 *
 * @typedef {{x: number, y: number}} Point
 * @typedef {{ground: string, node: string|null}} Tile
 * @typedef {Object} Grid
 * @property {string} id
 * @property {number} width
 * @property {number} height
 * @property {Tile[][]} tiles [y][x]
 * @property {Point} heart
 * @property {Point} portal
 * @property {Point[]} path tile centres, portal to the tile before the Heart, then the Heart
 * @property {number[]} along distance walked at each point of the path
 * @property {number} length the whole path, tiles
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
    let portal = null;
    const tiles = rows.map((row, y) => [...row].map((letter, x) => {
        const entry = LEGEND[letter];
        if (!entry) throw new Error(`unknown map letter "${letter}" at ${x},${y}`);
        if (entry.ground === 'heart') heart = { x, y };
        if (entry.portal) portal = { x, y };
        return { ground: entry.ground, node: entry.node ?? null };
    }));
    if (!heart || !portal) throw new Error('a map needs a portal (P) and a Heart (H)');
    return { tiles, heart, portal };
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

function buildGrid(mapId) {
    const map = MAPS[mapId];
    if (!map) throw new Error(`unknown map ${mapId}`);
    const { tiles, heart, portal } = readTiles(map.rows);
    const path = findPath(tiles, portal, heart);
    const along = [0];
    for (let i = 1; i < path.length; i++) along.push(along[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y));
    return { id: mapId, width: tiles[0].length, height: tiles.length, tiles, heart, portal, path, along, length: along.at(-1) };
}

/** The point `s` tiles along the path (clamped to its ends). @param {Grid} grid @returns {Point} */
export function pointAlong(grid, s) {
    const { path, along } = grid;
    if (s <= 0) return { ...path[0] };
    if (s >= grid.length) return { ...path.at(-1) };
    let i = 1;
    while (along[i] < s) i++;
    const t = (s - along[i - 1]) / (along[i] - along[i - 1]);
    return { x: path[i - 1].x + (path[i].x - path[i - 1].x) * t, y: path[i - 1].y + (path[i].y - path[i - 1].y) * t };
}

/** @param {Grid} grid @returns {Tile|null} */
export function tileAt(grid, x, y) {
    return grid.tiles[y]?.[x] ?? null;
}
