/**
 * The maps, drawn in letters: one row a line, one tile a letter. The
 * enemies come out of each portal and walk the path to the Heart; where two
 * paths meet they go on together.
 *
 *   .  grass (towers and outposts go here)
 *   #  path        P  portal (where a path starts)     H  the Heart
 *   =  flooded path: what walks it comes out wet
 *   a b  gates on a path that forks: each wave goes through one, the other shut
 *   ~  pond (nothing goes here)
 *   T  trees (Wood)    R  rocks (Stone)     I  iron vein (Iron)
 *   W  spring (Water)  F  ember vent (Fire) C  crystals (Crystal)
 */
export const VALLEY = Object.freeze({
    id: 'valley',
    name: 'Ember Vale',
    rows: Object.freeze([
        'P###....TT....R..~~~',
        '...#..T.........~~~~',
        '...#.....C.......~W~',
        '...#####.....I......',
        '.......#............',
        '.TT....#....F.......',
        '.T.....######......W',
        '............#...RR..',
        '..R......C..#.......',
        '..RR...######..TT...',
        '.......#............',
        '...C...#####........',
        '........I..###H.....',
        '..W.................',
    ]),
});

/** The Marsh of Two Portals: two paths, flooded where they meet, joined before the Heart. */
export const MARSH = Object.freeze({
    id: 'marsh',
    name: 'Marsh of Two Portals',
    /** its grass, greener and wetter than the valley's (the palette's otherwise) */
    look: Object.freeze({ grass: '#88b68a', grassShade: '#77a37a', grassTuft: '#5d8b63' }),
    rows: Object.freeze([
        '...TT...........R...',
        'P#####..~~~~..#####P',
        '.....#..~~~~..#.....',
        'C....#...~~...#....C',
        '..#==#..W...I.#==#..',
        '..#.......C......#..',
        'R.#..............#.T',
        '..######.....#####..',
        '.......##===##.I....',
        'T.........=.....~~..',
        '....~~R...#......~..',
        '...W~..T..#.........',
        '~~.....T..H.....F.~~',
        '~~............R...~~',
    ]),
});

/**
 * The Gorge of Gates: one portal, a path that forks round the lake and meets
 * again before the Heart. A gate on each fork: each wave goes one way, the
 * other gate shut, and the open one shows the next wave's way.
 */
export const GORGE = Object.freeze({
    id: 'gorge',
    name: 'Gorge of Gates',
    /** red earth, the colour of the gorge's rock (the path stays pale across it) */
    look: Object.freeze({ grass: '#b98466', grassShade: '#ab775a', grassTuft: '#8a5a40' }),
    rows: Object.freeze([
        '.R.......P......TT..',
        '.T.......#.......R..',
        '..######a#b######...',
        '..#.............#..W',
        '..#.C.~~~~~~~.I.#...',
        '..#..~~~~~~~~~..#...',
        '..#...~~~F~~~...#...',
        '..#..........C..#...',
        '..#.............#...',
        '..###############...',
        '.........#..........',
        '...I.....#.....W....',
        '.....T...H...T......',
        '.......R...R........',
    ]),
});

/** What each letter is: its ground, and the node an extractor can stand on. */
export const LEGEND = Object.freeze({
    '.': { ground: 'grass' },
    '#': { ground: 'path' },
    P: { ground: 'path', portal: true },
    H: { ground: 'heart' },
    '=': { ground: 'path', wet: true },
    a: { ground: 'path', gate: 0 },
    b: { ground: 'path', gate: 1 },
    '~': { ground: 'pond' },
    T: { ground: 'grass', node: 'tree' },
    R: { ground: 'grass', node: 'rock' },
    I: { ground: 'grass', node: 'iron' },
    W: { ground: 'grass', node: 'spring' },
    F: { ground: 'grass', node: 'vent' },
    C: { ground: 'grass', node: 'crystal' },
});

/**
 * @typedef {{id: string, name: string, rows: readonly string[], look?: {grass: string, grassShade: string, grassTuft: string}}} MapDef
 * @type {Readonly<Record<string, MapDef>>}
 */
export const MAPS = Object.freeze({ valley: VALLEY, marsh: MARSH, gorge: GORGE });
