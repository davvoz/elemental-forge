/**
 * Where everything goes, in world units (the canvas is fitted round a
 * 1280 x 720 world, landscape). Pure numbers: the renderer draws in these
 * rectangles and the app reads presses against the same ones.
 *
 * A longer screen (a phone's) gets a wider world, up to MAX_WIDTH, never a
 * taller one: the parts are laid out for 1280 and each keeps to its side of
 * the wider world (ANCHOR), the valley taking the width in between.
 *
 * @typedef {{x: number, y: number, w: number, h: number}} Rect
 */
export const WORLD = Object.freeze({ width: 1280, height: 720 });

/** The widest the world grows (a 2.44:1 screen); past it, bars at the sides. */
export const MAX_WIDTH = 1760;

/** Which side a part keeps to as the world widens: it moves by this share of the width added. */
export const ANCHOR = Object.freeze({ left: 0, middle: 0.5, right: 1 });

/** How far a part keeping to `anchor` moves in a world `width` wide. */
export function pinned(width, anchor) {
    return Math.max(0, width - WORLD.width) * anchor;
}

/** The valley: the field's middle sits at (cx, cy). */
export const MAP = Object.freeze({ x: 0, y: 0, w: 936, h: 720, cx: 468, cy: 352 });

/** The valley in a world `width` wide: as wide as the width added, its field still in its middle. @returns {typeof MAP} */
export function mapArea(width) {
    const spare = pinned(width, 1);
    return { ...MAP, w: MAP.w + spare, cx: MAP.cx + spare / 2 };
}

/** The column on the right. */
export const SIDE = Object.freeze({
    header: Object.freeze({ x: 942, y: 8, w: 330, h: 156 }),
    stores: Object.freeze({ x: 942, y: 172, w: 330, h: 296 }),
    info: Object.freeze({ x: 942, y: 476, w: 330, h: 236 }),
});

/** The big panels (the forge, a tower) over the valley. */
export const PANEL = Object.freeze({ x: 36, y: 36, w: 864, h: 648 });

/** A page over the whole screen (the valley and the column), read and not played beside: the codex, how to play. */
export const SHEET = Object.freeze({ x: 24, y: 24, w: 1232, h: 672 });

/** The codex, a sheet. */
export const CODEX = SHEET;

/** The message at the top of the valley, waiting to be closed. */
export const NOTICE = Object.freeze({ x: 108, y: 10, w: 720, h: 84 });
/** Its 'close all' button, when more are waiting. */
export const NOTICE_CLOSE_ALL = Object.freeze({ x: NOTICE.x + NOTICE.w - 214, y: NOTICE.y + 21, w: 150, h: 42 });

/** The buttons that turn the valley, in its bottom left corner. */
export const TURN_LEFT = Object.freeze({ x: 14, y: 662, w: 46, h: 46 });
export const TURN_RIGHT = Object.freeze({ x: 66, y: 662, w: 46, h: 46 });

/** The first game's guide (app/tutorial.js), in the valley's bottom left corner, which the field leaves free. */
export const TUTORIAL_CARD = Object.freeze({ x: 14, y: 506, w: 352, h: 146 });

/** The strip at the bottom of the valley while the game is paused. */
export const PAUSE_BAR = Object.freeze({ x: 148, y: 650, w: 640, h: 60 });

/** The stores' grid. */
export const STORE_GRID = Object.freeze({ x: 954, y: 212, cell: 52, gap: 1, columns: 6, rows: 4 });
export const STORE_PAGE = STORE_GRID.columns * STORE_GRID.rows;

/** A material cell of the stores by its place on the page. @returns {Rect} */
export function storeCell(index) {
    const { x, y, cell, gap, columns } = STORE_GRID;
    const col = index % columns;
    const row = Math.floor(index / columns);
    return { x: x + col * (cell + gap), y: y + row * (cell + 4 + gap), w: cell, h: cell + 4 };
}

/** The forge's and the tower's slots: `count` big squares in a row, centred in the panel. @returns {Rect[]} */
export function slotRects(count, y = PANEL.y + 92, size = 104, gap = 56) {
    const width = count * size + (count - 1) * gap;
    const left = PANEL.x + (PANEL.w - width) / 2 - (count === 3 ? 0 : 60);
    return Array.from({ length: count }, (_, i) => ({ x: left + i * (size + gap), y, w: size, h: size }));
}

/** Where the tower panel's slots stand (their captions above them). */
export const TOWER_SLOT_Y = PANEL.y + 116;

/** Buttons in a row along a rectangle's bottom, right-aligned. @returns {Rect[]} */
export function bottomButtons(area, widths, h = 46, pad = 14) {
    const out = [];
    let right = area.x + area.w - pad;
    for (const w of [...widths].reverse()) {
        out.unshift({ x: right - w, y: area.y + area.h - h - pad, w, h });
        right -= w + 10;
    }
    return out;
}

/** Is a point inside a rectangle? */
export function inside(rect, p) {
    return p.x >= rect.x && p.x <= rect.x + rect.w && p.y >= rect.y && p.y <= rect.y + rect.h;
}

/** The choice of world: its cards in a row across the screen. */
const WORLD_CARD = Object.freeze({ w: 320, h: 360, gap: 28, y: 176 });

/** The card of the `i`th of `n` worlds. @returns {Rect} */
export function worldCardRect(i, n) {
    const total = n * WORLD_CARD.w + (n - 1) * WORLD_CARD.gap;
    return { x: (WORLD.width - total) / 2 + i * (WORLD_CARD.w + WORLD_CARD.gap), y: WORLD_CARD.y, w: WORLD_CARD.w, h: WORLD_CARD.h };
}
