import assert from 'node:assert/strict';
import test from 'node:test';
import { MAX_WIDTH, WORLD } from '../js/game/app/layout.js';
import { Font, PHONE_READABLE, READABLE } from '../js/render/Font.js';
import { Viewport } from '../js/render/Viewport.js';

/** No text under 12 CSS px in the smallest window CrazyGames plays at: the font raises any smaller size. */

/** A context whose text is as wide as its font size times its letters, half an em each. */
const fakeContext = () => {
    const ctx = { font: '', save() {}, restore() {} };
    ctx.measureText = (text) => ({ width: text.length * 0.5 * Number.parseFloat(ctx.font.split(' ')[1]) });
    return ctx;
};

/** The CSS pixels of font size a capital height comes out at, the world fitted to a window at pixel ratio 1. */
const cssPixels = (size, width, height) => {
    const viewport = new Viewport(WORLD);
    viewport.fit(width, height, 1);
    return (size / 0.7) * viewport.scale;
};

test('the readable minimum is 12 CSS px in the smallest windows', () => {
    for (const [width, height] of [[800, 450], [821, 462]]) {
        assert.ok(cssPixels(READABLE, width, height) >= 12, `${width}x${height}`);
    }
});

test('a phone on its side, lower than any window, gets bigger text: 12 CSS px on most, close to it on the lowest', () => {
    const viewport = new Viewport(WORLD, { maxWidth: MAX_WIDTH });
    const at = (width, height) => {
        viewport.fit(width, height, 1);
        return (PHONE_READABLE / 0.7) * viewport.scale;
    };
    assert.ok(at(915, 412) >= 12, 'most Androids');
    assert.ok(at(844, 390) >= 11.5, 'an iPhone');
    assert.ok(at(800, 360) >= 10.5, 'a small Android');
});

test('lines of text step with the text: 20 apart on a computer, further where text is bigger', () => {
    assert.equal(new Font().line(13.5), 20);
    assert.equal(new Font().line(10), 20, 'raised to the minimum');
    assert.equal(new Font({ minSize: PHONE_READABLE }).line(13.5), PHONE_READABLE + 6.5);
    assert.equal(new Font().line(14, 6), 20);
});

test('a smaller size asked for is drawn and measured at the minimum', () => {
    const font = new Font();
    const ctx = fakeContext();
    assert.equal(font.readable(10), READABLE);
    assert.equal(font.readable(20), 20);
    assert.equal(font.fitSize(ctx, 'abc', 9), READABLE);
    assert.equal(font.measure(ctx, 'abcd', 9), font.measure(ctx, 'abcd', READABLE));
});

test('fitting a width shrinks a text, never below the minimum', () => {
    const font = new Font();
    const ctx = fakeContext();
    const text = 'a long line of words';
    const wide = font.measure(ctx, text, 20);
    assert.equal(font.fitSize(ctx, text, 20, wide), 20, 'it fits: as asked');
    const half = font.fitSize(ctx, text, 20, wide * 0.8);
    assert.ok(half < 20 && half >= READABLE);
    assert.equal(font.fitSize(ctx, text, 20, 10), READABLE, 'far too narrow: the minimum, not less');
});
