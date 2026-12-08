import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BASE } from '../js/game/config/materials.js';
import { combine } from '../js/game/sim/alchemy.js';
import { coreOf, dps, mechanismOf, structureOf, towerSpec } from '../js/game/sim/towerSpec.js';

const p = (id) => BASE[id].props;

test('the mechanism kind comes from its strongest property', () => {
    assert.equal(mechanismOf(p('stone')).kind, 'mortar');
    assert.equal(mechanismOf(p('iron')).kind, 'bolt');
    assert.equal(mechanismOf(p('water')).kind, 'spray');
    assert.equal(mechanismOf(p('fire')).kind, 'nova');
    assert.equal(mechanismOf(p('crystal')).kind, 'beam');
    assert.equal(mechanismOf(p('wood')).kind, 'roots');
    assert.equal(mechanismOf(p('essence')).kind, 'beam');
    const steam = combine([p('water'), p('fire')]).material.props;
    assert.equal(mechanismOf(steam).kind, 'repeater');
});

test('pressure speeds a mechanism up; resonance reaches further', () => {
    assert.ok(mechanismOf({ hard: 4, pressure: 3 }).rate > mechanismOf({ hard: 4 }).rate);
    assert.ok(mechanismOf({ hard: 4, resonance: 3 }).range > mechanismOf({ hard: 4 }).range);
});

test('conductivity adds jumps to an arc', () => {
    assert.ok(mechanismOf({ charge: 5, conduct: 6 }).chain > mechanismOf({ charge: 5 }).chain);
});

test('the core shares a hit out between kinds of damage', () => {
    const fire = coreOf(p('fire'));
    assert.deepEqual(fire.split, { fire: 1 });
    assert.ok(fire.effects.burn > 0);
    const water = coreOf(p('water'));
    assert.ok(water.effects.soak > 0, 'water soaks');
    assert.ok(water.split.shock > 0, 'its conductivity shocks a little');
    const shares = Object.values(coreOf(p('iron')).split).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(shares - 1) < 0.02);
});

test('a core with no kind of damage hits softly as physical', () => {
    const tonic = coreOf({ flow: 5 });
    assert.deepEqual(tonic.split, { physical: 1 });
    assert.ok(tonic.potency < coreOf({ hard: 5 }).potency);
});

test('the structure: hardness for health, life heals, fuel burns, water fireproofs', () => {
    assert.ok(structureOf(p('iron')).hp > structureOf(p('wood')).hp);
    assert.ok(structureOf(p('wood')).regen > 0);
    assert.equal(structureOf(p('wood')).flammable, true);
    assert.equal(structureOf({ fuel: 2, flow: 3 }).flammable, false);
    assert.equal(structureOf(p('iron')).linkable, true);
    assert.ok(structureOf(p('fire')).aura.burn > 0);
});

test('a whole tower: iron frame, crystal beam, fire core', () => {
    const spec = towerSpec(p('iron'), p('crystal'), p('fire'));
    assert.equal(spec.kind, 'beam');
    assert.deepEqual(spec.split, { fire: 1 });
    assert.ok(spec.hp > 0 && spec.range > 0 && dps(spec) > 0);
});

test('every base material works in every slot', () => {
    const ids = Object.keys(BASE);
    for (const s of ids) {
        for (const m of ids) {
            for (const c of ids) {
                const spec = towerSpec(p(s), p(m), p(c));
                assert.ok(Number.isFinite(spec.damage) && spec.damage > 0, `${s}/${m}/${c}`);
                assert.ok(spec.rate > 0 && spec.range > 0 && spec.hp > 0);
            }
        }
    }
});
