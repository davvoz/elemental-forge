import { LANGUAGES, languageName, t } from '../../text/i18n.js';
import { button, icon, toggle } from '../controls.js';
import { rowControl, settingsRow } from '../menuLayout.js';
import { backButton } from './common.js';

/**
 * The settings, a row each: the sound, its volume, the language, the full
 * screen (greyed where the browser has none, left out where the platform has
 * its own), the hints for a new player, and wiping the progress (asked
 * first). Kept with the settings' slot by the app.
 */

/** The rows, in order: their names are settings.<row>. */
const ALL_ROWS = Object.freeze(['sound', 'volume', 'language', 'fullscreen', 'hints', 'progress']);
const ROWS_WITHOUT_FULLSCREEN = Object.freeze(ALL_ROWS.filter((id) => id !== 'fullscreen'));

/** The rows this app shows. @param {{offersFullscreen: boolean}} app */
export function settingsRows(app) {
    return app.offersFullscreen ? ALL_ROWS : ROWS_WITHOUT_FULLSCREEN;
}

/** Where the volume's value sits, between its buttons. */
export const VOLUME_VALUE_W = 92;
const STEP_W = 46;

const row = (app, id) => settingsRow(settingsRows(app).indexOf(id));

function volumeWidgets(app) {
    const r = row(app, 'volume');
    const level = Math.round(app.settings.volume * 10);
    return [
        icon('volumeDown', rowControl(r, STEP_W, 46, STEP_W + VOLUME_VALUE_W), 'minus', { type: 'volume', delta: -1 }, level > 0),
        icon('volumeUp', rowControl(r, STEP_W, 46), 'plus', { type: 'volume', delta: 1 }, level < 10),
    ];
}

function languageWidgets(app) {
    const codes = Object.keys(LANGUAGES);
    const w = 140;
    return codes.map((code, i) => {
        const rect = rowControl(row(app, 'language'), w, 46, (codes.length - 1 - i) * (w + 8));
        return button(`language:${code}`, rect, languageName(code), { type: 'language', code }, app.settings.language === code ? 'chosen' : 'secondary');
    });
}

/** Where the browser cannot (an iPhone), the switch greys and says so; where the platform has its own, there is none. */
function fullscreenWidgets(app) {
    if (!app.offersFullscreen) return [];
    const widget = toggle('fullscreen', rowControl(row(app, 'fullscreen'), 84, 42), app.canFullscreen && app.settings.fullscreen, { type: 'fullscreen' });
    return [app.canFullscreen ? widget : { ...widget, enabled: false, why: t('reason.noFullscreen') }];
}

function widgets(app) {
    return [
        backButton(),
        toggle('sound', rowControl(row(app, 'sound'), 84, 42), app.settings.sound, { type: 'sound' }),
        ...volumeWidgets(app),
        ...languageWidgets(app),
        ...fullscreenWidgets(app),
        toggle('hints', rowControl(row(app, 'hints'), 84, 42), app.settings.hints, { type: 'hints' }),
        button('reset', rowControl(row(app, 'progress'), 230), t('button.resetProgress'), { type: 'ask', ask: 'reset', then: { type: 'resetProgress' } }, 'danger'),
    ];
}

/** @type {import('./index.js').Screen} */
export const SETTINGS_SCREEN = Object.freeze({ widgets });
