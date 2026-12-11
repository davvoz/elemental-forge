import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SaveSlot } from '../js/core/SaveSlot.js';
import { CrazyGamesPlatform } from '../js/platform/CrazyGamesPlatform.js';
import { createPlatform } from '../js/platform/createPlatform.js';
import { LocalPlatform } from '../js/platform/LocalPlatform.js';
import { isHandheld } from '../js/platform/PlatformGateway.js';
import { LocalStore, SDK_WRITE_GAP_MS, SdkStore } from '../js/platform/stores.js';

/** Looks like localStorage (and like the SDK's Data module, which has the same API). */
function memoryStorage(initial = {}) {
    const items = new Map(Object.entries(initial));
    return {
        getItem: (key) => (items.has(key) ? items.get(key) : null),
        setItem: (key, value) => items.set(key, String(value)),
        removeItem: (key) => items.delete(key),
        items,
    };
}

/** Runs `body` with console.error recorded instead of printed. */
function quietErrors(body) {
    const original = console.error;
    const errors = [];
    console.error = (...args) => errors.push(args);
    try {
        body(errors);
    } finally {
        console.error = original;
    }
}

describe('LocalStore', () => {
    it('round-trips JSON and ignores corrupt values', () => {
        const store = new LocalStore('p.', memoryStorage({ 'p.bad': '{not json' }));
        store.set('good', { a: [1, 2] });
        assert.deepEqual(store.get('good'), { a: [1, 2] });
        assert.equal(store.get('bad'), null);
        assert.equal(store.get('missing'), null);
    });

    it('reads the saves the game made before it, under the same keys', () => {
        const storage = memoryStorage({ 'elemental-forge.settings': '{"sound":false}' });
        assert.deepEqual(new LocalStore('elemental-forge.', storage).get('settings'), { sound: false });
    });
});

describe('SdkStore', () => {
    /** A Data module that counts its calls, on a hand-driven clock. */
    function sdkStore(t, data = memoryStorage()) {
        t.mock.timers.enable({ apis: ['setTimeout'] });
        let now = 0;
        const calls = [];
        const counted = {
            getItem: (key) => {
                calls.push(`get:${key}`);
                return data.getItem(key);
            },
            setItem: (key, value) => {
                calls.push(`set:${key}`);
                data.setItem(key, value);
            },
        };
        const store = new SdkStore(counted, 'p.', () => now);
        const advance = (ms) => {
            now += ms;
            t.mock.timers.tick(ms);
        };
        return { store, data, calls, advance };
    }

    it('writes the Data module at most once every 30 seconds, the latest values', (t) => {
        const { store, data, calls, advance } = sdkStore(t);
        store.set('game', { wave: 1 });
        advance(1000);
        store.set('game', { wave: 2 });
        advance(10_000);
        store.set('game', { wave: 3 });
        assert.deepEqual(calls, ['set:p.game']);
        assert.deepEqual(store.get('game'), { wave: 3 });
        advance(SDK_WRITE_GAP_MS - 11_001);
        assert.deepEqual(calls, ['set:p.game']);
        advance(1);
        assert.deepEqual(calls, ['set:p.game', 'set:p.game']);
        assert.equal(data.getItem('p.game'), '{"wave":3}');
        advance(5 * SDK_WRITE_GAP_MS);
        assert.equal(calls.length, 2, 'nothing changed, nothing written');
    });

    it('sends the keys changed together in the same write', (t) => {
        const { store, calls, advance } = sdkStore(t);
        store.set('game', { wave: 1 });
        store.set('settings', { sound: true });
        store.set('progress', { won: [] });
        assert.deepEqual(calls, ['set:p.game']);
        advance(SDK_WRITE_GAP_MS);
        assert.deepEqual(calls, ['set:p.game', 'set:p.settings', 'set:p.progress']);
    });

    it('reads each key from the Data module once', (t) => {
        const { store, calls } = sdkStore(t, memoryStorage({ 'p.game': '{"wave":9}' }));
        assert.deepEqual(store.get('game'), { wave: 9 });
        assert.deepEqual(store.get('game'), { wave: 9 });
        assert.equal(store.get('missing'), null);
        assert.deepEqual(calls, ['get:p.game', 'get:p.missing']);
    });

    it('flush writes what it holds back at once, and only that', (t) => {
        const { store, data, calls, advance } = sdkStore(t);
        store.flush();
        assert.deepEqual(calls, []);
        for (const wave of [1, 2]) store.set('game', { wave });
        store.flush();
        assert.equal(data.getItem('p.game'), '{"wave":2}');
        assert.equal(calls.length, 2);
        advance(2 * SDK_WRITE_GAP_MS);
        assert.equal(calls.length, 2, 'the planned write went with the flush');
    });

    it('saves nowhere else when the Data module is off, and says so', (t) => {
        const disabled = () => {
            throw { code: 'dataModuleDisabled', message: 'off' };
        };
        t.mock.timers.enable({ apis: ['setTimeout'] });
        const store = new SdkStore({ getItem: disabled, setItem: disabled }, 'p.', () => 0);
        quietErrors((errors) => {
            assert.equal(store.get('game'), null);
            store.set('game', { wave: 5 });
            store.flush();
            assert.deepEqual(store.get('game'), { wave: 5 }, 'this visit still sees its own game');
            assert.equal(errors.length, 1);
            assert.match(errors[0][0], /dataModuleDisabled/);
        });
    });

    it('never overwrites a save it could not read', (t) => {
        const data = memoryStorage({ 'p.progress': '{"won":["vale"]}' });
        t.mock.timers.enable({ apis: ['setTimeout'] });
        let failRead = true;
        const flaky = {
            getItem: (key) => {
                if (failRead) throw { code: 'other', message: 'flaky' };
                return data.getItem(key);
            },
            setItem: (key, value) => data.setItem(key, value),
        };
        const store = new SdkStore(flaky, 'p.', () => 0);
        quietErrors(() => {
            assert.equal(store.get('progress'), null);
            failRead = false;
            store.set('progress', { won: [] });
            store.flush();
        });
        assert.equal(data.getItem('p.progress'), '{"won":["vale"]}');
    });
});

describe('createPlatform', () => {
    const fakeSdk = (environment, init = async () => {}) => ({ environment, init, data: memoryStorage() });

    it('uses CrazyGames, and its Data module, when the SDK knows where it is', async () => {
        const sdk = fakeSdk('crazygames');
        const platform = await createPlatform({ savePrefix: 't.', sdk });
        assert.equal(platform.name, 'crazygames');
        platform.store.set('game', { wave: 3 });
        platform.store.flush();
        assert.equal(sdk.data.getItem('t.game'), '{"wave":3}');
    });

    it('runs alone on other domains, without the SDK, or when asked', async () => {
        assert.equal((await createPlatform({ savePrefix: 't.', sdk: fakeSdk('disabled') })).name, 'local');
        assert.equal((await createPlatform({ savePrefix: 't.', sdk: null })).name, 'local');
        const query = new URLSearchParams('platform=local');
        assert.equal((await createPlatform({ savePrefix: 't.', sdk: fakeSdk('crazygames'), query })).name, 'local');
    });

    it('stops when the SDK fails to start: it never runs alone on local saves', async () => {
        const sdk = fakeSdk('crazygames', async () => Promise.reject(new Error('no')));
        await assert.rejects(createPlatform({ savePrefix: 't.', sdk }), /no/);
    });
});

describe('SaveSlot', () => {
    it('keeps one value under its key of the store', () => {
        const store = new LocalStore('p.', memoryStorage());
        const slot = new SaveSlot(store, 'settings', { sound: true });
        assert.deepEqual(slot.load(), { sound: true }, 'nothing saved: the fallback');
        slot.save({ sound: false });
        assert.deepEqual(slot.load(), { sound: false });
        assert.deepEqual(store.get('settings'), { sound: false });
    });
});

/** The SDK's game and user modules, recording the calls; `throwing` makes every call fail. */
function fakeSdk({ throwing = false } = {}) {
    const calls = [];
    const record = (name) => (...args) => {
        calls.push([name, ...args].join(':'));
        if (throwing) throw new Error(name);
    };
    let settingsListener = null;
    return {
        calls,
        environment: 'crazygames',
        changeSettings: (settings) => settingsListener(settings),
        data: memoryStorage(),
        user: { systemInfo: { locale: 'it-IT', device: { type: 'mobile' } } },
        game: {
            settings: { muteAudio: true },
            addSettingsChangeListener: (listener) => (settingsListener = listener),
            gameplayStart: record('gameplayStart'),
            gameplayStop: record('gameplayStop'),
            loadingStart: record('loadingStart'),
            loadingStop: record('loadingStop'),
            happytime: record('happytime'),
            reportGameCompletedPercentage: record('completed'),
        },
    };
}

describe('CrazyGamesPlatform', () => {
    /** A platform on a hand-driven clock: `advance(ms)` moves both the clock and the timers. */
    function clockedPlatform(t) {
        t.mock.timers.enable({ apis: ['setTimeout'] });
        let now = 0;
        const sdk = fakeSdk();
        const platform = new CrazyGamesPlatform(sdk, { savePrefix: 't.', now: () => now });
        const advance = (ms) => {
            now += ms;
            t.mock.timers.tick(ms);
        };
        return { sdk, platform, advance };
    }

    it('sends gameplayStart and gameplayStop once per change, never a stop before the first start', (t) => {
        const { sdk, platform, advance } = clockedPlatform(t);
        platform.gameplayStop();
        platform.gameplayStart();
        platform.gameplayStart();
        advance(1500);
        platform.gameplayStop();
        platform.gameplayStop();
        assert.deepEqual(sdk.calls, ['gameplayStart', 'gameplayStop']);
    });

    it('keeps gameplay calls a second apart, sending only the latest state', (t) => {
        const { sdk, platform, advance } = clockedPlatform(t);
        platform.gameplayStart();
        advance(200);
        platform.gameplayStop();
        assert.deepEqual(sdk.calls, ['gameplayStart'], 'too soon: held back');
        advance(800);
        assert.deepEqual(sdk.calls, ['gameplayStart', 'gameplayStop']);
    });

    it('sends nothing when the game comes back to the state the SDK knows', (t) => {
        const { sdk, platform, advance } = clockedPlatform(t);
        platform.gameplayStart();
        advance(100);
        platform.gameplayStop();
        advance(100);
        platform.gameplayStart();
        advance(2000);
        assert.deepEqual(sdk.calls, ['gameplayStart']);
    });

    it('never lets a throwing SDK reach the game', () => {
        const original = console.warn;
        console.warn = () => {};
        try {
            const platform = new CrazyGamesPlatform(fakeSdk({ throwing: true }), { savePrefix: 't.' });
            assert.doesNotThrow(() => {
                platform.loadingStart();
                platform.gameplayStart();
                platform.loadingStop();
                platform.happytime();
                platform.reportCompletion(50);
            });
        } finally {
            console.warn = original;
        }
    });

    it('passes a celebration and the share of the game done to the SDK', () => {
        const sdk = fakeSdk();
        const platform = new CrazyGamesPlatform(sdk, { savePrefix: 't.' });
        platform.reportCompletion(0);
        platform.happytime();
        platform.reportCompletion(33);
        assert.deepEqual(sdk.calls, ['completed:0', 'happytime', 'completed:33']);
    });

    it('reads the system info and the platform mute, and hears the mute change', () => {
        const sdk = fakeSdk();
        const platform = new CrazyGamesPlatform(sdk, { savePrefix: 't.' });
        assert.deepEqual(platform.systemInfo(), { locale: 'it-IT', device: 'mobile' });
        const heard = [];
        platform.onMuteChange((muted) => heard.push(muted));
        sdk.changeSettings({ muteAudio: false });
        assert.deepEqual(heard, [true, false]);
    });

    it('has a full-screen button of its own: the game offers none', () => {
        assert.equal(new CrazyGamesPlatform(fakeSdk(), { savePrefix: 't.' }).hasOwnFullscreen, true);
        assert.equal(new LocalPlatform({ savePrefix: 't.', store: new LocalStore('t.', memoryStorage()) }).hasOwnFullscreen, false);
    });

    it('falls back to a desktop when the SDK knows no device', () => {
        const sdk = { ...fakeSdk(), user: { systemInfo: { locale: 'en-US', device: { type: 'console' } } } };
        assert.equal(new CrazyGamesPlatform(sdk, { savePrefix: 't.' }).systemInfo().device, 'desktop');
    });
});

describe('LocalPlatform', () => {
    it('stands in for the platform with the query: language, device, mute', () => {
        const query = new URLSearchParams('lang=it&device=tablet&mute=1');
        const platform = new LocalPlatform({ savePrefix: 't.', query, store: new LocalStore('t.', memoryStorage()) });
        assert.deepEqual(platform.systemInfo(), { locale: 'it', device: 'tablet' });
        const heard = [];
        platform.onMuteChange((muted) => heard.push(muted));
        assert.deepEqual(heard, [true]);
        assert.doesNotThrow(() => {
            platform.loadingStart();
            platform.gameplayStart();
            platform.gameplayStop();
            platform.loadingStop();
        });
    });

    it('is a desktop, not muted, when the query says nothing', () => {
        const platform = new LocalPlatform({ savePrefix: 't.', store: new LocalStore('t.', memoryStorage()) });
        assert.equal(platform.systemInfo().device, 'desktop');
        const heard = [];
        platform.onMuteChange((muted) => heard.push(muted));
        assert.deepEqual(heard, [false]);
    });

    it('takes phones and tablets as touch-first devices', () => {
        assert.deepEqual(['mobile', 'tablet', 'desktop'].map(isHandheld), [true, true, false]);
    });
});
