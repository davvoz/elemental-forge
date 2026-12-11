import assert from 'node:assert/strict';
import test from 'node:test';
import { perform } from '../js/game/app/actions.js';
import { costChips, describe, enemyCard, frameText, reactionCard } from '../js/game/app/describe.js';
import { REACTION } from '../js/game/config/reactions.js';
import { messagesFor } from '../js/game/app/messages.js';
import { hintFor } from '../js/game/app/hints.js';
import { towerCost } from '../js/game/sim/commands.js';
import { siteKind } from '../js/game/sim/world.js';
import { WAVES } from '../js/game/config/waves.js';
import { TEXT } from '../js/game/config/palette.js';
import { byAction, centre, makeApp, memorySlot, pressWidget, tap } from './support/drive.js';

const FINAL_WAVE = WAVES.length;

function firstSite(app) {
    for (let y = 0; y < app.grid.height; y++) {
        for (let x = 0; x < app.grid.width; x++) if (siteKind(app.state, x, y) === 'site') return { x, y };
    }
    throw new Error('no free site in the territory');
}

test('no hint once the game is over', () => {
    const { app } = makeApp();
    app.newGame();
    assert.ok(hintFor(app.state, app.ui));
    app.state.outcome = 'lost';
    assert.equal(hintFor(app.state, app.ui), null);
});

test('the home leads to the worlds, and a world starts a new game', () => {
    const { app } = makeApp();
    assert.equal(app.screen, 'home');
    assert.ok(app.halted);
    pressWidget(app, byAction('worlds'));
    assert.equal(app.screen, 'worlds');
    assert.ok(app.halted);
    pressWidget(app, byAction('startWorld', { id: 'valley' }));
    assert.equal(app.screen, 'play');
    assert.equal(app.halted, false);
    assert.equal(app.ui.notices.length, 1);
});

test('an ad on screen: the world and the sound wait for it, and go on once it is gone', () => {
    const { app, adSound } = makeApp();
    app.newGame();
    app.update(1 / 60);
    const tick = app.state.tick;
    app.setAdPlaying(true);
    assert.ok(app.halted, 'play stops for the platform too');
    app.update(1 / 60);
    assert.equal(app.state.tick, tick, 'the world waits');
    app.setAdPlaying(false);
    app.update(1 / 60);
    assert.ok(app.state.tick > tick);
    assert.ok(!app.halted);
    assert.deepEqual(adSound, [true, false], 'silent while it plays');
});

test('forging through the panel: open, fill two slots, fuse', () => {
    const { app, played } = makeApp();
    app.newGame();
    pressWidget(app, byAction('openForge'));
    assert.equal(app.ui.panel, 'forge');
    const before = { ...app.state.stock };
    pressWidget(app, byAction('material', { id: 'water', into: 'forge' }));
    pressWidget(app, byAction('material', { id: 'fire', into: 'forge' }));
    pressWidget(app, byAction('fuse', { times: 1 }));
    assert.equal(app.state.stock.water, before.water - 1);
    assert.equal(app.state.stock.fire, before.fire - 1);
    assert.equal(app.state.codex.materials.length, 1);
    assert.ok(app.ui.lastForge, 'the panel shows what was made');
    assert.ok(app.state.codex.reactions.includes('steam'));
    assert.ok(played.includes('discover'), 'a first fusion sounds like a discovery');
});

test('building a tower: tap a free tile, open the tower panel, pick three, build', () => {
    const { app } = makeApp();
    app.newGame();
    const site = firstSite(app);
    tap(app, app.iso.toScreen(site.x, site.y));
    assert.deepEqual(app.ui.selection, { kind: 'tile', x: site.x, y: site.y });
    pressWidget(app, byAction('openTower'));
    assert.equal(app.ui.panel, 'tower');
    pressWidget(app, byAction('material', { id: 'stone', into: 'tower' }));
    pressWidget(app, byAction('material', { id: 'wood', into: 'tower' }));
    assert.deepEqual(app.ui.towerSlots, ['wood', null, null], 'the chosen slot stays chosen');
    assert.equal(app.ui.activeSlot, 0);
    ['stone', 'wood', 'fire'].forEach((id, index) => {
        pressWidget(app, byAction('towerSlot', { index }));
        pressWidget(app, byAction('material', { id, into: 'tower' }));
    });
    assert.deepEqual(app.ui.towerSlots, ['stone', 'wood', 'fire']);
    pressWidget(app, byAction('buildTower'));
    assert.equal(app.ui.panel, null);
    const towers = app.state.buildings.filter((b) => b.kind === 'tower');
    assert.equal(towers.length, 1);
    assert.equal(app.ui.selection?.id, towers[0].id);
});

test('an empty store greys the Fuse button, and fusing anyway says why', () => {
    const { app } = makeApp();
    app.newGame();
    app.state.stock.water = 0;
    app.ui.panel = 'forge';
    app.ui.forgeSlots = ['water', 'fire', null];
    const fuse = app.widgets().find(byAction('fuse', { times: 1 }));
    assert.equal(fuse.enabled, false);
    app.press(centre(fuse.rect));
    assert.equal(app.state.codex.materials.length, 0, 'a greyed button does nothing');
    assert.ok(app.ui.toasts.some((t) => t.text === 'Still needed: 1 Water'), 'the greyed button says what is missing');
    perform(app, fuse.action);
    assert.equal(app.state.codex.materials.length, 0);
    assert.ok(app.ui.toasts.some((t) => t.text === 'Not enough materials.'));
});

test('a greyed Build button says why: a slot still empty, or what the stores lack (the frame too)', () => {
    const { app } = makeApp();
    app.newGame();
    perform(app, { type: 'openTower', ...firstSite(app) });
    app.ui.towerSlots = ['wood', 'wood', null];
    const why = () => app.widgets().find(byAction('buildTower')).why;
    assert.equal(why(), 'A tower needs a structure, a mechanism and a core.');
    app.ui.towerSlots = ['wood', 'wood', 'fire'];
    app.state.stock.stone = 0;
    app.state.stock.wood = 1;
    assert.equal(why(), 'Still needed: 1 Wood, 1 Stone');
    pressWidget(app, byAction('buildTower'));
    assert.equal(app.ui.toasts.at(-1).text, 'Still needed: 1 Wood, 1 Stone');
    assert.equal(app.state.buildings.filter((b) => b.kind === 'tower').length, 0);
    app.state.stock.stone = 1;
    app.state.stock.wood = 2;
    assert.equal(why(), null);
    assert.equal(app.widgets().find(byAction('buildTower')).enabled, true);
});

test('while a wave is on, the call is grey and says why', () => {
    const { app } = makeApp();
    app.newGame();
    const call = () => app.widgets().find((w) => w.id === 'call');
    assert.equal(call().enabled, true);
    pressWidget(app, (w) => w.id === 'call');
    assert.equal(app.state.wave.number, 1);
    assert.equal(call().enabled, false);
    pressWidget(app, (w) => w.id === 'call');
    assert.equal(app.ui.toasts.at(-1).text, 'You can call the next wave once this one is over.');
    perform(app, { type: 'callWave' });
    assert.equal(app.state.wave.number, 1, 'not two at once');
    app.state.wave.spawns = [];
    app.state.enemies = [];
    assert.equal(call().enabled, true, 'over: it can be called again');
});

test('paused, the world waits but the player still forges and builds', () => {
    const { app } = makeApp();
    app.newGame();
    pressWidget(app, (w) => w.id === 'call');
    for (let i = 0; i < 60 * 8; i++) app.update(1 / 60);
    const site = firstSite(app);
    pressWidget(app, byAction('pause'));
    assert.ok(app.ui.paused && app.halted);
    assert.equal(app.widgets().find(byAction('pause')).icon, 'play');
    const frozen = JSON.stringify({ enemies: app.state.enemies, stock: app.state.stock, tick: app.state.tick });
    for (let i = 0; i < 60 * 5; i++) app.update(1 / 60);
    assert.equal(JSON.stringify({ enemies: app.state.enemies, stock: app.state.stock, tick: app.state.tick }), frozen, 'no enemy moves, no extractor yields');
    pressWidget(app, byAction('openForge'));
    pressWidget(app, byAction('material', { id: 'water', into: 'forge' }));
    pressWidget(app, byAction('material', { id: 'fire', into: 'forge' }));
    pressWidget(app, byAction('fuse', { times: 1 }));
    assert.equal(app.state.codex.materials.length, 1);
    pressWidget(app, byAction('openForge'));
    tap(app, app.iso.toScreen(site.x, site.y));
    assert.deepEqual(app.ui.selection, { kind: 'tile', x: site.x, y: site.y }, 'the valley answers presses');
    pressWidget(app, byAction('openTower'));
    app.ui.towerSlots = ['stone', 'wood', 'fire'];
    pressWidget(app, byAction('buildTower'));
    assert.equal(app.state.buildings.filter((b) => b.kind === 'tower').length, 1);
    assert.ok(app.ui.paused, 'still paused');
    pressWidget(app, byAction('resume'));
    assert.equal(app.ui.paused, false);
    const tick = app.state.tick;
    app.update(1 / 60);
    assert.ok(app.state.tick > tick);
});

test('messages wait until closed: one at a time, the same one counts up, close one or all', () => {
    const { app } = makeApp();
    app.newGame();
    for (let i = 0; i < 60 * 30; i++) app.update(1 / 60);
    assert.equal(app.ui.notices.length, 1, 'still there after thirty seconds');
    app.say('The Heart is hit!');
    app.say('The Heart is hit!');
    assert.equal(app.ui.notices.length, 2);
    assert.equal(app.ui.notices[1].count, 2);
    assert.equal(app.widgets().find((w) => w.kind === 'notice').notice, app.ui.notices[0], 'the oldest first');
    pressWidget(app, byAction('closeNotice'));
    assert.equal(app.ui.notices[0].text, 'The Heart is hit!');
    assert.ok(!app.widgets().some(byAction('closeNotices')), 'one left: no close-all');
    app.say('Wave 2 of 15');
    pressWidget(app, byAction('closeNotices'));
    assert.equal(app.ui.notices.length, 0);
    assert.ok(!app.widgets().some((w) => w.kind === 'notice'));
    app.say('Wave 3 of 15');
    pressWidget(app, byAction('openForge'));
    assert.ok(!app.widgets().some((w) => w.kind === 'notice'), 'held while a panel is open');
});

test('back closes the panel, then drops the selection, then opens the pause, which stops the world', () => {
    const { app } = makeApp();
    app.newGame();
    pressWidget(app, byAction('openForge'));
    assert.equal(app.ui.panel, 'forge');
    app.back();
    assert.equal(app.ui.panel, null);
    app.ui.selection = { kind: 'tile', x: 0, y: 0 };
    app.back();
    assert.equal(app.ui.selection, null);
    app.back();
    assert.equal(app.screen, 'pause');
    const tick = app.state.tick;
    app.update(1);
    assert.equal(app.state.tick, tick);
    pressWidget(app, byAction('resume'));
    assert.equal(app.screen, 'play');
    assert.equal(app.ui.paused, false);
    app.update(1 / 60);
    assert.ok(app.state.tick > tick);
});

test('the game and the sound setting survive a reload', () => {
    const { app, slots } = makeApp();
    app.newGame();
    app.ui.forgeSlots = ['water', 'fire', null];
    pressWidget(app, byAction('openForge'));
    pressWidget(app, byAction('fuse', { times: 1 }));
    app.toggleSound();
    app.save();
    const { app: again } = makeApp(slots);
    assert.ok(again.hasSave);
    assert.deepEqual(again.state.codex, app.state.codex);
    assert.deepEqual(again.state.stock, app.state.stock);
    assert.equal(again.settings.sound, false);
    assert.ok(again.widgets().some(byAction('continue')));
});

test('three minutes of play at top speed run clean and keep the messages few', () => {
    const { app } = makeApp();
    app.newGame();
    pressWidget(app, byAction('speed'));
    assert.equal(app.ui.speed, 2);
    pressWidget(app, (w) => w.id === 'call');
    for (let i = 0; i < 60 * 180; i++) {
        app.update(1 / 60);
        assert.ok(app.ui.toasts.length <= 4 && app.ui.notices.length <= 12);
        if (app.state.outcome) break;
    }
    assert.ok(app.state.wave.number >= 1);
});

test("the language: the browser's at first, then the one picked on the home or in the settings", () => {
    const { app, slots } = makeApp(undefined, { language: 'it' });
    assert.equal(app.settings.language, 'it');
    assert.ok(app.widgets().some((w) => w.label === 'Nuova partita'));
    pressWidget(app, byAction('language'));
    assert.equal(app.settings.language, 'en');
    assert.ok(app.widgets().some((w) => w.label === 'New game'));
    pressWidget(app, byAction('language'));
    app.newGame();
    assert.equal(app.ui.notices[0].text, "L'ondata 1 arriva presto. Raccogli, forgia, costruisci.");
    const { app: again } = makeApp(slots, { language: 'en' });
    assert.equal(again.settings.language, 'it', "the choice outlasts the browser's");
    pressWidget(again, byAction('go', { screen: 'settings' }));
    pressWidget(again, byAction('language', { code: 'en' }));
    assert.equal(again.settings.language, 'en', 'the settings have it too, each language named in itself');
    pressWidget(again, byAction('language', { code: 'it' }));
    again.ui.panel = null;
    again.state.stock.water = 0;
    again.ui.forgeSlots = ['water', 'fire', null];
    perform(again, { type: 'fuse', times: 1 });
    assert.equal(again.ui.toasts.at(-1).text, 'Materiali insufficienti.');
    makeApp();
});

/** A chip as its material (the gem it shows) and its words. */
const chipWords = (c) => `${c.material?.id ?? '?'} ${c.text}`;
/** The chips of a panel's rows, prices and refunds alike. */
const chipTexts = (info) => info.rows.filter((r) => r.type === 'chips' || r.type === 'labelled').map((r) => r.chips.map(chipWords));

test('the tower price shows before the slots are full: the frame first, each item against the stores', () => {
    const { app } = makeApp();
    app.newGame();
    const site = firstSite(app);
    for (let i = 0; i < 2; i++) app.state.buildings.push({ id: 900 + i, kind: 'tower', x: -1, y: -1 });
    app.state.stock.stone = 1;
    assert.deepEqual(costChips(app.state, towerCost(app.state, [])).map(chipWords), ['stone 1/2'], 'empty slots: the frame alone, have/need');
    assert.equal(frameText(app.state), 'Frame: +1 Stone every 2 towers.');
    app.state.stock.wood = 5;
    const chips = costChips(app.state, towerCost(app.state, ['wood']));
    assert.deepEqual(chips.map((c) => [chipWords(c), c.short]), [['wood 1', false], ['stone 1/2', true]]);
    const info = describe(app.state, { kind: 'tile', ...site });
    assert.deepEqual(chipTexts(info), [['stone 1/2']], 'the free tile shows the frame short before the panel opens');
    assert.equal(info.rows[0].label, 'Frame');
});

test('what goes in a slot comes off the stores shown; with none left a material greys and says why', () => {
    const { app } = makeApp();
    app.newGame();
    perform(app, { type: 'openTower', ...firstSite(app) });
    app.state.stock.crystal = 1;
    const cell = (id) => app.widgets().find((w) => w.id === `store:${id}`);
    const wood = app.state.stock.wood;
    pressWidget(app, byAction('material', { id: 'crystal', into: 'tower' }));
    assert.equal(cell('crystal').count, 0);
    assert.equal(cell('crystal').enabled, true, 'the same slot may take it again');
    pressWidget(app, byAction('towerSlot', { index: 1 }));
    assert.equal(cell('crystal').enabled, false);
    pressWidget(app, (w) => w.id === 'store:crystal');
    assert.deepEqual(app.ui.towerSlots, ['crystal', null, null]);
    assert.equal(app.ui.toasts.at(-1).text, 'Crystal: all you have is already in the slots.');
    pressWidget(app, byAction('material', { id: 'wood', into: 'tower' }));
    assert.equal(cell('wood').count, wood - 1);
    pressWidget(app, byAction('close'));
    assert.equal(cell('crystal').count, 1, 'no panel open: the whole stores');
    pressWidget(app, byAction('openForge'));
    pressWidget(app, byAction('material', { id: 'wood', into: 'forge' }));
    pressWidget(app, byAction('material', { id: 'wood', into: 'forge' }));
    assert.equal(cell('wood').count, wood - 2);
});

test('the valley turns a quarter at a time, eases there, still picks the right tile, and stays turned', () => {
    const { app, slots } = makeApp();
    app.newGame();
    const site = firstSite(app);
    const before = app.iso.toScreen(site.x, site.y);
    pressWidget(app, byAction('turn', { delta: 1 }));
    assert.equal(app.ui.turn, 1);
    app.update(1 / 60);
    assert.ok(app.ui.angle > 0 && app.ui.angle < Math.PI / 2, 'on its way');
    for (let i = 0; i < 60; i++) app.update(1 / 60);
    assert.equal(app.ui.angle, Math.PI / 2);
    const after = app.iso.toScreen(site.x, site.y);
    assert.notDeepEqual(after, before);
    tap(app, after);
    assert.deepEqual(app.ui.selection, { kind: 'tile', x: site.x, y: site.y });
    pressWidget(app, (w) => w.id === 'turnLeft');
    pressWidget(app, (w) => w.id === 'turnLeft');
    assert.equal(app.ui.turn, -1);
    assert.equal(slots.settingsSlot.value.turn, 3);
    const { app: again } = makeApp(slots);
    assert.equal(again.ui.angle, (3 * Math.PI) / 2, 'the view is kept');
    again.newGame();
    assert.equal(again.ui.turn, 3, 'a new game keeps the view');
});

function firstNode(app) {
    for (let y = 0; y < app.grid.height; y++) {
        for (let x = 0; x < app.grid.width; x++) if (siteKind(app.state, x, y) === 'extractor') return { x, y };
    }
    throw new Error('no free node in the territory');
}


test('before taking a building down the panel says what comes back, and after it a message says it again', () => {
    const { app } = makeApp();
    app.newGame();
    const node = firstNode(app);
    app.ui.selection = { kind: 'tile', ...node };
    pressWidget(app, byAction('extractor'));
    app.ui.selection = { kind: 'tile', ...node };
    const extractor = describe(app.state, app.ui.selection);
    assert.equal(extractor.rows.at(-1).label, 'Gives back');
    assert.deepEqual(chipTexts(extractor).at(-1), ['wood +2', 'stone +2']);
    const site = firstSite(app);
    perform(app, { type: 'openTower', ...site });
    app.ui.towerSlots = ['stone', 'iron', 'iron'];
    pressWidget(app, byAction('buildTower'));
    app.ui.selection = { kind: 'tile', ...site };
    const tower = describe(app.state, app.ui.selection);
    assert.deepEqual(chipTexts(tower).at(-1), ['stone +1', 'iron +2'], 'a tower gives back the three it is made of');
    const wood = app.state.stock.wood;
    pressWidget(app, byAction('dismantle'));
    assert.ok(app.ui.notices.some((n) => n.text === 'Taken down: 1 Stone, 2 Iron back in your stores.'), JSON.stringify(app.ui.notices.map((n) => n.text)));
    assert.equal(app.state.stock.wood, wood);
});

test('a tower\'s card is numbers after icons: health, damage, rate, range; a flame while it burns', () => {
    const { app } = makeApp();
    app.newGame();
    const site = firstSite(app);
    perform(app, { type: 'openTower', ...site });
    app.ui.towerSlots = ['stone', 'iron', 'iron'];
    pressWidget(app, byAction('buildTower'));
    app.ui.selection = { kind: 'tile', ...site };
    const card = () => describe(app.state, app.ui.selection).rows[0].chips;
    const tower = app.state.buildings.find((b) => b.kind === 'tower');
    assert.deepEqual(card().map((c) => c.icon).slice(0, 4), ['heart', 'sword', 'clock', 'target']);
    assert.equal(card()[0].text, `${tower.maxHp}/${tower.maxHp}`);
    assert.equal(card()[2].text, `${tower.spec.rate.toFixed(2)}/s`);
    tower.burning = 2;
    assert.equal(card()[0].icon, 'flame');
});

/** A tower of stone, iron, iron on the first free tile, chosen; the stores full enough for more. */
function towerChosen(app) {
    app.newGame();
    app.state.stock = { ...app.state.stock, stone: 20, iron: 20 };
    const site = firstSite(app);
    perform(app, { type: 'openTower', ...site });
    app.ui.towerSlots = ['stone', 'iron', 'iron'];
    pressWidget(app, byAction('buildTower'));
    tap(app, app.iso.toScreen(site.x, site.y));
    return app.state.buildings.find((b) => b.kind === 'tower');
}

test('copying a tower: each free tile pressed gets the same tower, paid, until something else is chosen', () => {
    const { app } = makeApp();
    const tower = towerChosen(app);
    assert.deepEqual(app.ui.selection, { kind: 'building', id: tower.id });
    pressWidget(app, byAction('copyTower', { id: tower.id }));
    assert.equal(app.ui.selection.kind, 'copy');
    const card = describe(app.state, app.ui.selection);
    assert.equal(card.title, `Copy: ${describe(app.state, { kind: 'building', id: tower.id }).title}`);
    for (let i = 0; i < 2; i++) {
        const stone = app.state.stock.stone;
        const next = firstSite(app);
        tap(app, app.iso.toScreen(next.x, next.y));
        const built = app.state.buildings.find((b) => b.x === next.x && b.y === next.y);
        assert.deepEqual(built?.materials, ['stone', 'iron', 'iron'], 'the same three materials');
        assert.ok(app.state.stock.stone < stone, 'paid like any other');
        assert.equal(app.ui.selection.kind, 'copy', 'held for the next one');
    }
    const heart = app.grid.heart;
    tap(app, app.iso.toScreen(heart.x, heart.y));
    assert.deepEqual(app.ui.selection, { kind: 'tile', x: heart.x, y: heart.y }, 'pressing anything else chooses it instead');
});

test('a copy is let go with its Cancel or with back; it greys when the stores cannot pay one more', () => {
    const { app } = makeApp();
    const tower = towerChosen(app);
    pressWidget(app, byAction('copyTower', { id: tower.id }));
    pressWidget(app, byAction('cancelCopy'));
    assert.equal(app.ui.selection, null);
    perform(app, { type: 'copyTower', id: tower.id });
    app.back();
    assert.equal(app.ui.selection, null, 'back lets the copy go before anything else');
    app.ui.selection = { kind: 'building', id: tower.id };
    app.state.stock.iron = 1;
    const button = app.widgets().find(byAction('copyTower'));
    assert.equal(button.enabled, false);
    assert.equal(button.why, 'Still needed: 1 Iron');
});

test('the extractor and outpost prices show item by item, and their buttons grey with what is lacking', () => {
    const { app } = makeApp();
    app.newGame();
    const node = firstNode(app);
    app.ui.selection = { kind: 'tile', ...node };
    app.state.stock.wood = 1;
    app.state.stock.stone = 5;
    const card = describe(app.state, app.ui.selection);
    const [gives, price] = card.rows;
    assert.equal(gives.label, 'Gives');
    assert.ok(gives.chips[0].material, 'what it gathers, as its gem');
    assert.deepEqual(gives.chips.map((c) => c.text), ['+1', '8 s'], 'one at a time, and how often');
    assert.equal(gives.chips[1].icon, 'clock');
    assert.deepEqual(chipTexts({ rows: [price] }), [['wood 1/2', 'stone 2']]);
    const extractor = () => app.widgets().find(byAction('extractor'));
    assert.equal(extractor().enabled, false);
    pressWidget(app, byAction('extractor'));
    assert.equal(app.ui.toasts.at(-1).text, 'Still needed: 1 Wood');
    assert.equal(app.state.buildings.length, 0);
    app.state.stock.wood = 2;
    assert.equal(extractor().enabled, true);
    pressWidget(app, byAction('extractor'));
    assert.equal(app.state.buildings.filter((b) => b.kind === 'extractor').length, 1);

    app.state.unlocked.outpost = true;
    app.ui.selection = { kind: 'tile', ...firstSite(app) };
    app.state.stock = { wood: 6, stone: 1 };
    assert.deepEqual(chipTexts(describe(app.state, app.ui.selection)), [['stone 1'], ['wood 6', 'stone 1/6']]);
    assert.equal(app.widgets().find(byAction('outpost')).why, 'Still needed: 5 Stone');
});

test('the codex has a page of enemies: weaknesses, and who smashes buildings', () => {
    const { app } = makeApp();
    app.newGame();
    pressWidget(app, byAction('openCodex'));
    pressWidget(app, byAction('codexPage', { page: 'enemies' }));
    assert.equal(app.ui.codexPage, 'enemies');
    const pictures = (list) => list.map((c) => `${c.icon} ${c.text}`);
    const golem = enemyCard('golem');
    assert.deepEqual(pictures(golem.smash), ['hammer 8', 'clock 0.50/s', 'target 1.3'], 'how it smashes, read as a tower is');
    assert.deepEqual(golem.stats.map((s) => `${s.icon} ${s.value}`), ['heart 220', 'shield 4', 'heart -4'], 'health, armour, what it takes from the Heart');
    assert.deepEqual(enemyCard('slime').stats.map((s) => s.icon), ['heart', 'heart'], 'no armour, no armour block');
    assert.equal(enemyCard('slime').smash.length, 0);
    const wisp = enemyCard('wisp');
    assert.equal(wisp.flying, true);
    assert.equal(wisp.smash.length, 0);
    const slime = enemyCard('slime');
    assert.deepEqual(slime.taken.map((c) => c.damage), ['physical', 'fire', 'cold', 'shock', 'poison', 'arcane'], 'the same columns on every card');
    assert.deepEqual(slime.taken.map((c) => c.verdict), ['resists', 'weak', 'even', 'even', 'resists', 'even']);
    assert.equal(wisp.taken[0].verdict, 'immune');
    assert.equal(enemyCard('colossus').taken.find((c) => c.damage === 'arcane').text, '×1');
    pressWidget(app, byAction('codexPage', { page: 'properties' }));
    assert.equal(app.ui.codexPage, 'properties');
    pressWidget(app, byAction('codexPage', { page: 'reactions' }));
    assert.equal(app.ui.codexPage, 'reactions');
});

test('the codex draws a reaction as a recipe; one not found keeps only how many properties it takes', () => {
    const steam = reactionCard(REACTION.steam, true);
    assert.deepEqual([steam.needs, steam.makes, steam.strongest], [['heat', 'flow'], ['pressure'], false]);
    assert.equal(steam.name, 'Steam');
    assert.deepEqual(reactionCard(REACTION.thaw, true).makes, [], 'they cancel out: nothing made');
    assert.equal(reactionCard(REACTION.focus, true).strongest, true, 'the strongest property grows');
    const hidden = reactionCard(REACTION.steam, false);
    assert.deepEqual([hidden.needs, hidden.makes, hidden.name], [[null, null], [], undefined]);
});

test('an enemy\'s card is pictures: health, what it takes from the Heart, weaknesses first', () => {
    const { app } = makeApp();
    app.newGame();
    app.state.enemies.push({ id: 99, type: 'slime', hp: 30, maxHp: 48 });
    const info = describe(app.state, { kind: 'enemy', id: 99 });
    const rows = info.rows.map((row) => row.chips.map((c) => `${c.icon} ${c.text}`));
    assert.deepEqual(rows, [['heart 30/48', 'heart -1'], ['flame ×1.7', 'rock ×0.5', 'skull ×0.5']]);
    assert.deepEqual(info.rows[1].chips.map((c) => c.colour), [TEXT.good, TEXT.bad, TEXT.bad]);
});

test('a fallen building names what brought it down', () => {
    const { app } = makeApp();
    app.newGame();
    const text = (by) => messagesFor(app.state, { type: 'destroyed', kind: 'tower', id: 1, x: 0, y: 0, by })[0].text;
    assert.equal(text('golem'), 'A tower fell! Its materials are lost. Brought down by: Stone Golem.');
    assert.equal(text('fire'), 'A tower fell! Its materials are lost. Brought down by: fire.');
    assert.equal(text(null), 'A tower fell! Its materials are lost.');
});

test('the final battle is fought alone: later waves wait until it is won', () => {
    const { app } = makeApp();
    app.newGame();
    app.state.heart.hp = app.state.heart.maxHp = 1e9;
    app.state.wave.number = FINAL_WAVE - 1;
    app.state.wave.timer = 0;
    app.update(1 / 60);
    assert.equal(app.state.wave.number, FINAL_WAVE);
    app.state.enemies.push({ id: 999, type: 'colossus', wave: FINAL_WAVE, hp: 1e9, maxHp: 1e9, s: 0, x: 0, y: 0, status: {}, smashTimer: 0 });
    const timer = app.state.wave.timer;
    for (let i = 0; i < 60 * 120; i++) app.update(1 / 60);
    assert.equal(app.state.wave.number, FINAL_WAVE, 'no wave after the last while it is fought');
    assert.equal(app.state.wave.timer, timer);
    app.state.enemies = [];
    app.state.wave.spawns = [];
    app.update(1 / 60);
    assert.equal(app.state.won, true);
    pressWidget(app, byAction('keepGoing'));
    for (let i = 0; i < 60 * (timer + 1); i++) app.update(1 / 60);
    assert.equal(app.state.wave.number, FINAL_WAVE + 1, 'once won, the endless waves come');
});

test('the worlds: the first is open, the next opens once it is won, and a closed one says what opens it', () => {
    const { app, slots } = makeApp({ gameSlot: memorySlot(), settingsSlot: memorySlot(), progressSlot: memorySlot() });
    pressWidget(app, byAction('worlds'));
    const card = (id) => app.widgets().find((w) => w.kind === 'world' && w.world === id);
    assert.equal(card('valley').status, 'open');
    assert.equal(card('marsh').status, 'locked');
    assert.match(card('marsh').why, /Ember Vale/);
    pressWidget(app, (w) => w.id === 'world:marsh');
    assert.equal(app.screen, 'worlds', 'a closed world does not start');
    assert.equal(app.ui.toasts.at(-1).text, card('marsh').why);
    pressWidget(app, byAction('back'));
    assert.equal(app.screen, 'home');

    app.newGame('valley');
    app.state.won = true;
    app.save();
    assert.deepEqual(slots.progressSlot.value.won, ['valley']);
    const { app: again } = makeApp(slots);
    pressWidget(again, byAction('worlds'));
    assert.equal(again.widgets().find((w) => w.world === 'valley').status, 'won', 'the win outlasts a reload');
    assert.equal(again.widgets().find((w) => w.world === 'marsh').status, 'open');
    pressWidget(again, (w) => w.id === 'world:marsh');
    assert.equal(again.screen, 'play');
    assert.deepEqual([again.state.worldId, again.state.mapId], ['marsh', 'marsh']);
});

test('?allworlds opens every world to try, and wins nothing', () => {
    const slots = { gameSlot: memorySlot(), settingsSlot: memorySlot(), progressSlot: memorySlot() };
    const { app } = makeApp(slots, { openAll: true });
    pressWidget(app, byAction('worlds'));
    pressWidget(app, (w) => w.id === 'world:marsh');
    assert.equal(app.state.worldId, 'marsh');
    app.save();
    assert.deepEqual(slots.progressSlot.value?.won ?? [], []);
});

test('a flooded path says what it does to whoever walks it', () => {
    const { app } = makeApp();
    app.newGame('marsh');
    const described = describe(app.state, { kind: 'tile', x: 10, y: 9 });
    assert.equal(described.title, 'Flooded path');
    assert.equal(described.rows[0].text, 'Whoever walks here gets wet.');
    assert.deepEqual(described.rows[1].chips.map((c) => `${c.icon} ${c.text}`), ['bolt ×2', 'snow freezes', 'wing stays dry']);
});

test('a gate says whether it is open, what that means, and the message says when the gates move', () => {
    const { app } = makeApp();
    app.newGame('gorge');
    const [open, shut] = [0, 1].map((way) => app.grid.gates.find((g) => g.way === way));
    const card = (gate) => describe(app.state, { kind: 'tile', x: gate.x, y: gate.y });
    assert.equal(card(open).title, 'Gate');
    assert.deepEqual([card(open).rows[0].chips[0].text, card(open).rows[1].text], ['Open', 'The enemies come this way.']);
    assert.deepEqual([card(shut).rows[0].chips[0].text, card(shut).rows[1].text], ['Shut', 'The enemies go the other way.']);
    assert.deepEqual(messagesFor(app.state, { type: 'gates', open: [1] }).map((m) => m.text), ['The gates moved: the next wave comes through the open one.']);
});

test('the Codex travels between games: what was found is known in the next one, the stores start afresh', () => {
    const slots = { gameSlot: memorySlot(), settingsSlot: memorySlot(), progressSlot: memorySlot() };
    const { app } = makeApp(slots);
    app.newGame('valley');
    app.ui.forgeSlots = ['water', 'fire', null];
    perform(app, { type: 'fuse', times: 1 });
    const made = app.state.codex.materials[0];
    assert.ok(made, 'something was forged');
    const reactions = [...app.state.codex.reactions];
    app.save();
    app.newGame('valley');
    assert.deepEqual(app.state.codex.materials, [made]);
    assert.deepEqual(app.state.codex.reactions, reactions);
    assert.equal(app.state.stock[made] ?? 0, 0, 'known, not owned');
    assert.equal(app.state.materials[made].id, made);
});

test('a game saved before the worlds comes back in the first world, and brings its discoveries into the progress', () => {
    const slots = { gameSlot: memorySlot(), settingsSlot: memorySlot(), progressSlot: memorySlot() };
    const { app } = makeApp(slots);
    app.newGame('valley');
    app.ui.forgeSlots = ['water', 'fire', null];
    perform(app, { type: 'fuse', times: 1 });
    app.save();
    delete slots.gameSlot.value.worldId;
    slots.progressSlot.value = null;
    const { app: again } = makeApp(slots);
    assert.equal(again.hasSave, true);
    assert.equal(again.state.worldId, 'valley');
    assert.deepEqual(again.progress.materials.map((m) => m.id), app.state.codex.materials);
});

test('winning the valley says the marsh is open', () => {
    const { app } = makeApp({ gameSlot: memorySlot(), settingsSlot: memorySlot(), progressSlot: memorySlot() });
    app.newGame('valley');
    app.state.won = true;
    app.take([{ type: 'victory', wave: FINAL_WAVE }]);
    assert.ok(app.ui.notices.some((n) => n.text === 'A new world is open: Marsh of Two Portals!'), JSON.stringify(app.ui.notices));
});
