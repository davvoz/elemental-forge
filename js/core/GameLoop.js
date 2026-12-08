/**
 * Fixed timestep loop: the simulation ticks at a steady rate whatever the
 * screen's refresh (60, 144, 165 Hz: same physics), drawing happens once per
 * animation frame.
 *
 * The clock is injected (`requestFrame`), so tests can drive it by hand.
 */
const MAX_CATCH_UP = 0.25;

export class GameLoop {
    #step;
    #tick;
    #frame;
    #onError;
    #requestFrame;
    #last = 0;
    #pending = 0;
    #running = false;
    #paused = false;
    #reported = new Set();

    /**
     * @param {object} options
     * @param {number} options.rate ticks per second
     * @param {() => void} options.tick one step of the simulation
     * @param {(dt: number, alpha: number) => void} options.frame draws; `alpha` is how far
     *   between two ticks this frame falls (0..1), for smooth drawing
     * @param {(error: unknown) => void} [options.onError] told once of each different error
     * @param {(callback: (now: number) => void) => void} [options.requestFrame]
     */
    constructor({ rate, tick, frame, onError = () => {}, requestFrame = (cb) => requestAnimationFrame(cb) }) {
        this.#step = 1 / rate;
        this.#tick = tick;
        this.#frame = frame;
        this.#onError = onError;
        this.#requestFrame = requestFrame;
    }

    get paused() {
        return this.#paused;
    }

    start(now = performance.now()) {
        if (this.#running) return;
        this.#running = true;
        this.#last = now;
        this.#requestFrame((next) => this.#loop(next));
    }

    stop() {
        this.#running = false;
    }

    setPaused(paused) {
        this.#paused = paused;
    }

    /**
     * The next frame is asked for first, and a frame that fails is reported
     * and dropped: one bad frame must not stop the game on a black screen.
     */
    #loop(now) {
        if (!this.#running) return;
        this.#requestFrame((next) => this.#loop(next));
        // the first frame's time can be a little before start(): never a negative step
        const dt = Math.max(0, Math.min(MAX_CATCH_UP, (now - this.#last) / 1000));
        this.#last = now;
        try {
            this.#run(dt);
        } catch (error) {
            this.#report(error);
        }
    }

    #run(dt) {
        if (!this.#paused) {
            this.#pending += dt;
            while (this.#pending >= this.#step) {
                this.#pending -= this.#step;
                this.#tick();
            }
        }
        this.#frame(this.#paused ? 0 : dt, this.#pending / this.#step);
    }

    /**
     * Each different error once in the console, not sixty times a second. An
     * error is known by its message and the place it was thrown (the first
     * line of its stack), not by the callers below, which differ on the first frame.
     */
    #report(error) {
        const key = String(error?.stack ?? error).split('\n').slice(0, 2).join('\n');
        if (this.#reported.has(key)) return;
        this.#reported.add(key);
        console.error('[game] frame failed', error);
        this.#onError(error);
    }
}
