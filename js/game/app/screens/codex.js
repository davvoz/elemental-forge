import { codexWidgets } from './play.js';

/**
 * The Codex opened from the home: the game's own, over the whole screen, with
 * what every game has found so far (the progress), not one game's.
 */

/** @type {import('./index.js').Screen} */
export const CODEX_SCREEN = Object.freeze({ widgets: (app) => codexWidgets(app, { type: 'back' }) });
