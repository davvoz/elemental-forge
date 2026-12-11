/**
 * What the game needs from the outside world. The game depends only on this
 * contract: it runs the same on CrazyGames and alone, and swapping the
 * platform touches the composition root only.
 *
 * Every method fails soft: a platform that misbehaves never stops the game.
 *
 * @typedef {Object} SaveStore progress, as plain JSON values
 * @property {(key: string) => any} get null when nothing was saved
 * @property {(key: string, value: any) => void} set may reach the storage later (see `flush`)
 * @property {() => void} flush writes what `set` still holds back: called when the page is hidden
 *
 * @typedef {Object} PlatformGateway
 * @property {string} name for the logs
 * @property {SaveStore} store
 */

export {};
