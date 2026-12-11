/**
 * One value kept between visits, under one key of the platform's store (the
 * browser's localStorage, or CrazyGames' Data module: see platform/stores.js).
 * The store decides when the value really reaches the storage; a storage
 * that refuses never throws here. What comes back is whatever was stored:
 * the caller checks it (see sim/save.js fromSave).
 */
export class SaveSlot {
    #store;
    #key;
    #fallback;

    /**
     * @param {{get: (key: string) => any, set: (key: string, value: any) => void}} store
     * @param {string} key
     * @param {unknown} fallback what load gives when nothing is stored
     */
    constructor(store, key, fallback) {
        this.#store = store;
        this.#key = key;
        this.#fallback = fallback;
    }

    load() {
        return this.#store.get(this.#key) ?? this.#fallback;
    }

    save(value) {
        this.#store.set(this.#key, value);
    }
}
