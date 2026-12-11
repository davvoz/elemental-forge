/**
 * Colours. Refined cartoon: flat fills a little short of full saturation,
 * one shade, a fine warm dark ink outline, soft shadows, no glow. One place,
 * so the game stays in key. (The materials' and properties' colours live
 * with them.)
 */
export const INK = '#2b1d2f';

export const PALETTE = Object.freeze({
    ink: INK,
    shadow: 'rgba(43, 29, 47, 0.28)',
    white: '#ffffff',

    skyTop: '#2b2740',
    skyBottom: '#5b5170',
    grass: '#93c876',
    grassShade: '#7cb462',
    grassTuft: '#649b51',
    grassFar: '#729863',
    grassFarShade: '#618355',
    flower: '#fff7c2',
    path: '#d9bb8f',
    pathAlt: '#d3b289',
    pathShade: '#be9c71',
    pathPebble: '#ad8a62',
    cliffLeft: '#a47a51',
    cliffRight: '#835d3b',
    cliffLine: '#6c4a32',
    bog: '#86b4b9',
    bogAlt: '#7dabb1',
    bogShade: '#62929a',
    pond: '#66b3db',
    pondShade: '#4f95c2',
    ripple: 'rgba(255, 255, 255, 0.7)',
    claim: 'rgba(255, 236, 160, 0.55)',
    outside: 'rgba(40, 24, 60, 0.32)',

    wood: '#916a47',
    woodShade: '#715033',
    leaf: '#67ad5b',
    leafShade: '#478143',
    rock: '#b2a8b0',
    rockShade: '#867c86',
    ironVein: '#5d6b7a',
    ironShine: '#c9d6e3',
    spring: '#7bc3e6',
    vent: '#5a3a36',
    ventFire: '#ff8a2e',
    crystal: '#bca5e7',
    crystalShade: '#8067b9',

    heart: '#ef7f99',
    heartShade: '#c65573',
    portal: '#815ac7',
    portalShade: '#523688',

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
    gold: '#eac454',
    goldShade: '#c4922b',
    ally: '#4aa3ff',
    enemy: '#ff5d5d',
    enemyShade: '#c63b3b',

    paper: '#fff4dc',
    paperShade: '#f0dcb4',
    paperDeep: '#e2c897',
    text: '#2b1d2f',
    textSoft: '#6e5a63',
    hp: '#78d37c',
    hpShade: '#4a9b53',
    hpLost: '#5a4650',
});

/** The words' colours: on the glass, in the messages and the chips. */
export const TEXT = Object.freeze({
    body: '#e9e3ef',
    soft: '#d2c9dc',
    muted: '#aea4ba',
    faint: '#7c7289',
    gold: '#eac454',
    good: '#8fd884',
    bad: '#f0908a',
    off: '#8a8090',
    reaction: '#d3abf5',
});

/**
 * The interface: dark matte glass over the valley. A panel is a translucent
 * fill, a hairline edge and a soft shadow under it; what sits inside a panel
 * (cells, slots) is a faint well.
 */
export const GLASS = Object.freeze({
    fill: 'rgba(30, 26, 41, 0.96)',
    raised: 'rgba(46, 40, 60, 0.97)',
    edge: 'rgba(255, 255, 255, 0.09)',
    well: 'rgba(255, 255, 255, 0.05)',
    wellHover: 'rgba(255, 255, 255, 0.11)',
    /** A card inside a panel (the codex's): a lighter fill, a hairline edge. */
    card: 'rgba(255, 255, 255, 0.045)',
    cardEdge: 'rgba(255, 255, 255, 0.07)',
    /** A darker well for a picture on a card. */
    deep: 'rgba(8, 6, 16, 0.32)',
    shadow: 'rgba(6, 4, 14, 0.42)',
    blur: 22,
    drop: 8,
});

/** Buttons: face, lip (the darker bottom edge, also the outline) and text. */
export const BUTTON_COLOURS = Object.freeze({
    primary: { face: '#eec455', lip: '#bf912f', text: INK },
    // the chosen one of a row (a tab, a language): looks like the main button, but Enter leaves it be
    chosen: { face: '#eec455', lip: '#bf912f', text: INK },
    secondary: { face: '#efe7da', lip: '#bdae96', text: INK },
    danger: { face: '#d65f5f', lip: '#9e403e', text: '#ffffff' },
    forge: { face: '#ec9150', lip: '#b5612a', text: INK },
    disabled: { face: '#4a4357', lip: '#36303f', text: '#a59db1' },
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
