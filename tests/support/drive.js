import assert from 'node:assert/strict';
import { App } from '../../js/game/app/App.js';

/**
 * The app driven the way a player drives it: presses on the widgets it lays
 * out and on the valley, keys, and time passing. Effects and sound are
 * stand-ins; the saved slots live in memory.
 */

export function memorySlot(value = null) {
    return { value, load() { return this.value; }, save(v) { this.value = v; } };
}

/** @param {object} [options] App's options, and `tutorial`: the first game's guide on */
export function makeApp(slots, options = {}) {
    slots ??= { gameSlot: memorySlot(), settingsSlot: memorySlot() };
    const played = [];
    const volumes = [];
    const adSound = [];
    const parts = {
        effects: { add() {}, update() {} },
        audio: { play: (name) => played.push(name), setMuted() {}, setVolume: (level) => volumes.push(level), setAdPlaying: (on) => adSound.push(on) },
    };
    // the first game's guide only where a test asks for it (`tutorial: true`): it holds the world, and
    // a new player starts in it; without it the app starts at the home, as for a player who knows the game
    if (!options.tutorial) slots.settingsSlot.value = { ...slots.settingsSlot.value, tutorial: { done: true, seen: [] } };
    const app = new App(parts, slots, options);
    return { app, played, volumes, adSound, slots };
}

export function centre(rect) {
    return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
}

/** A press on the valley lifted where it came down: a tap, which chooses what is there. */
export function tap(app, point) {
    app.press(point);
    app.release();
}

/** Presses the widget that matches, through its place on screen. */
export function pressWidget(app, match) {
    const widget = app.widgets().find(match);
    assert.ok(widget, 'the widget is on screen');
    assert.equal(app.widgetAt(centre(widget.rect))?.id, widget.id, `${widget.id} is not covered by another widget`);
    app.press(centre(widget.rect));
}

export const byAction = (type, extra = {}) => (w) => w.action?.type === type && Object.entries(extra).every(([k, v]) => w.action[k] === v);
