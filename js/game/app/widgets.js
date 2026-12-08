import { EARLY_PER_ESSENCE } from '../config/tuning.js';
import { forgeSlots, towerCost } from '../sim/commands.js';
import { costOf } from '../sim/stock.js';
import { WORLDS } from '../config/worlds.js';
import { isOpen } from '../sim/progress.js';
import { materialName, t, worldName } from '../text/i18n.js';
import { describe, shortfallText } from './describe.js';
import {
    CARD, NOTICE, NOTICE_CLOSE_ALL, PANEL, PAUSE_BAR, SIDE, STORE_PAGE, TOWER_SLOT_Y, TURN_LEFT, TURN_RIGHT, WORLDS_BACK, bottomButtons, slotRects, storeCell, worldCardRect,
} from './layout.js';
import { inSlots, placeInForge, placeInTower, storeOrder } from './uiState.js';

/**
 * The interface as data: every thing that can be pressed, with its place and
 * the action it does. The renderer draws this list; the app finds presses
 * in the same list, so the two never disagree.
 *
 * @typedef {import('./layout.js').Rect} Rect
 * @typedef {Object} Widget
 * @property {string} id
 * @property {'button'|'icon'|'material'|'slot'|'notice'|'world'} kind
 * @property {Rect} rect
 * @property {object|null} action
 * @property {string} [label]
 * @property {string} [style]
 * @property {boolean} [enabled]
 * @property {string|null} [why] said when a greyed widget is pressed
 * @property {string} [icon]
 * @property {string|null} [material]
 * @property {number} [count]
 * @property {boolean} [selected]
 * @property {string} [caption]
 * @property {string} [hint]
 * @property {{text: string, colour: string, count: number}} [notice]
 * @property {string} [world] a world card's world
 * @property {'won'|'open'|'locked'|'soon'} [status] how that world stands
 */

const button = (id, rect, label, action, style = 'secondary', enabled = true) => ({ id, kind: 'button', rect, label, action, style, enabled });
/** A button that can be pressed only when nothing is in the way; pressed anyway, it says what is (`why`). */
const gated = (id, rect, label, action, style, why) => ({ ...button(id, rect, label, action, style, !why), why });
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
    return info.buttons.map((b, i) => ({ ...button(`info:${i}`, rects[i], b.label, b.action, b.style ?? 'secondary', b.enabled ?? true), why: b.why ?? null }));
}

const closeButton = (rect = PANEL) => icon('close', { x: rect.x + rect.w - 58, y: rect.y + 12, w: 44, h: 44 }, 'close', { type: 'close' });

const CODEX_TABS = Object.freeze(['lore', 'enemies']);
const TAB_W = 150;

/** The codex's tabs (what was found, the enemies) and its close button. */
function codexWidgets(app) {
    const right = PANEL.x + PANEL.w - 70;
    const tabs = CODEX_TABS.map((page, i) => {
        const rect = { x: right - (CODEX_TABS.length - i) * (TAB_W + 8), y: PANEL.y + 10, w: TAB_W, h: 40 };
        const label = t(page === 'lore' ? 'codex.tabLore' : 'codex.tabEnemies');
        return button(`codexTab:${page}`, rect, label, { type: 'codexPage', page }, app.ui.codexPage === page ? 'primary' : 'secondary');
    });
    return [...tabs, closeButton()];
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
        closeButton(),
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

/** How a world stands for the player: won, open to play, closed until another is won, or still being made. */
function worldStatus(app, world) {
    if (world.soon) return 'soon';
    if (app.progress.won.includes(world.id)) return 'won';
    return (app.openAll || isOpen(app.progress, world)) ? 'open' : 'locked';
}

/** The choice of world: a card each (a closed one says what opens it), and the way back. */
function worldWidgets(app) {
    const cards = WORLDS.map((world, i) => {
        const status = worldStatus(app, world);
        const playable = status === 'won' || status === 'open';
        let why = null;
        if (status === 'soon') why = t('worlds.soon');
        else if (status === 'locked') why = t('worlds.locked', { name: worldName(world.after) });
        return { id: `world:${world.id}`, kind: 'world', rect: worldCardRect(i, WORLDS.length), world: world.id, status, action: { type: 'startWorld', id: world.id }, enabled: playable, why };
    });
    return [...cards, button('back', WORLDS_BACK, t('button.back'), { type: 'back' })];
}

const WORLDS_BUTTON = ['worlds', 'button.worlds', { type: 'worlds' }, 'secondary'];

function overlayWidgets(app) {
    if (app.ui.screen === 'title') {
        const list = [];
        if (app.hasSave) list.push(['continue', 'button.continue', { type: 'continue' }, 'primary']);
        list.push(['play', 'button.play', { type: 'worlds' }, app.hasSave ? 'secondary' : 'primary']);
        return [...cardButtons(list), languageButton()];
    }
    if (app.ui.screen === 'worlds') return worldWidgets(app);
    if (app.state.outcome === 'lost') return cardButtons([['retry', 'button.retry', { type: 'newGame' }, 'primary'], WORLDS_BUTTON]);
    if (app.state.won && !app.ui.victorySeen) return cardButtons([['keepGoing', 'button.keepGoing', { type: 'keepGoing' }, 'primary'], WORLDS_BUTTON]);
    if (app.ui.panel === 'menu') {
        return [...cardButtons([
            ['resume', 'button.resume', { type: 'resume' }, 'primary'],
            ['sound', app.settings.sound ? 'button.soundOn' : 'button.soundOff', { type: 'sound' }, 'secondary'],
            WORLDS_BUTTON,
            ['newGame', 'button.restart', { type: 'newGame' }, 'danger'],
        ]), languageButton()];
    }
    return null;
}

/** Over the valley: the buttons that turn it, the oldest message waiting to be closed (a press anywhere on it closes it), and the pause's strip. */
function valleyWidgets(app) {
    const list = [icon('turnLeft', TURN_LEFT, 'turnLeft', { type: 'turn', delta: -1 }), icon('turnRight', TURN_RIGHT, 'turnRight', { type: 'turn', delta: 1 })];
    const [first] = app.ui.notices;
    if (first) list.push({ id: 'notice', kind: 'notice', rect: NOTICE, notice: first, action: { type: 'closeNotice' } });
    if (app.ui.notices.length > 1) {
        list.push(button('closeNotices', NOTICE_CLOSE_ALL, t('button.closeAll', { n: app.ui.notices.length }), { type: 'closeNotices' }));
    }
    if (app.ui.paused) {
        const [menu, resume] = bottomButtons(PAUSE_BAR, [110, 140], 44, 8);
        list.push(button('menu', menu, t('button.menu'), { type: 'menu' }), button('resume', resume, t('button.resume'), { type: 'resume' }, 'primary'));
    }
    return list;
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
    else if (app.ui.panel === 'codex') list.push(...codexWidgets(app));
    else list.push(...valleyWidgets(app));
    if (app.ui.panel !== 'forge' && app.ui.panel !== 'tower') list.push(...infoWidgets(app));
    return list;
}
