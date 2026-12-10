/** How much one wheel notch (100 pixels' scroll) enlarges. */
const WHEEL_ZOOM = 1.15;
/** A wheel's lines and pages as pixels. */
const WHEEL_UNIT = Object.freeze([1, 16, 400]);

/**
 * Presses on the canvas (mouse, touch, pen: one gesture) as points in CSS
 * pixels relative to the canvas, the moves while pressed (dragging the view),
 * the release, where a mouse hovers (for the cursor), a right click (one step
 * back), the wheel, and two fingers pinching (the first finger's press
 * becomes the pinch's: no release follows it). The game is played with the
 * pointer alone.
 */
export class Pointer {
    #element;
    #onPress = () => {};
    #onDrag = () => {};
    #onRelease = () => {};
    #onHover = () => {};
    #onAnyInput = () => {};
    #onSecondary = () => {};
    #onWheel = () => {};
    #onPinchStart = () => {};
    #onPinch = () => {};
    /** the pointer being followed between press and release */
    #held = null;
    /** where each pressed pointer is, by id (CSS pixels) */
    #down = new Map();
    /** two fingers' middle and spread, as last seen, while they pinch */
    #pinch = null;

    /** @param {HTMLElement} element the canvas */
    constructor(element) {
        this.#element = element;
        element.addEventListener('pointerdown', (event) => this.#press(event));
        element.addEventListener('pointermove', (event) => this.#move(event));
        for (const type of ['pointerup', 'pointercancel']) element.addEventListener(type, (event) => this.#release(event));
        element.addEventListener('pointerleave', (event) => {
            if (event.pointerType === 'mouse') this.#onHover(null, null);
        });
        element.addEventListener('contextmenu', (event) => event.preventDefault());
        element.addEventListener('wheel', (event) => this.#wheel(event), { passive: false });
    }

    /** @param {(x: number, y: number) => void} handler CSS pixels from the canvas' top left */
    onPress(handler) {
        this.#onPress = handler;
    }

    /** @param {(x: number, y: number) => void} handler a held pointer moved, CSS pixels as for presses */
    onDrag(handler) {
        this.#onDrag = handler;
    }

    /** @param {() => void} handler the held pointer was lifted (or the gesture cancelled) */
    onRelease(handler) {
        this.#onRelease = handler;
    }

    /** @param {(x: number|null, y: number|null) => void} handler where a mouse is (null, null: it left the canvas) */
    onHover(handler) {
        this.#onHover = handler;
    }

    /** @param {() => void} handler a right click */
    onSecondary(handler) {
        this.#onSecondary = handler;
    }

    /** Any press, before the rest: audio unlocks here (iOS needs a gesture). */
    onAnyInput(handler) {
        this.#onAnyInput = handler;
    }

    /** @param {(x: number, y: number, factor: number) => void} handler the wheel turned over (x, y): enlarge by `factor` */
    onWheel(handler) {
        this.#onWheel = handler;
    }

    /** @param {() => void} handler a second finger came down: what the first pressed is a pinch */
    onPinchStart(handler) {
        this.#onPinchStart = handler;
    }

    /**
     * @param {(from: {x: number, y: number}, to: {x: number, y: number}, factor: number) => void} handler
     *   two fingers moved: their middle went `from` `to` and their spread grew by `factor`
     */
    onPinch(handler) {
        this.#onPinch = handler;
    }

    #at(event) {
        const rect = this.#element.getBoundingClientRect();
        return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }

    #press(event) {
        if (event.button === 2) this.#onSecondary();
        if (event.button > 0) return;
        event.preventDefault();
        this.#onAnyInput();
        this.#down.set(event.pointerId, this.#at(event));
        // moves keep coming even when the finger leaves the canvas
        try {
            this.#element.setPointerCapture?.(event.pointerId);
        } catch {
            // a pointer the browser no longer tracks: moves just stop at the canvas edge
        }
        if (this.#down.size === 2) {
            this.#held = null;
            this.#pinch = this.#spread();
            this.#onPinchStart();
            return;
        }
        if (this.#down.size > 2 || this.#pinch) return;
        this.#held = event.pointerId;
        const { x, y } = this.#down.get(event.pointerId);
        this.#onPress(x, y);
    }

    #move(event) {
        const { x, y } = this.#at(event);
        // only a mouse hovers: fingers and pens never move the cursor
        if (event.pointerType === 'mouse') this.#onHover(x, y);
        if (!this.#down.has(event.pointerId)) return;
        this.#down.set(event.pointerId, { x, y });
        if (this.#pinch) this.#pinchMoved();
        else if (event.pointerId === this.#held) this.#onDrag(x, y);
    }

    #release(event) {
        this.#down.delete(event.pointerId);
        if (this.#pinch) {
            // the pinch ends when a finger lifts; the other presses nothing more
            if (this.#down.size < 2) this.#pinch = null;
            return;
        }
        if (event.pointerId !== this.#held) return;
        this.#held = null;
        this.#onRelease();
    }

    /** The first two fingers' middle and how far apart they are. */
    #spread() {
        const [a, b] = [...this.#down.values()];
        return { mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, gap: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
    }

    #pinchMoved() {
        if (this.#down.size < 2) return;
        const now = this.#spread();
        const before = this.#pinch;
        this.#pinch = now;
        this.#onPinch(before.mid, now.mid, now.gap / before.gap);
    }

    #wheel(event) {
        event.preventDefault();
        const pixels = event.deltaY * (WHEEL_UNIT[event.deltaMode] ?? 1);
        if (pixels === 0) return;
        const { x, y } = this.#at(event);
        this.#onWheel(x, y, WHEEL_ZOOM ** (-pixels / 100));
    }
}

/**
 * The page around the game must not move: no scrolling by wheel or arrows,
 * no text selection on long press (CSS does that part).
 * @param {Window} win
 */
export function guardPage(win) {
    win.addEventListener('wheel', (event) => event.preventDefault(), { passive: false });
    win.addEventListener('keydown', (event) => {
        if (['ArrowUp', 'ArrowDown', 'Space', 'PageUp', 'PageDown'].includes(event.code)) event.preventDefault();
    });
}
