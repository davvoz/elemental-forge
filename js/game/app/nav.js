/**
 * Where the player is: a stack of screens, the one in front last. A screen
 * that goes over another (the pause, a question) leaves the one beneath
 * standing; a new start (the home, a game) clears the stack. Plain data,
 * changed only here.
 *
 * `fade` runs from 1, just changed, to 0, settled: the renderer eases the
 * screen in with it.
 *
 * @typedef {{id: string, [param: string]: any}} Entry
 * @typedef {{stack: Entry[], fade: number}} Nav
 */

/** How long a screen takes to come in, in seconds. */
export const FADE_TIME = 0.22;

/** @returns {Nav} */
export function createNav(id = 'home') {
    return { stack: [{ id }], fade: 1 };
}

/** The screen in front. @param {Nav} nav @returns {Entry} */
export const top = (nav) => nav.stack.at(-1);

/** The screen the stack starts from: the home, or the game. @param {Nav} nav */
export const root = (nav) => nav.stack[0].id;

/** Is a screen anywhere in the stack? @param {Nav} nav */
export const shows = (nav, id) => nav.stack.some((entry) => entry.id === id);

/** A screen in front of the others. @param {Nav} nav @param {string} id @param {Record<string, any>} [params] */
export function open(nav, id, params = {}) {
    nav.stack.push({ ...params, id });
    nav.fade = 1;
}

/** Back to the screen beneath. Returns false when there is none (the first stays). @param {Nav} nav */
export function close(nav) {
    if (nav.stack.length <= 1) return false;
    nav.stack.pop();
    nav.fade = 1;
    return true;
}

/** A new start: only these screens, the first at the bottom. @param {Nav} nav @param {...string} ids */
export function restart(nav, ...ids) {
    nav.stack = ids.map((id) => ({ id }));
    nav.fade = 1;
}

/** Time passes: the screen in front settles. @param {Nav} nav */
export function settle(nav, dt) {
    nav.fade = Math.max(0, nav.fade - dt / FADE_TIME);
}
