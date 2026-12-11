import { freshCamera } from './camera.js';
import { createNav } from './nav.js';

/**
 * What the screen is doing, apart from the world: which panel is open, what
 * is selected, what sits in the forge's and the tower's slots, the speed,
 * the pause, the messages. Plain data; changed by app/actions.js.
 *
 * @typedef {null | {kind: 'tile', x: number, y: number} | {kind: 'building', id: number}
 *   | {kind: 'enemy', id: number} | {kind: 'material', id: string}
 *   | {kind: 'copy', materials: string[], from: number}} Selection the thing chosen; `copy`: a tower's
 *   materials held, to build the same on each free tile pressed
 * @typedef {Object} UiState
 * @property {import('./nav.js').Nav} nav the screens, the one in front last (app/nav.js)
 * @property {null|'forge'|'tower'|'codex'} panel the game's panel open over the valley
 * @property {Selection} selection
 * @property {(string|null)[]} forgeSlots
 * @property {(string|null)[]} towerSlots
 * @property {{x: number, y: number}|null} towerSite
 * @property {number} activeSlot the tower slot the next material goes into
 * @property {object|null} lastForge what the forge made last
 * @property {number} storePage
 * @property {'reactions'|'properties'|'enemies'} codexPage the codex's page: the reactions (found or not), the properties, or the enemies
 * @property {number} speed 1 or 2
 * @property {boolean} paused the world waits; the player can still forge and build
 * @property {number} turn the valley's quarter turns the view is heading for (any whole number: the way it went is kept)
 * @property {number} angle how far the view is turned now (radians), easing towards `turn`
 * @property {import('./camera.js').Camera} camera how much the valley is enlarged and moved (app/camera.js)
 * @property {{text: string, colour: string, count: number}[]} notices what happened, oldest first, until the player closes them
 * @property {{text: string, colour: string, age: number}[]} toasts the answers to a press (why not), gone in a few seconds
 * @property {{x: number, y: number}|null} hoverTile
 * @property {string|null} hoverWidget
 * @property {number} howtoPage the page of "how to play" open
 */

/** @returns {UiState} */
export function createUi(screen = 'home') {
    return {
        nav: createNav(screen),
        panel: null,
        selection: null,
        forgeSlots: [null, null, null],
        towerSlots: [null, null, null],
        towerSite: null,
        activeSlot: 0,
        lastForge: null,
        storePage: 0,
        codexPage: 'reactions',
        speed: 1,
        paused: false,
        turn: 0,
        angle: 0,
        camera: freshCamera(),
        notices: [],
        toasts: [],
        hoverTile: null,
        hoverWidget: null,
        howtoPage: 0,
    };
}

/** The forge's slots with one more material: into the first free one, or in place of the last. @returns {(string|null)[]} */
export function placeInForge(slots, count, id) {
    const out = [...slots];
    const free = out.slice(0, count).indexOf(null);
    out[free >= 0 ? free : count - 1] = id;
    return out;
}

/** The tower's slots with a material in the chosen one. @returns {(string|null)[]} */
export function placeInTower(slots, active, id) {
    const out = [...slots];
    out[active] = id;
    return out;
}

/** The materials sitting in the open panel's slots, already spoken for. @param {UiState} ui @returns {string[]} */
export function inSlots(ui) {
    if (ui.panel === 'forge') return ui.forgeSlots.filter(Boolean);
    if (ui.panel === 'tower') return ui.towerSlots.filter(Boolean);
    return [];
}

/** The materials in the stores, in the order shown: base first, then as discovered. */
export function storeOrder(state) {
    const base = Object.values(state.materials).filter((m) => m.base).map((m) => m.id);
    const made = state.codex.materials;
    return [...base, ...made].filter((id) => (state.stock[id] ?? 0) > 0);
}
