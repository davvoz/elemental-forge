import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ENEMIES } from '../js/game/config/enemies.js';
import { COSTS, EXTRACT_EVERY, FIRST_WAVE_IN, START_STOCK, TERRITORY, TICK_RATE } from '../js/game/config/tuning.js';
import { buildExtractor, buildOutpost, buildTower, callWave, dismantle, forge } from '../js/game/sim/commands.js';
import { previewForge } from '../js/game/sim/codex.js';
import { gridFor, pathTiles, pointAlong } from '../js/game/sim/grid.js';
import { strike } from '../js/game/sim/hits.js';
import { fromSave, toSave } from '../js/game/sim/save.js';
import { step } from '../js/game/sim/simulation.js';
import { openWays, spawnEnemy, startWave } from '../js/game/sim/waves.js';
import { WORLDS } from '../js/game/config/worlds.js';
import { createWorld, inTerritory, siteKind } from '../js/game/sim/world.js';
import { materialName } from '../js/game/text/i18n.js';

const run = (state, seconds) => {
    const events = [];
    for (let i = 0; i < seconds * TICK_RATE; i++) events.push(...step(state));
    return events;
};

/** A free grass tile on the player's land, next to the path. */
function siteNearPath(state) {
    const grid = gridFor(state.mapId);
    for (const p of grid.routes[0].path) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            if (siteKind(state, p.x + dx, p.y + dy) === 'site') return { x: p.x + dx, y: p.y + dy };
        }
    }
    throw new Error('no site');
}

function nodeTile(state, node) {
    const grid = gridFor(state.mapId);
    for (let y = 0; y < grid.height; y++) {
        for (let x = 0; x < grid.width; x++) {
            if (grid.tiles[y][x].node === node && siteKind(state, x, y) === 'extractor') return { x, y };
        }
    }
    return null;
}

test('the valley: a path from the portal to the Heart, and land round the Heart', () => {
    const state = createWorld();
    const grid = gridFor('valley');
    assert.equal(grid.routes.length, 1);
    const [route] = grid.routes;
    assert.deepEqual(route.path[0], route.portal);
    assert.deepEqual(route.path.at(-1), grid.heart);
    assert.ok(route.length > 30);
    assert.ok(inTerritory(state, grid.heart.x, grid.heart.y));
    assert.ok(!inTerritory(state, route.portal.x, route.portal.y));
    assert.deepEqual(pointAlong(route, 0.5), { x: 0.5, y: 0 });
});

test('forging: one of each in, one result out, discoveries recorded', () => {
    const state = createWorld();
    const events = [];
    assert.deepEqual(forge(state, ['water', 'fire'], events), { ok: true });
    assert.equal(state.stock.water, START_STOCK.water - 1);
    assert.equal(state.stock.fire, START_STOCK.fire - 1);
    const made = events[0];
    assert.equal(made.type, 'forged');
    assert.equal(made.isNew, true);
    assert.deepEqual(made.newReactions, ['steam']);
    assert.equal(state.stock[made.material], 1);
    assert.deepEqual(state.materials[made.material].naming, { kind: 'special', id: 'steam' });
    assert.equal(state.materials[made.material].numeral, 0);
    forge(state, ['water', 'fire'], events);
    assert.equal(events[1].isNew, false);
    assert.equal(state.stock[made.material], 2);
});

test('the forge refuses what is not there, and a third slot before it opens', () => {
    const state = createWorld();
    assert.equal(forge(state, ['essence', 'fire'], []).ok, false);
    assert.equal(forge(state, ['iron', 'fire', 'water'], []).ok, false);
    state.unlocked.thirdSlot = true;
    assert.equal(forge(state, ['iron', 'fire', 'water'], []).ok, true);
});

test('the preview hides what unknown reactions make, and shows it once they are known', () => {
    const state = createWorld();
    assert.equal(previewForge(state, ['water', 'fire']).result, null);
    assert.equal(previewForge(state, ['water', 'fire']).unknown, 1);
    forge(state, ['water', 'fire'], []);
    // steam is known now: ice and fire also make steam (after a thaw, still unknown)
    assert.deepEqual(previewForge(state, ['water', 'fire']).result.naming, { kind: 'special', id: 'steam' });
    assert.notEqual(previewForge(state, ['stone', 'iron']).result, null, 'no reaction at all: the result shows');
});

test('building: extractors on nodes gather, towers on grass, dismantling gives it all back', () => {
    const state = createWorld();
    const events = [];
    const rock = nodeTile(state, 'rock');
    assert.ok(rock, 'a rock on the starting land');
    assert.equal(buildExtractor(state, rock.x, rock.y, events).ok, true);
    assert.equal(state.stock.wood, START_STOCK.wood - COSTS.extractor.wood);
    const stoneBefore = state.stock.stone;
    run(state, EXTRACT_EVERY + 0.1);
    assert.equal(state.stock.stone, stoneBefore + 1);
    const site = siteNearPath(state);
    assert.equal(buildTower(state, site.x, site.y, ['stone', 'iron', 'fire'], events).ok, true);
    assert.equal(buildTower(state, site.x, site.y, ['stone', 'iron', 'fire'], events).ok, false, 'one building a tile');
    const tower = state.buildings.find((b) => b.kind === 'tower');
    const iron = state.stock.iron;
    dismantle(state, tower.id, events);
    assert.equal(state.stock.iron, iron + 1);
});

test('the land round the Heart holds only Wood and Stone, out of reach of the enemies; the other materials lie an outpost away', () => {
    const reach = Math.max(...Object.values(ENEMIES).map((e) => e.smash?.range ?? 0));
    for (const { id: worldId } of WORLDS) {
        const state = createWorld({ worldId });
        const grid = gridFor(state.mapId);
        const ways = [...pathTiles(grid), grid.heart];
        const all = (test) => grid.tiles.flatMap((row, y) => row.map((tile, x) => ({ ...tile, x, y }))).filter(test);
        const home = all((t) => t.node && inTerritory(state, t.x, t.y));
        assert.deepEqual([...new Set(home.map((t) => t.node))].sort(), ['rock', 'tree'], `${worldId}: Wood and Stone at home, nothing else`);
        for (const t of home) assert.ok(Math.min(...ways.map((p) => Math.hypot(p.x - t.x, p.y - t.y))) > reach, `${worldId}: the ${t.node} at ${t.x},${t.y} is safe`);
        const outpostSites = all((t) => siteKind(state, t.x, t.y) === 'site');
        for (const node of ['iron', 'spring', 'vent', 'crystal']) {
            const near = all((t) => t.node === node).some((n) => outpostSites.some((s) => Math.hypot(s.x - n.x, s.y - n.y) <= TERRITORY.outpost));
            assert.ok(near, `${worldId}: a ${node} one outpost away`);
        }
    }
});

test('the waves can wait (a new player being shown round) while the rest goes on', () => {
    const state = createWorld();
    const rock = nodeTile(state, 'rock');
    buildExtractor(state, rock.x, rock.y, []);
    const { stone } = state.stock;
    for (let i = 0; i < (EXTRACT_EVERY + 0.1) * TICK_RATE; i++) step(state, { waveWaits: true });
    assert.equal(state.wave.timer, FIRST_WAVE_IN, 'the clock to the first wave stands still');
    assert.equal(state.stock.stone, stone + 1, 'the quarry gathers');
});

test('outposts open once a Wood and a Stone extractor stand, and stay open; then they claim land', () => {
    const state = createWorld();
    const events = [];
    const site = siteNearPath(state);
    assert.equal(buildOutpost(state, site.x, site.y, events).ok, false);
    const tree = nodeTile(state, 'tree');
    buildExtractor(state, tree.x, tree.y, events);
    assert.equal(state.unlocked.outpost, false, 'Wood alone is not enough');
    const rock = nodeTile(state, 'rock');
    buildExtractor(state, rock.x, rock.y, events);
    assert.equal(state.unlocked.outpost, true);
    assert.equal(events.filter((e) => e.type === 'unlocked' && e.id === 'outpost').length, 1, 'said once');
    for (const b of [...state.buildings]) dismantle(state, b.id, events);
    assert.equal(state.unlocked.outpost, true, 'taken down, they stay open');
    state.stock.wood = 9;
    state.stock.stone = 9;
    const far = { x: site.x - 6, y: site.y };
    const wasIn = inTerritory(state, far.x, far.y);
    assert.equal(buildOutpost(state, site.x, site.y, []).ok, true);
    assert.ok(inTerritory(state, far.x + 3, far.y) || wasIn);
});

test('the first wave comes on time, and calling it early pays Essence', () => {
    const state = createWorld();
    const events = run(state, FIRST_WAVE_IN + 0.1);
    assert.ok(events.some((e) => e.type === 'wave' && e.number === 1));
    const other = createWorld();
    callWave(other, []);
    assert.ok(other.stock.essence > 0);
    assert.equal(other.wave.number, 1);
});

test('one wave at a time: the next can be called only once the last is over', () => {
    const state = createWorld();
    assert.equal(callWave(state, []).ok, true);
    assert.deepEqual(callWave(state, []), { ok: false, reason: 'waveOn', params: {} }, 'still setting out');
    run(state, 20);
    assert.ok(state.enemies.length > 0);
    assert.equal(callWave(state, []).ok, false, 'still walking');
    state.enemies = [];
    assert.equal(callWave(state, []).ok, true, 'over: the next may come');
    assert.equal(state.wave.number, 2);
});

test('an enemy left alone walks to the Heart and hurts it', () => {
    const state = createWorld();
    spawnEnemy(state, 'ember', 1, []);
    const events = run(state, 40);
    assert.ok(events.some((e) => e.type === 'leaked'));
    assert.equal(state.heart.hp, state.heart.maxHp - 1);
});

test('the battlefield chemistry: wet + shock, frozen + blow, oil + fire', () => {
    const state = createWorld();
    const events = [];
    const a = spawnEnemy(state, 'slime', 1, events);
    const b = spawnEnemy(state, 'slime', 1, events);
    b.x += 0.5;
    const shock = { damage: 10, split: { shock: 1 }, effects: {} };
    strike(state, a, shock, events);
    const dry = a.maxHp - a.hp;
    a.hp = a.maxHp;
    a.status.wet = 3;
    b.status.wet = 3;
    strike(state, a, shock, events);
    assert.ok(a.maxHp - a.hp > dry * 1.9, 'wet: double');
    assert.ok(b.hp < b.maxHp, 'and it jumps to the wet one beside');

    const c = spawnEnemy(state, 'beetle', 1, events);
    c.status.wet = 2;
    strike(state, c, { damage: 0, split: {}, effects: { chill: 0.3 } }, events);
    assert.ok(c.status.frozen > 0, 'frost on the wet freezes');
    const blow = { damage: 20, split: { physical: 1 }, effects: {} };
    strike(state, c, blow, events);
    assert.ok(events.some((e) => e.type === 'reaction' && e.id === 'shatter'));
    assert.equal(c.status.frozen, 0);

    const d = spawnEnemy(state, 'slime', 1, events);
    d.status.oiled = 3;
    strike(state, d, { damage: 0, split: {}, effects: { burn: 2 } }, events);
    assert.ok(d.status.burn > 2 * 1.7 * 1.5, 'oil makes it flare');
});

test('wisps ignore blows; emberlings ignore fire and hate water', () => {
    const state = createWorld();
    const wisp = spawnEnemy(state, 'wisp', 1, []);
    strike(state, wisp, { damage: 50, split: { physical: 1 }, effects: {} }, []);
    assert.equal(wisp.hp, wisp.maxHp);
    const ember = spawnEnemy(state, 'ember', 1, []);
    strike(state, ember, { damage: 50, split: { fire: 1 }, effects: { burn: 5 } }, []);
    assert.equal(ember.hp, ember.maxHp);
    strike(state, ember, { damage: 1, split: { physical: 1 }, effects: { soak: 3 } }, []);
    assert.ok(ember.hp < ember.maxHp - 5);
});

test('a tower by the path beats the first wave', () => {
    const state = createWorld();
    const events = [];
    const site = siteNearPath(state);
    buildTower(state, site.x, site.y, ['stone', 'iron', 'fire'], events);
    callWave(state, events);
    const after = run(state, 60);
    assert.ok(after.filter((e) => e.type === 'killed').length >= 4);
    assert.equal(state.outcome, null);
});

test('same commands, same game: the world is deterministic', () => {
    const play = () => {
        const state = createWorld({ seed: 42 });
        const site = siteNearPath(state);
        forge(state, ['iron', 'crystal'], []);
        const piezo = Object.keys(state.stock).find((id) => !['wood', 'stone', 'iron', 'water', 'fire', 'crystal'].includes(id));
        buildTower(state, site.x, site.y, ['stone', piezo, 'water'], []);
        callWave(state, []);
        run(state, 50);
        return JSON.stringify(toSave(state));
    };
    assert.equal(play(), play());
});

test('a saved game comes back the same, towers and all', () => {
    const state = createWorld();
    const site = siteNearPath(state);
    buildTower(state, site.x, site.y, ['stone', 'iron', 'fire'], []);
    callWave(state, []);
    run(state, 10);
    const restored = fromSave(JSON.parse(JSON.stringify(toSave(state))));
    assert.ok(restored);
    assert.deepEqual(restored.buildings[0].spec, state.buildings[0].spec);
    run(state, 5);
    run(restored, 5);
    assert.deepEqual(toSave(restored), toSave(state));
    assert.equal(fromSave({ version: 999 }), null);
    assert.equal(fromSave(null), null);
});

test('a save from before the translations (English names) comes back named the same', () => {
    const state = createWorld();
    state.stock.stone = 9;
    state.stock.wood = 9;
    forge(state, ['stone', 'stone'], []);
    forge(state, ['wood', 'stone'], []);
    const bedrocks = Object.values(state.materials).filter((m) => m.naming.id === 'bedrock');
    assert.deepEqual(bedrocks.map((m) => m.numeral).sort(), [0, 1], 'two materials named alike: the second is II');
    const old = JSON.parse(JSON.stringify(toSave(state)));
    old.version = 1;
    for (const m of Object.values(old.materials)) {
        m.name = materialName(m);
        delete m.naming;
        delete m.numeral;
    }
    assert.ok(Object.values(old.materials).some((m) => m.name === 'Bedrock II'));
    const restored = fromSave(old);
    assert.ok(restored);
    assert.deepEqual(restored.materials, state.materials);
    assert.deepEqual(toSave(restored), toSave(state));
});

test('a golem by a tower smashes it, and the tower that falls says who brought it down', () => {
    const state = createWorld({ seed: 7 });
    const site = siteNearPath(state);
    assert.equal(buildTower(state, site.x, site.y, ['stone', 'stone', 'fire'], []).ok, true);
    const tower = state.buildings.find((b) => b.kind === 'tower');
    tower.hp = 5;
    const golem = spawnEnemy(state, 'golem', 1, []);
    const [route] = gridFor(state.mapId).routes;
    const along = route.path.findIndex((p) => Math.abs(p.x - site.x) + Math.abs(p.y - site.y) === 1);
    golem.s = route.along[along];
    Object.assign(golem, pointAlong(route, golem.s));
    const events = run(state, 0.1);
    const smash = events.find((e) => e.type === 'smash');
    assert.ok(smash, 'the golem struck');
    assert.equal(smash.enemy, 'golem');
    assert.equal(smash.building, tower.id);
    assert.equal(smash.damage, ENEMIES.golem.smash.damage);
    assert.ok(Math.hypot(smash.from.x - site.x, smash.from.y - site.y) <= 1.3, 'the blow comes from the golem, beside the tower');
    const fell = events.find((e) => e.type === 'destroyed');
    assert.deepEqual([fell.id, fell.by], [tower.id, 'golem']);
});

test('an ember walking past an oily tower beside the path sets it alight; wet, it cannot', () => {
    for (const wet of [false, true]) {
        const state = createWorld({ seed: 7 });
        const site = siteNearPath(state);
        assert.equal(buildTower(state, site.x, site.y, ['wood', 'stone', 'stone'], []).ok, true);
        const tower = state.buildings.find((b) => b.kind === 'tower');
        assert.equal(tower.spec.flammable, true);
        const ember = spawnEnemy(state, 'ember', 1, []);
        const [route] = gridFor(state.mapId).routes;
        const along = route.path.findIndex((p) => Math.abs(p.x - site.x) + Math.abs(p.y - site.y) === 1);
        ember.s = route.along[along] - 0.3;
        Object.assign(ember, pointAlong(route, ember.s));
        if (wet) ember.status.wet = 10;
        const events = run(state, 0.5);
        assert.equal(events.some((e) => e.type === 'ignited' && e.building === tower.id), !wet);
    }
});

test('the marsh: two portals, each with its way to the Heart; the ways meet, flooded, and go on together', () => {
    const grid = gridFor('marsh');
    const state = createWorld({ worldId: 'marsh' });
    assert.equal(grid.routes.length, 2);
    for (const route of grid.routes) {
        assert.deepEqual(route.path[0], route.portal);
        assert.deepEqual(route.path.at(-1), grid.heart);
        assert.ok(route.length > 20);
        assert.ok(!inTerritory(state, route.portal.x, route.portal.y));
        assert.ok(route.path.some((p) => grid.tiles[p.y][p.x].wet), 'each way crosses flooded path');
    }
    const [west, east] = grid.routes.map((r) => r.path.map((p) => `${p.x},${p.y}`));
    const shared = west.filter((k) => east.includes(k));
    assert.ok(shared.length >= 4, 'they share the last stretch');
    assert.deepEqual(shared, west.slice(-shared.length), 'once met, they stay together');
    assert.equal(pathTiles(grid).length, west.length + east.length - shared.length);
});

test('in the marsh the waves come out of both portals', () => {
    const state = createWorld({ worldId: 'marsh' });
    const events = [];
    startWave(state, events);
    run(state, 8);
    const routes = new Set(state.enemies.map((e) => e.route));
    assert.deepEqual([...routes].sort(), [0, 1]);
    const [west, east] = gridFor('marsh').routes;
    for (const e of state.enemies) assert.ok(e.route === 0 ? e.x < 10 : e.x > 9, `${e.route} at ${e.x}`);
    assert.ok(west.portal.x < east.portal.x);
});

test('flooded path soaks what walks it; what flies stays dry', () => {
    const state = createWorld({ worldId: 'marsh' });
    const [route] = gridFor('marsh').routes;
    const wetAt = route.path.findIndex((p) => gridFor('marsh').tiles[p.y][p.x].wet);
    const slime = spawnEnemy(state, 'slime', 1, []);
    const wisp = spawnEnemy(state, 'wisp', 1, []);
    for (const e of [slime, wisp]) {
        e.s = route.along[wetAt] - 0.05;
        Object.assign(e, pointAlong(route, e.s));
    }
    run(state, 0.1);
    assert.ok(slime.status.wet > 0, 'the slime is wet');
    assert.equal(wisp.status.wet ?? 0, 0, 'the wisp flew over');
});

test('a tower aims at the enemy nearest the Heart, whichever portal it came from', () => {
    const state = createWorld({ worldId: 'marsh', seed: 3 });
    state.stock.stone = 99;
    state.stock.iron = 99;
    assert.equal(buildTower(state, 9, 10, ['stone', 'stone', 'iron'], []).ok, true);
    const grid = gridFor('marsh');
    const far = spawnEnemy(state, 'slime', 1000, [], 0, 0);
    const near = spawnEnemy(state, 'slime', 1000, [], 0, 1);
    far.s = grid.routes[0].length - 4.5;
    near.s = grid.routes[1].length - 3.5;
    for (const e of [far, near]) Object.assign(e, pointAlong(grid.routes[e.route], e.s));
    for (let i = 0; i < 4 * TICK_RATE && state.shots.length === 0; i++) step(state);
    assert.ok(state.shots.length > 0, 'the tower fired');
    assert.equal(state.shots[0].target, near.id, 'at the one nearer the Heart, though it walks the other way');
});

test('a marsh game saved and taken up again keeps its enemies on their ways', () => {
    const state = createWorld({ worldId: 'marsh' });
    startWave(state, []);
    run(state, 8);
    const restored = fromSave(JSON.parse(JSON.stringify(toSave(state))));
    assert.ok(restored);
    assert.deepEqual(restored.enemies.map((e) => e.route), state.enemies.map((e) => e.route));
    assert.deepEqual(toSave(restored), toSave(state));
});

test('the gorge: one portal, a path that forks at two gates and meets again; each way goes through its own gate', () => {
    const grid = gridFor('gorge');
    assert.equal(grid.portals.length, 1);
    assert.equal(grid.ways, 2);
    assert.deepEqual(grid.gates.map((g) => g.way).sort(), [0, 1]);
    assert.equal(grid.routes.length, 2);
    const keys = grid.routes.map((r) => r.path.map((p) => `${p.x},${p.y}`));
    grid.routes.forEach((route, way) => {
        assert.equal(route.way, way);
        assert.deepEqual(route.path[0], grid.portals[0]);
        assert.deepEqual(route.path.at(-1), grid.heart);
        const through = grid.gates.filter((g) => keys[way].includes(`${g.x},${g.y}`)).map((g) => g.way);
        assert.deepEqual(through, [way], `way ${way} passes its own gate only`);
    });
    const [west, east] = keys;
    const shared = west.filter((k) => east.includes(k));
    assert.ok(shared.length < west.length / 2, 'the ways are mostly apart');
    assert.deepEqual(shared.slice(-4), west.slice(-4), 'they meet before the Heart');
    assert.equal(west[1], east[1], 'and leave the portal together');
});

test('the valley and the marsh have no gates: one route a portal, as before', () => {
    for (const mapId of ['valley', 'marsh']) {
        const grid = gridFor(mapId);
        assert.equal(grid.ways, 1);
        assert.equal(grid.routes.length, grid.portals.length);
    }
    assert.deepEqual(openWays(createWorld()), [0]);
});

test('in the gorge each wave takes one way; between waves the open gate shows the next, and says when it moves', () => {
    const state = createWorld({ worldId: 'gorge' });
    const grid = gridFor('gorge');
    const plan = WORLDS.find((w) => w.id === 'gorge').waves;
    const wayOf = (n) => plan[n - 1][0].way;
    assert.notEqual(wayOf(1), wayOf(2), 'the first two waves go different ways');
    assert.deepEqual(openWays(state), [wayOf(1)], 'before the first wave, its way is open');
    startWave(state, []);
    run(state, 10);
    assert.ok(state.enemies.length > 0);
    for (const e of state.enemies) assert.equal(grid.routes[e.route].way, wayOf(1));
    assert.deepEqual(openWays(state), [wayOf(1)]);
    assert.equal(state.wave.spawns.length, 0, 'all of the first wave is out');
    for (const e of state.enemies) e.hp = 0;
    const events = step(state);
    assert.deepEqual(events.filter((e) => e.type === 'gates'), [{ type: 'gates', open: [wayOf(2)] }]);
    assert.deepEqual(openWays(state), [wayOf(2)], 'now the next wave\'s way is open');
    assert.deepEqual(run(state, 1).filter((e) => e.type === 'gates'), [], 'said once');
});

test('in the valley the gates never move: nothing is said', () => {
    const state = createWorld();
    startWave(state, []);
    run(state, 12);
    for (const e of state.enemies) e.hp = 0;
    assert.deepEqual([...step(state), ...run(state, 1)].filter((e) => e.type === 'gates'), []);
});
