/**
 * Balance: how far the bots get (tests/support/bot.js). The plain player
 * never forges; the smith does. The forge should be what wins.
 *
 *     node tools/measure.js [seeds] [world]
 */
import { playGame } from '../tests/support/bot.js';

const seeds = Number(process.argv[2]) || 2;
const worldId = process.argv[3] ?? 'valley';
for (const style of ['plain', 'smith']) {
    for (let seed = 1; seed <= seeds; seed++) {
        const r = playGame(style, { seed, worldId });
        console.log(style.padEnd(6), `seed ${seed}`, `wave ${r.wave}`, r.won ? 'WON ' : '    ', r.lost ? 'lost' : '    ', `heart ${r.heart}`, `towers ${r.towers}`, `kills ${r.kills}`, r.kinds.join(','));
        console.log('       reach by wave:', r.reach.join(' '));
    }
}
