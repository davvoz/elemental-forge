import { Rng } from '../core/Rng.js';

/**
 * Synthesised sound: no audio files, so no download weight. One
 * AudioContext, one master volume, short "recipes" for the effects.
 *
 * Two volumes the player sets (effects and music, 0..1, felt as a square
 * curve) feed one master. Silence has three sources and any of them wins: the player's sound button,
 * the platform's `muteAudio` setting (it overrides the button), and an ad on
 * screen.
 *
 * Browsers let sound start only when the page may autoplay (on CrazyGames the
 * click on Play can grant it) or inside a gesture. `start()` at boot tries at
 * once; `unlock()` tries again on every gesture. iOS accepts only some
 * gestures (touchend, click) and interrupts the sound in the background, so
 * every gesture retries.
 *
 * @typedef {Object} Recipe a short sound
 * @property {OscillatorType} [wave] the oscillator (unless `noise`)
 * @property {boolean} [noise] white noise through a band-pass filter instead: thunder, impacts
 * @property {number} from start frequency (of the oscillator or the filter), Hz
 * @property {number} to end frequency, Hz
 * @property {number} duration seconds
 * @property {number} [volume] 0..1
 * @property {number} [jitter] random pitch change, as a fraction (default 0.06)
 */
const VOLUME = 0.3;
/** the gain of each bus with its slider at the top: with both sliders at 0.8 the music sits under the effects */
const FULL = Object.freeze({ effects: 1.5, music: 0.65 });
const RAMP = 0.02;
const NOISE_SECONDS = 2;

/** Pure: the gain of a volume slider (0..1); the square follows how loudness is heard. */
export function volumeGain(level) {
    const clamped = Math.max(0, Math.min(1, Number(level) || 0));
    return clamped * clamped;
}

/** Pure: is the game silent? */
export function isSilent({ userMuted, platformMuted, adPlaying }) {
    return userMuted || platformMuted || adPlaying;
}

export class Synth {
    #ctx = null;
    #master = null;
    #noise = null;
    #music = null;
    #effects = null;
    #volumes = { effects: 1, music: 1 };
    /** noise needs no secrets: a seeded generator makes it and picks where bursts start */
    #rng = new Rng(4099);
    #state = { userMuted: false, platformMuted: false, adPlaying: false };
    #suspended = false;

    get silent() {
        return isSilent(this.#state);
    }

    get userMuted() {
        return this.#state.userMuted;
    }

    /** At boot: the sound starts now if the page may autoplay, at the first gesture otherwise. */
    start() {
        this.unlock();
    }

    /** On every gesture: creates the context the first time, resumes it whenever it is not running. */
    unlock() {
        if (!this.#ctx && !this.#create()) return;
        if (this.#ctx.state !== 'running' && !this.#suspended) this.#ctx.resume().catch(() => {});
    }

    /** @returns {boolean} false where the browser has no Web Audio */
    #create() {
        const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (!Context) return false;
        this.#ctx = new Context();
        this.#master = this.#ctx.createGain();
        this.#master.gain.value = this.silent ? 0 : VOLUME;
        this.#master.connect(this.#ctx.destination);
        this.#effects = this.#ctx.createGain();
        this.#effects.connect(this.#master);
        this.#music = this.#ctx.createGain();
        this.#music.connect(this.#master);
        this.#applyVolumes();
        this.#noise = this.#makeNoise();
        return true;
    }

    /**
     * What the music player needs (null before `start()`): the context, the music bus
     * (under the master volume, so every kind of silence reaches it) and the shared noise.
     * @returns {{ctx: AudioContext, music: GainNode, noise: AudioBuffer}|null}
     */
    engine() {
        return this.#ctx ? { ctx: this.#ctx, music: this.#music, noise: this.#noise } : null;
    }

    get volumes() {
        return { ...this.#volumes };
    }

    /** @param {{effects?: number, music?: number}} volumes 0..1 each */
    setVolumes(volumes) {
        Object.assign(this.#volumes, volumes);
        this.#applyVolumes();
    }

    setUserMuted(muted) {
        this.#update({ userMuted: muted });
    }

    setPlatformMuted(muted) {
        this.#update({ platformMuted: muted });
    }

    setAdPlaying(playing) {
        this.#update({ adPlaying: playing });
    }

    /** The tab is hidden: stop the context altogether (saves battery). */
    setSuspended(suspended) {
        this.#suspended = suspended;
        if (!this.#ctx) return;
        const action = suspended ? this.#ctx.suspend() : this.#ctx.resume();
        action.catch(() => {});
    }

    /** @param {Recipe} recipe */
    play(recipe) {
        if (!this.#ctx || this.#ctx.state !== 'running' || this.silent) return;
        const { duration, volume = 1 } = recipe;
        // a little pitch variation: the same sound repeated does not sound like a machine
        const detune = 1 + (this.#rng.next() - 0.5) * 2 * (recipe.jitter ?? 0.06);
        const from = recipe.from * detune;
        const to = recipe.to * detune;
        const now = this.#ctx.currentTime;
        const gain = this.#ctx.createGain();
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        gain.connect(this.#effects);
        const source = recipe.noise ? this.#noiseSource(gain, now) : this.#ctx.createOscillator();
        const frequency = recipe.noise ? source.filter.frequency : source.frequency;
        frequency.setValueAtTime(from, now);
        frequency.exponentialRampToValueAtTime(Math.max(1, to), now + duration);
        if (!recipe.noise) {
            source.type = recipe.wave ?? 'sine';
            source.connect(gain);
        }
        source.start(now, recipe.noise ? this.#rng.next() * Math.max(0, NOISE_SECONDS - duration) : 0);
        source.stop(now + duration + RAMP);
    }

    /** A burst of the shared noise through its own band-pass filter (exposed as `.filter`). */
    #noiseSource(into, now) {
        const source = this.#ctx.createBufferSource();
        source.buffer = this.#noise;
        const filter = this.#ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.setValueAtTime(0.8, now);
        source.connect(filter).connect(into);
        source.filter = filter;
        return source;
    }

    #makeNoise() {
        const length = Math.floor(this.#ctx.sampleRate * NOISE_SECONDS);
        const buffer = this.#ctx.createBuffer(1, length, this.#ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) data[i] = this.#rng.next() * 2 - 1;
        return buffer;
    }

    #applyVolumes() {
        if (!this.#ctx) return;
        const now = this.#ctx.currentTime;
        this.#effects.gain.setTargetAtTime(volumeGain(this.#volumes.effects) * FULL.effects, now, RAMP);
        this.#music.gain.setTargetAtTime(volumeGain(this.#volumes.music) * FULL.music, now, RAMP);
    }

    #update(change) {
        Object.assign(this.#state, change);
        if (this.#master) this.#master.gain.setTargetAtTime(this.silent ? 0 : VOLUME, this.#ctx.currentTime, RAMP);
    }
}
