import { COSTS } from '../config/tuning.js';
import { towerCost } from '../sim/commands.js';
import { gridFor, tileAt } from '../sim/grid.js';
import { missing } from '../sim/stock.js';
import { inTerritory, siteKind } from '../sim/world.js';
import { t } from '../text/i18n.js';
import { button, pin } from './controls.js';
import { costText } from './describe.js';
import { ANCHOR, SIDE, TUTORIAL_CARD, bottomButtons } from './layout.js';

/**
 * The first game's guide: a step at a time, a card saying what to do and a
 * ring round what to press. A Wood and a Stone extractor come first, as the
 * game wants them: together they open the outposts, which the guide then
 * shows. The steps follow the game itself: one already done (an extractor
 * built, a tower standing) is passed by, and one done
 * out of turn is done; those that only tell something wait for "Next". The
 * first wave waits too until it is called (`hold`). Pure: it reads the app.
 *
 * @typedef {import('./layout.js').Rect} Rect
 * @typedef {{widget: string} | {action: string} | {tile: {x: number, y: number}} | {rect: Rect, anchor: number}} Target
 *   what to press: a widget by id, the widget doing an action, a tile of the valley, or a part of the screen
 * @typedef {{id: string, number: number, total: number, key: string, text: string, target: Target|null, ack: boolean, hold: boolean}} Step
 *   `key`: which of the step's sayings (tutorial.<key>) fits the moment
 * @typedef {{done: boolean, seen: string[]}} Progress how far the player is: all done, and the steps read
 */

/** A new player's: nothing done, nothing read. @returns {Progress} */
export const freshTutorial = () => ({ done: false, seen: [] });

const STORES = Object.freeze({ rect: SIDE.stores, anchor: ANCHOR.right });

const has = (app, kind) => app.state.buildings.some((b) => b.kind === kind);

const extracts = (app, material) => app.state.buildings.some((b) => b.kind === 'extractor' && b.material === material);

/** The free tile nearest the Heart that passes `test` (stable: ties go to the first in reading order). */
function nearestToHeart(app, test) {
    const grid = gridFor(app.state.mapId);
    let best = null;
    let bestDistance = Infinity;
    for (let y = 0; y < grid.height; y++) {
        for (let x = 0; x < grid.width; x++) {
            const d = Math.hypot(x - grid.heart.x, y - grid.heart.y);
            if (d < bestDistance && test(x, y)) [best, bestDistance] = [{ x, y }, d];
        }
    }
    return best;
}

const beside = (grid, x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => tileAt(grid, x + dx, y + dy)?.ground === 'path');

/** A tower's place to suggest keeps this far from the Heart, not to stand in front of it. */
const CLEAR_OF_HEART = 2;

/** A tile selected where `kind` can be built ('extractor', 'site'), or null. */
function selectedSite(app, kind) {
    const s = app.ui.selection;
    return s?.kind === 'tile' && siteKind(app.state, s.x, s.y) === kind ? s : null;
}

/** A panel other than `wanted` is open: close it first. */
function closeFirst(app, wanted = null) {
    const { panel } = app.ui;
    return panel && panel !== wanted ? { text: 'close', target: { widget: 'close' } } : null;
}

/**
 * The way to an extractor on a `node` ('tree', 'rock'): the nearest such
 * node, then its button. `name` names the step's sayings (woodPick, woodBuild).
 */
const guideExtractor = (node, name) => (app) => {
    const shut = closeFirst(app);
    if (shut) return shut;
    const grid = gridFor(app.state.mapId);
    const isNode = (x, y) => siteKind(app.state, x, y) === 'extractor' && tileAt(grid, x, y).node === node;
    const s = selectedSite(app, 'extractor');
    if (s && isNode(s.x, s.y)) return { text: `${name}Build`, target: { action: 'extractor' } };
    const tile = nearestToHeart(app, isNode);
    return { text: `${name}Pick`, target: tile && { tile } };
};

/** The nodes the land round the Heart already holds. */
const HOME_NODES = Object.freeze(['tree', 'rock']);

/** The new resource (no tree, no rock) nearest the Heart beyond the land: what an outpost is for. */
function guideOutposts(app) {
    const grid = gridFor(app.state.mapId);
    const wild = (x, y) => {
        const { node } = tileAt(grid, x, y);
        return Boolean(node) && !HOME_NODES.includes(node) && !inTerritory(app.state, x, y);
    };
    const tile = nearestToHeart(app, wild);
    return { target: tile && { tile }, params: { cost: costText(app.state, COSTS.outpost) } };
}

function guideForge(app) {
    const shut = closeFirst(app, 'forge');
    if (shut) return shut;
    if (app.ui.panel !== 'forge') return { text: 'forgeOpen', target: { widget: 'forge' } };
    if (app.ui.forgeSlots.filter(Boolean).length < 2) return { text: 'forgePick', target: STORES };
    return { text: 'forgeFuse', target: { widget: 'fuse' } };
}

/** Three materials in: build, or, while the stores lack some, wait for the extractors (or change one). */
function guideTowerReady(app) {
    const short = missing(app.state.stock, towerCost(app.state, app.ui.towerSlots));
    if (Object.keys(short).length === 0) return { text: 'towerBuild', target: { widget: 'build' } };
    return { text: 'towerShort', target: STORES, params: { cost: costText(app.state, short) } };
}

function guideTowerPanel(app) {
    const slots = app.ui.towerSlots;
    if (slots.every(Boolean)) return guideTowerReady(app);
    if (!slots[app.ui.activeSlot]) return { text: 'towerPick', target: STORES };
    return { text: 'towerSlot', target: { widget: `towerSlot:${slots.indexOf(null)}` } };
}

function guideTower(app) {
    const shut = closeFirst(app, 'tower');
    if (shut) return shut;
    if (app.ui.panel === 'tower') return guideTowerPanel(app);
    if (selectedSite(app, 'site')) return { text: 'towerOpen', target: { action: 'openTower' } };
    const grid = gridFor(app.state.mapId);
    const apart = (x, y) => Math.hypot(x - grid.heart.x, y - grid.heart.y) >= CLEAR_OF_HEART;
    const tile = nearestToHeart(app, (x, y) => siteKind(app.state, x, y) === 'site' && beside(grid, x, y) && apart(x, y));
    return { text: 'towerSite', target: tile && { tile } };
}

/**
 * The steps in order: `ack` ones tell and wait for "Next"; the others are
 * done when `done` says, and `guide` points at the way there.
 */
const STEPS = Object.freeze([
    { id: 'welcome', ack: true, guide: (app) => ({ target: { tile: gridFor(app.state.mapId).heart } }) },
    { id: 'portal', ack: true, guide: (app) => ({ target: { tile: gridFor(app.state.mapId).routes[0].portal } }) },
    { id: 'wood', done: (app) => extracts(app, 'wood'), guide: guideExtractor('tree', 'wood') },
    { id: 'stone', done: (app) => extracts(app, 'stone'), guide: guideExtractor('rock', 'stone') },
    { id: 'outposts', ack: true, guide: guideOutposts },
    { id: 'stores', ack: true, guide: () => ({ target: STORES }) },
    { id: 'forge', done: (app) => app.state.stats.forged > 0, guide: guideForge },
    { id: 'tower', done: (app) => has(app, 'tower'), guide: guideTower },
    { id: 'wave', done: (app) => app.state.wave.number > 0, guide: () => ({ target: { widget: 'call' } }) },
    { id: 'end', ack: true, guide: () => ({ target: null }) },
]);

/** The first step after which the world no longer waits. */
const RUNS_FROM = STEPS.findIndex((s) => s.id === 'wave');

/**
 * Where the player is in the guide, or null: done (or skipped), or not in a
 * game. @param {import('./App.js').App} app @returns {Step|null}
 */
export function tutorialStep(app) {
    const progress = app.settings.tutorial;
    if (!progress || progress.done || app.state.outcome) return null;
    const index = STEPS.findIndex((s) => (s.ack ? !progress.seen.includes(s.id) : !s.done(app)));
    if (index < 0) return null;
    const step = STEPS[index];
    const { text = step.id, target, params } = step.guide(app);
    return {
        id: step.id, number: index + 1, total: STEPS.length, key: text, text: t(`tutorial.${text}`, params), target,
        ack: Boolean(step.ack), hold: index < RUNS_FROM,
    };
}

/** The step the screen shows: none while the codex covers it (the guide waits under it). @returns {Step|null} */
export function shownStep(app) {
    return app.ui.panel === 'codex' ? null : tutorialStep(app);
}

/** Where the card stands: in the valley's corner, or over the column's bottom while the forge or a tower is open. @returns {{rect: Rect, anchor: number}} */
export function tutorialCard(app) {
    const over = app.ui.panel === 'forge' || app.ui.panel === 'tower';
    return over ? { rect: SIDE.info, anchor: ANCHOR.right } : { rect: TUTORIAL_CARD, anchor: ANCHOR.left };
}

/** The card's buttons: "Next" on a step that only tells, and always the way out. */
export function tutorialWidgets(app) {
    const step = shownStep(app);
    if (!step) return [];
    const { rect, anchor } = tutorialCard(app);
    const last = step.number === step.total;
    if (!step.ack) {
        const [skip] = bottomButtons(rect, [100], 36, 12);
        return pin([button('tutorialSkip', skip, t('button.skip'), { type: 'tutorialSkip' })], anchor);
    }
    const [skip, next] = bottomButtons(rect, [100, 120], 36, 12);
    const forward = button('tutorialNext', next, t(last ? 'button.gotIt' : 'button.next'), { type: 'tutorialNext', id: step.id }, 'primary');
    return pin(last ? [forward] : [button('tutorialSkip', skip, t('button.skip'), { type: 'tutorialSkip' }), forward], anchor);
}
