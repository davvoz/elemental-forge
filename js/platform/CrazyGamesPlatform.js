import { SdkStore } from './stores.js';

/** @typedef {import('./PlatformGateway.js').PlatformGateway} PlatformGateway */

/**
 * CrazyGames through its HTML5 SDK v3 (`window.CrazyGames.SDK`, already
 * initialised by `createPlatform`). Progress lives only in the SDK's Data
 * module (see `SdkStore`).
 *
 * @implements {PlatformGateway}
 */
export class CrazyGamesPlatform {
    name = 'crazygames';
    store;

    /**
     * @param {{data: {getItem: Function, setItem: Function}}} sdk `window.CrazyGames.SDK`, after `init()`
     * @param {object} options
     * @param {string} options.savePrefix
     * @param {() => number} [options.now] ms clock, for the spacing of the writes
     */
    constructor(sdk, { savePrefix, now = () => performance.now() }) {
        this.store = new SdkStore(sdk.data, savePrefix, now);
    }
}
