import { LocalStore } from './stores.js';

/** @typedef {import('./PlatformGateway.js').PlatformGateway} PlatformGateway */

/**
 * The game alone: on a domain that is not CrazyGames, without the SDK, in
 * tests. Progress lives in the browser's localStorage. Query parameters stand
 * in for what CrazyGames would say:
 *
 * - `?mute=1`        the platform asks for silence
 * - `?lang=it`       the player's language
 * - `?device=mobile` the device type (otherwise main.js asks the pointer)
 *
 * @implements {PlatformGateway}
 */
export class LocalPlatform {
    name = 'local';
    store;
    hasOwnFullscreen = false;
    #query;

    /**
     * @param {object} options
     * @param {string} options.savePrefix
     * @param {URLSearchParams} [options.query]
     * @param {import('./PlatformGateway.js').SaveStore} [options.store]
     */
    constructor({ savePrefix, query = new URLSearchParams(), store = new LocalStore(savePrefix) }) {
        this.#query = query;
        this.store = store;
    }

    /** @returns {import('./PlatformGateway.js').SystemInfo} */
    systemInfo() {
        const device = this.#query.get('device');
        return {
            locale: this.#query.get('lang') ?? globalThis.navigator?.language ?? 'en',
            device: device === 'mobile' || device === 'tablet' ? device : 'desktop',
        };
    }

    onMuteChange(listener) {
        listener(this.#query.get('mute') === '1');
    }

    loadingStart() {
        // no portal to tell: the loading is only the game's own
    }

    loadingStop() {
        // no portal to tell
    }

    gameplayStart() {
        // no portal to tell: only CrazyGames counts the time played
    }

    gameplayStop() {
        // no portal to tell
    }

    happytime() {
        // no portal to celebrate
    }

    reportCompletion() {
        // no portal to tell
    }

    onLifecycle() {
        // no ads alone: nothing ever pauses the game for one
    }

    adsAvailable() {
        return false;
    }

    async showRewarded() {
        return false;
    }

    async breakPoint() {
        // no ads alone
    }
}
