import { shifted } from '../controls.js';
import { CODEX_SHIFT } from '../menuLayout.js';
import { codexWidgets } from './play.js';

/**
 * The Codex opened from the home: the game's own panel, in the middle, with
 * what every game has found so far (the progress), not one game's.
 */

/** @type {import('./index.js').Screen} */
export const CODEX_SCREEN = Object.freeze({ widgets: (app) => shifted(codexWidgets(app, { type: 'back' }), CODEX_SHIFT) });
