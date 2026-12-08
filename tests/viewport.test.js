import assert from 'node:assert/strict';
import test from 'node:test';
import { MAX_WIDTH, WORLD } from '../js/game/app/layout.js';
import { Viewport } from '../js/render/Viewport.js';

/** The world fitted to screens of every shape: wider on a long one, never taller, clear of a notch. */

const fitted = (w, h, insets) => {
    const viewport = new Viewport(WORLD, { maxWidth: MAX_WIDTH });
    viewport.fit(w, h, 1, insets);
    return viewport;
};

test('a 16:9 screen shows the world as laid out, edge to edge', () => {
    const v = fitted(1280, 720);
    assert.deepEqual(v.world, WORLD);
    assert.equal(v.scale, 1);
    assert.equal(v.offsetX, 0);
});

test('a phone\'s long screen gets a wider world, as tall, filling it: no bars', () => {
    const v = fitted(968, 412);
    assert.equal(v.world.height, WORLD.height);
    assert.equal(v.world.width, Math.floor((720 * 968) / 412));
    assert.ok(Math.abs(v.world.width * v.scale - 968) < 1, 'edge to edge');
    const corner = v.toWorld(968, 412);
    assert.ok(Math.abs(corner.x - v.world.width) < 1 && Math.abs(corner.y - 720) < 1, 'the far corner is the world corner');
});

test('a screen longer than the widest world, and a squarer one, get bars', () => {
    const long = fitted(3000, 1000);
    assert.equal(long.world.width, MAX_WIDTH);
    assert.ok(long.offsetX > 0, 'bars at the sides');
    const square = fitted(1024, 768);
    assert.deepEqual(square.world, WORLD);
    assert.ok(square.offsetY > 0 && square.offsetX === 0, 'bars above and below');
});

test('a notch is kept clear: the world fits beside it, and presses still land where they are drawn', () => {
    const v = fitted(968, 412, { top: 0, right: 0, bottom: 0, left: 40 });
    assert.ok(v.offsetX >= 40, 'nothing under the notch');
    assert.ok(Math.abs(v.toWorld(v.offsetX, 0).x) < 1e-9, 'the world starts beside the notch');
    assert.ok(Math.abs(v.offsetX + v.world.width * v.scale - 968) < 1, 'up to the other edge');
});
