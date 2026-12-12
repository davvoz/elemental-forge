import { t, worldName } from '../../text/i18n.js';
import { button, iconButton } from '../controls.js';
import { ANCHOR } from '../layout.js';
import { HOME, homeButton } from '../menuLayout.js';

/**
 * The home: the game left off (when there is one), a new game, the Codex,
 * how to play, the settings; the language, named in itself, top right, so
 * anyone can find their own. The menu keeps to the left of a wide screen,
 * the language to the right.
 */

function widgets(app) {
    const entries = [];
    if (app.hasSave) entries.push({ id: 'continue', label: t('button.continueAt', { n: Math.max(1, app.state.wave.number) }), icon: 'play', detail: worldName(app.state.worldId), action: { type: 'continue' }, style: 'primary' });
    entries.push(
        { id: 'play', label: t('button.newGame'), icon: 'map', action: { type: 'worlds' }, style: app.hasSave ? 'secondary' : 'primary' },
        { id: 'codex', label: t('button.codex'), icon: 'book', action: { type: 'go', screen: 'codex' } },
        { id: 'howto', label: t('button.howto'), icon: 'help', action: { type: 'go', screen: 'howto' } },
        { id: 'settings', label: t('button.settings'), icon: 'gear', action: { type: 'go', screen: 'settings' } },
    );
    return [
        ...entries.map((entry, i) => iconButton(entry.id, homeButton(i), entry)),
        { ...button('language', HOME.language, t('button.language'), { type: 'language' }), anchor: ANCHOR.right },
    ];
}

/** @type {import('./index.js').Screen} */
export const HOME_SCREEN = Object.freeze({ anchor: ANCHOR.left, widgets, back: () => false });
