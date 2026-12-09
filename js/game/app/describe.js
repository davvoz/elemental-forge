import { TEXT } from '../config/palette.js';
import { ENEMIES } from '../config/enemies.js';
import { HP_GROWTH } from '../config/waves.js';
import { BASE_MATERIALS } from '../config/materials.js';
import { DAMAGE_TYPES } from '../config/towers.js';
import { COSTS, EXTRACT_EVERY, FRAME } from '../config/tuning.js';
import { ranked } from '../sim/alchemy.js';
import { frameCost, refundOf } from '../sim/commands.js';
import { gridFor, tileAt } from '../sim/grid.js';
import { missing } from '../sim/stock.js';
import { coreOf, mechanismOf, structureOf } from '../sim/towerSpec.js';
import { openWays } from '../sim/waves.js';
import { buildingAt, siteKind } from '../sim/world.js';
import { damageName, enemyName, enemyText, fmt, materialName, mechanismName, nodeName, propertyText, t } from '../text/i18n.js';

/**
 * Words for the screen: what the selected thing is, what it does, and what
 * can be done with it, in the player's language. Returns plain descriptions
 * (a title, rows, buttons); the renderer lays them out.
 *
 * @typedef {{type: 'text', text: string, colour?: string} | {type: 'props', props: Record<string, number>}
 *   | {type: 'chips', chips: {text: string, colour: string}[]}} Row
 * @typedef {{label: string, action: object, style?: string, enabled?: boolean, why?: string|null}} InfoButton
 * @typedef {{title: string, colour?: string, icon?: object, rows: Row[], buttons: InfoButton[]}} Info
 */

const MATERIAL_OF_NODE = Object.fromEntries(BASE_MATERIALS.filter((m) => m.node).map((m) => [m.node, m]));

/** A cost as words: "2 Wood, 1 Stone". */
export function costText(state, cost) {
    return Object.entries(cost).map(([id, n]) => `${n} ${state.materials[id] ? materialName(state.materials[id]) : id}`).join(', ');
}

/** What the stores still lack to pay a cost, as words ("Still needed: 1 Stone"), or null when it can be paid. */
export function shortfallText(state, cost) {
    const short = missing(state.stock, cost);
    return Object.keys(short).length > 0 ? t('reason.missing', { cost: costText(state, short) }) : null;
}

/**
 * A cost item by item, against the stores: "1 Wood" in green when there is
 * enough, "4 Stone (you have 2)" in red when not.
 * @returns {{text: string, colour: string, short: boolean}[]}
 */
export function costChips(state, cost) {
    return Object.entries(cost).map(([id, n]) => {
        const have = state.stock[id] ?? 0;
        const name = state.materials[id] ? materialName(state.materials[id]) : id;
        const short = have < n;
        return { text: short ? t('tower.short', { n, name, have }) : `${n} ${name}`, colour: short ? TEXT.bad : TEXT.good, short };
    });
}

/** Where the frame's price comes from: its base, and how it grows with the towers standing. */
export function frameText(state) {
    const towers = state.buildings.filter((b) => b.kind === 'tower').length;
    const name = materialName(state.materials[FRAME.material]);
    return t('tower.frame', { base: FRAME.base, name, every: FRAME.framePer, towers });
}

/** A damage split as words: "60% fire, 40% physical". @param {Record<string, number>} split */
export function splitText(split) {
    return Object.entries(split).map(([k, v]) => `${Math.round(v * 100)}% ${damageName(k)}`).join(', ');
}

const text = (words, colour) => ({ type: 'text', text: words, colour });
const chips = (list) => ({ type: 'chips', chips: list });
/** A button for something with a price: greyed while the stores fall short, and saying what they lack. */
const priced = (state, cost, label, action, style) => {
    const why = shortfallText(state, cost);
    return { label, action, style, enabled: !why, why };
};
const health = (hp, max) => t('info.health', { hp: Math.ceil(hp), max });

const EFFECT_COLOURS = Object.freeze({ burn: '#ff6b2c', chill: '#a8e6ff', soak: '#3f9df5', oil: '#7b5236', poison: '#6cd65a', stun: '#ffd93b', knock: '#a08472', crit: '#6fe3f2' });
/** How each effect's number is written. */
const EFFECT_VALUES = Object.freeze({
    burn: (v) => fmt(v, 1), chill: (v) => Math.round(v * 100), soak: (v) => fmt(v, 1), oil: (v) => fmt(v, 1),
    poison: (v) => fmt(v, 1), stun: (v) => Math.round(v * 100), knock: (v) => fmt(v, 2), crit: (v) => Math.round(v * 100),
});

/** The words of a tower's effects, as chips. */
export function effectChips(effects) {
    return Object.entries(effects)
        .filter(([k, v]) => EFFECT_VALUES[k] && v > 0)
        .map(([k, v]) => ({ text: t(`effect.${k}`, { v: EFFECT_VALUES[k](v) }), colour: EFFECT_COLOURS[k] }));
}

function describeMaterial(state, id) {
    const material = state.materials[id];
    const body = structureOf(material.props);
    const strongest = ranked(material.props)[0];
    return {
        title: materialName(material),
        icon: { material: id },
        rows: [
            { type: 'props', props: material.props },
            text(t('info.mechanism', { name: mechanismName(mechanismOf(material.props).kind) }), TEXT.gold),
            text(t('info.core', { kinds: splitText(coreOf(material.props).split) })),
            text(t(body.flammable ? 'info.structureBurns' : 'info.structure', { hp: body.hp })),
            text(strongest ? propertyText(strongest) : ''),
        ],
        buttons: [],
    };
}

function resistChip(type, r) {
    const name = damageName(type);
    if (r === 0) return { text: t('info.immune', { type: name }), colour: TEXT.off };
    return r > 1 ? { text: t('info.weak', { type: name }), colour: TEXT.good } : { text: t('info.resists', { type: name }), colour: TEXT.bad };
}

/**
 * An enemy kind's weaknesses, resistances and armour, as chips. With no
 * weakness, the kinds of damage it takes in full stand in for one.
 */
function resistChips(type) {
    const kind = ENEMIES[type];
    const list = Object.entries(kind.resist).map(([damage, r]) => resistChip(damage, r));
    if (!Object.values(kind.resist).some((r) => r > 1)) {
        const open = DAMAGE_TYPES.filter((damage) => !(damage in kind.resist)).map(damageName);
        if (open.length) list.unshift({ text: t('info.noResist', { types: open.join(', ') }), colour: TEXT.good });
    }
    if (kind.armor) list.push({ text: t('info.armour', { n: kind.armor }), colour: '#bcc4cf' });
    return list;
}

const THREAT_RED = TEXT.bad;

/** How an enemy that smashes buildings does it, or null. */
function smashRow(type) {
    const attack = ENEMIES[type].smash;
    if (!attack) return null;
    return text(t('threat.smash', { r: fmt(attack.range, 1), d: attack.damage, s: fmt(1 / attack.rate, 1) }), THREAT_RED);
}

/** What an enemy kind does besides walking to the Heart: smash buildings, fly over roots. */
function threats(type) {
    const kind = ENEMIES[type];
    const out = [smashRow(type)].filter(Boolean);
    if (kind.flying) out.push(text(t('threat.flying'), '#cfe3ff'));
    return out;
}

/**
 * An enemy kind for the codex: what it is, its health and how it grows,
 * its weaknesses, and its threats.
 * @returns {{type: string, name: string, text: string, hp: string, chips: {text: string, colour: string}[], threats: Row[]}}
 */
export function enemyCard(type) {
    const kind = ENEMIES[type];
    return {
        type, name: enemyName(type), text: enemyText(type),
        hp: t('codex.enemyHp', { hp: kind.hp, g: Math.round(HP_GROWTH * 100), n: kind.leak }),
        chips: resistChips(type), threats: threats(type),
    };
}

function describeEnemy(state, id) {
    const enemy = state.enemies.find((e) => e.id === id);
    if (!enemy) return null;
    const smash = [smashRow(enemy.type)].filter(Boolean);
    return {
        title: enemyName(enemy.type),
        icon: { enemy: enemy.type },
        rows: [text(health(enemy.hp, enemy.maxHp)), text(enemyText(enemy.type)), chips(resistChips(enemy.type)), ...smash],
        buttons: [],
    };
}

const takeDown = (id) => ({ label: t('button.takeDown'), action: { type: 'dismantle', id }, style: 'secondary' });

/**
 * What taking a building down gives back, shown before it is done: a line,
 * and the materials as chips; a tower's are the three named at the top of
 * its card, so a line says so.
 */
function refundRows(state, b) {
    if (b.kind === 'tower') return [text(t('info.refundTower'), TEXT.gold)];
    const back = Object.entries(refundOf(b)).map(([id, n]) => ({ text: `+${n} ${materialName(state.materials[id])}`, colour: TEXT.good }));
    return [text(t('info.refund'), TEXT.gold), chips(back)];
}

function describeTower(state, b) {
    const spec = b.spec;
    const names = b.materials.map((id) => materialName(state.materials[id]));
    const burning = b.burning > 0;
    return {
        title: mechanismName(spec.kind),
        icon: { tower: b.id },
        rows: [
            text(`${names[0]} / ${names[1]} / ${names[2]}`, TEXT.gold),
            text(t('info.towerLine', { damage: fmt(spec.damage, 1), rate: fmt(spec.rate, 2), range: fmt(spec.range, 1) })),
            text(t(burning ? 'info.healthOnFire' : 'info.health', { hp: Math.ceil(b.hp), max: b.maxHp }), burning ? '#ff6b2c' : undefined),
            text(splitText(spec.split)),
            { type: 'chips', chips: effectChips(spec.effects) },
            ...refundRows(state, b),
        ],
        buttons: [takeDown(b.id)],
    };
}

function describeBuilding(state, id) {
    const b = state.buildings.find((x) => x.id === id);
    if (!b) return null;
    if (b.kind === 'tower') return describeTower(state, b);
    if (b.kind === 'outpost') return { title: t('name.outpost'), rows: [text(t('info.outpost')), text(health(b.hp, b.maxHp)), ...refundRows(state, b)], buttons: [takeDown(id)] };
    return {
        title: t('name.extractor'),
        icon: { material: b.material },
        rows: [text(t('info.gathers', { name: materialName(state.materials[b.material]), s: EXTRACT_EVERY })), text(health(b.hp, b.maxHp)), ...refundRows(state, b)],
        buttons: [takeDown(id)],
    };
}

function describeSite(state, x, y) {
    const buttons = [{ label: t('button.buildTower'), action: { type: 'openTower', x, y }, style: 'primary' }];
    const rows = [text(t('info.site1')), text(t('info.site3', { cost: costText(state, frameCost(state)) }))];
    const short = shortfallText(state, frameCost(state));
    if (short) rows.push(text(short, TEXT.bad));
    if (state.unlocked.outpost) {
        buttons.push(priced(state, COSTS.outpost, t('button.outpost'), { type: 'outpost', x, y }, 'secondary'));
        rows.push(text(t('info.outpostCost'), TEXT.gold), chips(costChips(state, COSTS.outpost)));
    }
    return { title: t('name.grass'), rows, buttons };
}

function describeNode(state, x, y, node, free) {
    const material = state.materials[MATERIAL_OF_NODE[node].id];
    const rows = [
        text(t('info.node1', { name: materialName(material) })), text(t('info.node2', { s: EXTRACT_EVERY })),
        text(t('info.extractorCost'), TEXT.gold), chips(costChips(state, COSTS.extractor)),
    ];
    if (!free) rows.push(text(t('info.nodeOutside'), TEXT.bad));
    const buttons = free ? [priced(state, COSTS.extractor, t('button.extractor'), { type: 'extractor', x, y }, 'primary')] : [];
    return { title: nodeName(node), icon: { material: material.id }, rows, buttons };
}

/** A gate on a fork of the path: open or shut now, and what that says. */
function describeGate(state, way) {
    const open = openWays(state).includes(way);
    const rows = [text(t(open ? 'info.gateOpen' : 'info.gateShut'), open ? TEXT.good : TEXT.bad), text(t('info.gate'))];
    return { title: t('name.gate'), rows, buttons: [] };
}

function describeTile(state, x, y) {
    const grid = gridFor(state.mapId);
    const tile = tileAt(grid, x, y);
    if (!tile) return null;
    const building = buildingAt(state, x, y);
    if (building) return describeBuilding(state, building.id);
    if (tile.ground === 'heart') return { title: t('name.heart'), rows: [text(health(state.heart.hp, state.heart.maxHp)), text(t('info.heart'))], buttons: [] };
    if (tile.gate !== null) return describeGate(state, tile.gate);
    if (tile.wet) return { title: t('name.bog'), rows: [text(t('info.path')), text(t('info.bog'), TEXT.reaction)], buttons: [] };
    if (tile.ground === 'path') return { title: t('name.path'), rows: [text(t('info.path'))], buttons: [] };
    if (tile.ground === 'pond') return { title: t('name.pond'), rows: [text(t('info.pond'))], buttons: [] };
    const kind = siteKind(state, x, y);
    if (tile.node) return describeNode(state, x, y, tile.node, kind === 'extractor');
    if (kind === 'site') return describeSite(state, x, y);
    return { title: t('name.wild'), rows: [text(t('info.wild')), text(t(state.unlocked.outpost ? 'info.wildOutpost' : 'info.wildSoon'))], buttons: [] };
}

/**
 * What the info panel shows for the selection (null: the default help).
 * @param {import('../sim/world.js').State} state @param {import('./uiState.js').Selection} selection
 * @returns {Info|null}
 */
export function describe(state, selection) {
    if (!selection) return null;
    switch (selection.kind) {
        case 'material': return state.materials[selection.id] ? describeMaterial(state, selection.id) : null;
        case 'enemy': return describeEnemy(state, selection.id);
        case 'building': return describeBuilding(state, selection.id);
        case 'tile': return describeTile(state, selection.x, selection.y);
        default: return null;
    }
}
