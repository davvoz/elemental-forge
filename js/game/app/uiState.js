/**
 * What the screen is doing, apart from the world: which panel is open, what
 * is selected, what sits in the forge's and the tower's slots, the speed,
 * the pause, the messages. Plain data; changed by app/actions.js.
 *
 * @typedef {null | {kind: 'tile', x: number, y: number} | {kind: 'building', id: number}
 *   | {kind: 'enemy', id: number} | {kind: 'material', id: string}} Selection
 * @typedef {Object} UiState
 * @property {'title'|'play'} screen
 * @property {null|'forge'|'tower'|'codex'|'menu'} panel
 * @property {Selection} selection
 * @property {(string|null)[]} forgeSlots
 * @property {(string|null)[]} towerSlots
 * @property {{x: number, y: number}|null} towerSite
 * @property {number} activeSlot the tower slot the next material goes into
 * @property {object|null} lastForge what the forge made last
 * @property {number} storePage
 * @property {number} speed 1 or 2
 * @property {boolean} paused the world waits; the player can still forge and build
 * @property {{text: string, colour: string, count: number}[]} notices what happened, oldest first, until the player closes them
 * @property {{text: string, colour: string, age: number}[]} toasts the answers to a press (why not), gone in a few seconds
 * @property {{x: number, y: number}|null} hoverTile
 * @property {string|null} hoverWidget
 * @property {boolean} victorySeen the victory card was shown
 */

/** @returns {UiState} */
export function createUi() {
    return {
        screen: 'title',
        panel: null,
        selection: null,
        forgeSlots: [null, null, null],
        towerSlots: [null, null, null],
        towerSite: null,
        activeSlot: 0,
        lastForge: null,
        storePage: 0,
        speed: 1,
        paused: false,
        notices: [],
        toasts: [],
        hoverTile: null,
        hoverWidget: null,
        victorySeen: false,
    };
}

/** The materials in the stores, in the order shown: base first, then as discovered. */
export function storeOrder(state) {
    const base = Object.values(state.materials).filter((m) => m.base).map((m) => m.id);
    const made = state.codex.materials;
    return [...base, ...made].filter((id) => (state.stock[id] ?? 0) > 0);
}
