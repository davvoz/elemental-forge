/**
 * Video ads through `SDK.ad`, with the rules of the CrazyGames requirements:
 * - the game is paused and silenced when the ad *starts*, not when it is asked for;
 * - every request ends (finished, error or timeout): the game never waits forever;
 * - a rewarded ad pays only on `adFinished`;
 * - once ads are known to be off (Basic Launch, kids, adblock) they stay off for
 *   the session, so the game shows its alternative instead of a dead button.
 * The midgame frequency (one every 3 minutes) is the SDK's job: no timers here.
 */

/** Errors meaning "no ads in this session at all", unlike `unfilled` or `adCooldown`. */
const SESSION_WIDE = new Set(['adsDisabled', 'adblock']);
/** If the ad neither starts nor fails in this time, the game goes on. */
const DEFAULT_START_TIMEOUT_MS = 8000;

export class CrazyGamesAds {
    #ad;
    #enabled;
    #lifecycle = { onPause: () => {}, onResume: () => {} };
    #startTimeoutMs;
    #busy = false;
    #off = false;

    /**
     * @param {object} options
     * @param {object} options.ad `SDK.ad`
     * @param {boolean} options.enabled false in the Basic Launch build: no request is ever made
     * @param {number} [options.startTimeoutMs]
     */
    constructor({ ad, enabled, startTimeoutMs = DEFAULT_START_TIMEOUT_MS }) {
        this.#ad = ad;
        this.#enabled = enabled;
        this.#startTimeoutMs = startTimeoutMs;
    }

    /** @param {import('./PlatformGateway.js').Lifecycle} lifecycle */
    setLifecycle(lifecycle) {
        this.#lifecycle = lifecycle;
    }

    available() {
        return this.#enabled && !this.#off;
    }

    /** Asks the SDK about adblockers; never throws. */
    async detectAdblock() {
        if (!this.available()) return;
        try {
            if (await this.#ad.hasAdblock()) this.#off = true;
        } catch {
            // unknown: the first request will tell
        }
    }

    /** @returns {Promise<boolean>} true when the reward is earned */
    showRewarded() {
        return this.#request('rewarded');
    }

    /** @returns {Promise<void>} */
    async breakPoint() {
        await this.#request('midgame');
    }

    #request(type) {
        if (!this.available() || this.#busy) return Promise.resolve(false);
        this.#busy = true;
        return new Promise((resolve) => {
            let settled = false;
            let playing = false;
            const settle = (earned) => {
                if (settled) return;
                settled = true;
                this.#busy = false;
                clearTimeout(timer);
                resolve(earned);
            };
            // the ad is over: the game comes back even if the promise was already given up on
            const end = (earned) => {
                if (playing) this.#lifecycle.onResume();
                playing = false;
                settle(earned);
            };
            const timer = setTimeout(() => {
                if (!playing) settle(false);
            }, this.#startTimeoutMs);
            const callbacks = {
                adStarted: () => {
                    playing = true;
                    this.#lifecycle.onPause();
                },
                adFinished: () => end(!settled),
                adError: (error) => {
                    this.#learn(error);
                    end(false);
                },
            };
            try {
                this.#ad.requestAd(type, callbacks);
            } catch (error) {
                this.#learn(error);
                end(false);
            }
        });
    }

    #learn(error) {
        if (SESSION_WIDE.has(error?.code)) this.#off = true;
    }
}
