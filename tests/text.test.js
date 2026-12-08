import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ENEMIES } from '../js/game/config/enemies.js';
import { BASE_MATERIALS, SPECIAL_NAMES } from '../js/game/config/materials.js';
import { PROPERTY_IDS } from '../js/game/config/properties.js';
import { REACTIONS } from '../js/game/config/reactions.js';
import { CORE_EFFECTS, DAMAGE_TYPES, MECHANISMS, STRUCTURE } from '../js/game/config/towers.js';
import { UNLOCKS } from '../js/game/config/tuning.js';
import { WORLDS } from '../js/game/config/worlds.js';
import { combine, identify } from '../js/game/sim/alchemy.js';
import { EN } from '../js/game/text/en.js';
import { fmt, LANGUAGES, materialName, namingText, nextLanguage, pickLanguage, setLanguage, t } from '../js/game/text/i18n.js';
import { IT } from '../js/game/text/it.js';

/**
 * The languages: each says everything the game needs, with the same
 * placeholders, and names every material it can make apart.
 */

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

/** The keys of a table, nested ones as "a.b". */
function keysOf(table, prefix = '') {
    return Object.entries(table).flatMap(([k, v]) => {
        if (typeof v === 'function') return [];
        return v && typeof v === 'object' ? keysOf(v, `${prefix}${k}.`) : [`${prefix}${k}`];
    });
}

test('every language has every word English has, and no other', () => {
    const shape = (lang) => keysOf(lang).filter((k) => !/\.(gender|adjective\.[mf]|[mf])$/.test(k) && !/^properties\.\w+\.adjective$/.test(k) && !/^grades\./.test(k));
    for (const lang of Object.values(LANGUAGES)) {
        assert.deepEqual(shape(lang).sort(), shape(EN).sort(), `${lang.code} has the same keys as English`);
        assert.deepEqual(Object.keys(lang.grades).sort(), Object.keys(EN.grades).sort());
        for (const id of Object.keys(EN.properties)) assert.ok(lang.properties[id].adjective, `${lang.code} has an adjective for ${id}`);
        for (const [key, text] of Object.entries(EN.ui)) assert.deepEqual(placeholders(lang.ui[key]), placeholders(text), `${lang.code} ${key} has the same placeholders`);
    }
});

test('every thing the config names has its words', () => {
    const needed = {
        properties: PROPERTY_IDS,
        materials: BASE_MATERIALS.map((m) => m.id),
        names: [...new Set(Object.values(SPECIAL_NAMES)), 'dust'],
        reactions: REACTIONS.map((r) => r.id),
        mechanisms: Object.keys(MECHANISMS),
        enemies: Object.keys(ENEMIES),
        damage: DAMAGE_TYPES,
        auras: Object.keys(Object.assign({}, ...Object.values(STRUCTURE.aura))),
        nodes: BASE_MATERIALS.filter((m) => m.node).map((m) => m.node),
        unlocks: UNLOCKS.map((u) => u.id),
        worlds: WORLDS.map((w) => w.id),
    };
    for (const lang of Object.values(LANGUAGES)) {
        for (const [table, ids] of Object.entries(needed)) {
            for (const id of ids) assert.ok(lang[table][id], `${lang.code}: ${table}.${id}`);
        }
        for (const effect of new Set(Object.values(CORE_EFFECTS).flatMap(Object.keys))) assert.ok(lang.ui[`effect.${effect}`], `${lang.code}: effect.${effect}`);
    }
});

function sources(dir) {
    return readdirSync(dir).flatMap((name) => {
        const full = path.join(dir, name);
        if (statSync(full).isDirectory()) return sources(full);
        return name.endsWith('.js') ? [readFileSync(full, 'utf8')] : [];
    });
}

test('every sentence the code asks for exists, and so does every reason a command gives', () => {
    const code = sources(path.join(root, 'js')).join('\n');
    const keys = [...code.matchAll(/\bt\('([\w.]+)'/g)].map((m) => m[1]);
    assert.ok(keys.length > 50, 'the scan finds the calls');
    for (const key of keys) assert.ok(EN.ui[key], `missing ui key ${key}`);
    const reasons = [...code.matchAll(/\bno\('(\w+)'/g)].map((m) => m[1]);
    assert.ok(reasons.length >= 8);
    for (const reason of reasons) assert.ok(EN.ui[`reason.${reason}`], `missing reason.${reason}`);
    for (const word of [...code.matchAll(/type: 'reaction', id: '(\w+)'/g)].map((m) => m[1])) assert.ok(EN.words[word], `missing word ${word}`);
});

/** Every material two base materials make, and each of those with one more. */
function madeMaterials() {
    const bases = BASE_MATERIALS.map((m) => identify(m.props));
    const pairs = bases.flatMap((a, i) => bases.slice(i).map((b) => combine([a.props, b.props]).material));
    const more = pairs.flatMap((m) => bases.map((b) => combine([m.props, b.props]).material));
    return [...new Map([...bases, ...pairs, ...more].map((m) => [m.id, m])).values()];
}

test('in every language, materials named differently read differently', () => {
    const made = madeMaterials();
    const namings = [...new Map(made.map((m) => [JSON.stringify(m.naming), m.naming])).values()];
    assert.ok(namings.length > 30);
    for (const code of Object.keys(LANGUAGES)) {
        setLanguage(code);
        const texts = namings.map(namingText);
        assert.equal(new Set(texts).size, texts.length, `${code}: ${texts.filter((x, i) => texts.indexOf(x) !== i)}`);
        for (const text of texts) assert.match(text, /^\p{Lu}/u, `${code}: "${text}" is a name`);
    }
    setLanguage('en');
});

test('Italian names put the noun first, and the adjective agrees with it', () => {
    assert.equal(IT.pair('conduct', 'hard'), 'Lega Conduttiva');
    assert.equal(IT.pair('arcane', 'flow'), 'Tonico Arcano');
    assert.equal(IT.pair('mass', 'heat'), 'Brace Pesante');
    assert.equal(IT.graded('raw', 'flow'), 'Tonico Grezzo');
    assert.equal(IT.graded('raw', 'heat'), 'Brace Grezza');
    assert.equal(EN.pair('conduct', 'hard'), 'Conductive Alloy');
    setLanguage('it');
    assert.equal(materialName({ naming: { kind: 'special', id: 'bedrock' }, numeral: 1 }), 'Roccia Madre II');
    assert.equal(materialName({ naming: { kind: 'base', id: 'water' }, numeral: 0 }), 'Acqua');
    setLanguage('en');
    assert.equal(materialName({ naming: { kind: 'special', id: 'bedrock' }, numeral: 1 }), 'Bedrock II');
    assert.equal(materialName({ naming: { kind: 'graded', grade: 'raw', noun: 'heat' }, numeral: 11 }), 'Raw Ember 12');
});

test('the language: the browser\'s first one the game speaks, then round the rest', () => {
    assert.equal(pickLanguage(['it-IT', 'en-US']), 'it');
    assert.equal(pickLanguage(['fr-FR', 'IT']), 'it');
    assert.equal(pickLanguage(['de', 'fr']), 'en');
    assert.equal(pickLanguage([]), 'en');
    assert.equal(nextLanguage('en'), 'it');
    assert.equal(nextLanguage('it'), 'en');
    assert.equal(setLanguage('xx'), 'en', 'an unknown language falls back to English');
});

test('sentences fill their placeholders, numbers are written the language\'s way', () => {
    setLanguage('en');
    assert.equal(t('hud.wave', { n: 3, total: 15 }), 'Wave 3 / 15');
    assert.equal(fmt(2.75, 1), '2.8');
    assert.equal(t('no.such.key'), 'no.such.key');
    assert.equal(t('msg.called'), 'Called early: +{n} Essence', 'a missing value leaves the placeholder');
    setLanguage('it');
    assert.equal(t('hud.wave', { n: 3, total: 15 }), 'Ondata 3 / 15');
    assert.equal(fmt(2.75, 1), '2,8');
    assert.equal(fmt(12, 0), '12');
    setLanguage('en');
});
