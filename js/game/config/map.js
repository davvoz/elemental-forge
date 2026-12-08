/**
 * The valley, drawn in letters: one row a line, one tile a letter. The
 * enemies come out of the portal and walk the path to the Heart.
 *
 *   .  grass (towers and outposts go here)
 *   #  path        P  portal (where the path starts)     H  the Heart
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
        '.T.....######.......',
        '............#...RR..',
        '..R.........#.......',
        '..RR...######..TT...',
        '.......#.........T..',
        '...C...#####...I....',
        '...........###H..W..',
        '..W............F....',
    ]),
});

/** What each letter is: its ground, and the node an extractor can stand on. */
export const LEGEND = Object.freeze({
    '.': { ground: 'grass' },
    '#': { ground: 'path' },
    P: { ground: 'path', portal: true },
    H: { ground: 'heart' },
    '~': { ground: 'pond' },
    T: { ground: 'grass', node: 'tree' },
    R: { ground: 'grass', node: 'rock' },
    I: { ground: 'grass', node: 'iron' },
    W: { ground: 'grass', node: 'spring' },
    F: { ground: 'grass', node: 'vent' },
    C: { ground: 'grass', node: 'crystal' },
});

/** @type {Readonly<Record<string, typeof VALLEY>>} */
export const MAPS = Object.freeze({ valley: VALLEY });
