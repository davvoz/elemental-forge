import { settingsPanel, settingsRow } from '../../app/menuLayout.js';
import { settingsRows, VOLUME_VALUE_W } from '../../app/screens/settings.js';
import { TEXT } from '../../config/palette.js';
import { t } from '../../text/i18n.js';
import { drawPanel } from '../ui.js';
import { drawBackdrop, drawTopTitle } from './menuKit.js';

/** The settings: a row each, its name on the left (its control is a widget). */

function drawRow(ctx, font, id, i, last) {
    const row = settingsRow(i);
    const mid = row.y + row.h / 2;
    font.draw(ctx, t(`settings.${id}`), row.x, mid - 9, { size: 18, color: '#ffffff', outline: null, maxWidth: row.w - 330 });
    if (last) return;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.fillRect(row.x, row.y + row.h, row.w, 1);
}

/** @type {import('./index.js').View} */
export const SETTINGS_VIEW = (ctx, scene, app, entry, time) => {
    const font = scene.fonts.body;
    drawBackdrop(ctx, scene, app, time);
    drawTopTitle(ctx, scene.fonts, t('settings.title'));
    const rows = settingsRows(app);
    drawPanel(ctx, settingsPanel(rows.length), { radius: 22 });
    rows.forEach((id, i) => drawRow(ctx, font, id, i, i === rows.length - 1));
    const volume = settingsRow(rows.indexOf('volume'));
    const value = `${Math.round(app.settings.volume * 100)}%`;
    font.draw(ctx, value, volume.x + volume.w - 46 - VOLUME_VALUE_W / 2, volume.y + volume.h / 2 - 9, { size: 18, color: app.settings.sound ? '#ffffff' : TEXT.off, align: 'center', outline: null });
};
