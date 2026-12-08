import assert from 'node:assert/strict';
import test from 'node:test';
import { WORLD } from '../js/game/app/layout.js';
import { close, createNav, open, restart, root, settle, shows, top } from '../js/game/app/nav.js';
import { SCREENS } from '../js/game/app/screens/index.js';
import { HOWTO_PAGES } from '../js/game/app/screens/howto.js';
import { visibleLayers } from '../js/game/app/widgets.js';
import { VIEWS } from '../js/game/render/screens/index.js';
import { LANGUAGES, setLanguage } from '../js/game/text/i18n.js';
import { byAction, makeApp, memorySlot, pressWidget } from './support/drive.js';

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

test('on every screen, in every language, the widgets sit on the screen and (off the game) never cover each other', () => {
    for (const code of Object.keys(LANGUAGES)) {
        setLanguage(code);
        const { app } = makeApp(allSlots());
        const seen = visitAll(app);
        assert.deepEqual(Object.keys(seen).sort(), Object.keys(SCREENS).sort(), 'every screen visited');
        for (const [screen, widgets] of Object.entries(seen)) {
            for (const w of widgets) {
                const { x, y, w: width, h } = w.rect;
                assert.ok(x >= 0 && y >= 0 && x + width <= WORLD.width && y + h <= WORLD.height, `${code} ${screen}: ${w.id} on the screen`);
            }
            if (screen === 'play') continue;
            widgets.forEach((a, i) => widgets.slice(i + 1).forEach((b) => assert.ok(!overlap(a.rect, b.rect), `${code} ${screen}: ${a.id} and ${b.id} apart`)));
        }
    }
    setLanguage('en');
});

test('the home: continue where the game was left, or a new one; Enter presses the main button', () => {
    const slots = allSlots();
    const { app } = makeApp(slots);
    assert.ok(!app.widgets().some(byAction('continue')), 'nothing to continue at first');
    app.key('Enter');
    assert.equal(app.screen, 'worlds', 'with no game, the main button is a new one');
    app.newGame('valley');
    app.state.wave.number = 4;
    app.save();
    const { app: again } = makeApp(slots);
    assert.equal(again.screen, 'home');
    const resume = again.widgets().find(byAction('continue'));
    assert.match(resume.detail, /Ember Vale · Wave 4 \/ 15/);
    again.key('Enter');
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

test('how to play: a page at a time, by tab, button or arrow key; the last one goes back', () => {
    const { app } = makeApp(allSlots());
    pressWidget(app, byAction('go', { screen: 'howto' }));
    assert.equal(app.ui.howtoPage, 0);
    assert.equal(app.widgets().find((w) => w.id === 'howtoPrev').enabled, false);
    app.key('ArrowLeft');
    assert.equal(app.ui.howtoPage, 0, 'not before the first');
    app.key('ArrowRight');
    pressWidget(app, (w) => w.id === 'howtoNext');
    assert.equal(app.ui.howtoPage, 2);
    pressWidget(app, (w) => w.id === `howtoTab:${HOWTO_PAGES.at(-1)}`);
    app.key('ArrowRight');
    assert.equal(app.ui.howtoPage, HOWTO_PAGES.length - 1, 'not past the last');
    app.key('Enter');
    assert.equal(app.screen, 'home', 'Enter on the last page: got it');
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
