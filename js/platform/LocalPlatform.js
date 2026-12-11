import { LocalStore } from './stores.js';

/** @typedef {import('./PlatformGateway.js').PlatformGateway} PlatformGateway */

/**
 * The game alone: on a domain that is not CrazyGames, without the SDK, in
 * tests. Progress lives in the browser's localStorage.
 *
 * @implements {PlatformGateway}
 */
export class LocalPlatform {
    name = 'local';
    store;

    /**
     * @param {object} options
     * @param {string} options.savePrefix
     * @param {import('./PlatformGateway.js').SaveStore} [options.store]
     */
    constructor({ savePrefix, store = new LocalStore(savePrefix) }) {
        this.store = store;
    }
}
