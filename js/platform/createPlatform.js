import { CrazyGamesPlatform } from './CrazyGamesPlatform.js';
import { LocalPlatform } from './LocalPlatform.js';

/**
 * Picks the platform the game runs on. The CrazyGames SDK is used when its
 * script is on the page and it knows where it is: `crazygames` (the site, the
 * preview tool) or `local` (localhost). Anywhere else (`disabled`, or no
 * script) the game runs alone, and `?platform=local` asks for that too. An
 * SDK that fails to start is an error, never a reason to run alone: on
 * CrazyGames progress lives only in the Data module.
 *
 * @param {object} options
 * @param {{ads: boolean}} [options.release] what this build may do (config/release.js)
 * @param {string} options.savePrefix
 * @param {URLSearchParams} [options.query]
 * @param {object} [options.sdk] `window.CrazyGames.SDK`
 * @returns {Promise<import('./PlatformGateway.js').PlatformGateway>}
 */
export async function createPlatform({ release = { ads: false }, savePrefix, query = new URLSearchParams(), sdk = globalThis.CrazyGames?.SDK }) {
    if (sdk && query.get('platform') !== 'local') {
        await sdk.init();
        if (sdk.environment !== 'disabled') return new CrazyGamesPlatform(sdk, { savePrefix, adsEnabled: release.ads });
    }
    return new LocalPlatform({ savePrefix, query });
}
