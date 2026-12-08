import assert from 'node:assert/strict';
import { test } from 'node:test';
import { playGame } from './support/bot.js';

/**
 * The difficulty's shape, played by the bots (tests/support/bot.js): the
 * first waves are for learning, the last ones press hard, and a player who
 * forges and chooses well wins.
 */
const smith = playGame('smith');
const plain = playGame('plain');

test('a player who forges and chooses wins the valley', () => {
    assert.equal(smith.won, true, JSON.stringify(smith));
});

test('the first waves are gentle: nobody gets near the Heart', () => {
    for (const game of [smith, plain]) assert.ok(game.reach.slice(0, 8).every((r) => r < 75), game.reach.join(' '));
});

/** How far the last waves get against the bots: past two thirds of the way (lowered from 80 once the final battle got fairer to people). */
const LAST_WAVES_REACH = 70;

test('the last waves press: they get most of the way', () => {
    for (const game of [smith, plain]) assert.ok(Math.max(...game.reach.slice(12, 15)) >= LAST_WAVES_REACH, game.reach.join(' '));
});

const marsh = playGame('smith', { worldId: 'marsh' });

test('the marsh: a player who forges and chooses wins it, the first waves do not reach the Heart, the last ones press', () => {
    assert.equal(marsh.won, true, JSON.stringify(marsh));
    assert.ok(marsh.reach.slice(0, 8).every((r) => r < 100), marsh.reach.join(' '));
    assert.ok(Math.max(...marsh.reach.slice(12, 15)) >= LAST_WAVES_REACH, marsh.reach.join(' '));
});
