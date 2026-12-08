import assert from 'node:assert/strict';
import test from 'node:test';
import { App } from '../js/game/app/App.js';
import { perform } from '../js/game/app/actions.js';
import { hintFor } from '../js/game/app/hints.js';
import { siteKind } from '../js/game/sim/world.js';

/**
 * The app driven the way a player drives it: presses on the widgets it lays
 * out and on the valley, keys, and time passing. Effects and sound are
 * stand-ins; the saved slots live in memory.
 */
function memorySlot(value = null) {
    return { value, load() { return this.value; }, save(v) { this.value = v; } };
}

function makeApp(slots = { gameSlot: memorySlot(), settingsSlot: memorySlot() }, options = {}) {
    const played = [];
    const parts = {
        effects: { add() {}, update() {} },
        audio: { play: (name) => played.push(name), setMuted() {} },
    };
    const app = new App(parts, slots, options);
    return { app, played, slots };
}

function centre(rect) {
    return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
}

/** Presses the widget that matches, through its place on screen. */
function pressWidget(app, match) {
    const widget = app.widgets().find(match);
    assert.ok(widget, 'the widget is on screen');
    assert.equal(app.widgetAt(centre(widget.rect))?.id, widget.id, `${widget.id} is not covered by another widget`);
    app.press(centre(widget.rect));
}

const byAction = (type, extra = {}) => (w) => w.action?.type === type && Object.entries(extra).every(([k, v]) => w.action[k] === v);

function firstSite(app) {
    for (let y = 0; y < app.grid.height; y++) {
        for (let x = 0; x < app.grid.width; x++) if (siteKind(app.state, x, y) === 'site') return { x, y };
    }
    throw new Error('no free site in the territory');
}

test('no hint once the game is over', () => {
    const { app } = makeApp();
    app.newGame();
    assert.ok(hintFor(app.state, app.ui));
    app.state.outcome = 'lost';
    assert.equal(hintFor(app.state, app.ui), null);
});

test('the title card starts a new game', () => {
    const { app } = makeApp();
    assert.equal(app.ui.screen, 'title');
    assert.ok(app.halted);
    pressWidget(app, byAction('newGame'));
    assert.equal(app.ui.screen, 'play');
    assert.equal(app.halted, false);
    assert.equal(app.ui.toasts.length, 1);
});

test('forging through the panel: open, fill two slots, fuse', () => {
    const { app, played } = makeApp();
    app.newGame();
    pressWidget(app, byAction('openForge'));
    assert.equal(app.ui.panel, 'forge');
    const before = { ...app.state.stock };
    pressWidget(app, byAction('material', { id: 'water', into: 'forge' }));
    pressWidget(app, byAction('material', { id: 'fire', into: 'forge' }));
    pressWidget(app, byAction('fuse', { times: 1 }));
    assert.equal(app.state.stock.water, before.water - 1);
    assert.equal(app.state.stock.fire, before.fire - 1);
    assert.equal(app.state.codex.materials.length, 1);
    assert.ok(app.ui.lastForge, 'the panel shows what was made');
    assert.ok(app.state.codex.reactions.includes('steam'));
    assert.ok(played.includes('discover'), 'a first fusion sounds like a discovery');
});

test('building a tower: tap a free tile, open the tower panel, pick three, build', () => {
    const { app } = makeApp();
    app.newGame();
    const site = firstSite(app);
    app.press(app.iso.toScreen(site.x, site.y));
    assert.deepEqual(app.ui.selection, { kind: 'tile', x: site.x, y: site.y });
    pressWidget(app, byAction('openTower'));
    assert.equal(app.ui.panel, 'tower');
    for (const id of ['stone', 'wood', 'fire']) pressWidget(app, byAction('material', { id, into: 'tower' }));
    assert.deepEqual(app.ui.towerSlots, ['stone', 'wood', 'fire']);
    pressWidget(app, byAction('buildTower'));
    assert.equal(app.ui.panel, null);
    const towers = app.state.buildings.filter((b) => b.kind === 'tower');
    assert.equal(towers.length, 1);
    assert.equal(app.ui.selection?.id, towers[0].id);
});

test('an empty store greys the Fuse button, and fusing anyway says why', () => {
    const { app } = makeApp();
    app.newGame();
    app.state.stock.water = 0;
    app.ui.panel = 'forge';
    app.ui.forgeSlots = ['water', 'fire', null];
    const fuse = app.widgets().find(byAction('fuse', { times: 1 }));
    assert.equal(fuse.enabled, false);
    app.press(centre(fuse.rect));
    assert.equal(app.state.codex.materials.length, 0, 'a greyed button does nothing');
    perform(app, fuse.action);
    assert.equal(app.state.codex.materials.length, 0);
    assert.ok(app.ui.toasts.some((t) => t.colour === '#ff8a8a'));
});

test('back closes the panel, then drops the selection, then pauses; a pause stops the world', () => {
    const { app } = makeApp();
    app.newGame();
    app.key('KeyF');
    assert.equal(app.ui.panel, 'forge');
    app.back();
    assert.equal(app.ui.panel, null);
    app.ui.selection = { kind: 'tile', x: 0, y: 0 };
    app.back();
    assert.equal(app.ui.selection, null);
    app.back();
    assert.equal(app.ui.panel, 'pause');
    const tick = app.state.tick;
    app.update(1);
    assert.equal(app.state.tick, tick);
    app.key('Space');
    assert.equal(app.ui.panel, null);
    app.update(1 / 60);
    assert.ok(app.state.tick > tick);
});

test('the game and the sound setting survive a reload', () => {
    const { app, slots } = makeApp();
    app.newGame();
    app.ui.forgeSlots = ['water', 'fire', null];
    pressWidget(app, byAction('openForge'));
    pressWidget(app, byAction('fuse', { times: 1 }));
    app.toggleSound();
    app.save();
    const { app: again } = makeApp(slots);
    assert.ok(again.hasSave);
    assert.deepEqual(again.state.codex, app.state.codex);
    assert.deepEqual(again.state.stock, app.state.stock);
    assert.equal(again.settings.sound, false);
    assert.ok(again.widgets().some(byAction('continue')));
});

test('three minutes of play at top speed run clean and keep the toasts few', () => {
    const { app } = makeApp();
    app.newGame();
    app.key('KeyS');
    assert.equal(app.ui.speed, 2);
    app.key('KeyN');
    for (let i = 0; i < 60 * 180; i++) {
        app.update(1 / 60);
        assert.ok(app.ui.toasts.length <= 4);
        if (app.state.outcome) break;
    }
    assert.ok(app.state.wave.number >= 1);
});

test("the language: the browser's at first, then the one picked under the title card", () => {
    const { app, slots } = makeApp(undefined, { language: 'it' });
    assert.equal(app.settings.language, 'it');
    assert.ok(app.widgets().some((w) => w.label === 'Nuova partita'));
    pressWidget(app, byAction('language'));
    assert.equal(app.settings.language, 'en');
    assert.ok(app.widgets().some((w) => w.label === 'New game'));
    pressWidget(app, byAction('language'));
    app.newGame();
    assert.equal(app.ui.toasts[0].text, "L'ondata 1 arriva presto. Raccogli, forgia, costruisci.");
    const { app: again } = makeApp(slots, { language: 'en' });
    assert.equal(again.settings.language, 'it', "the choice outlasts the browser's");
    again.back();
    assert.ok(again.widgets().some(byAction('language')), 'the pause card has it too');
    again.ui.panel = null;
    again.state.stock.water = 0;
    again.ui.forgeSlots = ['water', 'fire', null];
    perform(again, { type: 'fuse', times: 1 });
    assert.equal(again.ui.toasts.at(-1).text, 'Materiali insufficienti.');
    makeApp();
});
