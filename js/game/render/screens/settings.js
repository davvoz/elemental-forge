import { SETTINGS, settingsRow } from '../../app/menuLayout.js';
import { SETTINGS_ROWS, VOLUME_VALUE_W } from '../../app/screens/settings.js';
import { TEXT } from '../../config/palette.js';
import { t } from '../../text/i18n.js';
import { drawPanel } from '../ui.js';
import { drawBackdrop, drawTopTitle } from './menuKit.js';

/** The settings: a row each, its name and what it does on the left (its control is a widget), the credits at the bottom. */

function drawRow(ctx, font, id, i) {
    const row = settingsRow(i);
    const mid = row.y + row.h / 2;
    font.draw(ctx, t(`settings.${id}`), row.x, mid - 20, { size: 18, color: '#ffffff', outline: null });
    font.draw(ctx, t(`settings.${id}Sub`), row.x, mid + 5, { size: 12, color: TEXT.muted, outline: null, maxWidth: row.w - 330 });
    if (i === SETTINGS_ROWS.length - 1) return;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.fillRect(row.x, row.y + row.h, row.w, 1);
}

/** @type {import('./index.js').View} */
export const SETTINGS_VIEW = (ctx, scene, app, entry, time) => {
    const font = scene.fonts.body;
    drawBackdrop(ctx, scene, app, time);
    drawTopTitle(ctx, scene.fonts, t('settings.title'));
    drawPanel(ctx, SETTINGS, { radius: 22 });
    SETTINGS_ROWS.forEach((id, i) => drawRow(ctx, font, id, i));
    const volume = settingsRow(SETTINGS_ROWS.indexOf('volume'));
    const value = `${Math.round(app.settings.volume * 100)}%`;
    font.draw(ctx, value, volume.x + volume.w - 46 - VOLUME_VALUE_W / 2, volume.y + volume.h / 2 - 9, { size: 18, color: app.settings.sound ? '#ffffff' : TEXT.off, align: 'center', outline: null });
    font.draw(ctx, t('settings.credits'), SETTINGS.x + SETTINGS.w / 2, SETTINGS.y + SETTINGS.h - 36, { size: 11, color: TEXT.faint, align: 'center', outline: null, maxWidth: SETTINGS.w - 60 });
};
