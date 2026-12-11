import assert from 'node:assert/strict';
import test from 'node:test';
import { createProgressReport } from '../js/game/app/report.js';
import { WORLDS } from '../js/game/config/worlds.js';
import { completedPercent, createProgress } from '../js/game/sim/progress.js';
import { makeApp, memorySlot } from './support/drive.js';

test('the share of the game done is the worlds won among the playable ones, whatever their number', () => {
    const progress = createProgress();
    assert.equal(completedPercent(progress), 0);
    progress.won.push(WORLDS[0].id, 'gone');
    assert.equal(completedPercent(progress), Math.round(100 / WORLDS.length), 'a world no longer in the game counts for nothing');
    progress.won = WORLDS.map((w) => w.id);
    assert.equal(completedPercent(progress), 100);
});

test('the platform hears the share done at the start and when it changes, and a celebration only for a world won the first time', () => {
    const heard = [];
    const report = createProgressReport({ happytime: () => heard.push('happytime'), reportCompletion: (p) => heard.push(p) });
    const { app } = makeApp({ gameSlot: memorySlot(), settingsSlot: memorySlot(), progressSlot: memorySlot() });
    const win = () => {
        app.newGame('valley');
        app.state.won = true;
        app.save();
        report(app);
    };
    report(app);
    report(app);
    assert.deepEqual(heard, [0], 'at the start, once');
    win();
    const share = Math.round(100 / WORLDS.length);
    assert.deepEqual(heard, [0, 'happytime', share]);
    win();
    assert.deepEqual(heard, [0, 'happytime', share], 'won again: nothing new');
    app.resetProgress();
    report(app);
    assert.deepEqual(heard, [0, 'happytime', share, 0], 'the progress wiped: back to nothing');
});

test('a player who comes back with worlds won hears no celebration, only the share done', () => {
    const progressSlot = memorySlot({ won: ['valley'], reactions: [], materials: [] });
    const { app } = makeApp({ gameSlot: memorySlot(), settingsSlot: memorySlot(), progressSlot });
    const heard = [];
    createProgressReport({ happytime: () => heard.push('happytime'), reportCompletion: (p) => heard.push(p) })(app);
    assert.deepEqual(heard, [Math.round(100 / WORLDS.length)]);
});
