/**
 * The page full screen (no browser bars), held sideways where the browser
 * lets it (Android). Browsers allow it only right after a gesture: a touch
 * lifted, a click, a key. Where they do not have it at all (an iPhone),
 * `supported` is false and asking does nothing. Never throws.
 */
export class Fullscreen {
    #doc;

    /** @param {Document} doc */
    constructor(doc) {
        this.#doc = doc;
    }

    get supported() {
        return Boolean(this.#doc.fullscreenEnabled && this.#doc.documentElement.requestFullscreen);
    }

    get active() {
        return Boolean(this.#doc.fullscreenElement);
    }

    /** Goes full screen, if it can and is not already; then holds the screen sideways. */
    enter() {
        if (!this.supported || this.active) return;
        this.#doc.documentElement.requestFullscreen({ navigationUI: 'hide' })
            .then(() => lockLandscape())
            .catch(() => {
                // refused (no gesture, or the browser's own rule): the game goes on in the window
            });
    }

    exit() {
        if (!this.active) return;
        this.#doc.exitFullscreen().catch(() => {
            // already left
        });
    }

    /** @param {boolean} on */
    set(on) {
        if (on) this.enter();
        else this.exit();
    }
}

/** Holds the screen sideways, where the browser allows it (full screen on Android); elsewhere nothing. */
function lockLandscape() {
    const orientation = /** @type {{lock?: (o: string) => Promise<void>}} */ (globalThis.screen?.orientation);
    orientation?.lock?.('landscape').catch(() => {
        // not allowed here: the request to turn the phone shows instead
    });
}
