import assert from 'node:assert/strict';
import test from 'node:test';
import { App } from '../js/game/app/App.js';
import { MAX_WIDTH, PANEL, SIDE, WORLD } from '../js/game/app/layout.js';
import { close, createNav, open, restart, root, settle, shows, top } from '../js/game/app/nav.js';
import { SCREENS } from '../js/game/app/screens/index.js';
import { HOWTO_PAGES } from '../js/game/app/screens/howto.js';
import { settingsRows } from '../js/game/app/screens/settings.js';
import { visibleLayers } from '../js/game/app/widgets.js';
import { VIEWS } from '../js/game/render/screens/index.js';
import { LANGUAGES, setLanguage } from '../js/game/text/i18n.js';
import { byAction, centre, makeApp, memorySlot, pressWidget, tap } from './support/drive.js';

/**
 * The screens and the way between them: the stack (app/nav.js), the home,
 * the menus, the pause, the end of a game, the questions, the settings.
 */

const allSlots = () => ({ gameSlot: memorySlot(), settingsSlot: memorySlot(), progressSlot: memorySlot() });

test('the stack: screens open over each other, close back down, the first stays, a restart clears it', () => {
    const nav = createNav();
    assert.equal(top(nav).id, 'home');
    open(nav, 'confirm', { ask: 'reset' });
    assert.deepEqual(top(nav), { id: 'confirm', ask: 'reset' });
    assert.ok(shows(nav, 'home'));
    assert.equal(nav.fade, 1);
    settle(nav, 1);
    assert.equal(nav.fade, 0, 'settled, and never below');
    assert.equal(close(nav), true);
    assert.equal(close(nav), false, 'the first screen stays');
    restart(nav, 'home', 'worlds');
    assert.deepEqual(nav.stack.map((e) => e.id), ['home', 'worlds']);
    assert.equal(root(nav), 'home');
});

test('every screen has its view, and every view its screen', () => {
    assert.deepEqual(Object.keys(VIEWS).sort(), Object.keys(SCREENS).sort());
});

/** Takes the app to each screen in turn, as a player would get there. */
function visitAll(app) {
    const seen = {};
    const look = () => { seen[app.screen] = app.widgets(); };
    look();
    for (const screen of ['worlds', 'codex', 'howto', 'settings']) {
        app.openScreen(screen);
        look();
        app.back();
    }
    app.openScreen('confirm', { ask: 'reset', then: { type: 'resetProgress' } });
    look();
    app.newGame('valley');
    look();
    app.back();
    look();
    app.resume();
    app.openScreen('victory');
    look();
    app.closeScreen();
    app.openScreen('defeat');
    look();
    return seen;
}

const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Every widget of a screen inside a world `width` wide, and (off the game) none covering another. */
function checkPlaced(where, screen, widgets, width) {
    for (const w of widgets) {
        const { x, y, w: ww, h } = w.rect;
        assert.ok(x >= 0 && y >= 0 && x + ww <= width && y + h <= WORLD.height, `${where}: ${w.id} on the screen`);
    }
    if (screen === 'play') return;
    widgets.forEach((a, i) => widgets.slice(i + 1).forEach((b) => assert.ok(!overlap(a.rect, b.rect), `${where}: ${a.id} and ${b.id} apart`)));
}

test('on every screen, in every language, on a 16:9 screen and the longest, the widgets sit on the screen and (off the game) never cover each other', () => {
    for (const code of Object.keys(LANGUAGES)) {
        for (const width of [WORLD.width, MAX_WIDTH]) {
            setLanguage(code);
            const { app } = makeApp(allSlots());
            app.resize(width);
            const seen = visitAll(app);
            assert.deepEqual(Object.keys(seen).sort(), Object.keys(SCREENS).sort(), 'every screen visited');
            for (const [screen, widgets] of Object.entries(seen)) checkPlaced(`${code} ${width} ${screen}`, screen, widgets, width);
        }
    }
    setLanguage('en');
});

test('a long screen: the column keeps to the right, the turning buttons to the left, the panel to the valley\'s middle, and the valley widens', () => {
    const { app } = makeApp(allSlots());
    app.newGame('valley');
    const byId = (id) => app.widgets().find((w) => w.id === id);
    const pressTile = (x, y) => {
        app.ui.selection = null;
        tap(app, app.iso.seen(x, y));
        return app.ui.selection;
    };
    const { heart } = app.grid;
    const narrow = { pause: byId('pause').rect, turn: byId('turnLeft').rect, picked: pressTile(heart.x + 1, heart.y) };
    assert.ok(narrow.picked, 'something is picked on a 16:9 screen');
    app.resize(MAX_WIDTH);
    const spare = MAX_WIDTH - WORLD.width;
    assert.equal(byId('pause').rect.x, narrow.pause.x + spare, 'the column moved to the right edge');
    assert.ok(byId('pause').rect.x + byId('pause').rect.w <= MAX_WIDTH - (WORLD.width - SIDE.header.x - SIDE.header.w), 'with the same margin');
    assert.deepEqual(byId('turnLeft').rect, narrow.turn, 'the turning buttons stay on the left');
    assert.equal(app.map.w, 936 + spare, 'the valley takes the width added');
    assert.equal(app.map.cx, 468 + spare / 2, 'its field in its middle');
    pressWidget(app, byAction('openForge'));
    const close = byId('close').rect;
    assert.equal(close.x, PANEL.x + PANEL.w - 58 + spare / 2, 'the panel sits in the valley\'s middle');
    app.back();
    assert.deepEqual(pressTile(heart.x + 1, heart.y), narrow.picked, 'a press on the wider valley finds the same tile');
});

test('the field is enlarged to fill the valley of a long screen, and only there; it still fits in it', () => {
    const { app } = makeApp(allSlots());
    for (const mapId of ['valley', 'marsh', 'gorge']) {
        app.newGame(mapId);
        app.resize(WORLD.width);
        assert.equal(app.iso.zoom, 1, `${mapId}: drawn as designed on a 16:9 screen`);
        app.resize(MAX_WIDTH);
        assert.ok(app.iso.zoom > 1.3, `${mapId}: bigger on a long one (${app.iso.zoom})`);
        const { width, height } = app.grid;
        const corners = [[-0.5, -0.5], [width - 0.5, -0.5], [width - 0.5, height - 0.5], [-0.5, height - 0.5]].map(([x, y]) => app.iso.seen(x, y));
        for (const c of corners) assert.ok(c.x > 0 && c.x < app.map.w && c.y > 0 && c.y < app.map.h, `${mapId}: the field's corners stay in the valley`);
    }
});

test('the menus keep to the middle of a long screen, the way back to the left, the language to the right', () => {
    const { app } = makeApp(allSlots());
    const narrow = app.widgets().find((w) => w.id === 'language').rect;
    app.resize(MAX_WIDTH);
    const spare = MAX_WIDTH - WORLD.width;
    assert.equal(app.widgets().find((w) => w.id === 'language').rect.x, narrow.x + spare);
    assert.equal(app.widgets().find((w) => w.id === 'play').rect.x, 76, 'the home\'s menu stays left');
    app.openScreen('settings');
    const back = app.widgets().find((w) => w.id === 'back');
    assert.equal(back.rect.x, 32, 'the way back, top left');
    const sound = app.widgets().find((w) => w.id === 'sound');
    app.resize(WORLD.width);
    assert.equal(sound.rect.x, app.widgets().find((w) => w.id === 'sound').rect.x + spare / 2, 'the settings in the middle');
});

test('a phone held upright: the game waits, presses do nothing, until it is turned', () => {
    const { app } = makeApp(allSlots());
    app.newGame('valley');
    const time = app.state.tick;
    app.resize(WORLD.width, true);
    assert.ok(app.halted);
    for (let i = 0; i < 30; i++) app.update(1 / 60);
    assert.equal(app.state.tick, time, 'the world waited');
    app.press(centre(app.widgets().find(byAction('openForge')).rect));
    assert.equal(app.ui.panel, null, 'presses wait too');
    app.resize(WORLD.width, false);
    app.update(1 / 60);
    assert.ok(app.state.tick > time, 'turned, it goes on');
});

test('no full-screen switch where the platform has its own (CrazyGames): the row is left out, the rest moves up', () => {
    const calls = [];
    const display = { canFullscreen: false, offered: false, setFullscreen: (on) => calls.push(on) };
    const app = new App({ effects: { add() {}, update() {} }, audio: { play() {}, setMuted() {} }, display }, allSlots(), { touch: true });
    app.openScreen('settings');
    assert.equal(app.offersFullscreen, false);
    assert.ok(!app.widgets().some((w) => w.id === 'fullscreen'));
    assert.ok(!settingsRows(app).includes('fullscreen'));
    const own = new App({ effects: { add() {}, update() {} }, audio: { play() {}, setMuted() {} }, display: { ...display, offered: true } }, allSlots());
    own.openScreen('settings');
    const hintsAt = (a) => a.widgets().find((w) => w.id === 'hints').rect.y;
    assert.ok(hintsAt(app) < hintsAt(own), 'the hints take the empty row');
    assert.deepEqual(calls, [], 'nothing asked of the browser');
});

test('the full screen: a switch in the settings, kept; greyed and saying why where the browser has none', () => {
    const calls = [];
    const slots = allSlots();
    const parts = (can) => ({ effects: { add() {}, update() {} }, audio: { play() {}, setMuted() {} }, display: { canFullscreen: can, setFullscreen: (on) => calls.push(on) } });
    const app = new App(parts(true), slots, { touch: true });
    assert.equal(app.settings.fullscreen, true, 'on at first on a phone');
    app.openScreen('settings');
    pressWidget(app, (w) => w.id === 'fullscreen');
    assert.deepEqual(calls, [false]);
    assert.equal(slots.settingsSlot.value.fullscreen, false, 'kept');
    assert.equal(new App(parts(true), slots).settings.fullscreen, false, 'after a reload too');
    const none = new App(parts(false), allSlots());
    none.openScreen('settings');
    const toggle = none.widgets().find((w) => w.id === 'fullscreen');
    assert.equal(toggle.enabled, false);
    none.press(centre(toggle.rect));
    assert.deepEqual(calls, [false], 'nothing asked of the browser');
    assert.ok(none.ui.toasts.some((t) => t.text.length > 0), 'it says why');
});

test('the home: continue where the game was left, or a new one, as its main button', () => {
    const slots = allSlots();
    const { app } = makeApp(slots);
    assert.ok(!app.widgets().some(byAction('continue')), 'nothing to continue at first');
    pressWidget(app, (w) => w.style === 'primary');
    assert.equal(app.screen, 'worlds', 'with no game, the main button is a new one');
    app.newGame('valley');
    app.state.wave.number = 4;
    app.save();
    const { app: again } = makeApp(slots);
    assert.equal(again.screen, 'home');
    const resume = again.widgets().find(byAction('continue'));
    assert.equal(resume.label, 'Continue · Wave 4', 'the wave beside the word, where there is room');
    assert.equal(resume.detail, 'Ember Vale', 'the world under it');
    pressWidget(again, (w) => w.style === 'primary');
    assert.equal(again.screen, 'play');
    assert.equal(again.state.wave.number, 4);
});

test('the pause: over the game, which waits; from it the settings and back, and the home', () => {
    const { app } = makeApp(allSlots());
    app.newGame('valley');
    app.back();
    assert.equal(app.screen, 'pause');
    assert.deepEqual(visibleLayers(app).map((l) => l.entry.id), ['play', 'pause'], 'the game stays drawn under it');
    pressWidget(app, byAction('go', { screen: 'settings' }));
    assert.equal(app.screen, 'settings');
    assert.deepEqual(visibleLayers(app).map((l) => l.entry.id), ['settings'], 'a whole screen hides the ones beneath');
    app.back();
    assert.equal(app.screen, 'pause');
    pressWidget(app, byAction('home'));
    assert.equal(app.screen, 'home');
    assert.ok(app.widgets().some(byAction('continue')), 'the game is kept');
    pressWidget(app, byAction('continue'));
    assert.equal(app.screen, 'play');
    assert.equal(app.halted, false);
});

test('restarting the world asks first: no keeps the game, yes starts it again', () => {
    const { app } = makeApp(allSlots());
    app.newGame('valley');
    app.state.wave.number = 6;
    app.openScreen('pause');
    pressWidget(app, byAction('ask', { ask: 'restart' }));
    assert.equal(app.screen, 'confirm');
    pressWidget(app, (w) => w.id === 'no');
    assert.equal(app.screen, 'pause');
    assert.equal(app.state.wave.number, 6);
    pressWidget(app, byAction('ask', { ask: 'restart' }));
    pressWidget(app, (w) => w.id === 'yes');
    assert.equal(app.screen, 'play');
    assert.equal(app.state.wave.number, 0);
});

test('the end of a game: a win stands over the game until the player goes on; a loss offers another try', () => {
    const { app } = makeApp(allSlots());
    app.newGame('valley');
    app.state.won = true;
    app.take([{ type: 'victory' }]);
    assert.equal(app.screen, 'victory');
    assert.ok(app.halted);
    app.back();
    assert.equal(app.screen, 'play', 'back goes on playing');
    app.take([{ type: 'defeat' }]);
    assert.equal(app.screen, 'defeat');
    app.back();
    assert.equal(app.screen, 'defeat', 'a loss waits for a choice');
    pressWidget(app, byAction('worlds'));
    assert.deepEqual(app.ui.nav.stack.map((e) => e.id), ['home', 'worlds'], 'the worlds, over the home');
    app.back();
    assert.ok(!app.widgets().some(byAction('continue')), 'a lost game is not there to continue');
});

test('the settings: sound, volume, hints and language are kept; wiping the progress asks, then starts afresh', () => {
    const slots = allSlots();
    const { app, volumes } = makeApp(slots);
    app.newGame('valley');
    app.state.won = true;
    app.save();
    app.goHome();
    pressWidget(app, byAction('go', { screen: 'settings' }));
    pressWidget(app, byAction('sound'));
    pressWidget(app, byAction('volume', { delta: -1 }));
    pressWidget(app, byAction('hints'));
    assert.deepEqual([app.settings.sound, app.settings.volume, app.settings.hints], [false, 0.7, false]);
    assert.equal(volumes.at(-1), 0.7);
    for (let i = 0; i < 12; i++) app.changeVolume(1);
    assert.equal(app.settings.volume, 1, 'never past full');
    assert.equal(app.widgets().find(byAction('volume', { delta: 1 })).enabled, false);
    const { app: again } = makeApp(slots);
    assert.deepEqual([again.settings.sound, again.settings.volume, again.settings.hints], [false, 1, false]);

    pressWidget(app, byAction('ask', { ask: 'reset' }));
    assert.equal(app.screen, 'confirm');
    pressWidget(app, (w) => w.id === 'yes');
    assert.equal(app.screen, 'home');
    assert.equal(app.hasSave, false);
    assert.deepEqual(slots.progressSlot.value.won, []);
    assert.equal(slots.gameSlot.value, null);
    assert.ok(!app.widgets().some(byAction('continue')));
});

test('how to play: a page at a time, by tab or button; the last one goes back', () => {
    const { app } = makeApp(allSlots());
    pressWidget(app, byAction('go', { screen: 'howto' }));
    assert.equal(app.ui.howtoPage, 0);
    assert.equal(app.widgets().find((w) => w.id === 'howtoPrev').enabled, false);
    pressWidget(app, (w) => w.id === 'howtoNext');
    pressWidget(app, (w) => w.id === 'howtoNext');
    assert.equal(app.ui.howtoPage, 2);
    pressWidget(app, (w) => w.id === `howtoTab:${HOWTO_PAGES.at(-1)}`);
    assert.equal(app.ui.howtoPage, HOWTO_PAGES.length - 1);
    assert.ok(!app.widgets().some((w) => w.id === 'howtoNext'), 'nothing past the last');
    pressWidget(app, (w) => w.id === 'howtoDone');
    assert.equal(app.screen, 'home', 'the last page: got it');
});

test('the Codex from the home shows what every game found, and closes back to the home', () => {
    const { app } = makeApp(allSlots());
    app.progress.reactions.push('combustion');
    pressWidget(app, byAction('go', { screen: 'codex' }));
    assert.equal(app.screen, 'codex');
    pressWidget(app, byAction('codexPage', { page: 'enemies' }));
    assert.equal(app.ui.codexPage, 'enemies');
    pressWidget(app, (w) => w.id === 'close');
    assert.equal(app.screen, 'home');
});
