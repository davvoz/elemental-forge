import { TEXT } from '../config/palette.js';
import { Iso } from '../render/iso.js';
import { ENEMIES } from '../config/enemies.js';
import { knownFrom, openedBy, progressFromSave, recordGame } from '../sim/progress.js';
import { fromSave, toSave } from '../sim/save.js';
import { step } from '../sim/simulation.js';
import { gridFor } from '../sim/grid.js';
import { buildingAt, createWorld } from '../sim/world.js';
import { perform } from './actions.js';
import { MAP, inside } from './layout.js';
import { cueFor, messagesFor } from './messages.js';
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
 * `audio` (`play(name)`), the saved slots (the game, the settings, and the
 * progress kept across worlds), and the language to start in when the
 * settings name none (the browser's).
 */
const TOAST_LIFE = 5;
const MAX_TOASTS = 4;
/** Messages wait to be closed; past this many the oldest go. */
const MAX_NOTICES = 12;
const SAVE_EVERY = 10;
const PICK_RADIUS = 22;
const MAX_CUES_A_TICK = 3;
const QUARTER = Math.PI / 2;
/** How fast the view turns: a quarter in this many seconds. */
const TURN_TIME = 0.3;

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
    #effects;
    #audio;
    #gameSlot;
    #settingsSlot;
    #progressSlot;
    #sinceSave = 0;
    #cuesThisTick = 0;

    /**
     * @param {{effects: {add: Function, update: Function}, audio: {play: Function, setMuted: Function}}} parts
     * @param {{gameSlot: Slot, settingsSlot: Slot, progressSlot?: Slot}} slots
     * @param {{language?: string, openAll?: boolean}} [options] `openAll`: every world playable, to try them (nothing is saved as won)
     * @typedef {{load: Function, save: Function}} Slot
     */
    constructor({ effects, audio }, { gameSlot, settingsSlot, progressSlot = memorySlot() }, { language = DEFAULT_LANGUAGE, openAll = false } = {}) {
        this.openAll = openAll;
        this.#effects = effects;
        this.#audio = audio;
        this.#gameSlot = gameSlot;
        this.#settingsSlot = settingsSlot;
        this.#progressSlot = progressSlot;
        /** @type {import('../sim/progress.js').Progress} */
        this.progress = progressFromSave(progressSlot.load());
        this.settings = { sound: true, language, ...(settingsSlot.load() ?? {}) };
        this.settings.language = setLanguage(this.settings.language);
        this.#audio.setMuted(!this.settings.sound);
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

    /** Is a card over everything (the title, the menu, the end)? Then only its buttons answer. */
    get carded() {
        return this.ui.screen !== 'play' || this.ui.panel === 'menu' || Boolean(this.state.outcome) || (this.state.won && !this.ui.victorySeen);
    }

    /** Is the world stopped? Under a card, or paused: paused, the player still forges and builds. */
    get halted() {
        return this.carded || this.ui.paused;
    }

    widgets() {
        return buildWidgets(this);
    }

    /** One tick (1/60 s): the world steps once, or twice at double speed. */
    update(dt) {
        this.time += dt;
        this.#cuesThisTick = 0;
        for (const toast of this.ui.toasts) toast.age += dt;
        this.ui.toasts = this.ui.toasts.filter((t) => t.age < TOAST_LIFE);
        this.#effects.update(dt);
        this.#easeTurn(dt);
        if (this.halted) return;
        for (let i = 0; i < this.ui.speed; i++) this.take(step(this.state));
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
    warn(text) {
        if (this.ui.toasts.some((t) => t.text === text && t.age < 1)) return;
        this.ui.toasts.push({ text, colour: TEXT.bad, age: 0 });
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
        const { speed, turn, angle } = this.ui;
        this.ui = { ...createUi(), screen: 'play', speed, turn, angle };
        this.hasSave = true;
        this.save();
        this.say(t('msg.start'), TEXT.gold);
    }

    continueGame() {
        this.ui.screen = 'play';
    }

    toggleSound() {
        this.settings.sound = !this.settings.sound;
        this.#audio.setMuted(!this.settings.sound);
        this.#settingsSlot.save(this.settings);
    }

    /** Turns the valley a quarter (1 clockwise, -1 the other way); the view is kept with the settings. */
    turnView(delta) {
        this.ui.turn += delta;
        this.settings.turn = ((this.ui.turn % 4) + 4) % 4;
        this.#settingsSlot.save(this.settings);
    }

    /** On to the next language; the choice is kept with the settings. */
    switchLanguage() {
        this.settings.language = setLanguage(nextLanguage(this.settings.language));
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
        const widget = this.widgetAt(point);
        if (widget) {
            if (widget.enabled !== false) perform(this, widget.action);
            else {
                this.cue('nope');
                if (widget.why) this.warn(widget.why);
            }
            return;
        }
        if (this.carded || !inside(MAP, point)) return;
        if (this.ui.panel) {
            this.ui.panel = null;
            return;
        }
        this.#pressMap(point);
    }

    hover(point) {
        if (!point) {
            this.ui.hoverTile = null;
            this.ui.hoverWidget = null;
            return;
        }
        this.ui.hoverWidget = this.widgetAt(point)?.id ?? null;
        const tile = inside(MAP, point) && !this.ui.panel ? this.iso.toTile(point.x, point.y) : null;
        this.ui.hoverTile = tile && this.#onMap(tile) ? tile : null;
    }

    /** One step back: close what is open, drop the selection, or open the menu. */
    back() {
        if (this.ui.screen === 'worlds') this.ui.screen = 'title';
        if (this.ui.screen !== 'play') return;
        if (this.ui.panel) this.ui.panel = null;
        else if (this.ui.selection) this.ui.selection = null;
        else this.ui.panel = 'menu';
        this.cue('back');
    }

    /** @param {string} code KeyboardEvent.code */
    key(code) {
        if (this.ui.screen !== 'play' || this.state.outcome) return;
        const keys = {
            Space: () => perform(this, { type: this.ui.panel === 'menu' ? 'resume' : 'pause' }),
            KeyF: () => perform(this, { type: 'openForge' }),
            KeyC: () => perform(this, { type: 'openCodex' }),
            KeyS: () => perform(this, { type: 'speed' }),
            KeyN: () => perform(this, { type: 'callWave' }),
            KeyQ: () => perform(this, { type: 'turn', delta: -1 }),
            KeyE: () => perform(this, { type: 'turn', delta: 1 }),
        };
        keys[code]?.();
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

    #placeView() {
        this.iso.place({ cx: MAP.cx, cy: MAP.cy, width: this.grid.width, height: this.grid.height, angle: this.ui.angle });
    }

    #onMap(tile) {
        return tile.x >= 0 && tile.y >= 0 && tile.x < this.grid.width && tile.y < this.grid.height;
    }

    #pressMap(point) {
        const enemy = this.#enemyAt(point);
        if (enemy) {
            this.ui.selection = { kind: 'enemy', id: enemy.id };
            this.cue('tap');
            return;
        }
        const tile = this.iso.toTile(point.x, point.y);
        if (!this.#onMap(tile)) {
            this.ui.selection = null;
            return;
        }
        const building = buildingAt(this.state, tile.x, tile.y);
        this.ui.selection = building ? { kind: 'building', id: building.id } : { kind: 'tile', x: tile.x, y: tile.y };
        this.cue('tap');
    }

    #enemyAt(point) {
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
