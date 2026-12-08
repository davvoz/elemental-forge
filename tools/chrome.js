import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveInside } from './serve.js';

/**
 * Headless Chrome on the project's files, driven through the DevTools
 * Protocol: for screenshots (tools/shots.js) and videos (tools/covers/video.js).
 */

const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function startServer() {
    const server = createServer(async (request, response) => {
        const file = resolveInside(ROOT, request.url ?? '/');
        const body = file ? await readFile(file).catch(() => null) : null;
        if (!body) {
            response.writeHead(404).end();
            return;
        }
        response.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
        response.end(body);
    });
    await new Promise((done) => server.listen(0, '127.0.0.1', done));
    return server;
}

/** Polls Chrome until its page target is up (about 12 s at most). */
async function pageTarget(port, triesLeft = 60) {
    const url = await fetch(`http://127.0.0.1:${port}/json`)
        .then((response) => response.json())
        .then((list) => list.find((target) => target.type === 'page')?.webSocketDebuggerUrl)
        .catch(() => null);
    if (url) return url;
    if (triesLeft <= 1) throw new Error('Chrome did not start');
    await sleep(200);
    return pageTarget(port, triesLeft - 1);
}

function logPageMessage(message) {
    if (message.method === 'Runtime.consoleAPICalled') {
        console.log(`[page ${message.params.type}]`, message.params.args.map((arg) => arg.value ?? arg.description).join(' '));
    } else if (message.method === 'Runtime.exceptionThrown') {
        console.log('[page error]', message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
    }
}

/** A DevTools Protocol session: `send(method, params)` resolves with the result. */
export async function connect(webSocketUrl) {
    const ws = new WebSocket(webSocketUrl);
    await new Promise((done) => ws.addEventListener('open', done));
    let id = 0;
    const pending = new Map();
    ws.addEventListener('message', (event) => {
        const message = JSON.parse(event.data);
        if (message.id && pending.has(message.id)) {
            pending.get(message.id)(message.result ?? message.error);
            pending.delete(message.id);
        }
        logPageMessage(message);
    });
    const send = (method, params = {}) => new Promise((done) => {
        id += 1;
        pending.set(id, done);
        ws.send(JSON.stringify({ id, method, params }));
    });
    return { send, close: () => ws.close() };
}

/**
 * Starts a file server and Chrome, runs `work(session, baseUrl)`, then cleans up.
 * @param {{width: number, height: number}} size the window
 * @param {(session: {send: Function, close: Function}, base: string) => Promise<void>} work
 */
export async function withChrome(size, work) {
    const server = await startServer();
    const port = 9400 + (process.pid % 400);
    const profile = mkdtempSync(join(tmpdir(), 'game-shot-'));
    const chrome = spawn(CHROME, [
        '--headless=new', '--mute-audio', '--hide-scrollbars', `--remote-debugging-port=${port}`,
        `--user-data-dir=${profile}`, `--window-size=${size.width},${size.height}`, 'about:blank',
    ], { stdio: 'ignore' });
    try {
        const session = await connect(await pageTarget(port));
        await work(session, `http://localhost:${server.address().port}`);
        session.close();
    } finally {
        chrome.kill();
        server.close();
        await sleep(300);
        rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
}
