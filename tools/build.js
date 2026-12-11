/**
 * Builds the upload for CrazyGames: copies the game's files into dist/game,
 * checks them against the technical requirements and zips them. CrazyGames
 * takes the folder (index.html at its top), not the zip: the zip is to keep.
 * Whether the build has ads is config/release.js's say: it is printed.
 *
 *     npm run build
 *
 * Limits (requirements/technical): 1500 files, 250 MB in all, initial download
 * ≤ 50 MB, ≤ 20 MB to be shown on the mobile homepage. Paths must be relative.
 */
import { spawnSync } from 'node:child_process';
import { cp, mkdir, readdir, readFile, rm, stat } from 'node:fs/promises';
import { extname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const OUT = join(ROOT, 'dist', 'game');
const ZIP = join(ROOT, 'dist', 'game.zip');
/** What the game is made of; tests, tools and node_modules stay home. */
const INCLUDE = ['index.html', 'js', 'assets'];
const MB = 1024 * 1024;
export const LIMITS = Object.freeze({ files: 1500, totalBytes: 250 * MB, initialBytes: 50 * MB, mobileBytes: 20 * MB });
/** `src="/x"`, `href="/x"`, `url(/x)`, `fetch('/x')`: absolute paths break on CrazyGames. */
const ABSOLUTE_PATHS = [
    /(?:src|href)\s*=\s*["']\/(?!\/)/,
    /url\(\s*["']?\/(?!\/)/,
    /fetch\(\s*["'`]\/(?!\/)/,
];

async function listFiles(dir) {
    const entries = await readdir(dir, { withFileTypes: true });
    const nested = await Promise.all(entries.map((entry) => {
        const full = join(dir, entry.name);
        return entry.isDirectory() ? listFiles(full) : [full];
    }));
    return nested.flat();
}

/**
 * @param {{path: string, bytes: number, text: string|null}[]} files
 * @returns {{errors: string[], warnings: string[], totalBytes: number}}
 */
export function checkFiles(files) {
    const errors = [];
    const warnings = [];
    const totalBytes = files.reduce((sum, file) => sum + file.bytes, 0);
    if (files.length > LIMITS.files) errors.push(`${files.length} files, the limit is ${LIMITS.files}`);
    if (totalBytes > LIMITS.totalBytes) errors.push(`${(totalBytes / MB).toFixed(1)} MB, the limit is 250 MB`);
    // nothing is loaded lazily yet: the initial download is the whole game
    if (totalBytes > LIMITS.initialBytes) errors.push('initial download above 50 MB');
    else if (totalBytes > LIMITS.mobileBytes) warnings.push('above 20 MB: not eligible for the mobile homepage');
    for (const file of files) {
        const text = file.text;
        if (text !== null && ABSOLUTE_PATHS.some((pattern) => pattern.test(text))) errors.push(`absolute path in ${file.path}`);
    }
    return { errors, warnings, totalBytes };
}

async function readForCheck(path) {
    const bytes = (await stat(path)).size;
    const isText = ['.html', '.js', '.css', '.json'].includes(extname(path));
    return { path: relative(OUT, path), bytes, text: isText ? await readFile(path, 'utf8') : null };
}

async function copySources() {
    await rm(join(ROOT, 'dist'), { recursive: true, force: true });
    await mkdir(OUT, { recursive: true });
    for (const name of INCLUDE) {
        const from = join(ROOT, name);
        if (await stat(from).catch(() => null)) await cp(from, join(OUT, name), { recursive: true });
    }
}

/**
 * Windows' own tar (bsdtar, a fixed system path, not looked up in PATH)
 * writes zips with -a; elsewhere /usr/bin/zip.
 */
async function zip() {
    // index.html must sit at the root of the zip, not under "./"
    const entries = await readdir(OUT);
    const windowsTar = join(process.env.SystemRoot ?? String.raw`C:\Windows`, 'System32', 'tar.exe');
    const [command, args] = process.platform === 'win32'
        ? [windowsTar, ['-a', '-c', '-f', ZIP, ...entries]]
        : ['/usr/bin/zip', ['-r', '-q', ZIP, ...entries]];
    const result = spawnSync(command, args, { stdio: 'inherit', cwd: OUT });
    if (result.status !== 0) throw new Error('zip failed: zip the dist/game folder by hand');
}

async function main() {
    await copySources();
    const files = await Promise.all((await listFiles(OUT)).map(readForCheck));
    const { errors, warnings, totalBytes } = checkFiles(files);
    console.log(`${files.length} files, ${(totalBytes / 1024).toFixed(0)} KB`);
    for (const warning of warnings) console.warn(`warning: ${warning}`);
    if (errors.length > 0) {
        for (const error of errors) console.error(`error: ${error}`);
        process.exitCode = 1;
        return;
    }
    await zip();
    const { RELEASE } = await import(pathToFileURL(join(OUT, 'js', 'config', 'release.js')).href);
    console.log(`ads ${RELEASE.ads ? 'on (Full Launch)' : 'off (Basic Launch)'}`);
    console.log(`ready: upload the folder ${relative(ROOT, OUT)} (zip kept in ${relative(ROOT, ZIP)})`);
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) await main();
