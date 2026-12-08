/**
 * Presses on the canvas (mouse, touch, pen: one gesture) as points in CSS
 * pixels relative to the canvas, the moves while pressed (dragging a slider),
 * the release, where a mouse hovers (for the cursor), and a right click
 * (one step back). The game is played with the pointer alone.
 */
export class Pointer {
    #element;
    #onPress = () => {};
    #onDrag = () => {};
    #onRelease = () => {};
    #onHover = () => {};
    /** the pointer being followed between press and release */
    #held = null;
    #onAnyInput = () => {};
    #onSecondary = () => {};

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

    #press(event) {
        if (event.button === 2) this.#onSecondary();
        if (event.button > 0) return;
        event.preventDefault();
        this.#onAnyInput();
        this.#held = event.pointerId;
        // moves keep coming even when the finger leaves the canvas
        try {
            this.#element.setPointerCapture?.(event.pointerId);
        } catch {
            // a pointer the browser no longer tracks: moves just stop at the canvas edge
        }
        const rect = this.#element.getBoundingClientRect();
        this.#onPress(event.clientX - rect.left, event.clientY - rect.top);
    }

    #move(event) {
        const rect = this.#element.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        // only a mouse hovers: fingers and pens never move the cursor
        if (event.pointerType === 'mouse') this.#onHover(x, y);
        if (event.pointerId === this.#held) this.#onDrag(x, y);
    }

    #release(event) {
        if (event.pointerId !== this.#held) return;
        this.#held = null;
        this.#onRelease();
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
