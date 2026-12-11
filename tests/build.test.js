import assert from 'node:assert/strict';
import test from 'node:test';
import { checkFiles, LIMITS } from '../tools/build.js';

const MB = 1024 * 1024;
const file = (path, bytes = 10, text = null) => ({ path, bytes, text });

test('a small game with relative paths passes', () => {
    const { errors, warnings } = checkFiles([file('index.html', 500, '<script src="js/main.js"></script><script src="https://sdk.crazygames.com/x.js"></script>'), file('js/main.js', 900, "loadFace('a', 'assets/fonts/a.woff2')")]);
    assert.deepEqual(errors, []);
    assert.deepEqual(warnings, []);
});

test('an absolute path is refused: it breaks on CrazyGames', () => {
    assert.match(checkFiles([file('index.html', 10, '<script src="/js/main.js"></script>')]).errors[0], /absolute path in index.html/);
    assert.match(checkFiles([file('js/a.js', 10, "fetch('/data.json')")]).errors[0], /absolute path/);
});

test('too many files or bytes are refused, and above 20 MB a warning for the mobile homepage', () => {
    const many = Array.from({ length: LIMITS.files + 1 }, (_, i) => file(`a${i}.png`));
    assert.match(checkFiles(many).errors[0], /1501 files/);
    assert.match(checkFiles([file('big.bin', 60 * MB)]).errors.join(), /50 MB/);
    const { errors, warnings } = checkFiles([file('mid.bin', 25 * MB)]);
    assert.deepEqual(errors, []);
    assert.match(warnings[0], /mobile homepage/);
});
