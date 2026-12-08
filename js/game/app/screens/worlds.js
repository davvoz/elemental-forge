import { WORLDS } from '../../config/worlds.js';
import { isOpen } from '../../sim/progress.js';
import { t, worldName } from '../../text/i18n.js';
import { worldCardRect } from '../layout.js';
import { backButton } from './common.js';

/**
 * The choice of world: a card each (a closed one says what opens it), and
 * the way back.
 */

/** How a world stands for the player: won, open to play, closed until another is won, or still being made. */
export function worldStatus(app, world) {
    if (world.soon) return 'soon';
    if (app.progress.won.includes(world.id)) return 'won';
    return (app.openAll || isOpen(app.progress, world)) ? 'open' : 'locked';
}

function widgets(app) {
    const cards = WORLDS.map((world, i) => {
        const status = worldStatus(app, world);
        const playable = status === 'won' || status === 'open';
        let why = null;
        if (status === 'soon') why = t('worlds.soon');
        else if (status === 'locked') why = t('worlds.locked', { name: worldName(world.after) });
        return { id: `world:${world.id}`, kind: 'world', rect: worldCardRect(i, WORLDS.length), world: world.id, status, action: { type: 'startWorld', id: world.id }, enabled: playable, why };
    });
    return [...cards, backButton()];
}

/** @type {import('./index.js').Screen} */
export const WORLDS_SCREEN = Object.freeze({ widgets });
