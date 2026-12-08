/**
 * One value kept between visits, as JSON in localStorage. Storage can be
 * missing or refused (private windows, embedded frames): then the value
 * simply lives for the session. What comes back is whatever was stored:
 * the caller checks it (see meta/profile.js readProfile).
 */
export class SaveSlot {
    #key;
    #memory;

    /** @param {string} key @param {unknown} fallback what load gives when nothing is stored */
    constructor(key, fallback) {
        this.#key = key;
        this.#memory = fallback;
    }

    load() {
        try {
            const raw = globalThis.localStorage?.getItem(this.#key);
            if (raw !== null && raw !== undefined) this.#memory = JSON.parse(raw);
        } catch {
            // storage refused, or not JSON: keep what this session knows
        }
        return this.#memory;
    }

    save(value) {
        this.#memory = value;
        try {
            globalThis.localStorage?.setItem(this.#key, JSON.stringify(value));
        } catch {
            // storage refused: the value lasts for this session only
        }
    }
}
