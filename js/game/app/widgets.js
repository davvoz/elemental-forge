import { EARLY_PER_ESSENCE } from '../config/tuning.js';
import { forgeSlots, towerCost } from '../sim/commands.js';
import { canAfford, costOf } from '../sim/stock.js';
import { t } from '../text/i18n.js';
import { describe } from './describe.js';
import { CARD, PANEL, SIDE, STORE_PAGE, TOWER_SLOT_Y, bottomButtons, slotRects, storeCell } from './layout.js';
import { storeOrder } from './uiState.js';

/**
 * The interface as data: every thing that can be pressed, with its place and
 * the action it does. The renderer draws this list; the app finds presses
 * in the same list, so the two never disagree.
 *
 * @typedef {import('./layout.js').Rect} Rect
 * @typedef {Object} Widget
 * @property {string} id
 * @property {'button'|'icon'|'material'|'slot'} kind
 * @property {Rect} rect
 * @property {object|null} action
 * @property {string} [label]
 * @property {string} [style]
 * @property {boolean} [enabled]
 * @property {string} [icon]
 * @property {string|null} [material]
 * @property {number} [count]
 * @property {boolean} [selected]
 * @property {string} [caption]
 * @property {string} [hint]
 */

const button = (id, rect, label, action, style = 'secondary', enabled = true) => ({ id, kind: 'button', rect, label, action, style, enabled });
const icon = (id, rect, name, action, enabled = true) => ({ id, kind: 'icon', rect, icon: name, action, enabled });

/** The header: the wave's call, the forge, the codex, the speed, the pause. */
function headerWidgets(app) {
    const { header } = SIDE;
    const bonus = Math.floor(app.state.wave.timer / EARLY_PER_ESSENCE);
    const label = bonus > 0 ? t('button.call', { n: bonus }) : t('button.callWave');
    const y = header.y + 104;
    return [
        button('call', { x: header.x + 196, y: header.y + 52, w: 120, h: 40 }, label, { type: 'callWave' }, 'secondary', !app.state.outcome),
        button('forge', { x: header.x + 12, y, w: 104, h: 44 }, t('button.forge'), { type: 'openForge' }, 'forge'),
        button('codex', { x: header.x + 122, y, w: 92, h: 44 }, t('button.codex'), { type: 'openCodex' }),
        button('speed', { x: header.x + 220, y, w: 50, h: 44 }, `${app.ui.speed}x`, { type: 'speed' }),
        icon('pause', { x: header.x + 276, y, w: 44, h: 44 }, 'pause', { type: 'pause' }),
    ];
}

/** Which material slot a store press fills, if any: the forge's, the tower's, or none (select). */
function storeTarget(app) {
    if (app.ui.panel === 'forge') return 'forge';
    if (app.ui.panel === 'tower') return 'tower';
    return null;
}

function storeWidgets(app) {
    const ids = storeOrder(app.state);
    const pages = Math.max(1, Math.ceil(ids.length / STORE_PAGE));
    const page = Math.min(app.ui.storePage, pages - 1);
    const shown = ids.slice(page * STORE_PAGE, (page + 1) * STORE_PAGE);
    const selected = app.ui.selection?.kind === 'material' ? app.ui.selection.id : null;
    const target = storeTarget(app);
    const out = shown.map((id, i) => ({
        id: `store:${id}`, kind: 'material', rect: storeCell(i), material: id, count: app.state.stock[id],
        selected: id === selected, action: { type: 'material', id, into: target },
    }));
    if (pages > 1) {
        const { stores } = SIDE;
        out.push(icon('pagePrev', { x: stores.x + stores.w - 84, y: stores.y + 6, w: 34, h: 30 }, 'left', { type: 'page', delta: -1 }, page > 0));
        out.push(icon('pageNext', { x: stores.x + stores.w - 46, y: stores.y + 6, w: 34, h: 30 }, 'right', { type: 'page', delta: 1 }, page < pages - 1));
    }
    return out;
}

function infoWidgets(app) {
    const info = describe(app.state, app.ui.selection);
    if (!info || info.buttons.length === 0) return [];
    const widths = info.buttons.map(() => (info.buttons.length > 1 ? 140 : 160));
    const rects = bottomButtons(SIDE.info, widths, 42, 12);
    return info.buttons.map((b, i) => button(`info:${i}`, rects[i], b.label, b.action, b.style ?? 'secondary', b.enabled ?? true));
}

const closeButton = (rect = PANEL) => icon('close', { x: rect.x + rect.w - 58, y: rect.y + 12, w: 44, h: 44 }, 'close', { type: 'close' });

function forgeWidgets(app) {
    const count = forgeSlots(app.state);
    const slots = slotRects(count);
    const ids = app.ui.forgeSlots.slice(0, count);
    const filled = ids.filter(Boolean);
    const cost = costOf(filled);
    const ready = filled.length >= 2 && canAfford(app.state.stock, cost);
    const five = filled.length >= 2 && canAfford(app.state.stock, Object.fromEntries(Object.entries(cost).map(([k, n]) => [k, n * 5])));
    const [clear, once, many] = bottomButtons(PANEL, [130, 170, 150], 52, 20);
    return [
        ...slots.map((rect, i) => ({ id: `forgeSlot:${i}`, kind: 'slot', rect, material: ids[i], action: { type: 'clearForgeSlot', index: i } })),
        button('forgeClear', clear, t('button.clear'), { type: 'clearForge' }, 'secondary', filled.length > 0),
        button('fuse', once, t('button.fuse'), { type: 'fuse', times: 1 }, 'forge', ready),
        button('fuse5', many, t('button.fuse5'), { type: 'fuse', times: 5 }, 'secondary', five),
        closeButton(),
    ];
}

/** The tower's three slots, by the keys of their words. */
const TOWER_SLOTS = Object.freeze(['structure', 'mechanism', 'core']);

function towerWidgets(app) {
    const slots = slotRects(3, TOWER_SLOT_Y, 96, 70);
    const ids = app.ui.towerSlots;
    const full = ids.every(Boolean);
    const affordable = full && canAfford(app.state.stock, towerCost(app.state, ids));
    const [clear, build] = bottomButtons(PANEL, [130, 200], 52, 20);
    return [
        ...slots.map((rect, i) => ({
            id: `towerSlot:${i}`, kind: 'slot', rect, material: ids[i], selected: app.ui.activeSlot === i,
            caption: t(`slot.${TOWER_SLOTS[i]}`), hint: t(`slot.${TOWER_SLOTS[i]}Hint`), action: { type: 'towerSlot', index: i },
        })),
        button('towerClear', clear, t('button.clear'), { type: 'clearTower' }, 'secondary', ids.some(Boolean)),
        button('build', build, t('button.buildTower'), { type: 'buildTower' }, 'primary', affordable),
        closeButton(),
    ];
}

function cardButtons(labels) {
    const w = 300;
    const x = CARD.x + (CARD.w - w) / 2;
    return labels.map(([id, label, action, style], i) => button(id, { x, y: CARD.y + CARD.h - 80 - (labels.length - 1 - i) * 62, w, h: 52 }, t(label), action, style));
}

/** Under the card: the language, named in itself, so anyone can find their own. */
function languageButton() {
    const w = 260;
    return button('language', { x: CARD.x + (CARD.w - w) / 2, y: CARD.y + CARD.h + 18, w, h: 46 }, t('button.language'), { type: 'language' });
}

function overlayWidgets(app) {
    if (app.ui.screen === 'title') {
        const list = [];
        if (app.hasSave) list.push(['continue', 'button.continue', { type: 'continue' }, 'primary']);
        list.push(['newGame', 'button.newGame', { type: 'newGame' }, app.hasSave ? 'secondary' : 'primary']);
        return [...cardButtons(list), languageButton()];
    }
    if (app.state.outcome === 'lost') return cardButtons([['newGame', 'button.newGame', { type: 'newGame' }, 'primary']]);
    if (app.state.won && !app.ui.victorySeen) {
        return cardButtons([['keepGoing', 'button.keepGoing', { type: 'keepGoing' }, 'primary'], ['newGame', 'button.newGame', { type: 'newGame' }, 'secondary']]);
    }
    if (app.ui.panel === 'pause') {
        return [...cardButtons([
            ['resume', 'button.resume', { type: 'close' }, 'primary'],
            ['sound', app.settings.sound ? 'button.soundOn' : 'button.soundOff', { type: 'sound' }, 'secondary'],
            ['newGame', 'button.newGame', { type: 'newGame' }, 'danger'],
        ]), languageButton()];
    }
    return null;
}

/**
 * Everything pressable now, the topmost last.
 * @param {import('./App.js').App} app
 * @returns {Widget[]}
 */
export function buildWidgets(app) {
    const overlay = overlayWidgets(app);
    if (overlay) return overlay;
    const list = [...headerWidgets(app), ...storeWidgets(app)];
    if (app.ui.panel === 'forge') list.push(...forgeWidgets(app));
    else if (app.ui.panel === 'tower') list.push(...towerWidgets(app));
    else if (app.ui.panel === 'codex') list.push(closeButton());
    if (app.ui.panel !== 'forge' && app.ui.panel !== 'tower') list.push(...infoWidgets(app));
    return list;
}
