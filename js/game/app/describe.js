import { ENEMIES } from '../config/enemies.js';
import { BASE_MATERIALS } from '../config/materials.js';
import { PROPERTY } from '../config/properties.js';
import { MECHANISMS } from '../config/towers.js';
import { COSTS, EXTRACT_EVERY } from '../config/tuning.js';
import { ranked } from '../sim/alchemy.js';
import { frameCost } from '../sim/commands.js';
import { gridFor, tileAt } from '../sim/grid.js';
import { coreOf, mechanismOf, structureOf } from '../sim/towerSpec.js';
import { buildingAt, siteKind } from '../sim/world.js';

/**
 * Words for the screen: what the selected thing is, what it does, and what
 * can be done with it. Returns plain descriptions (a title, rows, buttons);
 * the renderer lays them out.
 *
 * @typedef {{type: 'text', text: string, colour?: string} | {type: 'props', props: Record<string, number>}
 *   | {type: 'chips', chips: {text: string, colour: string}[]}} Row
 * @typedef {{label: string, action: object, style?: string, enabled?: boolean}} InfoButton
 * @typedef {{title: string, colour?: string, icon?: object, rows: Row[], buttons: InfoButton[]}} Info
 */

export const NODE_NAMES = Object.freeze({ tree: 'Trees', rock: 'Rocks', iron: 'Iron vein', spring: 'Spring', vent: 'Ember vent', crystal: 'Crystals' });
const MATERIAL_OF_NODE = Object.fromEntries(BASE_MATERIALS.filter((m) => m.node).map((m) => [m.node, m]));

/** A cost as words: "2 Wood, 1 Stone". */
export function costText(state, cost) {
    return Object.entries(cost).map(([id, n]) => `${n} ${state.materials[id]?.name ?? id}`).join(', ');
}

const text = (t, colour) => ({ type: 'text', text: t, colour });

/** The words of a damage split and effects, as chips. */
export function effectChips(effects) {
    const words = {
        burn: (v) => `Burn ${v.toFixed(1)}/s`, chill: (v) => `Slow ${Math.round(v * 100)}%`, soak: (v) => `Soak ${v.toFixed(1)}s`,
        oil: (v) => `Oil ${v.toFixed(1)}s`, poison: (v) => `Poison ${v.toFixed(1)}/s`, stun: (v) => `Stun ${Math.round(v * 100)}%`,
        knock: (v) => `Knock ${v.toFixed(2)}`, crit: (v) => `Crit ${Math.round(v * 100)}%`,
    };
    const colours = { burn: '#ff6b2c', chill: '#a8e6ff', soak: '#3f9df5', oil: '#7b5236', poison: '#6cd65a', stun: '#ffd93b', knock: '#a08472', crit: '#6fe3f2' };
    return Object.entries(effects).filter(([k, v]) => words[k] && v > 0).map(([k, v]) => ({ text: words[k](v), colour: colours[k] }));
}

function describeMaterial(state, id) {
    const material = state.materials[id];
    const how = mechanismOf(material.props);
    const core = coreOf(material.props);
    const body = structureOf(material.props);
    const strongest = ranked(material.props)[0];
    const kinds = Object.entries(core.split).map(([k, v]) => `${Math.round(v * 100)}% ${k}`).join(', ');
    return {
        title: material.name,
        icon: { material: id },
        rows: [
            { type: 'props', props: material.props },
            text(`Mechanism: ${how.name}`, '#ffcf3f'),
            text(`Core: ${kinds}`),
            text(`Structure: ${body.hp} health${body.flammable ? ', burns' : ''}`),
            text(PROPERTY[strongest]?.text ?? ''),
        ],
        buttons: [],
    };
}

function describeEnemy(state, id) {
    const enemy = state.enemies.find((e) => e.id === id);
    if (!enemy) return null;
    const kind = ENEMIES[enemy.type];
    const chips = Object.entries(kind.resist).map(([type, r]) => {
        if (r === 0) return { text: `Immune to ${type}`, colour: '#8a7a80' };
        return { text: r > 1 ? `Weak to ${type}` : `Resists ${type}`, colour: r > 1 ? '#6be070' : '#ff8a8a' };
    });
    if (kind.armor) chips.push({ text: `Armour ${kind.armor}`, colour: '#bcc4cf' });
    return {
        title: kind.name,
        icon: { enemy: enemy.type },
        rows: [text(`Health ${Math.ceil(enemy.hp)} / ${enemy.maxHp}`), text(kind.text), { type: 'chips', chips }],
        buttons: [],
    };
}

function describeTower(state, b) {
    const spec = b.spec;
    const names = b.materials.map((id) => state.materials[id].name);
    const kinds = Object.entries(spec.split).map(([k, v]) => `${Math.round(v * 100)}% ${k}`).join(', ');
    return {
        title: MECHANISMS[spec.kind].name,
        icon: { tower: b.id },
        rows: [
            text(`${names[0]} / ${names[1]} / ${names[2]}`, '#ffcf3f'),
            text(`Damage ${spec.damage.toFixed(1)} x ${spec.rate.toFixed(2)}/s, range ${spec.range.toFixed(1)}`),
            text(`Health ${Math.ceil(b.hp)} / ${b.maxHp}${b.burning > 0 ? '  ON FIRE' : ''}`, b.burning > 0 ? '#ff6b2c' : undefined),
            text(kinds),
            { type: 'chips', chips: effectChips(spec.effects) },
        ],
        buttons: [{ label: 'Take down', action: { type: 'dismantle', id: b.id }, style: 'secondary' }],
    };
}

function describeBuilding(state, id) {
    const b = state.buildings.find((x) => x.id === id);
    if (!b) return null;
    if (b.kind === 'tower') return describeTower(state, b);
    const takeDown = { label: 'Take down', action: { type: 'dismantle', id }, style: 'secondary' };
    if (b.kind === 'outpost') return { title: 'Outpost', rows: [text('Claims the land round it.'), text(`Health ${Math.ceil(b.hp)} / ${b.maxHp}`)], buttons: [takeDown] };
    return {
        title: 'Extractor',
        icon: { material: b.material },
        rows: [text(`Gathers ${state.materials[b.material].name} every ${EXTRACT_EVERY} s.`), text(`Health ${Math.ceil(b.hp)} / ${b.maxHp}`)],
        buttons: [takeDown],
    };
}

function describeSite(state, x, y) {
    const frame = costText(state, frameCost(state));
    const buttons = [{ label: 'Build tower', action: { type: 'openTower', x, y }, style: 'primary' }];
    const rows = [text('Free land. A tower takes three materials:'), text('a structure, a mechanism and a core,'), text(`and a frame of ${frame}.`)];
    if (state.unlocked.outpost) {
        buttons.push({ label: 'Outpost', action: { type: 'outpost', x, y }, style: 'secondary' });
        rows.push(text(`Outpost: ${costText(state, COSTS.outpost)}. Claims land.`, '#ffcf3f'));
    }
    return { title: 'Grass', rows, buttons };
}

function describeNode(state, x, y, node, free) {
    const material = MATERIAL_OF_NODE[node];
    const rows = [text(`An extractor here gathers ${material.name}`), text(`every ${EXTRACT_EVERY} s. Cost: ${costText(state, COSTS.extractor)}.`)];
    if (!free) rows.push(text('Outside your land: an outpost can claim it.', '#ff8a8a'));
    const buttons = free ? [{ label: 'Extractor', action: { type: 'extractor', x, y }, style: 'primary' }] : [];
    return { title: NODE_NAMES[node], icon: { material: material.id }, rows, buttons };
}

function describeTile(state, x, y) {
    const grid = gridFor(state.mapId);
    const tile = tileAt(grid, x, y);
    if (!tile) return null;
    const building = buildingAt(state, x, y);
    if (building) return describeBuilding(state, building.id);
    if (tile.ground === 'heart') return { title: 'The Heart', rows: [text(`Health ${state.heart.hp} / ${state.heart.maxHp}`), text('If it falls, the valley is lost.')], buttons: [] };
    if (tile.ground === 'path') return { title: 'The path', rows: [text('The enemies walk here, from the portal to the Heart.')], buttons: [] };
    if (tile.ground === 'pond') return { title: 'Pond', rows: [text('Nothing can be built on water.')], buttons: [] };
    const kind = siteKind(state, x, y);
    if (tile.node) return describeNode(state, x, y, tile.node, kind === 'extractor');
    if (kind === 'site') return describeSite(state, x, y);
    return { title: 'Wild land', rows: [text('Outside your land.'), text(state.unlocked.outpost ? 'Build an outpost nearby to claim it.' : 'Outposts, soon, will claim more.')], buttons: [] };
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
