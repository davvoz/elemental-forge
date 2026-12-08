/**
 * A tiny static server for development (ES modules need http, not file://).
 * On localhost the CrazyGames SDK runs in its `local` mode: fake ads drawn by
 * the SDK, demo user. Add `?platform=local` to run without the SDK.
 *
 *     npm run serve            → http://localhost:8080
 *     npm run serve -- 9000    → another port
 */
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PORT = Number(process.argv[2]) || 8080;
const TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2',
    '.ogg': 'audio/ogg',
    '.mp3': 'audio/mpeg',
};

/** The file a URL path names, or null when it would leave the project folder. */
export function resolveInside(root, urlPath) {
    const decoded = decodeURIComponent(urlPath.split('?')[0]);
    const full = normalize(join(root, decoded.endsWith('/') ? `${decoded}index.html` : decoded));
    return full === root || full.startsWith(root + sep) ? full : null;
}

async function handle(request, response) {
    const file = resolveInside(ROOT, request.url ?? '/');
    const info = file ? await stat(file).catch(() => null) : null;
    if (!info?.isFile()) {
        response.writeHead(404).end('Not found');
        return;
    }
    response.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    createReadStream(file).pipe(response);
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
    createServer((request, response) => {
        handle(request, response).catch(() => response.writeHead(500).end());
    }).listen(PORT, () => console.log(`http://localhost:${PORT}`));
}
