/**
 * Sound recipes for the synthesiser (js/audio/Synth.js): no audio files.
 * `noise: true` is filtered white noise, `from`/`to` then sweep the filter.
 * Short and soft: a busy wave plays dozens a second.
 * @type {Record<string, import('../../audio/Synth.js').Recipe>}
 */
export const SOUNDS = Object.freeze({
    tap: { wave: 'triangle', from: 620, to: 820, duration: 0.06, volume: 0.14 },
    back: { wave: 'triangle', from: 760, to: 420, duration: 0.1, volume: 0.15 },
    nope: { wave: 'square', from: 210, to: 160, duration: 0.14, volume: 0.1 },
    build: { noise: true, from: 600, to: 200, duration: 0.25, volume: 0.4 },
    forge: { wave: 'square', from: 1300, to: 880, duration: 0.16, volume: 0.13 },
    discover: { wave: 'triangle', from: 660, to: 1980, duration: 0.45, volume: 0.26 },
    unlock: { wave: 'triangle', from: 523, to: 1568, duration: 0.5, volume: 0.24 },
    wave: { wave: 'sawtooth', from: 220, to: 147, duration: 0.5, volume: 0.14 },
    alarm: { wave: 'square', from: 520, to: 260, duration: 0.3, volume: 0.16 },
    victory: { wave: 'triangle', from: 392, to: 1568, duration: 1.2, volume: 0.32 },
    defeat: { wave: 'sawtooth', from: 260, to: 55, duration: 1.4, volume: 0.26 },

    twang: { wave: 'triangle', from: 900, to: 380, duration: 0.12, volume: 0.1 },
    tick: { wave: 'square', from: 1400, to: 900, duration: 0.03, volume: 0.05 },
    lob: { wave: 'sine', from: 320, to: 760, duration: 0.25, volume: 0.1 },
    boom: { noise: true, from: 1400, to: 60, duration: 0.45, volume: 0.45 },
    zap: { wave: 'sawtooth', from: 1700, to: 260, duration: 0.2, volume: 0.1 },
    whoosh: { noise: true, from: 500, to: 1800, duration: 0.22, volume: 0.25 },
    rustle: { noise: true, from: 2400, to: 3600, duration: 0.2, volume: 0.15 },
    splash: { noise: true, from: 2600, to: 500, duration: 0.2, volume: 0.18 },
    pop: { wave: 'square', from: 900, to: 160, duration: 0.12, volume: 0.09 },
    thud: { noise: true, from: 520, to: 110, duration: 0.16, volume: 0.4 },
    crumble: { noise: true, from: 700, to: 90, duration: 0.5, volume: 0.45 },
    ignite: { noise: true, from: 300, to: 1200, duration: 0.2, volume: 0.2 },
    shatter: { noise: true, from: 3200, to: 900, duration: 0.18, volume: 0.32 },
    chill: { wave: 'sine', from: 1800, to: 2700, duration: 0.2, volume: 0.1 },
    hiss: { noise: true, from: 4000, to: 2200, duration: 0.3, volume: 0.14 },
    clang: { wave: 'square', from: 1300, to: 880, duration: 0.12, volume: 0.1 },
});
