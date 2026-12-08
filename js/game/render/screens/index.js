import { CODEX_VIEW } from './codex.js';
import { CONFIRM_VIEW, DEFEAT_VIEW, PAUSE_VIEW, VICTORY_VIEW } from './dialogs.js';
import { HOME_VIEW } from './home.js';
import { HOWTO_VIEW } from './howto.js';
import { PLAY_VIEW } from './play.js';
import { SETTINGS_VIEW } from './settings.js';
import { WORLDS_VIEW } from './worlds.js';

/**
 * How each screen is drawn, by the id of its screen in app/screens/: all
 * but the widgets, which the renderer draws over it from the screen's list.
 *
 * @typedef {{fonts: {title: import('../../../render/Font.js').Font, body: import('../../../render/Font.js').Font}, world: import('../WorldView.js').WorldView, effects: import('../Effects.js').Effects}} Scene
 * @typedef {(ctx: CanvasRenderingContext2D, scene: Scene, app: import('../../app/App.js').App, entry: import('../../app/nav.js').Entry, time: number) => void} View
 */

/** @type {Readonly<Record<string, View>>} */
export const VIEWS = Object.freeze({
    home: HOME_VIEW,
    worlds: WORLDS_VIEW,
    codex: CODEX_VIEW,
    howto: HOWTO_VIEW,
    settings: SETTINGS_VIEW,
    play: PLAY_VIEW,
    pause: PAUSE_VIEW,
    victory: VICTORY_VIEW,
    defeat: DEFEAT_VIEW,
    confirm: CONFIRM_VIEW,
});
