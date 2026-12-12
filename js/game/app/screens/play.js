import { EARLY_PER_ESSENCE } from '../../config/tuning.js';
import { forgeSlots, towerCost } from '../../sim/commands.js';
import { costOf } from '../../sim/stock.js';
import { waveOn } from '../../sim/waves.js';
import { materialName, t } from '../../text/i18n.js';
import { button, gated, icon, pin } from '../controls.js';
import { describe, shortfallText } from '../describe.js';
import {
    ANCHOR, CODEX, NOTICE, NOTICE_CLOSE_ALL, PANEL, PAUSE_BAR, SIDE, STORE_PAGE, TOWER_SLOT_Y, TURN_LEFT, TURN_RIGHT, bottomButtons, slotRects, storeCell,
} from '../layout.js';
import { tutorialWidgets } from '../tutorial.js';
import { inSlots, placeInForge, placeInTower, storeOrder } from '../uiState.js';
import { closeButton } from './common.js';

/**
 * The game: the column on the right (the wave, the forge, the stores, what
 * is selected), the panel open over the valley, and over the valley itself
 * the turning buttons, the waiting message and the pause's strip.
 * On a wide screen the column keeps to the right, the turning buttons to the
 * left, and the rest to the valley's middle.
 */

/** Why the next wave cannot be called now, or null. */
function callBlocked(app) {
    if (app.state.outcome) return t('reason.gameOver');
    return waveOn(app.state) ? t('reason.waveOn') : null;
}

/** The header: the wave's call, the forge, the codex, the speed, the pause. */
function headerWidgets(app) {
    const { header } = SIDE;
    const bonus = Math.floor(app.state.wave.timer / EARLY_PER_ESSENCE);
    const label = bonus > 0 ? t('button.call', { n: bonus }) : t('button.callWave');
    const y = header.y + 104;
    return [
        gated('call', { x: header.x + 196, y: header.y + 52, w: 120, h: 40 }, label, { type: 'callWave' }, 'secondary', callBlocked(app)),
        button('forge', { x: header.x + 12, y, w: 104, h: 44 }, t('button.forge'), { type: 'openForge' }, 'forge'),
        button('codex', { x: header.x + 122, y, w: 92, h: 44 }, t('button.codex'), { type: 'openCodex' }),
        button('speed', { x: header.x + 220, y, w: 50, h: 44 }, `${app.ui.speed}x`, { type: 'speed' }),
        icon('pause', { x: header.x + 276, y, w: 44, h: 44 }, app.ui.paused ? 'play' : 'pause', { type: 'pause' }),
    ];
}

/** Which material slot a store press fills, if any: the forge's, the tower's, or none (select). */
function storeTarget(app) {
    if (app.ui.panel === 'forge') return 'forge';
    if (app.ui.panel === 'tower') return 'tower';
    return null;
}

/** The slots as they would be with this material in: the open panel's, or none when nothing is being filled. */
function slotsWith(app, target, id) {
    if (target === 'forge') return placeInForge(app.ui.forgeSlots, forgeSlots(app.state), id).filter(Boolean);
    return placeInTower(app.ui.towerSlots, app.ui.activeSlot, id).filter(Boolean);
}

/**
 * A store cell: the material and how many are left once the open panel's
 * slots take theirs. With none left it greys, and says so when pressed.
 */
function storeCellWidget(app, id, i, { target, selected, taken }) {
    const left = Math.max(0, (app.state.stock[id] ?? 0) - (taken[id] ?? 0));
    const fits = !target || slotsWith(app, target, id).filter((s) => s === id).length <= (app.state.stock[id] ?? 0);
    return {
        id: `store:${id}`, kind: 'material', rect: storeCell(i), material: id, count: left, selected: id === selected,
        action: { type: 'material', id, into: target }, enabled: fits, why: fits ? null : t('reason.allInSlots', { name: materialName(app.state.materials[id]) }),
    };
}

function storeWidgets(app) {
    const ids = storeOrder(app.state);
    const pages = Math.max(1, Math.ceil(ids.length / STORE_PAGE));
    const page = Math.min(app.ui.storePage, pages - 1);
    const shown = ids.slice(page * STORE_PAGE, (page + 1) * STORE_PAGE);
    const selected = app.ui.selection?.kind === 'material' ? app.ui.selection.id : null;
    const context = { target: storeTarget(app), selected, taken: costOf(inSlots(app.ui)) };
    const out = shown.map((id, i) => storeCellWidget(app, id, i, context));
    if (pages > 1) {
        const { stores } = SIDE;
        out.push(
            icon('pagePrev', { x: stores.x + stores.w - 84, y: stores.y + 6, w: 34, h: 30 }, 'left', { type: 'page', delta: -1 }, page > 0),
            icon('pageNext', { x: stores.x + stores.w - 46, y: stores.y + 6, w: 34, h: 30 }, 'right', { type: 'page', delta: 1 }, page < pages - 1),
        );
    }
    return out;
}

function infoWidgets(app) {
    const info = describe(app.state, app.ui.selection);
    if (!info || info.buttons.length === 0) return [];
    const widths = info.buttons.map(() => (info.buttons.length > 1 ? 140 : 160));
    const rects = bottomButtons(SIDE.info, widths, 42, 12);
    return info.buttons.map((b, i) => ({ ...button(`info:${i}`, rects[i], b.label, b.action, b.style ?? 'secondary', b.enabled ?? true), why: b.why ?? null }));
}

const CLOSE = Object.freeze({ type: 'close' });

/** The codex's pages, each with its tab's word. */
const CODEX_TABS = Object.freeze({ reactions: 'codex.reactions', properties: 'codex.properties', enemies: 'codex.enemies' });
const TAB_W = 160;

/** The codex's tabs (the reactions, the properties, the enemies) and its close button (which does `close`: shuts the panel, or goes back). */
export function codexWidgets(app, close = CLOSE) {
    const right = CODEX.x + CODEX.w - 70;
    const pages = Object.entries(CODEX_TABS);
    const tabs = pages.map(([page, word], i) => {
        const rect = { x: right - (pages.length - i) * (TAB_W + 8), y: CODEX.y + 10, w: TAB_W, h: 40 };
        return button(`codexTab:${page}`, rect, t(word), { type: 'codexPage', page }, app.ui.codexPage === page ? 'chosen' : 'secondary');
    });
    return [...tabs, closeButton(CODEX, close)];
}

function forgeWidgets(app) {
    const count = forgeSlots(app.state);
    const slots = slotRects(count);
    const ids = app.ui.forgeSlots.slice(0, count);
    const filled = ids.filter(Boolean);
    const cost = costOf(filled);
    const tooFew = count === 2 ? t('reason.forgeTwo') : t('reason.forgeRange', { max: count });
    const short = (times) => (filled.length < 2 ? tooFew : shortfallText(app.state, Object.fromEntries(Object.entries(cost).map(([k, n]) => [k, n * times]))));
    const [clear, once, many] = bottomButtons(PANEL, [130, 170, 150], 52, 20);
    return [
        ...slots.map((rect, i) => ({ id: `forgeSlot:${i}`, kind: 'slot', rect, material: ids[i], action: { type: 'clearForgeSlot', index: i } })),
        button('forgeClear', clear, t('button.clear'), { type: 'clearForge' }, 'secondary', filled.length > 0),
        gated('fuse', once, t('button.fuse'), { type: 'fuse', times: 1 }, 'forge', short(1)),
        gated('fuse5', many, t('button.fuse5'), { type: 'fuse', times: 5 }, 'secondary', short(5)),
        closeButton(PANEL, CLOSE),
    ];
}

/** The tower's three slots, by the keys of their words. */
const TOWER_SLOTS = Object.freeze(['structure', 'mechanism', 'core']);

function towerWidgets(app) {
    const slots = slotRects(3, TOWER_SLOT_Y, 96, 70);
    const ids = app.ui.towerSlots;
    const why = ids.every(Boolean) ? shortfallText(app.state, towerCost(app.state, ids)) : t('reason.towerParts');
    const [clear, build] = bottomButtons(PANEL, [130, 200], 52, 20);
    return [
        ...slots.map((rect, i) => ({
            id: `towerSlot:${i}`, kind: 'slot', rect, material: ids[i], selected: app.ui.activeSlot === i,
            caption: t(`slot.${TOWER_SLOTS[i]}`), hint: t(`slot.${TOWER_SLOTS[i]}Hint`), action: { type: 'towerSlot', index: i },
        })),
        button('towerClear', clear, t('button.clear'), { type: 'clearTower' }, 'secondary', ids.some(Boolean)),
        gated('build', build, t('button.buildTower'), { type: 'buildTower' }, 'primary', why),
        closeButton(PANEL, CLOSE),
    ];
}

/** Over the valley: the buttons that turn it, the oldest message waiting to be closed (a press anywhere on it closes it), and the pause's strip. */
function valleyWidgets(app) {
    const list = [];
    const [first] = app.ui.notices;
    if (first) list.push({ id: 'notice', kind: 'notice', rect: NOTICE, notice: first, action: { type: 'closeNotice' } });
    if (app.ui.notices.length > 1) {
        list.push(button('closeNotices', NOTICE_CLOSE_ALL, t('button.closeAll', { n: app.ui.notices.length }), { type: 'closeNotices' }));
    }
    if (app.ui.paused) {
        const [menu, resume] = bottomButtons(PAUSE_BAR, [110, 140], 46, 15);
        list.push(button('menu', menu, t('button.menu'), { type: 'menu' }), button('resume', resume, t('button.resume'), { type: 'resume' }, 'primary'));
    }
    return [icon('turnLeft', TURN_LEFT, 'turnLeft', { type: 'turn', delta: -1 }), icon('turnRight', TURN_RIGHT, 'turnRight', { type: 'turn', delta: 1 }), ...pin(list, ANCHOR.middle)];
}

/** The open panel's (the forge's, a tower's), over the valley's middle; with none, the valley's. */
function panelWidgets(app) {
    if (app.ui.panel === 'forge') return pin(forgeWidgets(app), ANCHOR.middle);
    if (app.ui.panel === 'tower') return pin(towerWidgets(app), ANCHOR.middle);
    return valleyWidgets(app);
}

/** The widgets of the game's screen, the topmost last; the codex's alone while it covers the screen. */
function widgets(app) {
    if (app.ui.panel === 'codex') return pin(codexWidgets(app), ANCHOR.middle);
    const list = [...pin(headerWidgets(app), ANCHOR.right), ...pin(storeWidgets(app), ANCHOR.right), ...panelWidgets(app)];
    if (app.ui.panel !== 'forge' && app.ui.panel !== 'tower') list.push(...pin(infoWidgets(app), ANCHOR.right));
    list.push(...tutorialWidgets(app));
    return list;
}

/** One step back: close what is open, drop the selection, or open the menu. */
function back(app) {
    if (app.ui.panel) app.ui.panel = null;
    else if (app.ui.selection) app.ui.selection = null;
    else app.openScreen('pause');
    return true;
}

/** @type {import('./index.js').Screen} */
export const PLAY = Object.freeze({ anchor: ANCHOR.left, widgets, back });
