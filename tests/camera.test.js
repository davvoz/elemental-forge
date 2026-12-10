import assert from 'node:assert/strict';
import test from 'node:test';
import { MAX_ZOOM, clampCamera, freshCamera, panBy, zoomAbout } from '../js/game/app/camera.js';
import { inside } from '../js/game/app/layout.js';
import { byAction, makeApp, pressWidget, tap } from './support/drive.js';

const AREA = Object.freeze({ w: 900, h: 700, cx: 450, cy: 350 });

/** Where a field point seen at `point` under `before` is seen under `after`. */
function seenAgain(before, after, point) {
    const d = { x: (point.x - AREA.cx - before.x) / before.zoom, y: (point.y - AREA.cy - before.y) / before.zoom };
    return { x: AREA.cx + after.x + d.x * after.zoom, y: AREA.cy + after.y + d.y * after.zoom };
}

test('the view enlarges about the point under the wheel or the fingers, which stays put', () => {
    const point = { x: 600, y: 250 };
    const zoomed = zoomAbout(freshCamera(), AREA, point, 2);
    assert.equal(zoomed.zoom, 2);
    const again = seenAgain(freshCamera(), zoomed, point);
    assert.ok(Math.abs(again.x - point.x) < 1e-9 && Math.abs(again.y - point.y) < 1e-9);
});

test('the view keeps between the whole valley and the most, and never moves off the field', () => {
    assert.deepEqual(zoomAbout(freshCamera(), AREA, { x: 100, y: 100 }, 0.5), freshCamera(), 'never smaller than the whole valley');
    assert.equal(zoomAbout(freshCamera(), AREA, { x: 450, y: 350 }, 100).zoom, MAX_ZOOM);
    assert.deepEqual(panBy(freshCamera(), AREA, 300, -200), freshCamera(), 'the whole valley does not move');
    const far = panBy({ zoom: 2, x: 0, y: 0 }, AREA, 10_000, -10_000);
    assert.deepEqual(far, { zoom: 2, x: AREA.w / 2, y: -AREA.h / 2 }, 'enlarged, it moves only as far as the field reaches');
    assert.deepEqual(clampCamera({ zoom: 1.5, x: 1000, y: 0 }, AREA), { zoom: 1.5, x: AREA.w / 4, y: 0 });
});

test('in the game: the wheel enlarges the valley, a drag moves it without choosing, a tap still chooses the tile under it', () => {
    const { app } = makeApp();
    app.newGame('valley');
    const site = { x: app.grid.heart.x + 2, y: app.grid.heart.y };
    const before = app.iso.seen(site.x, site.y);
    app.zoomView(before, 2);
    assert.equal(app.ui.camera.zoom, 2);
    const still = app.iso.seen(site.x, site.y);
    assert.ok(Math.hypot(still.x - before.x, still.y - before.y) < 1e-6, 'the tile under the wheel stays under it');

    app.press(still);
    app.drag({ x: still.x + 40, y: still.y + 10 });
    app.release();
    assert.equal(app.ui.selection, null, 'a drag chooses nothing');
    const moved = app.iso.seen(site.x, site.y);
    assert.ok(Math.abs(moved.x - (still.x + 40 - 12)) < 30, 'the valley followed the drag');

    tap(app, moved);
    assert.deepEqual(app.ui.selection, { kind: 'tile', ...site }, 'enlarged and moved, a tap picks the tile seen');
});

test('two fingers: the press under the first becomes the pinch, which enlarges and moves the valley', () => {
    const { app } = makeApp();
    app.newGame('valley');
    const { map } = app;
    const middle = { x: map.cx, y: map.cy };
    app.press(middle);
    app.pinchStart();
    app.pinch(middle, { x: middle.x + 20, y: middle.y }, 1.5);
    app.release();
    assert.equal(app.ui.selection, null, 'the first finger chose nothing');
    assert.equal(app.ui.camera.zoom, 1.5);
    assert.ok(app.ui.camera.x > 0, 'and the valley moved with the fingers');
});

test('the view moves only over the valley in the game, with nothing open, and a new game sees the whole valley', () => {
    const { app } = makeApp();
    app.newGame('valley');
    const outside = { x: app.width - 20, y: 300 };
    assert.ok(!inside(app.map, outside));
    app.zoomView(outside, 2);
    assert.equal(app.ui.camera.zoom, 1, 'the wheel over the column does nothing');
    pressWidget(app, byAction('openForge'));
    app.zoomView({ x: app.map.cx, y: app.map.cy }, 2);
    assert.equal(app.ui.camera.zoom, 1, 'nor with the forge open');
    app.ui.panel = null;
    app.zoomView({ x: app.map.cx, y: app.map.cy }, 2);
    assert.equal(app.ui.camera.zoom, 2);
    app.newGame('valley');
    assert.deepEqual(app.ui.camera, freshCamera());
    assert.equal(app.iso.zoom, makeApp().app.iso.zoom, 'the field placed as laid out again');
});
