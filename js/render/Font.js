/**
 * The game's lettering, drawn on the canvas with a dark outline. `size` is
 * the height of the capitals in world units and `y` the top of the capitals,
 * so layouts do not depend on a typeface's own metrics.
 *
 * No text is drawn smaller than `minSize`, the least that stays readable in
 * the smallest CrazyGames window at pixel ratio 1 (more on a phone, whose
 * screen is lower still): a smaller size asked for is raised to it, and
 * measured raised. Lines of text step by `line`, which grows with it. `maxWidth` shrinks a text to fit its
 * box (translations are longer than English), but never below it either.
 */
const DEFAULT_STACK = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
/** Capital height of common faces, as a fraction of their font size. */
const CAP = 0.7;
/**
 * 12 CSS px of font size in an 800 x 450 window, the smallest CrazyGames
 * plays at, when the world is 720 tall: 12 x 0.7 x 720 / 450 = 13.44.
 */
export const READABLE = 13.5;
/**
 * A phone on its side is lower than any window: 390 CSS px (an iPhone), 412
 * (most Androids), 360 (a small one). 15 is 11.6 px at 390, 12.3 at 412.
 */
export const PHONE_READABLE = 15;
/** Between two lines of text at the minimum, past the capitals: 20 world units from line to line on a computer. */
const LINE_GAP = 6.5;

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
    constructor({ stack = DEFAULT_STACK, minSize = READABLE, outline = '#14101f', weight = 700, outlineScale = 0.22 } = {}) {
        this.#weight = weight;
        this.#outlineScale = outlineScale;
        this.#stack = stack;
        this.#minSize = minSize;
        this.#outline = outline;
    }

    /** The capital height a text asked at `size` is drawn at: never below the readable minimum. */
    readable(size) {
        return Math.max(this.#minSize, size);
    }

    /** From one line of text to the next, for text asked at `size`: the capitals as drawn, and the gap. */
    line(size, gap = LINE_GAP) {
        return this.readable(size) + gap;
    }

    /** Width of a text at a capital height (raised to the readable minimum), in world units. */
    measure(ctx, text, size, weight = this.#weight) {
        ctx.save();
        this.#setFace(ctx, this.readable(size), weight);
        const width = ctx.measureText(text).width;
        ctx.restore();
        return width;
    }

    /** The capital height at which `text` fits `maxWidth`: never below the readable minimum, never above `size` (raised to it). */
    fitSize(ctx, text, size, maxWidth, weight = this.#weight) {
        const wanted = this.readable(size);
        if (!maxWidth) return wanted;
        const width = this.measure(ctx, text, wanted, weight);
        if (width <= maxWidth) return wanted;
        return this.readable(wanted * (maxWidth / width));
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
