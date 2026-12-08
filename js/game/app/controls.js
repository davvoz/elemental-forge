/**
 * The pieces every screen lays out its widgets with: buttons, icons,
 * switches. A widget is data (where it is, what it does, how it looks); the
 * renderer draws the list, and the app finds presses in the same list, so
 * the two never disagree.
 *
 * @typedef {import('./layout.js').Rect} Rect
 * @typedef {Object} Widget
 * @property {string} id
 * @property {'button'|'icon'|'material'|'slot'|'notice'|'world'|'toggle'} kind
 * @property {Rect} rect
 * @property {object|null} action
 * @property {string} [label]
 * @property {string} [style]
 * @property {boolean} [enabled]
 * @property {string|null} [why] said when a greyed widget is pressed
 * @property {string} [icon] a button's or an icon's picture (render/icons.js)
 * @property {string} [detail] a second, smaller line on a button
 * @property {boolean} [on] a switch's state
 * @property {string|null} [material]
 * @property {number} [count]
 * @property {boolean} [selected]
 * @property {string} [caption]
 * @property {string} [hint]
 * @property {{text: string, colour: string, count: number}} [notice]
 * @property {string} [world] a world card's world
 * @property {'won'|'open'|'locked'|'soon'} [status] how that world stands
 * @property {number} [anchor] the side it keeps to in a wider world (layout.js ANCHOR), when not its screen's
 */

/** @returns {Widget} */
export const button = (id, rect, label, action, style = 'secondary', enabled = true) => ({ id, kind: 'button', rect, label, action, style, enabled });

/** A button that can be pressed only when nothing is in the way; pressed anyway, it says what is (`why`). @returns {Widget} */
export const gated = (id, rect, label, action, style, why) => ({ ...button(id, rect, label, action, style, !why), why });

/** @returns {Widget} */
export const icon = (id, rect, name, action, enabled = true) => ({ id, kind: 'icon', rect, icon: name, action, enabled });

/** A switch, on or off; pressed, it does its action. @returns {Widget} */
export const toggle = (id, rect, on, action) => ({ id, kind: 'toggle', rect, on, action, enabled: true });

/** A button with a picture before its words, and perhaps a second line. @returns {Widget} */
export const iconButton = (id, rect, { label, icon: name, detail, action, style = 'secondary', enabled = true }) => ({ ...button(id, rect, label, action, style, enabled), icon: name, detail });

/** Widgets moved by an offset (a panel drawn somewhere else). @param {Widget[]} widgets @returns {Widget[]} */
export function shifted(widgets, { x, y }) {
    return widgets.map((w) => ({ ...w, rect: { ...w.rect, x: w.rect.x + x, y: w.rect.y + y } }));
}

/** Widgets that keep to a side of a wider world (layout.js ANCHOR). @param {Widget[]} widgets @returns {Widget[]} */
export function pin(widgets, anchor) {
    return widgets.map((w) => ({ ...w, anchor }));
}
