import { WORLD } from './layout.js';

/**
 * Where the menus' parts go, in world units, like app/layout.js for the
 * game: the widgets are laid out in these rectangles, and the renderer draws
 * around them in the same ones.
 *
 * @typedef {import('./layout.js').Rect} Rect
 */

/** Across the top of a menu screen: the way back on the left, the heading in the middle. */
export const TOP_BAR = Object.freeze({ back: Object.freeze({ x: 32, y: 28, w: 164, h: 50 }), titleY: 30, subY: 86 });

/** The home: the name, the menu under it on the left, what was won at the bottom; the land turns behind. */
export const HOME = Object.freeze({
    x: 76,
    logoY: 40,
    menuY: 276,
    tagline: 430,
    button: Object.freeze({ w: 340, h: 54, gap: 10 }),
    progress: Object.freeze({ x: 76, y: 612, w: 440, h: 76 }),
    language: Object.freeze({ x: WORLD.width - 232, y: 24, w: 208, h: 46 }),
});

/** The home's `i`th button. @returns {Rect} */
export function homeButton(i) {
    const { x, menuY, button } = HOME;
    return { x, y: menuY + i * (button.h + button.gap), w: button.w, h: button.h };
}

/** A box in the middle of the screen (the pause, the end of a game, a question). */
export const DIALOG = Object.freeze({ w: 520, button: Object.freeze({ w: 320, h: 52, gap: 10 }), pad: 30 });

/** The dialog's box for a body this tall and this many buttons. @returns {Rect} */
export function dialogRect(body, buttons) {
    const { button, pad } = DIALOG;
    const h = pad + 54 + body + buttons * (button.h + button.gap) + pad - button.gap;
    return { x: (WORLD.width - DIALOG.w) / 2, y: Math.round((WORLD.height - h) / 2), w: DIALOG.w, h };
}

/** The dialog's buttons, stacked at its bottom. @param {Rect} rect @returns {Rect[]} */
export function dialogButtons(rect, count) {
    const { button, pad } = DIALOG;
    const x = rect.x + (rect.w - button.w) / 2;
    const bottom = rect.y + rect.h - pad;
    return Array.from({ length: count }, (_, i) => ({ x, y: bottom - (count - i) * (button.h + button.gap) + button.gap, w: button.w, h: button.h }));
}

/** The settings: a panel of rows, a name on the left and its control on the right. */
export const SETTINGS = Object.freeze({ x: 300, y: 128, w: 680, rowY: 146, row: 66, pad: 30 });

/** The settings' panel round `count` rows: as much room below the last as above the first. @returns {Rect} */
export function settingsPanel(count) {
    const { x, y, w, rowY, row } = SETTINGS;
    return { x, y, w, h: 2 * (rowY - y) + count * row };
}

/** The settings' `i`th row. @returns {Rect} */
export function settingsRow(i) {
    const { x, w, rowY, row, pad } = SETTINGS;
    return { x: x + pad, y: rowY + i * row, w: w - 2 * pad, h: row };
}

/** A control at the right end of a row, `w` wide. @param {Rect} row @returns {Rect} */
export function rowControl(row, w, h = 46, fromRight = 0) {
    return { x: row.x + row.w - w - fromRight, y: row.y + (row.h - h) / 2, w, h };
}

/** "How to play": a picture on the left, the words on the right, the pages at the bottom. */
export const HOWTO = Object.freeze({
    x: 120, y: 118, w: 1040, h: 548,
    tabs: Object.freeze({ y: 136, h: 42, gap: 8 }),
    art: Object.freeze({ x: 150, y: 200, w: 400, h: 360 }),
    text: Object.freeze({ x: 590, y: 212, w: 540 }),
    nav: Object.freeze({ y: 594, w: 180, h: 50 }),
});

/** The tab of the `i`th of `n` pages, in a row across the panel's top. @returns {Rect} */
export function howtoTab(i, n) {
    const { tabs } = HOWTO;
    const w = (HOWTO.w - 60 - (n - 1) * tabs.gap) / n;
    return { x: HOWTO.x + 30 + i * (w + tabs.gap), y: tabs.y, w, h: tabs.h };
}

/** The Codex opened from the home: the game's panel, moved to the middle. */
export const CODEX_SHIFT = Object.freeze({ x: 208, y: 0 });

/** How tall each dialog's words are, above its buttons. */
export const DIALOG_BODY = Object.freeze({ pause: 56, victory: 190, defeat: 108, confirm: 84 });

/** A question's two answers, side by side at the dialog's bottom: no, then yes. @param {Rect} rect @returns {Rect[]} */
export function dialogPair(rect) {
    const { button, pad } = DIALOG;
    const w = (rect.w - 2 * pad - 14) / 2;
    const y = rect.y + rect.h - pad - button.h;
    return [{ x: rect.x + pad, y, w, h: button.h }, { x: rect.x + pad + w + 14, y, w, h: button.h }];
}
