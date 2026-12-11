import { SHEET, WORLD } from './layout.js';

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

/**
 * "How to play", a sheet over the whole screen: its name and the pages' tabs
 * across the top, the picture on the left (drawn in a box ART_BOX big and
 * scaled to fill `art`), the words on the right, the way through at the bottom.
 */
export const HOWTO = Object.freeze({
    ...SHEET,
    tabs: Object.freeze({ y: SHEET.y + 10, w: 150, h: 40, gap: 8, right: SHEET.x + SHEET.w - 70 }),
    art: Object.freeze({ x: SHEET.x + 24, y: SHEET.y + 72, w: 520, h: 502 }),
    text: Object.freeze({ x: SHEET.x + 588, y: SHEET.y + 90, w: 620 }),
    nav: Object.freeze({ y: SHEET.y + SHEET.h - 78, w: 200, h: 54, side: 24 }),
});

/** The size the pictures are drawn at, before they are scaled to fill HOWTO.art. */
export const ART_BOX = Object.freeze({ w: 400, h: 360 });

/** The tab of the `i`th of `n` pages, in a row ending left of the close button. @returns {Rect} */
export function howtoTab(i, n) {
    const { tabs } = HOWTO;
    return { x: tabs.right - (n - i) * (tabs.w + tabs.gap), y: tabs.y, w: tabs.w, h: tabs.h };
}

/** How tall each dialog's words are, above its buttons. */
export const DIALOG_BODY = Object.freeze({ pause: 56, victory: 190, defeat: 108, confirm: 84 });

/** A question's two answers, side by side at the dialog's bottom: no, then yes. @param {Rect} rect @returns {Rect[]} */
export function dialogPair(rect) {
    const { button, pad } = DIALOG;
    const w = (rect.w - 2 * pad - 14) / 2;
    const y = rect.y + rect.h - pad - button.h;
    return [{ x: rect.x + pad, y, w, h: button.h }, { x: rect.x + pad + w + 14, y, w, h: button.h }];
}
