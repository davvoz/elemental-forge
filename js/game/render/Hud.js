import { PALETTE } from '../config/palette.js';
import { FINAL_WAVE } from '../config/waves.js';
import { describe } from '../app/describe.js';
import { hintFor } from '../app/hints.js';
import { MAP, SIDE } from '../app/layout.js';
import { drawEnemyIcon } from './SpriteArt.js';
import { drawMaterial } from './MaterialArt.js';
import { drawTower } from './SpriteArt.js';
import { drawBar, drawChips, drawHeartIcon, drawPanel, drawPropertyBars, wrapLines } from './ui.js';

/**
 * The column on the right (the Heart and the waves, the stores, what is
 * selected), the messages over the valley and the hint under it.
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
    font.draw(ctx, `${state.heart.hp}`, header.x + 101, header.y + 19, { size: 11, align: 'center' });
    const wave = state.wave.number;
    const label = wave > FINAL_WAVE ? `Wave ${wave}` : `Wave ${wave} / ${FINAL_WAVE}`;
    font.draw(ctx, label, header.x + header.w - 14, header.y + 17, { size: 16, align: 'right', color: '#ffffff', maxWidth: 140 });
    const coming = state.wave.spawns.length > 0 ? 'Enemies coming!' : `Next wave in ${clock(state.wave.timer)}`;
    font.draw(ctx, coming, header.x + 14, header.y + 64, { size: 14, color: state.wave.timer < 10 ? '#ff9a8a' : '#ffffff', maxWidth: 176 });
}

function drawStores(ctx, font, app) {
    const { stores } = SIDE;
    drawPanel(ctx, stores);
    const title = app.ui.panel === 'forge' || app.ui.panel === 'tower' ? 'Stores: tap to use' : 'Stores';
    font.draw(ctx, title, stores.x + 14, stores.y + 13, { size: 15, color: app.ui.panel ? PALETTE.gold : '#ffffff', maxWidth: 220 });
}

/** A store cell: the material, how many. */
export function drawStoreCell(ctx, font, widget, app, hover) {
    const { rect } = widget;
    const material = app.state.materials[widget.material];
    let fill = 'rgba(255,255,255,0.06)';
    if (widget.selected) fill = 'rgba(255, 207, 63, 0.35)';
    else if (hover) fill = 'rgba(255,255,255,0.14)';
    ctx.save();
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2, 8);
    ctx.fill();
    ctx.restore();
    drawMaterial(ctx, material, rect.x + rect.w / 2, rect.y + rect.h / 2 - 5, 32);
    font.draw(ctx, String(widget.count), rect.x + rect.w - 5, rect.y + rect.h - 17, { size: 11, align: 'right' });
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

function drawRows(ctx, font, rows, x, top, width) {
    let y = top;
    for (const row of rows) {
        if (row.type === 'props') y += drawPropertyBars(ctx, font, row.props, x, y, width, { rowH: 19 }) + 4;
        else if (row.type === 'chips') y += drawChips(ctx, font, row.chips, x, y, width, 10) + 2;
        else {
            for (const line of wrapLines(ctx, font, row.text, 12, width)) {
                font.draw(ctx, line, x, y, { size: 12, color: row.colour ?? '#e8dcef', outline: null });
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
        drawRows(ctx, font, [
            { type: 'text', text: 'Tap anything in the valley to see what it is.' },
            { type: 'text', text: 'Mix materials at the Forge: every property they carry can react with the others.', colour: '#ffcf3f' },
            { type: 'text', text: 'Build towers from any three: structure, mechanism, core.' },
            { type: 'text', text: 'Keys: F forge, C codex, S speed, N next wave, Space pause.', colour: '#a898b8' },
        ], info.x + 16, info.y + 16, info.w - 32);
        return;
    }
    const hasIcon = Boolean(described.icon);
    if (hasIcon) drawInfoIcon(ctx, app, described.icon, info.x + 32, info.y + 30, time);
    font.draw(ctx, described.title, info.x + (hasIcon ? 58 : 16), info.y + 16, { size: 18, maxWidth: info.w - 80 });
    drawRows(ctx, font, described.rows, info.x + 16, info.y + 54, info.w - 32);
}

const TOAST_LINE = 22;

/** Drawn after any open panel: the valley keeps running under the forge. */
export function drawToasts(ctx, font, app) {
    let y = 14;
    for (const toast of app.ui.toasts) {
        const alpha = Math.min(1, (5 - toast.age) * 2, toast.age * 6);
        const lines = wrapLines(ctx, font, toast.text, 14, 620);
        const w = Math.max(...lines.map((l) => font.measure(ctx, l, 14))) + 30;
        const h = 8 + lines.length * TOAST_LINE;
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.fillStyle = 'rgba(30, 18, 44, 0.85)';
        ctx.beginPath();
        ctx.roundRect(MAP.w / 2 - w / 2, y, w, h, 12);
        ctx.fill();
        lines.forEach((line, i) => font.draw(ctx, line, MAP.w / 2, y + 7 + i * TOAST_LINE, { size: 14, color: toast.colour, align: 'center' }));
        ctx.restore();
        y += h + 6;
    }
}

function drawHint(ctx, font, app) {
    const hint = hintFor(app.state, app.ui);
    if (!hint || app.ui.screen !== 'play') return;
    const w = font.measure(ctx, hint, 14) + 36;
    const y = MAP.h - 46;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 207, 63, 0.95)';
    ctx.beginPath();
    ctx.roundRect(MAP.w / 2 - w / 2, y, w, 32, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    font.draw(ctx, hint, MAP.w / 2, y + 9, { size: 14, color: PALETTE.ink, align: 'center', outline: null });
}

export function drawHud(ctx, font, app, time) {
    drawHeader(ctx, font, app);
    drawStores(ctx, font, app);
    drawInfo(ctx, font, app, time);
    drawHint(ctx, font, app);
}
