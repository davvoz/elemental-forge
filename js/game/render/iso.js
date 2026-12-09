/**
 * The isometric projection of the valley (from Elemental Tactics): x runs
 * down to the right and y down to the left; it can be turned about its
 * middle. Everything drawn on the field goes through here. Pure arithmetic.
 */
export const TILE_W = 54;
export const TILE_H = 27;
/** The thickness of a land tile's side, and how far the valley's cliff drops below the field. */
export const SIDE = 8;
export const CLIFF = 30;
/** Water and the path sit this much lower than the grass around them. */
export const WATER_DROP = 5;
export const PATH_DROP = 2;

/** What stands on the far tiles (a portal, trees) rises this much above the field's top corner. */
const HEADROOM = 22;
/** The valley's edges kept clear round the field: at each side, above, below. */
const CLEAR = Object.freeze({ side: 12, top: 6, bottom: 8 });

/**
 * How much the field is enlarged to fill a valley `area` with its middle at
 * (area.cx, area.cy): as much as fits, but never smaller than drawn (so a
 * 16:9 screen sees it as designed and a longer one sees it bigger).
 * @param {{y: number, w: number, h: number, cy: number}} area @param {number} width @param {number} height in tiles
 */
export function fitZoom(area, width, height) {
    const half = (width + height) / 2;
    const across = half * TILE_W;
    const above = (half * TILE_H) / 2 + HEADROOM;
    const below = (half * TILE_H) / 2 + CLIFF;
    const zoom = Math.min(
        (area.w - 2 * CLEAR.side) / across,
        (area.cy - area.y - CLEAR.top) / above,
        (area.y + area.h - CLEAR.bottom - area.cy) / below,
    );
    return Math.max(1, zoom);
}

/** A tile's corners from its (-, -) corner, clockwise on the ground and on screen alike. */
const CORNERS = Object.freeze([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]);

/** cos and sin, exact at quarter turns (so tiles stay put when the map is still). */
function turnOf(angle) {
    const quarter = angle / (Math.PI / 2);
    if (Math.abs(quarter - Math.round(quarter)) < 1e-9) {
        const q = ((Math.round(quarter) % 4) + 4) % 4;
        return { cos: [1, 0, -1, 0][q], sin: [0, 1, 0, -1][q] };
    }
    return { cos: Math.cos(angle), sin: Math.sin(angle) };
}

export class Iso {
    /** screen point of the field's middle */
    cx = 0;
    cy = 0;
    /** how much the field is enlarged about its middle: everything on it is drawn through `lens` */
    zoom = 1;
    #mx = 0;
    #my = 0;
    #cos = 1;
    #sin = 0;

    /**
     * @param {{cx: number, cy: number, width: number, height: number, angle?: number, zoom?: number}} place
     *   where the field's middle sits on screen, its size in tiles, how far it is turned (radians) and enlarged
     */
    place({ cx, cy, width, height, angle = 0, zoom = 1 }) {
        this.cx = cx;
        this.cy = cy;
        this.zoom = zoom;
        this.#mx = (width - 1) / 2;
        this.#my = (height - 1) / 2;
        ({ cos: this.#cos, sin: this.#sin } = turnOf(angle));
    }

    /** Draws what follows enlarged about the field's middle: the field's points (toScreen) land where they are seen. */
    lens(ctx) {
        ctx.translate(this.cx * (1 - this.zoom), this.cy * (1 - this.zoom));
        ctx.scale(this.zoom, this.zoom);
    }

    /** Where a tile's point is seen on screen, through the lens. */
    seen(x, y) {
        const p = this.toScreen(x, y);
        return { x: this.cx + (p.x - this.cx) * this.zoom, y: this.cy + (p.y - this.cy) * this.zoom };
    }

    /** A point seen on screen as the field's point under it (the lens undone), for toTile and picking. */
    unzoom(point) {
        return { x: this.cx + (point.x - this.cx) / this.zoom, y: this.cy + (point.y - this.cy) / this.zoom };
    }

    /** A point on the grid, turned about the field's middle. */
    #turn(x, y) {
        const u = x - this.#mx;
        const v = y - this.#my;
        return { u: u * this.#cos - v * this.#sin, v: u * this.#sin + v * this.#cos };
    }

    /** The centre of a tile's top face (fractional tiles allowed, for movement). */
    toScreen(x, y) {
        const { u, v } = this.#turn(x, y);
        return { x: this.cx + (u - v) * (TILE_W / 2), y: this.cy + (u + v) * (TILE_H / 2) };
    }

    /** How near the viewer a point of the grid is: things are drawn from the far end to the near. */
    depth(x, y) {
        const { u, v } = this.#turn(x, y);
        return u + v;
    }

    /** The tile under a screen point (on the ground plane), rounded. */
    toTile(px, py) {
        const a = (px - this.cx) / (TILE_W / 2);
        const b = (py - this.cy) / (TILE_H / 2);
        const u = (a + b) / 2;
        const v = (b - a) / 2;
        // turn back
        const x = u * this.#cos + v * this.#sin + this.#mx;
        const y = -u * this.#sin + v * this.#cos + this.#my;
        return { x: Math.round(x) || 0, y: Math.round(y) || 0 };
    }

    /** Which way a unit looking along `dir` on the grid faces on screen: 1 right, -1 left. */
    facing(dir) {
        const a = this.toScreen(0, 0);
        const b = this.toScreen(dir.x, dir.y);
        return b.x < a.x - 1e-6 ? -1 : 1;
    }

    /**
     * The four corners of a tile's top face on screen, lowered by `drop`:
     * `top` is the highest and the rest follow it clockwise. `ring` has them
     * in that order, for walking round the tile.
     */
    corners(x, y, drop = 0) {
        const points = CORNERS.map(([dx, dy]) => {
            const p = this.toScreen(x + dx, y + dy);
            return { x: p.x, y: p.y + drop };
        });
        let first = 0;
        points.forEach((p, i) => {
            if (p.y < points[first].y) first = i;
        });
        const ring = [0, 1, 2, 3].map((i) => points[(first + i) % 4]);
        return { top: ring[0], right: ring[1], bottom: ring[2], left: ring[3], ring };
    }

    /** The whole field's outer corners on screen: the leftmost, the rightmost and the lowest. */
    outline(width, height) {
        const points = [[-0.5, -0.5], [width - 0.5, -0.5], [width - 0.5, height - 0.5], [-0.5, height - 0.5]]
            .map(([x, y]) => this.toScreen(x, y));
        return {
            left: points.reduce((a, p) => (p.x < a.x ? p : a)),
            right: points.reduce((a, p) => (p.x > a.x ? p : a)),
            bottom: points.reduce((a, p) => (p.y > a.y ? p : a)),
        };
    }
}
