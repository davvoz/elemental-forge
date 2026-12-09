import { t } from '../../text/i18n.js';
import { button } from '../controls.js';
import { HOWTO, howtoTab } from '../menuLayout.js';
import { backButton } from './common.js';

/**
 * How to play, a page at a time: what to defend, how to gather, forge,
 * build, defend, and the keys. A tab for each page, the way through at the
 * bottom (and the guide, played in a game); the arrow keys turn the pages too.
 */

/** The pages, in order: their words are howto.<page>.title, .tab and .lines. */
export const HOWTO_PAGES = Object.freeze(['goal', 'gather', 'forge', 'build', 'defend', 'keys']);

const last = HOWTO_PAGES.length - 1;
/** The button that plays the guide in a game, between the page buttons. */
const GUIDE_W = 260;

function widgets(app) {
    const page = app.ui.howtoPage;
    const tabs = HOWTO_PAGES.map((id, i) => button(`howtoTab:${id}`, howtoTab(i, HOWTO_PAGES.length), t(`howto.${id}.tab`), { type: 'howtoPage', page: i }, i === page ? 'chosen' : 'secondary'));
    const { nav } = HOWTO;
    const prev = { x: HOWTO.x + 30, y: nav.y, w: nav.w, h: nav.h };
    const next = { x: HOWTO.x + HOWTO.w - 30 - nav.w, y: nav.y, w: nav.w, h: nav.h };
    const forward = page < last
        ? button('howtoNext', next, t('button.next'), { type: 'howtoPage', page: page + 1 }, 'primary')
        : button('howtoDone', next, t('button.gotIt'), { type: 'back' }, 'primary');
    const guide = { x: HOWTO.x + (HOWTO.w - GUIDE_W) / 2, y: nav.y, w: GUIDE_W, h: nav.h };
    return [
        backButton(), ...tabs, button('howtoPrev', prev, t('button.previous'), { type: 'howtoPage', page: page - 1 }, 'secondary', page > 0),
        button('howtoTutorial', guide, t('button.tutorial'), { type: 'tutorialReplay' }), forward,
    ];
}

const turn = (app, delta) => ({ type: 'howtoPage', page: Math.min(last, Math.max(0, app.ui.howtoPage + delta)) });

/** @type {import('./index.js').Screen} */
export const HOWTO_SCREEN = Object.freeze({
    widgets,
    keys: (app) => ({ ArrowLeft: turn(app, -1), ArrowRight: turn(app, 1) }),
});
