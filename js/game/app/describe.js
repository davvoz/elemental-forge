import { DAMAGE_COLOURS, PALETTE, TEXT } from '../config/palette.js';
import { ENEMIES } from '../config/enemies.js';
import { STRONGEST } from '../config/reactions.js';
import { HP_GROWTH } from '../config/waves.js';
import { BASE_MATERIALS } from '../config/materials.js';
import { DAMAGE_TYPES } from '../config/towers.js';
import { COSTS, EXTRACT_EVERY, FRAME } from '../config/tuning.js';
import { frameCost, refundOf, towerCost } from '../sim/commands.js';
import { gridFor, tileAt } from '../sim/grid.js';
import { missing } from '../sim/stock.js';
import { coreOf, mechanismOf, structureOf, towerSpec } from '../sim/towerSpec.js';
import { openWays } from '../sim/waves.js';
import { buildingAt, siteKind } from '../sim/world.js';
import { auraName, enemyName, enemyText, fmt, materialName, mechanismName, nodeName, reactionName, reactionText, t } from '../text/i18n.js';

/**
 * Words for the screen: what the selected thing is, what it does, and what
 * can be done with it, in the player's language. Returns plain descriptions
 * (a title, rows, buttons); the renderer lays them out.
 *
 * @typedef {{type: 'text', text: string, colour?: string} | {type: 'props', props: Record<string, number>}
 *   | {type: 'chips', chips: Chip[]} | {type: 'labelled', label: string, chips: Chip[]}} Row
 * @typedef {{text: string, colour: string, material?: object, icon?: string, short?: boolean}} Chip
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
 * A material's amount as a chip: its gem and the number, as in the stores.
 * A material not known (no gem to show) keeps its name.
 */
function amountChip(state, id, words, colour) {
    const material = state.materials[id];
    return material ? { text: words, colour, material } : { text: `${words} ${id}`, colour };
}

/**
 * A cost item by item, against the stores: the gem and "1" in green when
 * there is enough, the gem and "2/4" (have/need) in red when not.
 * @returns {Chip[]}
 */
export function costChips(state, cost) {
    return Object.entries(cost).map(([id, n]) => {
        const have = state.stock[id] ?? 0;
        const short = have < n;
        return { ...amountChip(state, id, short ? `${have}/${n}` : `${n}`, short ? TEXT.bad : TEXT.good), short };
    });
}

/** How the frame's price grows with the towers standing. */
export function frameText(state) {
    const name = materialName(state.materials[FRAME.material]);
    return t('tower.frame', { name, every: FRAME.framePer });
}

/** Each kind of damage's picture, the same on a tower's damage and on an enemy's weaknesses. */
export const DAMAGE_ICONS = Object.freeze({ physical: 'rock', fire: 'flame', cold: 'snow', shock: 'bolt', poison: 'skull', arcane: 'star' });

/** A damage split as chips in the damage's colours, its picture and its share: rock "87%", bolt "13%". @param {Record<string, number>} split @returns {Chip[]} */
export function damageChips(split) {
    return Object.entries(split).map(([k, v]) => ({ icon: DAMAGE_ICONS[k], text: `${Math.round(v * 100)}%`, colour: DAMAGE_COLOURS[k] }));
}

const STAT = TEXT.body;
/** A tower's numbers as icons: damage a hit, hits a second, range; splash and chain when it has them. @returns {Chip[]} */
export function statChips(spec) {
    const list = [
        { icon: 'sword', text: fmt(spec.damage, 1), colour: STAT },
        { icon: 'clock', text: `${fmt(spec.rate, 2)}/s`, colour: STAT },
        { icon: 'target', text: fmt(spec.range, 1), colour: STAT },
    ];
    if (spec.splash) list.push({ icon: 'burst', text: fmt(spec.splash, 1), colour: STAT });
    if (spec.chain) list.push({ icon: 'link', text: `+${spec.chain}`, colour: STAT });
    return list;
}

/** As many decimals as a number shown before as it came (`${n}`) needs: 0.5 keeps one, 2 none. */
export const decimals = (n) => (Number.isInteger(n) ? 0 : String(n).split('.')[1].length);

/**
 * How a body holds up, as chips: a heart and its health, a plus and how
 * much it heals a second, a flame if it can catch fire.
 * @param {{hp: number, regen: number, flammable: boolean}} body
 * @returns {Chip[]}
 */
export function toughChips(body) {
    const list = [{ icon: 'heart', text: String(body.hp), colour: PALETTE.hp }];
    if (body.regen) list.push({ icon: 'plus', text: `${fmt(body.regen, decimals(body.regen))}/s`, colour: '#6cd65a' });
    if (body.flammable) list.push({ icon: 'flame', text: t('legend.burns'), colour: '#ff6b2c' });
    return list;
}

/**
 * A body (a structure, or a whole tower) as chips: how it holds up, then
 * what else it does: links, its auras.
 * @param {{hp: number, regen: number, flammable: boolean, linkable: boolean, aura: Record<string, number>}} body
 * @returns {Chip[]}
 */
export function bodyChips(body) {
    const list = toughChips(body);
    if (body.linkable) list.push({ text: t('spec.links'), colour: '#e8a33d' });
    for (const [k, v] of Object.entries(body.aura)) if (v > 0) list.push({ text: t('spec.aura', { name: auraName(k), v: fmt(v, decimals(v)) }), colour: TEXT.reaction });
    return list;
}

/** Health now against the most, after a heart; a flame and orange while it burns. @returns {Chip} */
function healthChip(hp, max, burning = false) {
    return { icon: burning ? 'flame' : 'heart', text: `${Math.ceil(hp)}/${max}`, colour: burning ? '#ff6b2c' : PALETTE.hp };
}

const text = (words, colour) => ({ type: 'text', text: words, colour });
const chips = (list) => ({ type: 'chips', chips: list });
/** Chips on one line after a word in gold saying what they are. */
const labelled = (label, list) => ({ type: 'labelled', label, chips: list });
/** What something costs, on one line: its name, then the chips. */
const costRow = (state, label, cost) => labelled(label, costChips(state, cost));
/** A button for something with a price: greyed while the stores fall short, and saying what they lack. */
const priced = (state, cost, label, action, style) => {
    const why = shortfallText(state, cost);
    return { label, action, style, enabled: !why, why };
};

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
    return {
        title: materialName(material),
        icon: { material: id },
        rows: [
            { type: 'props', props: material.props },
            text(t('info.mechanism', { name: mechanismName(mechanismOf(material.props).kind) }), TEXT.gold),
            labelled(t('label.core'), damageChips(coreOf(material.props).split)),
            labelled(t('label.structure'), bodyChips(body)),
        ],
        buttons: [],
    };
}

/** How a hit of a kind lands on an enemy: in green a weakness, in red a resistance, in grey nothing. */
const VERDICT = Object.freeze({ weak: TEXT.good, resists: TEXT.bad, immune: TEXT.off });
const ARMOUR_GREY = '#bcc4cf';
const THREAT_RED = TEXT.bad;
const FLYING_BLUE = '#cfe3ff';

/** A damage multiplier as written: "×2", "×0.5", "×0". */
const times = (r) => `×${fmt(r, decimals(r))}`;

const verdictOf = (r) => {
    if (r === 0) return 'immune';
    return r > 1 ? 'weak' : 'resists';
};

/** The order the chips come in: what to hit it with first. */
const VERDICT_ORDER = Object.freeze(['weak', 'resists', 'immune']);

/**
 * An enemy kind's weaknesses, resistances and armour, as chips: the
 * damage's picture and how much of it lands, weaknesses first. With no
 * weakness, the kinds of damage it takes in full stand in for one (×1, green).
 * @returns {Chip[]}
 */
export function resistChips(type) {
    const kind = ENEMIES[type];
    const rank = (r) => VERDICT_ORDER.indexOf(verdictOf(r));
    const hits = Object.entries(kind.resist).sort(([, a], [, b]) => rank(a) - rank(b));
    if (!hits.some(([, r]) => r > 1)) hits.unshift(...DAMAGE_TYPES.filter((damage) => !(damage in kind.resist)).map((damage) => [damage, 1]));
    const out = hits.map(([damage, r]) => ({ icon: DAMAGE_ICONS[damage], text: times(r), colour: VERDICT[r === 1 ? 'weak' : verdictOf(r)] }));
    if (kind.armor) out.push({ icon: 'shield', text: String(kind.armor), colour: ARMOUR_GREY });
    return out;
}

/**
 * What an enemy kind does besides walking to the Heart, as chips: how it
 * smashes buildings (a hammer, then how often and how far, as a tower's
 * numbers read), and a wing if it flies (roots miss it).
 * @returns {Chip[]}
 */
export function threatChips(type) {
    const kind = ENEMIES[type];
    const out = [];
    const attack = kind.smash;
    if (attack) {
        out.push(
            { icon: 'hammer', text: String(attack.damage), colour: THREAT_RED },
            { icon: 'clock', text: `${fmt(attack.rate, 2)}/s`, colour: THREAT_RED },
            { icon: 'target', text: fmt(attack.range, 1), colour: THREAT_RED },
        );
    }
    if (kind.flying) out.push({ icon: 'wing', text: t('threat.flies'), colour: FLYING_BLUE });
    return out;
}

/** What one enemy takes from the Heart when it gets there: the Heart's own pink heart and "-4". @returns {Chip} */
const leakChip = (type) => ({ icon: 'heart', text: `-${ENEMIES[type].leak}`, colour: PALETTE.heart });

/**
 * One number of an enemy kind's card: its picture, the number, the word for it.
 * @typedef {{icon: string, value: string, word: string, colour: string}} EnemyStat
 * One column of the damage an enemy kind takes: the damage's picture and
 * colour, how much lands, and whether that is a weakness (`weak`), less
 * (`resists`), nothing (`immune`) or all of it (`even`).
 * @typedef {{damage: string, icon: string, colour: string, text: string, verdict: string, tone: string}} TakenCell
 */

/**
 * An enemy kind for the codex: its name and lore; its health, armour and what
 * it takes from the Heart; how much of each kind of damage lands, every kind
 * in the same order on every card; how it smashes buildings, if it does.
 * @returns {{type: string, name: string, text: string, flying: boolean, stats: EnemyStat[], taken: TakenCell[], smash: Chip[]}}
 */
export function enemyCard(type) {
    const kind = ENEMIES[type];
    const stats = [{ icon: 'heart', value: String(kind.hp), word: t('legend.health'), colour: PALETTE.hp }];
    if (kind.armor) stats.push({ icon: 'shield', value: String(kind.armor), word: t('legend.armour'), colour: ARMOUR_GREY });
    stats.push({ icon: 'heart', value: `-${kind.leak}`, word: t('codex.heart'), colour: PALETTE.heart });
    return {
        type, name: enemyName(type), text: enemyText(type), flying: Boolean(kind.flying), stats,
        taken: DAMAGE_TYPES.map((damage) => takenCell(damage, kind.resist[damage] ?? 1)),
        smash: kind.smash ? threatChips(type).filter((chip) => chip.icon !== 'wing') : [],
    };
}

/** @returns {TakenCell} */
function takenCell(damage, ratio) {
    const verdict = ratio === 1 ? 'even' : verdictOf(ratio);
    return { damage, icon: DAMAGE_ICONS[damage], colour: DAMAGE_COLOURS[damage], text: times(ratio), verdict, tone: VERDICT[verdict] ?? TEXT.soft };
}

/**
 * A reaction for the codex, as a recipe: the properties it needs, then what
 * it makes (the strongest property grown, or nothing when they cancel out).
 * One not found yet keeps all but how many properties it takes.
 * @param {import('../config/reactions.js').Reaction} reaction
 * @returns {{id: string, known: boolean, name?: string, text?: string, needs: (string|null)[], makes: string[], strongest: boolean}}
 */
export function reactionCard(reaction, known) {
    if (!known) return { id: reaction.id, known, needs: reaction.needs.map(() => null), makes: [], strongest: false };
    const made = Object.keys(reaction.makes);
    return {
        id: reaction.id, known, name: reactionName(reaction.id), text: reactionText(reaction.id),
        needs: [...reaction.needs], makes: made.filter((id) => id !== STRONGEST), strongest: made.includes(STRONGEST),
    };
}

/** The line under the codex's title on the page of enemies: how their health grows. */
export const enemyPageNote = () => t('codex.enemiesSub', { growth: `${Math.round(HP_GROWTH * 100)}%` });

/** The colours of the damage table, and the word for each, to read once. @returns {{colour: string, word: string}[]} */
export function enemyLegend() {
    return [
        { colour: VERDICT.weak, word: t('legend.weak') },
        { colour: VERDICT.resists, word: t('legend.resists') },
        { colour: VERDICT.immune, word: t('legend.immune') },
    ];
}

function describeEnemy(state, id) {
    const enemy = state.enemies.find((e) => e.id === id);
    if (!enemy) return null;
    const threats = threatChips(enemy.type);
    const rows = [chips([healthChip(enemy.hp, enemy.maxHp), leakChip(enemy.type)]), chips(resistChips(enemy.type))];
    if (threats.length) rows.push(chips(threats));
    return { title: enemyName(enemy.type), icon: { enemy: enemy.type }, rows, buttons: [] };
}

const takeDown = (id) => ({ label: t('button.takeDown'), action: { type: 'dismantle', id }, style: 'secondary' });
/** Holds a tower to copy: greyed while the stores cannot pay for one more. */
const copy = (state, b) => priced(state, towerCost(state, b.materials), t('button.copy'), { type: 'copyTower', id: b.id }, 'primary');

/**
 * What taking a building down gives back, shown before it is done: the
 * materials as chips (a tower's are what it is made of, so they also say
 * that).
 */
function refundRow(state, b) {
    const back = Object.entries(refundOf(b)).map(([id, n]) => amountChip(state, id, `+${n}`, TEXT.good));
    return labelled(t('info.refund'), back);
}

function describeTower(state, b) {
    const spec = b.spec;
    return {
        title: mechanismName(spec.kind),
        icon: { tower: b.id },
        rows: [
            chips([healthChip(b.hp, b.maxHp, b.burning > 0), ...statChips(spec)]),
            chips([...damageChips(spec.split), ...effectChips(spec.effects)]),
            refundRow(state, b),
        ],
        buttons: [takeDown(b.id), copy(state, b)],
    };
}

/**
 * A tower held to copy: what it is, where it goes (a free tile, pressed),
 * what each copy costs against the stores, and a way out.
 * @param {{materials: string[]}} held
 */
function describeCopy(state, held) {
    if (held.materials.some((id) => !state.materials[id])) return null;
    const spec = towerSpec(...held.materials.map((id) => state.materials[id].props));
    return {
        title: t('copy.title', { name: mechanismName(spec.kind) }),
        rows: [
            text(t('copy.where'), TEXT.gold),
            chips([{ icon: 'heart', text: String(spec.hp), colour: PALETTE.hp }, ...statChips(spec)]),
            costRow(state, t('label.cost'), towerCost(state, held.materials)),
        ],
        buttons: [{ label: t('button.cancel'), action: { type: 'cancelCopy' }, style: 'secondary' }],
    };
}

function describeBuilding(state, id) {
    const b = state.buildings.find((x) => x.id === id);
    if (!b) return null;
    if (b.kind === 'tower') return describeTower(state, b);
    if (b.kind === 'outpost') return { title: t('name.outpost'), rows: [text(t('info.outpost')), chips([healthChip(b.hp, b.maxHp)]), refundRow(state, b)], buttons: [takeDown(id)] };
    return {
        title: t('name.extractor'),
        icon: { material: b.material },
        rows: [givesRow(state, b.material), chips([healthChip(b.hp, b.maxHp)]), refundRow(state, b)],
        buttons: [takeDown(id)],
    };
}

function describeSite(state, x, y) {
    const buttons = [{ label: t('button.buildTower'), action: { type: 'openTower', x, y }, style: 'primary' }];
    const rows = [costRow(state, t('cost.frame'), frameCost(state))];
    if (state.unlocked.outpost) {
        buttons.push(priced(state, COSTS.outpost, t('button.outpost'), { type: 'outpost', x, y }, 'secondary'));
        rows.push(costRow(state, t('name.outpost'), COSTS.outpost));
    }
    return { title: t('name.grass'), rows, buttons };
}

/** What an extractor gives: its material's gem and +1, and how often, a clock and the seconds. */
const givesRow = (state, id) => labelled(t('label.gives'), [amountChip(state, id, '+1', TEXT.good), { icon: 'clock', text: `${EXTRACT_EVERY} s`, colour: STAT }]);

function describeNode(state, x, y, node, free) {
    const material = state.materials[MATERIAL_OF_NODE[node].id];
    const rows = [givesRow(state, material.id), costRow(state, t('name.extractor'), COSTS.extractor)];
    if (!free) rows.push(text(t('info.nodeOutside'), TEXT.bad));
    const buttons = free ? [priced(state, COSTS.extractor, t('button.extractor'), { type: 'extractor', x, y }, 'primary')] : [];
    return { title: nodeName(node), icon: { material: material.id }, rows, buttons };
}

/** A gate on a fork of the path: open or shut now (a green or a red chip), and which way the enemies go for it. */
function describeGate(state, way) {
    const open = openWays(state).includes(way);
    const rows = [chips([{ text: t(open ? 'gate.open' : 'gate.shut'), colour: open ? TEXT.good : TEXT.bad }]), text(t(open ? 'info.gateOpen' : 'info.gateShut'))];
    return { title: t('name.gate'), rows, buttons: [] };
}

/** What a flooded path does to whoever walks it, as chips: shock hits twice as hard, frost freezes, what flies stays dry. */
const bogChips = () => [
    { icon: DAMAGE_ICONS.shock, text: times(2), colour: DAMAGE_COLOURS.shock },
    { icon: DAMAGE_ICONS.cold, text: t('bog.freezes'), colour: DAMAGE_COLOURS.cold },
    { icon: 'wing', text: t('bog.dry'), colour: FLYING_BLUE },
];

function describeTile(state, x, y) {
    const grid = gridFor(state.mapId);
    const tile = tileAt(grid, x, y);
    if (!tile) return null;
    const building = buildingAt(state, x, y);
    if (building) return describeBuilding(state, building.id);
    if (tile.ground === 'heart') return { title: t('name.heart'), rows: [chips([healthChip(state.heart.hp, state.heart.maxHp)]), text(t('info.heart'))], buttons: [] };
    if (tile.gate !== null) return describeGate(state, tile.gate);
    if (tile.wet) return { title: t('name.bog'), rows: [text(t('info.bog'), TEXT.reaction), chips(bogChips())], buttons: [] };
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
        case 'copy': return describeCopy(state, selection);
        default: return null;
    }
}
