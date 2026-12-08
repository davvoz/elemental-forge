import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BASE, BASE_MATERIALS } from '../js/game/config/materials.js';
import { MAX_VALUE, KEEP, PROPERTY_IDS } from '../js/game/config/properties.js';
import { REACTIONS } from '../js/game/config/reactions.js';
import { blend, combine, identify, nameOf, react, signature } from '../js/game/sim/alchemy.js';
import { mechanismOf } from '../js/game/sim/towerSpec.js';
import { MECHANISMS } from '../js/game/config/towers.js';

const props = (id) => BASE[id].props;
const mix = (...ids) => combine(ids.map(props));

/** every multiset of `size` base materials */
function multisets(size, start = 0) {
    if (size === 0) return [[]];
    const out = [];
    for (let i = start; i < BASE_MATERIALS.length; i++) {
        for (const rest of multisets(size - 1, i)) out.push([BASE_MATERIALS[i].id, ...rest]);
    }
    return out;
}

test('blend adds up and dilutes: two alike come out a little stronger', () => {
    assert.deepEqual(blend([{ heat: 4 }, { heat: 4 }]), { heat: 5 });
    assert.deepEqual(blend([{ heat: 4 }, { flow: 4 }]), { heat: 3, flow: 3 });
    assert.deepEqual(blend([{ heat: 4 }, { heat: 4 }, { heat: 4 }]), { heat: 6 });
});

test('the order of the ingredients never matters', () => {
    for (const group of multisets(3)) {
        const forward = combine(group.map(props)).material;
        const backward = combine([...group].reverse().map(props)).material;
        assert.equal(forward.id, backward.id, group.join(' + '));
    }
});

test('every mixture stays in bounds and keeps its strongest few', () => {
    for (const group of [...multisets(2), ...multisets(3)]) {
        const { material } = combine(group.map(props));
        const values = Object.values(material.props);
        assert.ok(values.length >= 1 && values.length <= KEEP, group.join(' + '));
        for (const v of values) assert.ok(Number.isInteger(v) && v >= 1 && v <= MAX_VALUE);
        for (const id of Object.keys(material.props)) assert.ok(PROPERTY_IDS.includes(id));
    }
});

test('mixing again keeps working: results mix with anything, bounded', () => {
    const made = multisets(2).map((g) => combine(g.map(props)).material);
    for (const a of made) {
        for (const b of BASE_MATERIALS) {
            const { material } = combine([a.props, b.props]);
            assert.ok(Object.values(material.props).every((v) => v <= MAX_VALUE));
        }
    }
});

test('the signature names equal properties alike, so two recipes can meet', () => {
    assert.equal(signature({ hard: 3, mass: 4 }), signature({ mass: 4, hard: 3 }));
    assert.equal(identify(props('stone')).id, 'stone');
    assert.deepEqual(identify(props('stone')).naming, { kind: 'base', id: 'stone' });
});

test('the reactions of the design hold', () => {
    assert.ok(mix('fire', 'water').material.props.pressure > 0, 'fire + water make steam');
    assert.equal(mix('fire', 'water').material.props.heat, undefined);
    assert.ok(mix('water', 'crystal').material.props.cold > 0, 'crystal freezes water');
    const piezo = mix('iron', 'crystal').material.props;
    assert.ok(piezo.charge > 0 && piezo.hard > 0 && piezo.conduct > 0, 'iron + crystal: hard, conductive, charged');
    assert.ok(mix('wood', 'fire').material.props.heat > props('fire').heat, 'fuel feeds the flame');
    assert.ok(mix('iron', 'fire').material.props.hard > props('iron').hard, 'heat tempers iron');
});

test('a reaction needs all its properties and none of its "without"', () => {
    const freeze = REACTIONS.find((r) => r.id === 'freeze');
    assert.deepEqual(react({ resonance: 2, flow: 3, heat: 1 }, [freeze]).fired, []);
    assert.deepEqual(react({ resonance: 2, flow: 3 }, [freeze]).fired, [{ id: 'freeze', amount: 2 }]);
});

test('combine needs two ingredients', () => {
    assert.throws(() => combine([props('iron')]), RangeError);
});

test('names come from the strongest properties (as data: each language has its words)', () => {
    assert.deepEqual(nameOf({ pressure: 5, conduct: 1 }), { kind: 'special', id: 'steam' });
    assert.deepEqual(nameOf({ heat: 5 }), { kind: 'graded', grade: 'raw', noun: 'heat' });
    assert.deepEqual(nameOf({ hard: 5, conduct: 3 }), { kind: 'pair', adjective: 'conduct', noun: 'hard' });
    assert.deepEqual(nameOf({}), { kind: 'special', id: 'dust' });
});

test('variety: pairs and triples of base materials reach every mechanism', () => {
    const kinds = new Set([...multisets(2), ...multisets(3)].map((g) => mechanismOf(combine(g.map(props)).material.props).kind));
    for (const b of BASE_MATERIALS) kinds.add(mechanismOf(b.props).kind);
    assert.deepEqual([...kinds].sort(), Object.keys(MECHANISMS).sort());
});

test('variety: every reaction happens somewhere within two mixings', () => {
    const fired = new Set();
    const first = [...multisets(2), ...multisets(3)].map((g) => {
        const result = combine(g.map(props));
        for (const f of result.fired) fired.add(f.id);
        return result.material;
    });
    for (const a of first) {
        for (const b of BASE_MATERIALS) for (const f of combine([a.props, b.props]).fired) fired.add(f.id);
    }
    assert.deepEqual([...fired].sort(), REACTIONS.map((r) => r.id).sort());
});
