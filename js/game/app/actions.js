import { buildExtractor, buildOutpost, buildTower, callWave, dismantle, forge, forgeSlots } from '../sim/commands.js';
import { buildingAt } from '../sim/world.js';
import { placeInForge, placeInTower } from './uiState.js';

/**
 * What each pressed thing does: the actions of app/widgets.js, carried out
 * on the app (its world through the sim's commands, its screen state
 * directly). Failures come back as a short message on screen.
 *
 * @typedef {import('./App.js').App} App
 */

/** Into the forge, or into the tower's chosen slot (which stays chosen: trying one material after another there takes one tap each). */
function pickMaterial(app, { id, into }) {
    if (into === 'forge') app.ui.forgeSlots = placeInForge(app.ui.forgeSlots, forgeSlots(app.state), id);
    else if (into === 'tower') app.ui.towerSlots = placeInTower(app.ui.towerSlots, app.ui.activeSlot, id);
    else app.ui.selection = app.ui.selection?.kind === 'material' && app.ui.selection.id === id ? null : { kind: 'material', id };
    app.cue('tap');
}

function fuse(app, times) {
    const ids = app.ui.forgeSlots.slice(0, forgeSlots(app.state)).filter(Boolean);
    let made = null;
    for (let i = 0; i < times; i++) {
        const events = [];
        const result = forge(app.state, ids, events);
        if (!result.ok) {
            if (!made) app.refuse(result);
            break;
        }
        made = events[0];
        app.take(events);
    }
    if (made) app.ui.lastForge = made;
}

function openTower(app, { x, y }) {
    app.ui.towerSite = { x, y };
    app.ui.towerSlots = app.ui.towerSlots.map((id) => (id && (app.state.stock[id] ?? 0) > 0 ? id : null));
    const free = app.ui.towerSlots.indexOf(null);
    app.ui.activeSlot = free >= 0 ? free : 0;
    app.ui.panel = 'tower';
}

function towerSlot(app, { index }) {
    if (app.ui.activeSlot === index && app.ui.towerSlots[index]) app.ui.towerSlots[index] = null;
    app.ui.activeSlot = index;
    app.cue('tap');
}

function build(app) {
    const site = app.ui.towerSite;
    if (!site) return;
    const events = [];
    const result = buildTower(app.state, site.x, site.y, app.ui.towerSlots, events);
    if (!result.ok) {
        app.refuse(result);
        return;
    }
    app.take(events);
    app.ui.panel = null;
    app.ui.selection = { kind: 'building', id: buildingAt(app.state, site.x, site.y).id };
}

/**
 * Copying a tower: its three materials are held, and each free tile pressed
 * next gets the same tower, paid like any other, until something else is
 * chosen. Nothing is copied from a tower that is gone.
 */
function copyTower(app, { id }) {
    const tower = app.state.buildings.find((b) => b.id === id && b.kind === 'tower');
    if (!tower) return;
    app.ui.selection = { kind: 'copy', materials: [...tower.materials], from: id };
    app.cue('tap');
}

/** Builds the copy held on a free tile; the copy stays held for the next one. */
function placeCopy(app, { x, y }) {
    const held = app.ui.selection;
    if (held?.kind !== 'copy') return;
    command(app, (events) => buildTower(app.state, x, y, held.materials, events));
}

/** Runs a command that answers {ok, reason}, with its events. */
function command(app, run) {
    const events = [];
    const result = run(events);
    if (result.ok) app.take(events);
    else app.refuse(result);
    return result.ok;
}

const ACTIONS = {
    material: pickMaterial,
    clearForgeSlot: (app, { index }) => { app.ui.forgeSlots[index] = null; },
    clearForge: (app) => { app.ui.forgeSlots = [null, null, null]; },
    fuse: (app, { times }) => fuse(app, times),
    openForge: (app) => { app.ui.panel = app.ui.panel === 'forge' ? null : 'forge'; },
    openCodex: (app) => { app.ui.panel = app.ui.panel === 'codex' ? null : 'codex'; },
    codexPage: (app, { page }) => { app.ui.codexPage = page; },
    openTower,
    towerSlot,
    clearTower: (app) => {
        app.ui.towerSlots = [null, null, null];
        app.ui.activeSlot = 0;
    },
    buildTower: build,
    copyTower,
    placeCopy,
    cancelCopy: (app) => { app.ui.selection = null; },
    extractor: (app, { x, y }) => command(app, (events) => buildExtractor(app.state, x, y, events)),
    outpost: (app, { x, y }) => command(app, (events) => buildOutpost(app.state, x, y, events)),
    dismantle: (app, { id }) => {
        if (command(app, (events) => dismantle(app.state, id, events))) app.ui.selection = null;
    },
    callWave: (app) => command(app, (events) => callWave(app.state, events)),
    speed: (app) => { app.ui.speed = app.ui.speed === 1 ? 2 : 1; },
    turn: (app, { delta }) => app.turnView(delta),
    pause: (app) => { app.ui.paused = !app.ui.paused; },
    resume: (app) => app.resume(),
    menu: (app) => app.openScreen('pause'),
    close: (app) => { app.ui.panel = null; },
    closeNotice: (app) => { app.ui.notices.shift(); },
    closeNotices: (app) => { app.ui.notices = []; },
    page: (app, { delta }) => { app.ui.storePage = Math.max(0, app.ui.storePage + delta); },
    // the screens
    go: (app, { screen }) => app.openScreen(screen),
    back: (app) => app.back(),
    home: (app) => app.goHome(),
    worlds: (app) => app.goWorlds(),
    continue: (app) => app.continueGame(),
    newGame: (app) => app.newGame(),
    startWorld: (app, { id }) => app.newGame(id),
    keepGoing: (app) => app.closeScreen(),
    ask: (app, { ask, then }) => app.openScreen('confirm', { ask, then }),
    confirm: (app, { then }) => {
        app.closeScreen();
        perform(app, then);
    },
    howtoPage: (app, { page }) => { app.ui.howtoPage = page; },
    // the settings
    sound: (app) => app.toggleSound(),
    volume: (app, { delta }) => app.changeVolume(delta),
    hints: (app) => app.toggleHints(),
    // the first game's guide
    tutorialNext: (app, { id }) => app.tutorialRead(id),
    tutorialSkip: (app) => app.skipTutorial(),
    tutorialReplay: (app) => app.replayTutorial(),
    fullscreen: (app) => app.toggleFullscreen(),
    language: (app, { code }) => app.switchLanguage(code),
    resetProgress: (app) => app.resetProgress(),
};

/** @param {App} app @param {{type: string}} action */
export function perform(app, action) {
    const run = ACTIONS[action.type];
    if (!run) throw new Error(`unknown action ${action.type}`);
    run(app, action);
}
