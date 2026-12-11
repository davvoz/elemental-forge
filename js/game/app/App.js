import { TEXT } from '../config/palette.js';
import { Iso, fitZoom } from '../render/iso.js';
import { ENEMIES } from '../config/enemies.js';
import { createProgress, knownFrom, openedBy, progressFromSave, recordGame } from '../sim/progress.js';
import { fromSave, toSave } from '../sim/save.js';
import { step } from '../sim/simulation.js';
import { gridFor } from '../sim/grid.js';
import { buildingAt, createWorld, siteKind } from '../sim/world.js';
import { perform } from './actions.js';
import { clampCamera, panBy, zoomAbout } from './camera.js';
import { WORLD, inside, mapArea } from './layout.js';
import { cueFor, messagesFor } from './messages.js';
import { close, open, restart, root, settle, top } from './nav.js';
import { SCREENS } from './screens/index.js';
import { freshTutorial, tutorialStep } from './tutorial.js';
import { createUi } from './uiState.js';
import { buildWidgets } from './widgets.js';
import { DEFAULT_LANGUAGE, nextLanguage, setLanguage, t, worldName } from '../text/i18n.js';

/**
 * The game as the player meets it: the world (sim/), the screen's own state
 * (app/uiState.js), and the way presses and keys turn into actions. It runs
 * the world while nothing stops it, hands the world's events to the effects
 * and the sound, and keeps the game saved.
 *
 * Its parts come from js/main.js: `effects` (what to draw for the events),
 * `audio` (`play(name)`), `display` (the full screen, where there is one),
 * the saved slots (the game, the settings, and the progress kept across
 * worlds), and the language to start in when the settings name none (the
 * platform's: CrazyGames', or the browser's). main.js also says how wide the world is on this screen
 * (`resize`) and whether a phone is held upright.
 */
const TOAST_LIFE = 5;
const MAX_TOASTS = 4;
/** Messages wait to be closed; past this many the oldest go. */
const MAX_NOTICES = 12;
const SAVE_EVERY = 10;
const PICK_RADIUS = 22;
/** A press on the valley that moves this far (world units) drags the view instead of choosing. */
const DRAG_SLOP = 12;
const MAX_CUES_A_TICK = 3;
const QUARTER = Math.PI / 2;
/** The effects' volume, in tenths. */
const VOLUME_STEPS = 10;
/** How fast the view turns: a quarter in this many seconds. */
const TURN_TIME = 0.3;

/** No full screen to go to (the tests, a browser without one). */
const NO_DISPLAY = Object.freeze({ canFullscreen: false, setFullscreen() {} });

/** A slot that keeps its value only while the app runs (when none is given). */
function memorySlot() {
    let value = null;
    return { load: () => value, save: (v) => { value = v; } };
}

export class App {
    /** @type {import('../sim/world.js').State} */
    state;
    ui = createUi();
    iso = new Iso();
    time = 0;
    /** How wide the world is on this screen (layout.js: 1280 up to MAX_WIDTH). */
    width = WORLD.width;
    /** A phone held upright: the game waits until it is turned. */
    portrait = false;
    #effects;
    #audio;
    #display;
    #gameSlot;
    #settingsSlot;
    #progressSlot;
    #sinceSave = 0;
    #cuesThisTick = 0;
    /** a press on the valley not yet lifted: where it began, where it is, whether it drags the view */
    #gesture = null;

    /**
     * @param {{effects: {add: Function, update: Function}, audio: {play: Function, setMuted: Function, setVolume?: Function}, display?: Display}} parts
     * @param {{gameSlot: Slot, settingsSlot: Slot, progressSlot?: Slot}} slots
     * @param {{language?: string, openAll?: boolean, touch?: boolean}} [options] `openAll`: every world playable, to try them (nothing is saved as won); `touch`: a phone or a tablet (full screen at first)
     * @typedef {{load: Function, save: Function}} Slot
     * @typedef {{canFullscreen: boolean, setFullscreen: (on: boolean) => void, offered?: boolean}} Display
     *   `offered: false`: the platform has a full screen of its own (CrazyGames), the game shows no switch for it
     */
    constructor({ effects, audio, display = NO_DISPLAY }, { gameSlot, settingsSlot, progressSlot = memorySlot() }, { language = DEFAULT_LANGUAGE, openAll = false, touch = false } = {}) {
        this.openAll = openAll;
        this.#effects = effects;
        this.#audio = audio;
        this.#display = display;
        this.#gameSlot = gameSlot;
        this.#settingsSlot = settingsSlot;
        this.#progressSlot = progressSlot;
        /** @type {import('../sim/progress.js').Progress} */
        this.progress = progressFromSave(progressSlot.load());
        this.settings = { sound: true, volume: 0.8, hints: true, fullscreen: touch, tutorial: freshTutorial(), language, ...(settingsSlot.load() ?? {}) };
        this.settings.language = setLanguage(this.settings.language);
        this.#audio.setMuted(!this.settings.sound);
        this.#audio.setVolume?.(this.settings.volume);
        const saved = fromSave(gameSlot.load());
        this.hasSave = Boolean(saved && !saved.outcome);
        // a game from before the progress was kept brings its discoveries in
        if (saved && recordGame(this.progress, saved)) progressSlot.save(this.progress);
        this.state = this.hasSave ? saved : createWorld({ seed: Date.now() >>> 0, known: knownFrom(this.progress) });
        this.ui.turn = this.settings.turn ?? 0;
        this.ui.angle = this.ui.turn * QUARTER;
        this.#placeView();
    }

    get grid() {
        return gridFor(this.state.mapId);
    }

    /** The valley on this screen (wider on a long one). */
    get map() {
        return mapArea(this.width);
    }

    /** Does the game have a full-screen switch at all? Not where the platform has its own (CrazyGames). */
    get offersFullscreen() {
        return this.#display.offered !== false;
    }

    /** Can this screen go full screen (a phone's browser, most computers'; not an iPhone's)? */
    get canFullscreen() {
        return this.#display.canFullscreen;
    }

    /**
     * The screen changed: the world's width (from the screen's shape), and
     * whether a phone is held upright.
     */
    resize(width, portrait = false) {
        this.width = width;
        this.portrait = portrait;
        this.ui.camera = clampCamera(this.ui.camera, this.map);
        this.#placeView();
    }

    /** The screen in front (app/screens/): the home, the game, the pause... */
    get screen() {
        return top(this.ui.nav).id;
    }

    /** Is the world stopped? Anything over the game, paused, or the guide's first steps: the player still forges and builds. */
    get halted() {
        return this.screen !== 'play' || this.ui.paused || this.portrait;
    }

    widgets() {
        return buildWidgets(this);
    }

    /** One tick (1/60 s): the world steps once, or twice at double speed. */
    update(dt) {
        this.time += dt;
        this.#cuesThisTick = 0;
        settle(this.ui.nav, dt);
        for (const toast of this.ui.toasts) toast.age += dt;
        this.ui.toasts = this.ui.toasts.filter((t) => t.age < TOAST_LIFE);
        this.#effects.update(dt);
        this.#easeTurn(dt);
        if (this.halted) return;
        const waveWaits = Boolean(tutorialStep(this)?.hold);
        for (let i = 0; i < this.ui.speed; i++) this.take(step(this.state, { waveWaits }));
        this.#dropStaleSelection();
        this.#sinceSave += dt;
        if (this.#sinceSave >= SAVE_EVERY) this.save();
    }

    /** The world's events: to the effects, the sound and the messages. */
    take(events) {
        for (const event of events) {
            this.#effects.add(event, this.state);
            const cue = cueFor(event);
            if (cue) this.cue(cue);
            for (const m of messagesFor(this.state, event)) this.say(m.text, m.colour);
            if (event.type === 'wave' || event.type === 'defeat' || event.type === 'victory') this.save();
            if (event.type === 'victory') this.#announceOpened();
            if (event.type === 'defeat') this.hasSave = false;
            if (event.type === 'victory' || event.type === 'defeat') this.openScreen(event.type);
        }
    }

    cue(name) {
        if (this.#cuesThisTick >= MAX_CUES_A_TICK) return;
        this.#cuesThisTick += 1;
        this.#audio.play(name);
    }

    /** Says why a command was refused (its reason's id, sim/commands.js). @param {{reason: string, params?: object}} result */
    refuse(result) {
        this.warn(t(`reason.${result.reason}`, result.params));
    }

    /** Why a press did nothing: a red line that goes by itself, as it answers what the player just did. */
    warn(text, colour = TEXT.bad) {
        if (this.ui.toasts.some((t) => t.text === text && t.age < 1)) return;
        this.ui.toasts.push({ text, colour, age: 0 });
        if (this.ui.toasts.length > MAX_TOASTS) this.ui.toasts.shift();
    }

    /** A message at the top of the valley; it stays until the player closes it. The same one again counts up. */
    say(text, colour = '#ffffff') {
        const same = this.ui.notices.find((n) => n.text === text);
        if (same) {
            same.count += 1;
            return;
        }
        this.ui.notices.push({ text, colour, count: 1 });
        if (this.ui.notices.length > MAX_NOTICES) this.ui.notices.shift();
    }

    /** Keeps the game, and what it adds to the progress kept across worlds. */
    save() {
        this.#sinceSave = 0;
        this.#gameSlot.save(this.state.outcome ? null : toSave(this.state));
        if (recordGame(this.progress, this.state)) this.#progressSlot.save(this.progress);
    }

    /** A world just won opens the next ones: say so. */
    #announceOpened() {
        for (const world of openedBy(this.progress, this.state.worldId)) this.say(t('msg.worldOpened', { name: worldName(world.id) }), TEXT.gold);
    }

    /** A new game in a world (the one being played, unless named), knowing all found so far. */
    newGame(worldId = this.state.worldId) {
        this.state = createWorld({ seed: (Date.now() ^ (this.time * 1000)) >>> 0, worldId, known: knownFrom(this.progress) });
        const { speed, turn, angle, howtoPage } = this.ui;
        this.ui = { ...createUi('play'), speed, turn, angle, howtoPage };
        this.#placeView();
        this.hasSave = true;
        this.save();
        // the guide says it, a step at a time
        if (!tutorialStep(this)) this.say(t('msg.start'), TEXT.gold);
    }

    /** Back to the game left off. */
    continueGame() {
        restart(this.ui.nav, 'play');
    }

    /** A screen in front of this one. @param {string} id @param {Record<string, any>} [params] */
    openScreen(id, params) {
        open(this.ui.nav, id, params);
    }

    /** Back to the screen beneath; false when there is none. */
    closeScreen() {
        return close(this.ui.nav);
    }

    /** Out of the pause, back to the game (and out of the soft pause too). */
    resume() {
        if (this.screen === 'pause') this.closeScreen();
        this.ui.paused = false;
        return true;
    }

    /** To the home, the game kept where it is. */
    goHome() {
        if (this.hasSave) this.save();
        restart(this.ui.nav, 'home');
    }

    /** To the choice of world: over the home, whichever screen it is asked from. */
    goWorlds() {
        if (root(this.ui.nav) === 'home') this.openScreen('worlds');
        else {
            if (this.hasSave) this.save();
            restart(this.ui.nav, 'home', 'worlds');
        }
    }

    toggleSound() {
        this.settings.sound = !this.settings.sound;
        this.#audio.setMuted(!this.settings.sound);
        this.#settingsSlot.save(this.settings);
    }

    /** The effects' volume a tenth up (1) or down (-1). */
    changeVolume(delta) {
        const level = Math.min(VOLUME_STEPS, Math.max(0, Math.round(this.settings.volume * VOLUME_STEPS) + delta));
        this.settings.volume = level / VOLUME_STEPS;
        this.#audio.setVolume?.(this.settings.volume);
        this.#settingsSlot.save(this.settings);
        this.cue('tap');
    }

    /** The hints for a new player, under the valley: on or off. */
    toggleHints() {
        this.settings.hints = !this.settings.hints;
        this.#settingsSlot.save(this.settings);
    }

    /** A step of the guide that only tells was read (once: a second press does not pass the next one). */
    tutorialRead(id) {
        const step = tutorialStep(this);
        if (!step || step.id !== id) return;
        const progress = this.settings.tutorial;
        progress.seen.push(id);
        if (step.number === step.total) progress.done = true;
        this.#settingsSlot.save(this.settings);
    }

    /** No guide: the hints under the valley are still there. */
    skipTutorial() {
        this.settings.tutorial.done = true;
        this.#settingsSlot.save(this.settings);
    }

    /** The guide from the start, in the game left off (or a new one). */
    replayTutorial() {
        this.settings.tutorial = freshTutorial();
        this.#settingsSlot.save(this.settings);
        if (this.hasSave) this.continueGame();
        else this.newGame();
    }

    /** The full screen, on or off now; on, a touch goes back to it whenever it is left. */
    toggleFullscreen() {
        this.settings.fullscreen = !this.settings.fullscreen;
        this.#display.setFullscreen(this.settings.fullscreen);
        this.#settingsSlot.save(this.settings);
    }

    /** Everything found and won, and the game left off, gone: a fresh start at the home. */
    resetProgress() {
        this.progress = createProgress();
        this.#progressSlot.save(this.progress);
        this.#gameSlot.save(null);
        this.hasSave = false;
        this.state = createWorld({ seed: (Date.now() ^ (this.time * 1000)) >>> 0, known: knownFrom(this.progress) });
        this.#placeView();
        restart(this.ui.nav, 'home');
        this.warn(t('msg.progressReset'), TEXT.good);
    }

    /** Turns the valley a quarter (1 clockwise, -1 the other way); the view is kept with the settings. */
    turnView(delta) {
        this.ui.turn += delta;
        this.settings.turn = ((this.ui.turn % 4) + 4) % 4;
        this.#settingsSlot.save(this.settings);
    }

    /** To a language (the next one, unless named); the choice is kept with the settings. */
    switchLanguage(code = nextLanguage(this.settings.language)) {
        this.settings.language = setLanguage(code);
        this.#settingsSlot.save(this.settings);
    }

    /** The topmost widget under a point. */
    widgetAt(point) {
        const list = this.widgets();
        for (let i = list.length - 1; i >= 0; i--) if (inside(list[i].rect, point)) return list[i];
        return null;
    }

    /** @param {{x: number, y: number}} point world units */
    press(point) {
        if (this.portrait) return;
        const widget = this.widgetAt(point);
        if (widget) {
            if (widget.enabled !== false) perform(this, widget.action);
            else {
                this.cue('nope');
                if (widget.why) this.warn(widget.why);
            }
            return;
        }
        if (this.screen !== 'play' || !inside(this.map, point)) return;
        if (this.ui.panel) {
            this.ui.panel = null;
            return;
        }
        // chosen when lifted, unless it drags the view first
        this.#gesture = { start: point, last: point, dragging: false };
    }

    /** The pressed pointer moved: past a little way on the valley, the view follows it. @param {{x: number, y: number}} point world units */
    drag(point) {
        const gesture = this.#gesture;
        if (!gesture) return;
        gesture.dragging ||= Math.hypot(point.x - gesture.start.x, point.y - gesture.start.y) > DRAG_SLOP;
        if (gesture.dragging) this.#moveView(point.x - gesture.last.x, point.y - gesture.last.y);
        gesture.last = point;
    }

    /** The pressed pointer lifted: a press on the valley that did not drag chooses what is there. */
    release() {
        const gesture = this.#gesture;
        this.#gesture = null;
        if (gesture && !gesture.dragging && this.screen === 'play' && !this.ui.panel) this.#pressMap(gesture.start);
    }

    /** A second finger came: the press under the first is a pinch, not a choice. */
    pinchStart() {
        this.#gesture = null;
    }

    /**
     * Two fingers moved: the view enlarges by `factor` about their middle,
     * then follows it from `from` to `to`, so the field under them stays under
     * them. World units.
     */
    pinch(from, to, factor) {
        if (!this.#viewMoves(to)) return;
        this.ui.camera = zoomAbout(this.ui.camera, this.map, from, factor);
        this.#moveView(to.x - from.x, to.y - from.y);
    }

    /** Enlarges the valley by `factor` about a point (the wheel, a pinch). @param {{x: number, y: number}} point world units */
    zoomView(point, factor) {
        if (!this.#viewMoves(point)) return;
        this.ui.camera = zoomAbout(this.ui.camera, this.map, point, factor);
        this.#placeView();
    }

    /** The view moves in the game, over the valley, with nothing open on it. */
    #viewMoves(point) {
        return this.screen === 'play' && !this.portrait && !this.ui.panel && inside(this.map, point);
    }

    #moveView(dx, dy) {
        this.ui.camera = panBy(this.ui.camera, this.map, dx, dy);
        this.#placeView();
    }

    hover(point) {
        if (!point) {
            this.ui.hoverTile = null;
            this.ui.hoverWidget = null;
            return;
        }
        this.ui.hoverWidget = this.widgetAt(point)?.id ?? null;
        const tile = this.screen === 'play' && inside(this.map, point) && !this.ui.panel ? this.#tileAt(point) : null;
        this.ui.hoverTile = tile && this.#onMap(tile) ? tile : null;
    }

    /** One step back: the front screen's own (the game's closes what is open first), or to the screen beneath. */
    back() {
        const entry = top(this.ui.nav);
        const own = SCREENS[entry.id].back;
        const took = own ? own(this, entry) : this.closeScreen();
        if (took) this.cue('back');
    }

    /**
     * A key: the front screen's, if it has one for it; Enter presses a menu's
     * main button (never in the game, where it could build by mistake).
     * @param {string} code KeyboardEvent.code
     */
    key(code) {
        const entry = top(this.ui.nav);
        const action = SCREENS[entry.id].keys?.(this, entry)[code];
        if (action) perform(this, action);
        else if ((code === 'Enter' || code === 'NumpadEnter') && entry.id !== 'play') this.#pressMain();
    }

    /** The one main (primary) button of the front screen, when there is just one. */
    #pressMain() {
        const main = this.widgets().filter((w) => w.style === 'primary' && w.enabled !== false && w.kind === 'button');
        if (main.length === 1) perform(this, main[0].action);
    }

    /** The view moves towards the turn asked for, at a steady pace; paused or not, as it is only the view. */
    #easeTurn(dt) {
        const target = this.ui.turn * QUARTER;
        const gap = target - this.ui.angle;
        if (gap === 0) return;
        const step = (QUARTER / TURN_TIME) * dt;
        this.ui.angle = Math.abs(gap) <= step ? target : this.ui.angle + Math.sign(gap) * step;
        this.#placeView();
    }

    /** The field in the valley: fitted, then enlarged and moved as the player's view says. */
    #placeView() {
        const { map, grid } = this;
        const { zoom, x, y } = this.ui.camera;
        this.iso.place({
            cx: map.cx + x, cy: map.cy + y, width: grid.width, height: grid.height, angle: this.ui.angle, zoom: fitZoom(map, grid.width, grid.height) * zoom,
        });
    }

    /** The tile under a point seen on screen. */
    #tileAt(point) {
        const p = this.iso.unzoom(point);
        return this.iso.toTile(p.x, p.y);
    }

    #onMap(tile) {
        return tile.x >= 0 && tile.y >= 0 && tile.x < this.grid.width && tile.y < this.grid.height;
    }

    #pressMap(point) {
        if (this.#placeCopy(point)) return;
        const enemy = this.#enemyAt(point);
        if (enemy) {
            this.ui.selection = { kind: 'enemy', id: enemy.id };
            this.cue('tap');
            return;
        }
        const tile = this.#tileAt(point);
        if (!this.#onMap(tile)) {
            this.ui.selection = null;
            return;
        }
        const building = buildingAt(this.state, tile.x, tile.y);
        this.ui.selection = building ? { kind: 'building', id: building.id } : { kind: 'tile', x: tile.x, y: tile.y };
        this.cue('tap');
    }

    /** While a tower is held to copy, a press on a free tile builds it there (before an enemy near it is chosen). */
    #placeCopy(point) {
        if (this.ui.selection?.kind !== 'copy') return false;
        const tile = this.#tileAt(point);
        if (!this.#onMap(tile) || siteKind(this.state, tile.x, tile.y) !== 'site') return false;
        perform(this, { type: 'placeCopy', x: tile.x, y: tile.y });
        return true;
    }

    #enemyAt(seen) {
        const point = this.iso.unzoom(seen);
        let best = null;
        let bestDistance = PICK_RADIUS;
        for (const e of this.state.enemies) {
            const p = this.iso.toScreen(e.x, e.y);
            const d = Math.hypot(p.x - point.x, p.y - ENEMIES[e.type].size * 40 - point.y);
            if (d < bestDistance) [best, bestDistance] = [e, d];
        }
        return best;
    }

    /** A selected enemy or building that is gone is no longer selected. */
    #dropStaleSelection() {
        const s = this.ui.selection;
        if (s?.kind === 'enemy' && !this.state.enemies.some((e) => e.id === s.id)) this.ui.selection = null;
        if (s?.kind === 'building' && !this.state.buildings.some((b) => b.id === s.id)) this.ui.selection = null;
    }
}
