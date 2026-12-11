/**
 * Where progress lives. Values are JSON; keys get a prefix so two games on
 * the same origin never mix their saves.
 */

function parse(text) {
    if (text === null || text === undefined) return null;
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

/** A Map that looks like localStorage: used when the browser refuses storage. */
class MemoryStorage {
    #items = new Map();

    getItem(key) {
        return this.#items.has(key) ? this.#items.get(key) : null;
    }

    setItem(key, value) {
        this.#items.set(key, String(value));
    }
}

function usableLocalStorage() {
    try {
        const storage = globalThis.localStorage;
        if (!storage) return null;
        const probe = '__probe__';
        storage.setItem(probe, probe);
        storage.removeItem(probe);
        return storage;
    } catch {
        return null;
    }
}

/** The browser's localStorage, or memory for this visit when it is blocked (private mode). */
export class LocalStore {
    #storage;
    #prefix;

    /** @param {string} prefix @param {{getItem: Function, setItem: Function}} [storage] */
    constructor(prefix, storage = usableLocalStorage() ?? new MemoryStorage()) {
        this.#prefix = prefix;
        this.#storage = storage;
    }

    get(key) {
        try {
            return parse(this.#storage.getItem(this.#prefix + key));
        } catch {
            return null;
        }
    }

    set(key, value) {
        try {
            this.#storage.setItem(this.#prefix + key, JSON.stringify(value));
        } catch (error) {
            console.warn('[store] not saved', key, error);
        }
    }

    flush() {
        // every `set` is already written
    }
}

/** CrazyGames asks for the Data module to be written at most this often. */
export const SDK_WRITE_GAP_MS = 30_000;

/**
 * The CrazyGames Data module, the only place progress lives on CrazyGames
 * (cloud for signed-in players, the SDK's own storage for guests).
 *
 * Each key is read from the module once; after that the game reads and writes
 * a copy in memory, and the changes reach the module at most once every
 * `SDK_WRITE_GAP_MS`, plus once when `flush()` is called (the page is hidden:
 * closing it then loses nothing).
 *
 * A module that throws (Progress Save off: `dataModuleDisabled`) is reported
 * in the console, and nothing is saved anywhere else. A key that could not be
 * read is never written, so a saved game is never overwritten by a new one.
 */
export class SdkStore {
    #data;
    #prefix;
    #now;
    /** key -> JSON text, as the game last set it */
    #values = new Map();
    #dirty = new Set();
    #unreadable = new Set();
    #lastWriteAt = -Infinity;
    #timer = null;
    #reported = new Set();

    /**
     * @param {{getItem: Function, setItem: Function}} data `SDK.data`
     * @param {string} prefix
     * @param {() => number} [now] ms clock
     */
    constructor(data, prefix, now = () => performance.now()) {
        this.#data = data;
        this.#prefix = prefix;
        this.#now = now;
    }

    get(key) {
        if (!this.#values.has(key)) this.#values.set(key, this.#read(key));
        return parse(this.#values.get(key));
    }

    set(key, value) {
        this.#values.set(key, JSON.stringify(value));
        if (this.#unreadable.has(key)) return;
        this.#dirty.add(key);
        this.#planWrite();
    }

    /** Writes what changed now, whatever the time since the last write. */
    flush() {
        this.#cancelTimer();
        if (this.#dirty.size === 0) return;
        this.#lastWriteAt = this.#now();
        for (const key of this.#dirty) this.#write(key);
        this.#dirty.clear();
    }

    #planWrite() {
        if (this.#timer !== null) return;
        const wait = this.#lastWriteAt + SDK_WRITE_GAP_MS - this.#now();
        if (wait <= 0) {
            this.flush();
            return;
        }
        this.#timer = setTimeout(() => {
            this.#timer = null;
            this.flush();
        }, wait);
    }

    #cancelTimer() {
        if (this.#timer === null) return;
        clearTimeout(this.#timer);
        this.#timer = null;
    }

    #read(key) {
        try {
            return this.#data.getItem(this.#prefix + key);
        } catch (error) {
            this.#unreadable.add(key);
            this.#report('read', error);
            return null;
        }
    }

    #write(key) {
        try {
            this.#data.setItem(this.#prefix + key, this.#values.get(key));
        } catch (error) {
            this.#report('write', error);
        }
    }

    #report(kind, error) {
        const code = error?.code ?? 'other';
        if (this.#reported.has(`${kind}:${code}`)) return;
        this.#reported.add(`${kind}:${code}`);
        console.error(`[store] CrazyGames Data module ${kind} failed (${code}): progress is not saved`, error);
    }
}
