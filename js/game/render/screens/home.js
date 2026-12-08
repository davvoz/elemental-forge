import { pinned } from '../../app/layout.js';
import { HOME } from '../../app/menuLayout.js';
import { WORLDS } from '../../config/worlds.js';
import { BASE_MATERIALS } from '../../config/materials.js';
import { REACTIONS } from '../../config/reactions.js';
import { INK, PALETTE, TEXT } from '../../config/palette.js';
import { baseMaterials } from '../../sim/alchemy.js';
import { t } from '../../text/i18n.js';
import { drawMaterial } from '../MaterialArt.js';
import { wrapLines } from '../ui.js';
import { drawBackdrop, drawStatTiles } from './menuKit.js';

/**
 * The home: the land on the right, drifting; on the left, darker, the
 * game's name over a row of the raw materials, what it is about, the menu
 * (widgets), and what has been won and found so far. On a wide screen the
 * words keep to the left and the land moves into the width added.
 */

/** The land's middle, right of the menu: how far it moves into a wider screen, as a share of the width added. */
const LAND_SHIFT = 330;
const LAND_SPREAD = 0.7;

const RAW = baseMaterials().filter((m) => BASE_MATERIALS.find((b) => b.id === m.id)?.node);

/** The left side darkens, so the words read over the land. */
function drawShade(ctx, width) {
    const shade = ctx.createLinearGradient(0, 0, 820, 0);
    shade.addColorStop(0, 'rgba(16, 12, 24, 0.92)');
    shade.addColorStop(0.5, 'rgba(16, 12, 24, 0.6)');
    shade.addColorStop(1, 'rgba(16, 12, 24, 0)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 820, 720);
    const floor = ctx.createLinearGradient(0, 560, 0, 720);
    floor.addColorStop(0, 'rgba(16, 12, 24, 0)');
    floor.addColorStop(1, 'rgba(16, 12, 24, 0.55)');
    ctx.fillStyle = floor;
    ctx.fillRect(0, 560, width, 160);
}

/** Words with a dark shadow under them and a fine ink edge. */
function lettering(font, ctx, text, y, size, colour) {
    font.draw(ctx, text, HOME.x + 2, y + 5, { size, color: 'rgba(6, 4, 14, 0.45)', outline: null });
    font.draw(ctx, text, HOME.x, y, { size, color: colour, outline: INK, outlineScale: 0.08 });
}

function drawLogo(ctx, fonts) {
    lettering(fonts.title, ctx, 'ELEMENTAL', HOME.logoY, 48, '#ffffff');
    lettering(fonts.title, ctx, 'FORGE', HOME.logoY + 56, 84, PALETTE.gold);
    RAW.forEach((m, i) => drawMaterial(ctx, m, HOME.x + 13 + i * 34, HOME.logoY + 158, 24));
    let y = HOME.logoY + 184;
    for (const line of wrapLines(ctx, fonts.body, t('card.title1'), 14, HOME.tagline)) {
        fonts.body.draw(ctx, line, HOME.x, y, { size: 14, color: TEXT.soft, outline: null });
        y += 20;
    }
}

/** What every game has added up to: the worlds won, the reactions found, the materials made. */
function drawProgress(ctx, fonts, app) {
    const { progress } = app;
    drawStatTiles(ctx, fonts, [
        { value: `${progress.won.length}/${WORLDS.length}`, label: t('home.worlds') },
        { value: `${progress.reactions.length}/${REACTIONS.length}`, label: t('home.reactions') },
        { value: String(progress.materials.length), label: t('home.materials') },
    ], HOME.progress);
}

/** @type {import('./index.js').View} */
export const HOME_VIEW = (ctx, scene, app, entry, time) => {
    drawBackdrop(ctx, scene, app, time, { shift: LAND_SHIFT + pinned(app.width, LAND_SPREAD), scale: 0.94, veil: 0.12 });
    drawShade(ctx, app.width);
    drawLogo(ctx, scene.fonts);
    drawProgress(ctx, scene.fonts, app);
};
