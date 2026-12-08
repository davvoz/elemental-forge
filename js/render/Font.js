/**
 * The game's lettering, drawn on the canvas with a dark outline. `size` is
 * the height of the capitals in world units and `y` the top of the capitals,
 * so layouts do not depend on a typeface's own metrics.
 *
 * Text never overflows its box: `maxWidth` shrinks it (translations are
 * longer than English), but never below `minSize`, the smallest size that
 * stays readable in the smallest CrazyGames window at pixel ratio 1.
 */
const DEFAULT_STACK = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
/** Capital height of common faces, as a fraction of their font size. */
const CAP = 0.7;
const DEFAULT_MIN_SIZE = 11;

/**
 * @typedef {Object} TextStyle
 * @property {number} [size] capital height, world units
 * @property {string} [color]
 * @property {'left'|'center'|'right'} [align]
 * @property {string|null} [outline] colour of the outline, null for none
 * @property {number} [maxWidth] shrink to fit this width
 * @property {number} [weight]
 */

/**
 * Loads a web font face; if it cannot, the game still starts with the
 * fallbacks of the stack. Never throws.
 * @param {string} family @param {string} url relative to the page @param {string} weight
 */
export async function loadFace(family, url, weight = '700') {
    if (!globalThis.FontFace || !globalThis.document?.fonts) return false;
    try {
        const face = new FontFace(family, `url(${url})`, { weight });
        document.fonts.add(await face.load());
        return true;
    } catch (error) {
        console.warn(`[font] ${family} not loaded, using the fallback`, error);
        return false;
    }
}

export class Font {
    #stack;
    #minSize;
    #outline;
    #weight;
    #outlineScale;

    /** @param {{stack?: string, minSize?: number, outline?: string}} [options] */
    constructor({ stack = DEFAULT_STACK, minSize = DEFAULT_MIN_SIZE, outline = '#14101f', weight = 700, outlineScale = 0.22 } = {}) {
        this.#weight = weight;
        this.#outlineScale = outlineScale;
        this.#stack = stack;
        this.#minSize = minSize;
        this.#outline = outline;
    }

    /** Width of a text at a capital height, in world units. */
    measure(ctx, text, size, weight = this.#weight) {
        ctx.save();
        this.#setFace(ctx, size, weight);
        const width = ctx.measureText(text).width;
        ctx.restore();
        return width;
    }

    /** The capital height at which `text` fits `maxWidth`: never below the readable minimum, never above `size`. */
    fitSize(ctx, text, size, maxWidth, weight = this.#weight) {
        if (!maxWidth) return size;
        const width = this.measure(ctx, text, size, weight);
        if (width <= maxWidth) return size;
        return Math.max(Math.min(this.#minSize, size), size * (maxWidth / width));
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {string} text
     * @param {number} x
     * @param {number} y top of the capitals
     * @param {TextStyle} [style]
     */
    draw(ctx, text, x, y, style = {}) {
        const { color = '#ffffff', align = 'left', maxWidth, weight = this.#weight } = style;
        const outline = style.outline === undefined ? this.#outline : style.outline;
        const size = this.fitSize(ctx, text, style.size ?? 20, maxWidth, weight);
        ctx.save();
        this.#setFace(ctx, size, weight);
        ctx.textAlign = align;
        ctx.textBaseline = 'alphabetic';
        const baseline = y + size;
        if (outline) {
            ctx.lineJoin = 'round';
            ctx.lineWidth = Math.max(2, size * (style.outlineScale ?? this.#outlineScale));
            ctx.strokeStyle = outline;
            ctx.strokeText(text, x, baseline);
        }
        ctx.fillStyle = color;
        ctx.fillText(text, x, baseline);
        ctx.restore();
    }

    #setFace(ctx, size, weight) {
        ctx.font = `${weight} ${Math.round((size / CAP) * 10) / 10}px ${this.#stack}`;
    }
}
