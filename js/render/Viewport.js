/**
 * Fits a world (e.g. 1280 x 720) inside the canvas, whole, centred, clear
 * of notches and rounded corners (the safe area), with bars on the spare
 * sides. Given a `maxWidth`, a longer screen gets a wider world (as tall,
 * up to that wide) instead of bars: `world` tells how wide it came out.
 * Draws in world units and converts presses back to world points.
 */
/** Phones are 2.6 to 3.5 device pixels a CSS pixel: drawn at less, the browser enlarges the canvas and it blurs. */
const MAX_PIXEL_RATIO = 3;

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
    /** the world as laid out: its least width, its height */
    #base;
    #maxWidth;
    #world;

    /**
     * @param {{width: number, height: number}} world
     * @param {{maxWidth?: number}} [options] how wide the world may grow on a long screen (no wider: bars)
     */
    constructor(world, { maxWidth = world.width } = {}) {
        this.#base = world;
        this.#maxWidth = Math.max(world.width, maxWidth);
        this.#world = world;
    }

    /** The world as fitted: as tall as given, as wide as the screen's shape allows. */
    get world() {
        return this.#world;
    }

    /**
     * @param {number} cssWidth @param {number} cssHeight @param {number} pixelRatio
     * @param {Insets} [insets] safe area, CSS pixels
     */
    fit(cssWidth, cssHeight, pixelRatio, insets = NO_INSETS) {
        const ratio = Math.min(MAX_PIXEL_RATIO, Math.max(1, pixelRatio || 1));
        this.pixelRatio = ratio;
        this.width = Math.max(1, Math.round(cssWidth * ratio));
        this.height = Math.max(1, Math.round(cssHeight * ratio));
        // the safe box: the canvas less what a notch or a corner covers
        const left = insets.left * ratio;
        const top = insets.top * ratio;
        const boxW = Math.max(1, this.width - left - insets.right * ratio);
        const boxH = Math.max(1, this.height - top - insets.bottom * ratio);
        const { height } = this.#base;
        const width = Math.min(this.#maxWidth, Math.max(this.#base.width, Math.floor((height * boxW) / boxH)));
        this.#world = { width, height };
        this.scale = Math.min(boxW / width, boxH / height);
        this.offsetX = left + (boxW - width * this.scale) / 2;
        this.offsetY = top + (boxH - height * this.scale) / 2;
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
