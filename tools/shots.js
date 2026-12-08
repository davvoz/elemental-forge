/**
 * Opens the game in headless Chrome, prints the page's console, runs
 * scripts in it and saves a screenshot. For visual checks (readability in the
 * smallest CrazyGames window at pixel ratio 1) and, later, covers and videos.
 *
 *     node tools/shots.js "index.html?platform=local" out.png [--size 821x462] [--scale 1]
 *                         [--wait 1500] [--eval "js"]... [--after 500] [--touch]
 *
 * Ported from the Ggameplatform games' tools/shots.js.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { sleep, withChrome } from './chrome.js';

function readOptions(args) {
    const opt = (name, fallback) => {
        const index = args.indexOf(`--${name}`);
        return index >= 0 ? args[index + 1] : fallback;
    };
    const [width, height] = opt('size', '821x462').split('x').map(Number);
    return {
        page: args[0],
        out: args[1],
        width,
        height,
        scale: Number(opt('scale', 1)),
        wait: Number(opt('wait', 1500)),
        after: Number(opt('after', 500)),
        touch: args.includes('--touch'),
        evals: args.flatMap((arg, i) => (arg === '--eval' ? [args[i + 1]] : [])),
    };
}

async function shoot(session, options, url) {
    const { send } = session;
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: options.width, height: options.height, deviceScaleFactor: options.scale, mobile: options.touch });
    if (options.touch) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await send('Page.navigate', { url });
    await sleep(options.wait);
    for (const expression of options.evals) {
        const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
        console.log('[eval]', JSON.stringify(result?.result?.value ?? result?.exceptionDetails?.text ?? null).slice(0, 300));
        await sleep(options.after);
    }
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    mkdirSync(dirname(resolve(options.out)), { recursive: true });
    writeFileSync(options.out, Buffer.from(data, 'base64'));
    console.log('saved', options.out);
}

async function main() {
    const options = readOptions(process.argv.slice(2));
    if (!options.page || !options.out) throw new Error('usage: node tools/shots.js <page> <out.png> [options]');
    await withChrome(options, (session, base) => shoot(session, options, `${base}/${options.page}`));
}

await main();
