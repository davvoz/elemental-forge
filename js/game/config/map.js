/**
 * The maps, drawn in letters: one row a line, one tile a letter. The
 * enemies come out of each portal and walk the path to the Heart; where two
 * paths meet they go on together.
 *
 *   .  grass (towers and outposts go here)
 *   #  path        P  portal (where a path starts)     H  the Heart
 *   =  flooded path: what walks it comes out wet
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

/** What each letter is: its ground, and the node an extractor can stand on. */
export const LEGEND = Object.freeze({
    '.': { ground: 'grass' },
    '#': { ground: 'path' },
    P: { ground: 'path', portal: true },
    H: { ground: 'heart' },
    '=': { ground: 'path', wet: true },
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
export const MAPS = Object.freeze({ valley: VALLEY, marsh: MARSH });
