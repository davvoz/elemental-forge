import assert from 'node:assert/strict';
import test from 'node:test';
import { perform } from '../js/game/app/actions.js';
import { EXTRACT_EVERY } from '../js/game/config/tuning.js';
import { tutorialStep } from '../js/game/app/tutorial.js';
import { siteKind } from '../js/game/sim/world.js';
import { byAction, centre, makeApp, memorySlot, pressWidget, tap } from './support/drive.js';

const newSlots = () => ({ gameSlot: memorySlot(), settingsSlot: memorySlot() });

/** A new player's first game, the guide on. */
function firstGame(slots = newSlots()) {
    const { app } = makeApp(slots, { tutorial: true });
    app.newGame('valley');
    return app;
}

/** Does what the step points at, the way a player would: a press on it. */
function follow(app, step) {
    if (step.ack) return pressWidget(app, (w) => w.id === 'tutorialNext');
    const { target } = step;
    if ('tile' in target) return tap(app, app.iso.seen(target.tile.x, target.tile.y));
    if ('widget' in target) return pressWidget(app, (w) => w.id === target.widget);
    if ('action' in target) return pressWidget(app, byAction(target.action));
    // the stores: the first material that can still go in
    return pressWidget(app, (w) => w.kind === 'material' && w.enabled !== false);
}

/** The node a step points at, if it points at a tile. */
const nodeShown = (app, step) => (step.target && 'tile' in step.target ? app.grid.tiles[step.target.tile.y][step.target.tile.x].node : null);

/** What a step must say or show, past pointing at something. */
function checkStep(app, step) {
    assert.ok(step.ack || step.target, `${step.key} points at something`);
    const node = nodeShown(app, step);
    if (step.key === 'woodPick') assert.equal(node, 'tree', 'Wood first');
    if (step.key === 'stonePick') assert.equal(node, 'rock', 'then Stone');
    if (step.id === 'outposts') {
        assert.equal(app.state.unlocked.outpost, true, 'the two extractors have opened the outposts');
        assert.ok(node && !['tree', 'rock'].includes(node), 'the guide shows a resource only an outpost reaches');
        assert.match(step.text, /6/, 'and says what an outpost costs');
    }
    if (step.key === 'towerShort') assert.match(step.text, /\d/, 'it says what is missing');
}

/** The player waits for the extractors to gather. */
function waitForExtractors(app) {
    for (let tick = 0; tick < EXTRACT_EVERY * 60; tick++) app.update(1 / 60);
}

test('the guide leads a new player through a first game by its own pointers, holding the first wave until it is called', () => {
    const app = firstGame();
    assert.equal(app.ui.notices.length, 0, 'the guide says what the starting message would');
    const walked = [];
    for (let step = tutorialStep(app); step && walked.length < 40; step = tutorialStep(app)) {
        walked.push(step.key);
        const { tick, wave } = app.state;
        const timer = wave.timer;
        app.update(1 / 60);
        assert.ok(app.state.tick > tick, `${step.key}: the world goes on`);
        assert.equal(app.state.wave.timer === timer, step.hold, `${step.key}: the first wave ${step.hold ? 'waits' : 'comes on'}`);
        checkStep(app, step);
        if (step.key === 'towerShort') waitForExtractors(app);
        else follow(app, step);
    }
    assert.deepEqual(walked, [
        'welcome', 'portal', 'woodPick', 'woodBuild', 'stonePick', 'stoneBuild', 'outposts', 'stores', 'forgeOpen', 'forgePick', 'forgePick', 'forgeFuse', 'close',
        'towerSite', 'towerOpen', 'towerPick', 'towerSlot', 'towerPick', 'towerSlot', 'towerPick', 'towerShort', 'towerBuild', 'wave', 'end',
    ]);
    assert.ok(app.state.buildings.some((b) => b.kind === 'tower'), 'a tower stands');
    assert.ok(app.state.wave.number > 0, 'the first wave is on');
    assert.equal(app.settings.tutorial.done, true);
});

test('a new player is in the guided game at once, in the first world; back there while the guide lasts, at the home once it is over', () => {
    const slots = newSlots();
    const { app } = makeApp(slots, { tutorial: true });
    assert.equal(app.screen, 'play', 'no menu in front');
    assert.equal(app.state.worldId, 'valley');
    assert.equal(tutorialStep(app).id, 'welcome');
    assert.equal(app.halted, false, 'play has started');
    pressWidget(app, (w) => w.id === 'tutorialNext');
    const seed = app.state.seed;
    app.save();

    const { app: again } = makeApp(slots, { tutorial: true });
    assert.equal(again.screen, 'play', 'the guide not over: straight back in');
    assert.equal(again.state.seed, seed, 'the same game');
    assert.equal(tutorialStep(again).id, 'portal');
    pressWidget(again, (w) => w.id === 'tutorialSkip');
    assert.equal(makeApp(slots, { tutorial: true }).app.screen, 'home', 'skipped: the home, as for anyone who knows the game');
});

test('the guide is kept: read steps stay read after a reload, and skipped it is gone (the hints are not)', () => {
    const slots = newSlots();
    const app = firstGame(slots);
    pressWidget(app, (w) => w.id === 'tutorialNext');
    app.save();
    const { app: again } = makeApp(slots, { tutorial: true });
    again.continueGame();
    assert.equal(tutorialStep(again).id, 'portal', 'the welcome was read');
    pressWidget(again, (w) => w.id === 'tutorialSkip');
    assert.equal(tutorialStep(again), null);
    assert.equal(makeApp(slots, { tutorial: true }).app.settings.tutorial.done, true, 'skipped for good');
});

test('a step done out of turn is passed by, and a "Next" pressed twice reads only one step', () => {
    const app = firstGame();
    const next = app.widgets().find((w) => w.id === 'tutorialNext');
    app.press(centre(next.rect));
    perform(app, next.action);
    assert.equal(tutorialStep(app).id, 'portal', 'the second "Next" (for the welcome) does not pass the portal');
    // the player builds the Stone extractor before being told, then the Wood one
    pressWidget(app, (w) => w.id === 'tutorialNext');
    buildExtractorOn(app, 'rock');
    assert.equal(tutorialStep(app).id, 'wood', 'Wood is still to do');
    buildExtractorOn(app, 'tree');
    assert.equal(tutorialStep(app).id, 'outposts', 'the step of the Stone extractor is passed by');
});

/** Builds an extractor on the first free `node` of the land. */
function buildExtractorOn(app, node) {
    for (let y = 0; y < app.grid.height; y++) {
        for (let x = 0; x < app.grid.width; x++) {
            if (siteKind(app.state, x, y) !== 'extractor' || app.grid.tiles[y][x].node !== node) continue;
            app.ui.selection = { kind: 'tile', x, y };
            pressWidget(app, byAction('extractor'));
            return;
        }
    }
    throw new Error(`no ${node} on the land`);
}

test('the guide again from how to play: from the start, in the game left off', () => {
    const { app } = makeApp(newSlots());
    app.newGame('valley');
    app.openScreen('pause');
    app.openScreen('howto');
    pressWidget(app, byAction('tutorialReplay'));
    assert.equal(app.screen, 'play');
    assert.equal(tutorialStep(app).id, 'welcome');
});

test('the codex covers the whole screen: only its tabs and close button, the guide waiting under it', () => {
    const app = firstGame();
    assert.ok(app.widgets().some((w) => w.id === 'tutorialSkip'), 'the guide is on');
    pressWidget(app, byAction('openCodex'));
    const ids = app.widgets().map((w) => w.id);
    assert.deepEqual(ids, ['codexTab:reactions', 'codexTab:properties', 'codexTab:enemies', 'close'], 'nothing of the game under it can be pressed');
    assert.ok(tutorialStep(app), 'the guide is still where it was');
    pressWidget(app, (w) => w.id === 'close');
    assert.equal(app.ui.panel, null);
    assert.ok(app.widgets().some((w) => w.id === 'tutorialSkip'), 'and shows again once it is closed');
    assert.ok(app.widgets().some((w) => w.kind === 'material'), 'the stores too');
});
