import { GLASS, PALETTE, TEXT } from '../config/palette.js';
import { describe } from '../app/describe.js';
import { hintFor } from '../app/hints.js';
import { tutorialStep } from '../app/tutorial.js';
import { finalWave, holdingWaves } from '../sim/waves.js';
import { ANCHOR, NOTICE, NOTICE_CLOSE_ALL, PAUSE_BAR, SIDE, TURN_RIGHT, pinned } from '../app/layout.js';
import { drawHelpCard } from './HelpCard.js';
import { drawEnemyIcon, drawTower } from './SpriteArt.js';
import { drawMaterial } from './MaterialArt.js';
import { drawBar, drawChips, drawHeartIcon, drawPanel, drawPropertyBars, shiftedBy, wrapLines } from './ui.js';
import { t } from '../text/i18n.js';

/**
 * The column on the right (the Heart and the waves, the stores, what is
 * selected), the messages over the valley, the hint and the pause's strip
 * under it. On a wide screen the column keeps to the right, the messages and
 * the strip to the valley's middle, and the hint stretches along the valley.
 */

const clock = (seconds) => {
    const s = Math.max(0, Math.ceil(seconds));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function drawHeader(ctx, font, app) {
    const { header } = SIDE;
    const { state } = app;
    drawPanel(ctx, header);
    drawHeartIcon(ctx, header.x + 24, header.y + 26, 11);
    drawBar(ctx, header.x + 42, header.y + 18, 118, 16, state.heart.hp / state.heart.maxHp, PALETTE.heart);
    font.draw(ctx, `${state.heart.hp}`, header.x + 101, header.y + 20, { size: 10, align: 'center', color: PALETTE.ink });
    const wave = state.wave.number;
    const total = finalWave(app.state);
    const label = wave > total ? t('hud.waveEndless', { n: wave }) : t('hud.wave', { n: wave, total });
    font.draw(ctx, label, header.x + header.w - 14, header.y + 17, { size: 16, align: 'right', color: '#ffffff', maxWidth: 140 });
    font.draw(ctx, ...waveLine(app));
}

/** The line under the Heart: paused, enemies coming, or the time to the next wave. */
function waveLine(app) {
    const { header } = SIDE;
    const { wave } = app.state;
    let text = t('hud.next', { time: clock(wave.timer) });
    let colour = wave.timer < 10 ? TEXT.bad : '#ffffff';
    if (app.ui.paused) [text, colour] = [t('hud.paused'), PALETTE.gold];
    else if (wave.spawns.length > 0) text = t('hud.coming');
    else if (holdingWaves(app.state)) [text, colour] = [t('hud.final'), PALETTE.gold];
    return [text, header.x + 14, header.y + 64, { size: 14, color: colour, maxWidth: 176 }];
}

function drawStores(ctx, font, app) {
    const { stores } = SIDE;
    drawPanel(ctx, stores);
    const title = app.ui.panel === 'forge' || app.ui.panel === 'tower' ? t('hud.storesUse') : t('hud.stores');
    font.draw(ctx, title, stores.x + 14, stores.y + 13, { size: 15, color: app.ui.panel ? PALETTE.gold : '#ffffff', maxWidth: 220 });
}

/** A store cell: the material, how many are left (greyed when none can go in). */
export function drawStoreCell(ctx, font, widget, app, hover) {
    const { rect } = widget;
    const material = app.state.materials[widget.material];
    let fill = GLASS.well;
    if (widget.selected) fill = 'rgba(234, 196, 84, 0.3)';
    else if (hover) fill = GLASS.wellHover;
    ctx.save();
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2, 8);
    ctx.fill();
    ctx.restore();
    ctx.save();
    if (widget.enabled === false) ctx.globalAlpha = 0.4;
    drawMaterial(ctx, material, rect.x + rect.w / 2, rect.y + rect.h / 2 - 5, 32);
    font.draw(ctx, String(widget.count), rect.x + rect.w - 5, rect.y + rect.h - 17, { size: 11, align: 'right' });
    ctx.restore();
}

function drawInfoIcon(ctx, app, icon, x, y, time) {
    if (icon.material) drawMaterial(ctx, app.state.materials[icon.material], x, y, 30);
    else if (icon.enemy) drawEnemyIcon(ctx, icon.enemy, x, y + 14, 12, time);
    else if (icon.tower) {
        const b = app.state.buildings.find((t) => t.id === icon.tower);
        if (!b) return;
        ctx.save();
        ctx.translate(x, y + 18);
        ctx.scale(0.62, 0.62);
        drawTower(ctx, 0, 0, b, app.state.materials, time);
        ctx.restore();
    }
}

/** A price on one line: what it buys in gold, then its chips. Returns the height used. */
function drawCostRow(ctx, font, row, x, y, width) {
    font.draw(ctx, row.label, x, y + 3, { size: 13, color: TEXT.gold, outline: null });
    const label = font.measure(ctx, row.label, 13) + 10;
    return drawChips(ctx, font, row.chips, x + label, y, width - label, 11);
}

function drawRows(ctx, font, rows, x, top, width) {
    let y = top;
    for (const row of rows) {
        if (row.type === 'props') y += drawPropertyBars(ctx, font, row.props, x, y, width, { rowH: 19 }) + 4;
        else if (row.type === 'chips') y += drawChips(ctx, font, row.chips, x, y, width, 10) + 2;
        else if (row.type === 'labelled') y += drawCostRow(ctx, font, row, x, y, width) + 4;
        else {
            for (const line of wrapLines(ctx, font, row.text, 12, width)) {
                font.draw(ctx, line, x, y, { size: 12, color: row.colour ?? TEXT.body, outline: null });
                y += 18;
            }
        }
    }
    return y;
}

function drawInfo(ctx, font, app, time) {
    const { info } = SIDE;
    drawPanel(ctx, info);
    const described = describe(app.state, app.ui.selection);
    if (!described) {
        drawHelpCard(ctx, font, info, time);
        return;
    }
    const hasIcon = Boolean(described.icon);
    if (hasIcon) drawInfoIcon(ctx, app, described.icon, info.x + 32, info.y + 30, time);
    font.draw(ctx, described.title, info.x + (hasIcon ? 58 : 16), info.y + 16, { size: 18, maxWidth: info.w - 80 });
    drawRows(ctx, font, described.rows, info.x + 16, info.y + 54, info.w - 32);
}

const TOAST_LINE = 22;
const NOTICE_TEXT = NOTICE_CLOSE_ALL.x - NOTICE.x - 30;

/** The message waiting at the top of the valley (a widget: pressed, it closes): its words, how many times, a cross. */
export function drawNotice(ctx, font, widget, hover) {
    const { rect, notice } = widget;
    drawPanel(ctx, rect, { fill: hover ? GLASS.raised : GLASS.fill, radius: 14 });
    const text = notice.count > 1 ? `${notice.text}  ×${notice.count}` : notice.text;
    let size = 14;
    let lines = wrapLines(ctx, font, text, size, NOTICE_TEXT);
    if (lines.length > 3) [size, lines] = [12, wrapLines(ctx, font, text, 12, NOTICE_TEXT)];
    const step = size + 7;
    const top = rect.y + (rect.h - lines.length * step) / 2 + 2;
    lines.forEach((line, i) => font.draw(ctx, line, rect.x + 18, top + i * step, { size, color: notice.colour }));
    const cx = rect.x + rect.w - 32;
    const cy = rect.y + rect.h / 2;
    ctx.save();
    ctx.strokeStyle = hover ? '#ffffff' : TEXT.muted;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy - 8);
    ctx.lineTo(cx + 8, cy + 8);
    ctx.moveTo(cx + 8, cy - 8);
    ctx.lineTo(cx - 8, cy + 8);
    ctx.stroke();
    ctx.restore();
}

/**
 * The answers to a press, fading: in the game over the open panel, or under
 * the waiting message, in the valley's middle; on a menu at the top, in the
 * screen's middle.
 */
export function drawToasts(ctx, font, app, inGame) {
    const cx = inGame ? app.map.w / 2 : app.width / 2;
    let y = inGame && app.ui.notices.length > 0 && !app.ui.panel ? NOTICE.y + NOTICE.h + 8 : 14;
    for (const toast of app.ui.toasts) {
        const alpha = Math.min(1, (5 - toast.age) * 2, toast.age * 6);
        const lines = wrapLines(ctx, font, toast.text, 14, 620);
        const w = Math.max(...lines.map((l) => font.measure(ctx, l, 14))) + 30;
        const h = 8 + lines.length * TOAST_LINE;
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        drawPanel(ctx, { x: cx - w / 2, y, w, h }, { radius: 12 });
        lines.forEach((line, i) => font.draw(ctx, line, cx, y + 7 + i * TOAST_LINE, { size: 14, color: toast.colour, align: 'center' }));
        ctx.restore();
        y += h + 6;
    }
}

/** The strip a hint has under the valley: right of the turning arrows. */
const HINT_LEFT = TURN_RIGHT.x + TURN_RIGHT.w + 10;

function drawHint(ctx, font, app) {
    const hint = hintFor(app.state, app.ui);
    // while the guide is on, it says what to do
    if (!hint || app.settings.hints === false || tutorialStep(app)) return;
    const { map } = app;
    const right = map.w - 14;
    const w = Math.min(font.measure(ctx, hint, 14) + 36, right - HINT_LEFT);
    const cx = (HINT_LEFT + right) / 2;
    const y = map.h - 46;
    drawPanel(ctx, { x: cx - w / 2, y, w, h: 32 }, { fill: PALETTE.gold, radius: 14 });
    font.draw(ctx, hint, cx, y + 9, { size: 14, color: PALETTE.ink, align: 'center', outline: null, maxWidth: w - 24 });
}

/** Paused, with nothing open: what a pause means, under the valley (its buttons are widgets). */
function drawPauseBar(ctx, font, app) {
    if (!app.ui.paused || app.ui.panel) return;
    const { x, y, w, h } = PAUSE_BAR;
    drawPanel(ctx, { x, y, w, h });
    font.draw(ctx, t('card.paused'), x + 18, y + 10, { size: 17, color: PALETTE.gold });
    font.draw(ctx, t('pause.text'), x + 18, y + 35, { size: 13, color: TEXT.body, outline: null, maxWidth: w - 290 });
}

export function drawHud(ctx, font, app, time) {
    shiftedBy(ctx, pinned(app.width, ANCHOR.right), () => {
        drawHeader(ctx, font, app);
        drawStores(ctx, font, app);
        drawInfo(ctx, font, app, time);
    });
    drawHint(ctx, font, app);
    shiftedBy(ctx, pinned(app.width, ANCHOR.middle), () => drawPauseBar(ctx, font, app));
}
