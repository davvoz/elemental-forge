import { t } from '../../text/i18n.js';
import { iconButton } from '../controls.js';
import { TOP_BAR } from '../menuLayout.js';

/** The way back, top left of every menu screen. @returns {import('../controls.js').Widget} */
export const backButton = () => iconButton('back', TOP_BAR.back, { label: t('button.back'), icon: 'back', action: { type: 'back' } });
