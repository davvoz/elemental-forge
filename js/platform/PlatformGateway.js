/**
 * What the game needs from the outside world. The game depends only on this
 * contract: it runs the same on CrazyGames and alone, and swapping the
 * platform touches the composition root only.
 *
 * Every method fails soft: a platform that misbehaves never stops the game.
 *
 * @typedef {'desktop'|'tablet'|'mobile'} DeviceType
 *
 * @typedef {Object} SystemInfo
 * @property {string} locale BCP 47 tag, e.g. 'en-US': the game's first language comes from here
 * @property {DeviceType} device
 *
 * @typedef {Object} Lifecycle
 * @property {() => void} onPause an ad is on screen: freeze the game, silence the sound
 * @property {() => void} onResume the ad is gone
 *
 * @typedef {Object} SaveStore progress, as plain JSON values
 * @property {(key: string) => any} get null when nothing was saved
 * @property {(key: string, value: any) => void} set may reach the storage later (see `flush`)
 * @property {() => void} flush writes what `set` still holds back: called when the page is hidden
 *
 * @typedef {Object} PlatformGateway
 * @property {string} name for the logs
 * @property {SaveStore} store
 * @property {boolean} hasOwnFullscreen the platform's page has a full-screen button of its
 *   own (CrazyGames): the game then offers none, nor goes full screen by itself
 * @property {() => SystemInfo} systemInfo
 * @property {(listener: (muted: boolean) => void) => void} onMuteChange the platform's own
 *   mute: it wins over the game's sound switch. Called at once with the current value.
 * @property {() => void} loadingStart
 * @property {() => void} loadingStop
 * @property {() => void} gameplayStart the player is playing (again); repeated calls are ignored
 * @property {() => void} gameplayStop a break: a menu, the pause, a game's end; repeated calls are ignored
 * @property {() => void} happytime a rare achievement (a world won the first time): the site celebrates it
 * @property {(percent: number) => void} reportCompletion how much of the game is done, 0 to 100
 * @property {(lifecycle: Lifecycle) => void} onLifecycle told when an ad starts and ends
 * @property {() => boolean} adsAvailable can a video be offered now? Never in a build without ads,
 *   nor once the platform has said there are none this session (adblock, ads disabled)
 * @property {() => Promise<boolean>} showRewarded a video for a reward: true when it was watched to the end
 * @property {() => Promise<void>} breakPoint a natural pause where a midgame ad may come; it always ends
 */

/** Tells if a device type is a touch-first one (a phone or a tablet). @param {string} device */
export function isHandheld(device) {
    return device === 'mobile' || device === 'tablet';
}
