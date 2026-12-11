import { CrazyGamesAds } from './CrazyGamesAds.js';
import { SdkStore } from './stores.js';

/** @typedef {import('./PlatformGateway.js').PlatformGateway} PlatformGateway */
/** @typedef {import('./PlatformGateway.js').SystemInfo} SystemInfo */

const DEVICES = new Set(['desktop', 'tablet', 'mobile']);
/** The SDK refuses (and logs an error for) gameplay calls closer than this. */
const GAMEPLAY_GAP_MS = 1000;

/**
 * CrazyGames through its HTML5 SDK v3 (`window.CrazyGames.SDK`, already
 * initialised by `createPlatform`). Progress lives only in the SDK's Data
 * module (see `SdkStore`). Every other SDK call is guarded: a throwing SDK is
 * logged once per call kind and the game goes on.
 *
 * @implements {PlatformGateway}
 */
export class CrazyGamesPlatform {
    name = 'crazygames';
    store;
    /** the site's own button: a game's full-screen button is not allowed there */
    hasOwnFullscreen = true;
    #sdk;
    #ads;
    /** what the SDK was last told, and what the game wants now */
    #sentPlaying = false;
    #wantPlaying = false;
    #lastGameplayAt = -Infinity;
    #gameplayTimer = null;
    #now;
    #warned = new Set();

    /**
     * @param {any} sdk `window.CrazyGames.SDK`, after `init()`
     * @param {object} options
     * @param {string} options.savePrefix
     * @param {boolean} [options.adsEnabled] false in the Basic Launch build (config/release.js): no ad is ever asked for
     * @param {() => number} [options.now] ms clock, for the spacing of the writes and of the gameplay calls
     */
    constructor(sdk, { savePrefix, adsEnabled = false, now = () => performance.now() }) {
        this.#sdk = sdk;
        this.#ads = new CrazyGamesAds({ ad: sdk.ad, enabled: adsEnabled });
        // an adblocker known early: nothing is offered for a video that cannot play
        this.#ads.detectAdblock();
        this.#now = now;
        this.store = new SdkStore(sdk.data, savePrefix, now);
    }

    /** @returns {SystemInfo} */
    systemInfo() {
        const info = this.#read(() => this.#sdk.user.systemInfo, null);
        const device = info?.device?.type;
        return {
            locale: info?.locale || globalThis.navigator?.language || 'en',
            device: DEVICES.has(device) ? device : 'desktop',
        };
    }

    onMuteChange(listener) {
        listener(Boolean(this.#read(() => this.#sdk.game.settings.muteAudio, false)));
        this.#call('settings', () => this.#sdk.game.addSettingsChangeListener((settings) => listener(Boolean(settings?.muteAudio))));
    }

    loadingStart() {
        this.#call('loadingStart', () => this.#sdk.game.loadingStart());
    }

    loadingStop() {
        this.#call('loadingStop', () => this.#sdk.game.loadingStop());
    }

    gameplayStart() {
        this.#wantGameplay(true);
    }

    gameplayStop() {
        this.#wantGameplay(false);
    }

    happytime() {
        this.#call('happytime', () => this.#sdk.game.happytime());
    }

    reportCompletion(percent) {
        this.#call('completion', () => this.#sdk.game.reportGameCompletedPercentage(percent));
    }

    onLifecycle(lifecycle) {
        this.#ads.setLifecycle(lifecycle);
    }

    adsAvailable() {
        return this.#ads.available();
    }

    showRewarded() {
        return this.#ads.showRewarded();
    }

    breakPoint() {
        return this.#ads.breakPoint();
    }

    /**
     * Start and stop reach the SDK at least a second apart: calls closer than
     * that are merged, and when the second is over only the latest state is
     * sent (nothing at all if the game came back to where it was).
     */
    #wantGameplay(playing) {
        this.#wantPlaying = playing;
        if (this.#gameplayTimer !== null) return;
        const wait = this.#lastGameplayAt + GAMEPLAY_GAP_MS - this.#now();
        if (wait <= 0) {
            this.#sendGameplay();
            return;
        }
        this.#gameplayTimer = setTimeout(() => {
            this.#gameplayTimer = null;
            this.#sendGameplay();
        }, wait);
    }

    #sendGameplay() {
        if (this.#wantPlaying === this.#sentPlaying) return;
        this.#sentPlaying = this.#wantPlaying;
        this.#lastGameplayAt = this.#now();
        if (this.#sentPlaying) this.#call('gameplayStart', () => this.#sdk.game.gameplayStart());
        else this.#call('gameplayStop', () => this.#sdk.game.gameplayStop());
    }

    #read(getter, fallback) {
        try {
            return getter() ?? fallback;
        } catch {
            return fallback;
        }
    }

    #call(kind, action) {
        try {
            const result = action();
            // some SDK calls return promises: their failures are caught too
            if (result && typeof result.catch === 'function') result.catch((error) => this.#warn(kind, error));
        } catch (error) {
            this.#warn(kind, error);
        }
    }

    #warn(kind, error) {
        if (this.#warned.has(kind)) return;
        this.#warned.add(kind);
        console.warn(`[crazygames] ${kind} failed`, error);
    }
}
