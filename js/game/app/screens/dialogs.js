import { t } from '../../text/i18n.js';
import { button } from '../controls.js';
import { DIALOG_BODY, dialogButtons, dialogPair, dialogRect } from '../menuLayout.js';

/**
 * The boxes in the middle, over the game: the pause, the end of a game (won
 * or lost), and a question asked before something that cannot be undone.
 */

/** Buttons stacked in a dialog: [id, words' key, action, style]. */
function stacked(rect, list) {
    const rects = dialogButtons(rect, list.length);
    return list.map(([id, key, action, style = 'secondary'], i) => button(id, rects[i], t(key), action, style));
}

const TO_WORLDS = ['worlds', 'button.worlds', { type: 'worlds' }];
const TO_HOME = ['home', 'button.home', { type: 'home' }];

const PAUSE_BUTTONS = 5;
const RESULT_BUTTONS = 3;

/** The pause's box, the end's box. */
export const pauseRect = () => dialogRect(DIALOG_BODY.pause, PAUSE_BUTTONS);
export const victoryRect = () => dialogRect(DIALOG_BODY.victory, RESULT_BUTTONS);
export const defeatRect = () => dialogRect(DIALOG_BODY.defeat, RESULT_BUTTONS);
export const confirmRect = () => dialogRect(DIALOG_BODY.confirm, 1);

/** @type {import('./index.js').Screen} */
export const PAUSE = Object.freeze({
    over: true,
    widgets: () => stacked(pauseRect(), [
        ['resume', 'button.resume', { type: 'resume' }, 'primary'],
        ['settings', 'button.settings', { type: 'go', screen: 'settings' }],
        ['howto', 'button.howto', { type: 'go', screen: 'howto' }],
        ['restart', 'button.restart', { type: 'ask', ask: 'restart', then: { type: 'newGame' } }, 'danger'],
        TO_HOME,
    ]),
    back: (app) => app.resume(),
    keys: () => ({ Space: { type: 'resume' } }),
});

/** @type {import('./index.js').Screen} */
export const VICTORY = Object.freeze({
    over: true,
    widgets: () => stacked(victoryRect(), [['keepGoing', 'button.keepGoing', { type: 'keepGoing' }, 'primary'], TO_WORLDS, TO_HOME]),
    back: (app) => app.closeScreen(),
});

/** @type {import('./index.js').Screen} */
export const DEFEAT = Object.freeze({
    over: true,
    widgets: () => stacked(defeatRect(), [['retry', 'button.retry', { type: 'newGame' }, 'primary'], TO_WORLDS, TO_HOME]),
    back: () => false,
});

/**
 * A question: `ask` names its words (confirm.<ask>.title, .text, .yes),
 * `then` is the action a yes does.
 * @type {import('./index.js').Screen}
 */
export const CONFIRM = Object.freeze({
    over: true,
    widgets: (app, entry) => {
        const [no, yes] = dialogPair(confirmRect());
        return [
            button('no', no, t('button.cancel'), { type: 'back' }),
            button('yes', yes, t(`confirm.${entry.ask}.yes`), { type: 'confirm', then: entry.then }, 'danger'),
        ];
    },
});
