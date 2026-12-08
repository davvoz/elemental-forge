import { top } from './nav.js';
import { SCREENS } from './screens/index.js';

/**
 * Which screens show and what can be pressed now, from the stack of screens
 * (app/nav.js) and the screens' own lists (app/screens/).
 *
 * @typedef {import('./controls.js').Widget} Widget
 * @typedef {{entry: import('./nav.js').Entry, front: boolean}} Layer
 */

/** Everything pressable now, the topmost last: the front screen's (those beneath it wait). @returns {Widget[]} */
export function buildWidgets(app) {
    const entry = top(app.ui.nav);
    return SCREENS[entry.id].widgets(app, entry);
}

/** The screens to draw, the lowest first: the front one, and those it stands over down to a whole screen. @returns {Layer[]} */
export function visibleLayers(app) {
    const { stack } = app.ui.nav;
    let bottom = stack.length - 1;
    while (bottom > 0 && SCREENS[stack[bottom].id].over) bottom -= 1;
    return stack.slice(bottom).map((entry, i, list) => ({ entry, front: i === list.length - 1 }));
}

/** The widgets of a screen that is not in front, to draw them (they do not answer). @returns {Widget[]} */
export function layerWidgets(app, entry) {
    return SCREENS[entry.id].widgets(app, entry);
}
