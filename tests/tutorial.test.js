import assert from 'node:assert/strict';
import test from 'node:test';
import { perform } from '../js/game/app/actions.js';
import { tutorialStep } from '../js/game/app/tutorial.js';
import { siteKind } from '../js/game/sim/world.js';
import { byAction, centre, makeApp, memorySlot, pressWidget } from './support/drive.js';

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
    if ('tile' in target) return app.press(app.iso.seen(target.tile.x, target.tile.y));
    if ('widget' in target) return pressWidget(app, (w) => w.id === target.widget);
    if ('action' in target) return pressWidget(app, byAction(target.action));
    // the stores: the first material that can still go in
    return pressWidget(app, (w) => w.kind === 'material' && w.enabled !== false);
}

test('the guide leads a new player through a first game by its own pointers, holding the world until the first wave is called', () => {
    const app = firstGame();
    assert.equal(app.ui.notices.length, 0, 'the guide says what the starting message would');
    const walked = [];
    for (let step = tutorialStep(app); step && walked.length < 40; step = tutorialStep(app)) {
        walked.push(step.key);
        const tick = app.state.tick;
        app.update(1 / 60);
        assert.equal(app.state.tick === tick, step.hold, `${step.key}: the world ${step.hold ? 'waits' : 'runs'}`);
        assert.ok(step.ack || step.target, `${step.key} points at something`);
        follow(app, step);
    }
    assert.deepEqual(walked, [
        'welcome', 'portal', 'extractorPick', 'extractorBuild', 'stores', 'forgeOpen', 'forgePick', 'forgePick', 'forgeFuse', 'close',
        'towerSite', 'towerOpen', 'towerPick', 'towerSlot', 'towerPick', 'towerSlot', 'towerPick', 'towerBuild', 'wave', 'end',
    ]);
    assert.ok(app.state.buildings.some((b) => b.kind === 'tower'), 'a tower stands');
    assert.ok(app.state.wave.number > 0, 'the first wave is on');
    assert.equal(app.settings.tutorial.done, true);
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
    // the player builds an extractor before being told
    const site = freeNode(app);
    app.ui.selection = { kind: 'tile', ...site };
    pressWidget(app, byAction('extractor'));
    pressWidget(app, (w) => w.id === 'tutorialNext');
    assert.equal(tutorialStep(app).id, 'stores', 'the step of the extractor is passed by');
});

/** A node an extractor can stand on. */
function freeNode(app) {
    for (let y = 0; y < app.grid.height; y++) {
        for (let x = 0; x < app.grid.width; x++) if (siteKind(app.state, x, y) === 'extractor') return { x, y };
    }
    throw new Error('no node on the land');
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
