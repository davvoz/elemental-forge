/**
 * Fits a world (e.g. 960 x 540, or 540 tall for a phone held upright) inside the canvas, whole, centred,
 * with bars on the spare sides. Draws in world units, converts presses back
 * to world points, and tells which world rectangle is safe for the HUD
 * (inside notches and rounded corners).
 */
const MAX_PIXEL_RATIO = 2;

/** @typedef {{top: number, right: number, bottom: number, left: number}} Insets CSS pixels */
const NO_INSETS = Object.freeze({ top: 0, right: 0, bottom: 0, left: 0 });

export class Viewport {
    /** canvas size in device pixels */
    width = 1;
    height = 1;
    pixelRatio = 1;
    scale = 1;
    offsetX = 0;
    offsetY = 0;
    #world;
    #insets = NO_INSETS;

    /** @param {{width: number, height: number}} world */
    constructor(world) {
        this.#world = world;
    }

    get world() {
        return this.#world;
    }

    /** Changes the world's size (landscape or portrait); takes effect at the next fit. */
    useWorld(world) {
        this.#world = world;
    }

    /**
     * @param {number} cssWidth @param {number} cssHeight @param {number} pixelRatio
     * @param {Insets} [insets] safe area, CSS pixels
     */
    fit(cssWidth, cssHeight, pixelRatio, insets = NO_INSETS) {
        this.pixelRatio = Math.min(MAX_PIXEL_RATIO, Math.max(1, pixelRatio || 1));
        this.width = Math.max(1, Math.round(cssWidth * this.pixelRatio));
        this.height = Math.max(1, Math.round(cssHeight * this.pixelRatio));
        this.scale = Math.min(this.width / this.#world.width, this.height / this.#world.height);
        this.offsetX = (this.width - this.#world.width * this.scale) / 2;
        this.offsetY = (this.height - this.#world.height * this.scale) / 2;
        this.#insets = insets;
    }

    /** Sets a context to draw in world coordinates. @param {CanvasRenderingContext2D} ctx */
    apply(ctx) {
        ctx.setTransform(this.scale, 0, 0, this.scale, this.offsetX, this.offsetY);
    }

    /** A point on the canvas element (CSS pixels) as a world point. */
    toWorld(cssX, cssY) {
        return {
            x: (cssX * this.pixelRatio - this.offsetX) / this.scale,
            y: (cssY * this.pixelRatio - this.offsetY) / this.scale,
        };
    }

    /**
     * The part of the world the HUD may use: the whole world, minus whatever
     * a notch covers (the bars are outside the world already).
     */
    get safe() {
        const toWorld = (cssPixels, barPixels) => Math.max(0, (cssPixels * this.pixelRatio - barPixels) / this.scale);
        const left = toWorld(this.#insets.left, this.offsetX);
        const right = toWorld(this.#insets.right, this.offsetX);
        const top = toWorld(this.#insets.top, this.offsetY);
        const bottom = toWorld(this.#insets.bottom, this.offsetY);
        return { left, top, right: this.#world.width - right, bottom: this.#world.height - bottom };
    }

    /** How many device pixels one world unit takes: text below ~12 px on screen is unreadable. */
    screenSize(worldSize) {
        return worldSize * this.scale;
    }
}

/**
 * The safe area insets. The CrazyGames SDK sets `--safe-area-inset-*` (and
 * updates them on rotation); they fall back to the browser's own values.
 * @param {Document} doc
 * @returns {Insets}
 */
export function readSafeArea(doc) {
    const style = globalThis.getComputedStyle?.(doc.documentElement);
    if (!style) return NO_INSETS;
    const read = (side) => Number.parseFloat(style.getPropertyValue(`--safe-area-inset-${side}`)) || 0;
    return { top: read('top'), right: read('right'), bottom: read('bottom'), left: read('left') };
}
