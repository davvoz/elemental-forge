import { Synth } from './audio/Synth.js';
import { GameLoop } from './core/GameLoop.js';
import { SaveSlot } from './core/SaveSlot.js';
import { RELEASE } from './config/release.js';
import { App } from './game/app/App.js';
import { MAX_WIDTH, WORLD } from './game/app/layout.js';
import { createProgressReport } from './game/app/report.js';
import { SOUNDS } from './game/config/sounds.js';
import { TICK_RATE } from './game/config/tuning.js';
import { Effects } from './game/render/Effects.js';
import { Renderer } from './game/render/Renderer.js';
import { pickLanguage } from './game/text/i18n.js';
import { guardPage, Pointer } from './input/Pointer.js';
import { Font, loadFace, PHONE_READABLE, READABLE } from './render/Font.js';
import { Fullscreen } from './render/Fullscreen.js';
import { createPlatform } from './platform/createPlatform.js';
import { isHandheld } from './platform/PlatformGateway.js';
import { readSafeArea, Viewport } from './render/Viewport.js';

/** Composition root: the only place that knows the concrete classes. */

const TITLE_STACK = '"Lilita One", "Arial Black", Impact, sans-serif';
const BODY_STACK = '"Nunito", system-ui, -apple-system, "Segoe UI", sans-serif';
/** Each saved value's key starts with this: the same keys the game always had in localStorage. */
const SAVE_PREFIX = 'elemental-forge.';

/**
 * Synthesised sound (no files); browsers allow it after a gesture, so every
 * gesture unlocks it. The platform's mute wins over the game's sound switch.
 */
function createAudio(pointer, platform) {
    const synth = new Synth();
    platform.onMuteChange((muted) => synth.setPlatformMuted(muted));
    synth.start();
    pointer.onAnyInput(() => synth.unlock());
    for (const type of ['touchend', 'click', 'keydown']) document.addEventListener(type, () => synth.unlock(), { capture: true });
    document.addEventListener('visibilitychange', () => synth.setSuspended(document.hidden));
    return {
        play: (name) => synth.play(SOUNDS[name]),
        setMuted: (muted) => synth.setUserMuted(muted),
        setVolume: (level) => synth.setVolumes({ effects: level }),
        setAdPlaying: (playing) => synth.setAdPlaying(playing),
    };
}

/** The pointer to the app: presses, drags and lifts, the wheel and pinches (the view), hover, a right click. */
function listen(pointer, app, viewport) {
    const at = (x, y) => viewport.toWorld(x, y);
    pointer.onPress((x, y) => app.press(at(x, y)));
    pointer.onDrag((x, y) => app.drag(at(x, y)));
    pointer.onRelease(() => app.release());
    pointer.onWheel((x, y, factor) => app.zoomView(at(x, y), factor));
    pointer.onPinchStart(() => app.pinchStart());
    pointer.onPinch((from, to, factor) => app.pinch(at(from.x, from.y), at(to.x, to.y), factor));
    pointer.onHover((x, y) => app.hover(x === null ? null : at(x, y)));
    pointer.onSecondary(() => app.back());
}

/**
 * A phone or a tablet? CrazyGames' own detection decides (a touch laptop is
 * no phone); alone, a coarse pointer stands in for it.
 */
function isTouchDevice(platform) {
    const coarse = platform.name === 'local' && Boolean(globalThis.matchMedia?.('(pointer: coarse)').matches);
    return isHandheld(platform.systemInfo().device) || coarse;
}

/** The platform hears when play stops (any screen over the game, the pause, an upright phone) and starts again. */
function reportGameplay(platform, app) {
    if (app.halted) platform.gameplayStop();
    else platform.gameplayStart();
}

/**
 * The game's own full screen, where the platform has none of its own (on
 * CrazyGames the site's button is the only one): the switch in the settings,
 * and on a phone full screen at a touch.
 */
function createDisplay(platform) {
    if (platform.hasOwnFullscreen) return { fullscreen: null, display: { canFullscreen: false, offered: false, setFullscreen() {} } };
    const fullscreen = new Fullscreen(document);
    return { fullscreen, display: { canFullscreen: fullscreen.supported, setFullscreen: (on) => fullscreen.set(on) } };
}

/** The two faces, loaded before the first frame: the title's and the body's; on a phone no text is as small as on a computer. */
async function loadFonts(touch) {
    const minSize = touch ? PHONE_READABLE : READABLE;
    await Promise.all([
        loadFace('Lilita One', 'assets/fonts/lilita-one-latin.woff2', '400'),
        loadFace('Nunito', 'assets/fonts/nunito-latin.woff2', '800'),
    ]);
    return {
        // plain lettering on the glass; only words over the valley ask for an outline
        title: new Font({ stack: TITLE_STACK, outline: null, weight: 400, minSize }),
        body: new Font({ stack: BODY_STACK, outline: null, weight: 800, minSize }),
    };
}

async function main(canvas) {
    guardPage(globalThis);
    const query = new URLSearchParams(location.search);
    const platform = await createPlatform({ release: RELEASE, savePrefix: SAVE_PREFIX, query });
    platform.loadingStart();
    const touch = isTouchDevice(platform);
    const fonts = await loadFonts(touch);
    const viewport = new Viewport(WORLD, { maxWidth: MAX_WIDTH });
    const { fullscreen, display } = createDisplay(platform);
    const effects = new Effects();
    const pointer = new Pointer(canvas);
    const audio = createAudio(pointer, platform);
    const slots = {
        gameSlot: new SaveSlot(platform.store, 'game', null),
        settingsSlot: new SaveSlot(platform.store, 'settings', null),
        progressSlot: new SaveSlot(platform.store, 'progress', null),
    };
    // ?allworlds: every world open, to try them without winning the one before
    const app = new App({ effects, audio, display }, slots, {
        language: pickLanguage([platform.systemInfo().locale]), openAll: query.has('allworlds'), touch,
    });
    // a phone goes (back) to the full screen at a touch lifted: browsers allow it only then
    document.addEventListener('pointerup', (event) => {
        if (fullscreen && touch && event.pointerType !== 'mouse' && app.settings.fullscreen) fullscreen.enter();
    }, { capture: true });
    const renderer = new Renderer(canvas, viewport, fonts, effects);

    const fit = () => {
        const [width, height] = [canvas.clientWidth, canvas.clientHeight];
        viewport.fit(width, height, globalThis.devicePixelRatio, readSafeArea(document));
        app.resize(viewport.world.width, touch && height > width);
        renderer.resize();
    };
    new ResizeObserver(fit).observe(canvas);
    fit();

    listen(pointer, app, viewport);
    // an ad on screen: the game waits, silent, until it is gone
    platform.onLifecycle({ onPause: () => app.setAdPlaying(true), onResume: () => app.setAdPlaying(false) });
    // the game is played with presses; Esc alone steps back (and, in the game, pauses)
    globalThis.addEventListener('keydown', (event) => {
        if (event.code === 'Escape') app.back();
    });
    // a closed or hidden tab keeps the game where it was: what the store still holds back is written now
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) return;
        app.save();
        platform.store.flush();
    });

    const started = performance.now();
    const reportProgress = createProgressReport(platform);
    const loop = new GameLoop({
        rate: TICK_RATE,
        tick: () => {
            app.update(1 / TICK_RATE);
            reportGameplay(platform, app);
            reportProgress(app);
        },
        frame: () => renderer.draw(app, (performance.now() - started) / 1000),
    });
    platform.loadingStop();
    loop.start();
    // for the screenshot tool and the console
    if (query.has('debug')) Object.assign(globalThis, { app, renderer, platform });
    console.info(`[game] running on ${platform.name}, ads ${RELEASE.ads ? 'on' : 'off'}`);
}

/** Even a failed start is drawn on the canvas, in English and plain letters (the fonts may be what failed). */
function showFailure(canvas, error) {
    console.error('[game] start failed', error);
    const ctx = canvas.getContext('2d');
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('The game could not start. Please reload the page.', canvas.width / 2, canvas.height / 2);
}

const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('game'));
try {
    await main(canvas);
} catch (error) {
    showFailure(canvas, error);
}
