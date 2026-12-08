import { CODEX_SCREEN } from './codex.js';
import { CONFIRM, DEFEAT, PAUSE, VICTORY } from './dialogs.js';
import { HOME_SCREEN } from './home.js';
import { HOWTO_SCREEN } from './howto.js';
import { PLAY } from './play.js';
import { SETTINGS_SCREEN } from './settings.js';
import { WORLDS_SCREEN } from './worlds.js';

/**
 * Every screen by its id: what can be pressed on it, what its step back
 * does, and its keys. Each is drawn by the renderer's screen of the same id
 * (render/screens/index.js). A new screen is a module here, one there, and
 * a line in each list.
 *
 * @typedef {import('../App.js').App} App
 * @typedef {import('../nav.js').Entry} Entry
 * @typedef {Object} Screen
 * @property {number} [anchor] the side it keeps to in a wider world (layout.js ANCHOR; the middle when not given), its widgets with it unless they say otherwise
 * @property {boolean} [over] it stands over the screen beneath, which stays drawn (and waits) under it
 * @property {(app: App, entry: Entry) => import('../controls.js').Widget[]} widgets
 * @property {(app: App, entry: Entry) => boolean} [back] its own step back, true when it took one (else: to the screen beneath)
 * @property {(app: App, entry: Entry) => Record<string, {type: string}>} [keys] actions by KeyboardEvent.code
 */

/** @type {Readonly<Record<string, Screen>>} */
export const SCREENS = Object.freeze({
    home: HOME_SCREEN,
    worlds: WORLDS_SCREEN,
    codex: CODEX_SCREEN,
    howto: HOWTO_SCREEN,
    settings: SETTINGS_SCREEN,
    play: PLAY,
    pause: PAUSE,
    victory: VICTORY,
    defeat: DEFEAT,
    confirm: CONFIRM,
});
