import { t } from '../../text/i18n.js';
import { ANCHOR } from '../layout.js';
import { icon, iconButton } from '../controls.js';
import { TOP_BAR } from '../menuLayout.js';

/** The way back, top left of every menu screen (on a wide screen too). @returns {import('../controls.js').Widget} */
export const backButton = () => ({ ...iconButton('back', TOP_BAR.back, { label: t('button.back'), icon: 'back', action: { type: 'back' } }), anchor: ANCHOR.left });

/** A panel's or a sheet's close button, in the top right corner of `area`, doing `action`. @returns {import('../controls.js').Widget} */
export const closeButton = (area, action) => icon('close', { x: area.x + area.w - 58, y: area.y + 12, w: 44, h: 44 }, 'close', action);
