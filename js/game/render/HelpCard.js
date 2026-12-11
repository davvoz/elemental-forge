import { PALETTE, TEXT } from '../config/palette.js';
import { BASE } from '../config/materials.js';
import { combine, identify } from '../sim/alchemy.js';
import { towerSpec } from '../sim/towerSpec.js';
import { t } from '../text/i18n.js';
import { drawIcon } from './icons.js';
import { drawMaterial } from './MaterialArt.js';
import { drawTower } from './SpriteArt.js';
import { wrapLines } from './ui.js';

/**
 * The info panel while nothing is selected: the game in three pictures
 * with a few words each (tap to look; two gems make a third at the Forge;
 * three gems make a tower).
 */

const material = (id) => identify(BASE[id].props);
const TOWER_PARTS = Object.freeze(['wood', 'stone', 'fire']);

/** The pictures' materials and tower, made once, the first time the card is drawn. */
let art = null;
function pictures() {
    if (art) return art;
    const [water, fire] = [material('water'), material('fire')];
    const spec = towerSpec(...TOWER_PARTS.map((id) => BASE[id].props));
    art = {
        forge: [water, fire, combine([water.props, fire.props]).material],
        parts: TOWER_PARTS.map(material),
        tower: { spec, materials: TOWER_PARTS, burning: 0, hp: spec.hp, maxHp: spec.hp },
    };
    return art;
}

const GEM = 22;
const SIGN = 16;
const WORDS = Object.freeze({ size: 13.5, outline: null });
const LINE = 20;

/** A '+' or '=' in the room between two pictures; returns the left edge after it. */
function sign(ctx, font, text, left, cy) {
    font.draw(ctx, text, left + SIGN / 2, cy - 9, { size: 15, align: 'center', outline: null });
    return left + SIGN;
}

/** Gems side by side from the left edge, with a sign before each but the first; returns the left edge after them. */
function gemsFrom(ctx, font, gems, left, cy, signFor) {
    let edge = left;
    gems.forEach((gem, i) => {
        if (i > 0 && signFor) edge = sign(ctx, font, signFor(i), edge, cy);
        drawMaterial(ctx, gem, edge + GEM / 2, cy, GEM);
        edge += GEM + 3;
    });
    return edge;
}

/** Tap to look, on as many lines as it needs; returns the height used. */
function drawLook(ctx, font, x, y, width) {
    drawIcon(ctx, 'target', x + 10, y + 8, 9, PALETTE.gold, 2.5);
    const lines = wrapLines(ctx, font, t('help.look'), WORDS.size, width - 28);
    lines.forEach((line, i) => font.draw(ctx, line, x + 28, y + i * LINE, { ...WORDS, color: TEXT.body }));
    return lines.length * LINE;
}

function drawForgeLine(ctx, font, x, y, width) {
    const gems = pictures().forge;
    const edge = gemsFrom(ctx, font, gems, x, y + 10, (i) => (i === gems.length - 1 ? '=' : '+'));
    font.draw(ctx, t('help.forge'), edge + 8, y + 2, { ...WORDS, color: TEXT.gold, maxWidth: x + width - edge - 8 });
}

function drawTowerLine(ctx, font, x, y, width, time) {
    const { parts, tower } = pictures();
    const edge = sign(ctx, font, '=', gemsFrom(ctx, font, parts, x, y + 10, null), y + 10);
    ctx.save();
    ctx.translate(edge + 14, y + 22);
    ctx.scale(0.5, 0.5);
    drawTower(ctx, 0, 0, tower, BASE, time);
    ctx.restore();
    const left = edge + 32;
    // one line beside the pictures, or two centred on them
    const lines = wrapLines(ctx, font, t('help.towers'), WORDS.size, x + width - left);
    const top = y + 2 - ((lines.length - 1) * LINE) / 2;
    lines.forEach((line, i) => font.draw(ctx, line, left, top + i * LINE, { ...WORDS, color: TEXT.body }));
}

/**
 * @param {{x: number, y: number, w: number}} panel the info panel
 */
export function drawHelpCard(ctx, font, panel, time) {
    const x = panel.x + 16;
    const width = panel.w - 32;
    const forgeY = panel.y + 16 + drawLook(ctx, font, x, panel.y + 16, width) + 14;
    drawForgeLine(ctx, font, x, forgeY, width);
    drawTowerLine(ctx, font, x, forgeY + 44, width, time);
}
