import { Synth } from './audio/Synth.js';
import { GameLoop } from './core/GameLoop.js';
import { SaveSlot } from './core/SaveSlot.js';
import { App } from './game/app/App.js';
import { WORLD } from './game/app/layout.js';
import { SOUNDS } from './game/config/sounds.js';
import { TICK_RATE } from './game/config/tuning.js';
import { Effects } from './game/render/Effects.js';
import { Renderer } from './game/render/Renderer.js';
import { pickLanguage } from './game/text/i18n.js';
import { guardPage, Pointer } from './input/Pointer.js';
import { Font, loadFace } from './render/Font.js';
import { readSafeArea, Viewport } from './render/Viewport.js';

/** Composition root: the only place that knows the concrete classes. */

const TITLE_STACK = '"Lilita One", "Arial Black", Impact, sans-serif';
const BODY_STACK = '"Nunito", system-ui, -apple-system, "Segoe UI", sans-serif';

/** Synthesised sound (no files); browsers allow it after a gesture, so every gesture unlocks it. */
function createAudio(pointer) {
    const synth = new Synth();
    synth.start();
    pointer.onAnyInput(() => synth.unlock());
    for (const type of ['touchend', 'click', 'keydown']) document.addEventListener(type, () => synth.unlock(), { capture: true });
    document.addEventListener('visibilitychange', () => synth.setSuspended(document.hidden));
    return {
        play: (name) => synth.play(SOUNDS[name]),
        setMuted: (muted) => synth.setUserMuted(muted),
        setVolume: (level) => synth.setVolumes({ effects: level }),
    };
}

async function main() {
    const canvas = document.getElementById('game');
    guardPage(globalThis);
    await Promise.all([
        loadFace('Lilita One', 'assets/fonts/lilita-one-latin.woff2', '400'),
        loadFace('Nunito', 'assets/fonts/nunito-latin.woff2', '800'),
    ]);
    const fonts = {
        // plain lettering on the glass; only words over the valley ask for an outline
        title: new Font({ stack: TITLE_STACK, outline: null, weight: 400, minSize: 9 }),
        body: new Font({ stack: BODY_STACK, outline: null, weight: 800, minSize: 8 }),
    };
    const viewport = new Viewport(WORLD);
    const effects = new Effects();
    const pointer = new Pointer(canvas);
    const audio = createAudio(pointer);
    const slots = {
        gameSlot: new SaveSlot('elemental-forge.game', null),
        settingsSlot: new SaveSlot('elemental-forge.settings', null),
        progressSlot: new SaveSlot('elemental-forge.progress', null),
    };
    const query = new URLSearchParams(location.search);
    // ?allworlds: every world open, to try them without winning the one before
    const app = new App({ effects, audio }, slots, { language: pickLanguage(navigator.languages ?? [navigator.language]), openAll: query.has('allworlds') });
    const renderer = new Renderer(canvas, viewport, fonts, effects);

    const fit = () => {
        viewport.fit(canvas.clientWidth, canvas.clientHeight, globalThis.devicePixelRatio, readSafeArea(document));
        renderer.resize();
    };
    new ResizeObserver(fit).observe(canvas);
    fit();

    pointer.onPress((x, y) => app.press(viewport.toWorld(x, y)));
    pointer.onHover((x, y) => app.hover(x === null ? null : viewport.toWorld(x, y)));
    pointer.onSecondary(() => app.back());
    globalThis.addEventListener('keydown', (event) => {
        if (event.code === 'Escape') app.back();
        else app.key(event.code);
    });
    // a closed or hidden tab keeps the game where it was
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) app.save();
    });

    const started = performance.now();
    const loop = new GameLoop({
        rate: TICK_RATE,
        tick: () => app.update(1 / TICK_RATE),
        frame: () => renderer.draw(app, (performance.now() - started) / 1000),
    });
    loop.start();
    // for the screenshot tool and the console
    if (query.has('debug')) Object.assign(globalThis, { app, renderer });
}

main();
