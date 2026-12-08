/**
 * Colours. Cartoon: flat fills, one shade, a warm dark ink outline on
 * everything, solid shadows, no glow. One place, so the game stays in key.
 * (The materials' and properties' colours live with them.)
 */
export const INK = '#2b1d2f';

export const PALETTE = Object.freeze({
    ink: INK,
    shadow: 'rgba(43, 29, 47, 0.28)',
    white: '#ffffff',

    skyTop: '#3b2f5c',
    skyBottom: '#7a5a8c',
    grass: '#8fd46a',
    grassShade: '#78bf57',
    grassTuft: '#5fa646',
    grassFar: '#6f9f5c',
    grassFarShade: '#5e8a4e',
    flower: '#fff7c2',
    path: '#e3bd85',
    pathShade: '#c99d66',
    pathPebble: '#b78b58',
    cliffLeft: '#b07a45',
    cliffRight: '#8d5c31',
    cliffLine: '#74492a',
    pond: '#55b8ec',
    pondShade: '#3f98d2',
    ripple: 'rgba(255, 255, 255, 0.7)',
    claim: 'rgba(255, 236, 160, 0.55)',
    outside: 'rgba(40, 24, 60, 0.32)',

    wood: '#9c6a3c',
    woodShade: '#7a4f2a',
    leaf: '#5fb850',
    leafShade: '#3f8a3a',
    rock: '#b2a8b0',
    rockShade: '#867c86',
    ironVein: '#5d6b7a',
    ironShine: '#c9d6e3',
    spring: '#6cc8f5',
    vent: '#5a3a36',
    ventFire: '#ff8a2e',
    crystal: '#b99cf0',
    crystalShade: '#7c5cc4',

    heart: '#ff6f91',
    heartShade: '#d6456b',
    portal: '#7d4bd6',
    portalShade: '#4e2a94',

    fire: '#ff7a2f',
    fireMid: '#ffb02e',
    fireCore: '#ffe773',
    smoke: '#9c8f96',
    steam: '#ffffff',
    spark: '#fff36b',
    frost: '#bdf0ff',
    drop: '#7fd0ff',
    poison: '#8ee05a',
    oil: '#3a2c40',
    arcane: '#d77bff',

    /** the gold of what is chosen */
    gold: '#ffcf3f',
    goldShade: '#d99a16',
    ally: '#4aa3ff',
    enemy: '#ff5d5d',
    enemyShade: '#c63b3b',

    paper: '#fff4dc',
    paperShade: '#f0dcb4',
    paperDeep: '#e2c897',
    text: '#2b1d2f',
    textSoft: '#6e5a63',
    hp: '#6be070',
    hpShade: '#3fa64a',
    hpLost: '#5a4650',
    panelDark: '#3a2a48',
    panelDarker: '#2a1e36',
});

/** Buttons: face, lip (the darker bottom edge) and text. */
export const BUTTON_COLOURS = Object.freeze({
    primary: { face: '#ffcf3f', lip: '#d98a16', text: INK },
    secondary: { face: '#fff4dc', lip: '#d9bf8f', text: INK },
    danger: { face: '#ff6b6b', lip: '#c0393f', text: '#ffffff' },
    forge: { face: '#ff9a3c', lip: '#c9601a', text: '#ffffff' },
    disabled: { face: '#cfc4bb', lip: '#a3968c', text: '#7c6f68' },
});

/** The kinds of damage, as chips. */
export const DAMAGE_COLOURS = Object.freeze({
    physical: '#bcc4cf',
    fire: '#ff6b2c',
    cold: '#a8e6ff',
    shock: '#ffd93b',
    poison: '#6cd65a',
    arcane: '#c95cff',
});
