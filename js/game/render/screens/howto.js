import { ART_BOX, HOWTO } from '../../app/menuLayout.js';
import { HOWTO_PAGES } from '../../app/screens/howto.js';
import { ENEMIES } from '../../config/enemies.js';
import { BASE } from '../../config/materials.js';
import { PALETTE, TEXT } from '../../config/palette.js';
import { combine, identify } from '../../sim/alchemy.js';
import { towerSpec } from '../../sim/towerSpec.js';
import { enemyName, materialName, t } from '../../text/i18n.js';
import { drawMaterial } from '../MaterialArt.js';
import { drawEnemyIcon, drawTower } from '../SpriteArt.js';
import { drawPanel, wrapLines } from '../ui.js';
import { drawBackdrop } from './menuKit.js';
import { drawWorldEmblem } from './worlds.js';

/**
 * How to play, over the whole screen: the page's picture on the left (drawn
 * with the game's own art, in an ART_BOX scaled to fill its place), its
 * heading and its lines on the right. The tabs and the way through are
 * widgets.
 */

/** The pictures draw in the box's own units: (0, 0) its top left corner. */
const art = Object.freeze({ x: 0, y: 0 });
const ACX = ART_BOX.w / 2;
const ACY = ART_BOX.h / 2;

const material = (id) => identify(BASE[id].props);

/** A material with its name under it. */
function namedMaterial(ctx, font, m, x, y, size) {
    drawMaterial(ctx, m, x, y, size);
    font.draw(ctx, materialName(m), x, y + size / 2 + 10, { size: 13, color: TEXT.body, align: 'center', outline: null, maxWidth: size + 50 });
}

function drawGoal(ctx) {
    ctx.save();
    ctx.translate(ACX, ACY);
    ctx.scale(1.7, 1.7);
    drawWorldEmblem(ctx, 'valley', 0, 0);
    ctx.restore();
}

function drawGather(ctx, font) {
    const ids = ['wood', 'stone', 'iron', 'water', 'fire', 'crystal'];
    ids.forEach((id, i) => namedMaterial(ctx, font, material(id), art.x + 80 + (i % 3) * 120, art.y + 62 + Math.floor(i / 3) * 122, 60));
    namedMaterial(ctx, font, material('essence'), ACX, art.y + 296, 44);
}

function sign(ctx, font, text, x, y) {
    font.draw(ctx, text, x, y - 16, { size: 32, color: '#ffffff', align: 'center', outline: null });
}

function drawForgeArt(ctx, font) {
    const water = material('water');
    const fire = material('fire');
    const steam = combine([water.props, fire.props]).material;
    const y = ACY - 10;
    namedMaterial(ctx, font, water, art.x + 60, y, 70);
    sign(ctx, font, '+', art.x + 135, y);
    namedMaterial(ctx, font, fire, art.x + 210, y, 70);
    sign(ctx, font, '=', art.x + 280, y);
    namedMaterial(ctx, font, steam, art.x + 350, y, 80);
}

const TOWER_PARTS = Object.freeze(['wood', 'stone', 'fire']);
const SLOT_KEYS = Object.freeze(['structure', 'mechanism', 'core']);

function drawBuild(ctx, font, time) {
    const parts = TOWER_PARTS.map((id) => BASE[id]);
    const spec = towerSpec(...parts.map((m) => m.props));
    const tower = { spec, materials: TOWER_PARTS, burning: 0, hp: spec.hp, maxHp: spec.hp };
    ctx.save();
    ctx.translate(ACX, art.y + 150);
    ctx.scale(1.6, 1.6);
    drawTower(ctx, 0, 0, tower, BASE, time);
    ctx.restore();
    TOWER_PARTS.forEach((id, i) => {
        // spread wide, the words in sentence case: the three side by side even where text is biggest (a phone)
        const x = art.x + 60 + i * 140;
        const word = t(`slot.${SLOT_KEYS[i]}`).toLocaleLowerCase();
        font.draw(ctx, word.charAt(0).toLocaleUpperCase() + word.slice(1), x, art.y + 222, { size: 13.5, color: PALETTE.gold, align: 'center', outline: null, maxWidth: 136 });
        namedMaterial(ctx, font, material(id), x, art.y + 278, 54);
    });
}

function drawDefend(ctx, font, time) {
    Object.keys(ENEMIES).forEach((type, i) => {
        const x = art.x + 80 + (i % 3) * 120;
        const y = art.y + 84 + Math.floor(i / 3) * 180;
        drawEnemyIcon(ctx, type, x, y, 26, time);
        wrapLines(ctx, font, enemyName(type), 13, 112).slice(0, 2).forEach((line, row) => {
            font.draw(ctx, line, x, y + 44 + row * font.line(13, 3.5), { size: 13, color: TEXT.body, align: 'center', outline: null, maxWidth: 116 });
        });
    });
}

const ART = Object.freeze({ goal: drawGoal, gather: drawGather, forge: drawForgeArt, build: drawBuild, defend: drawDefend });

/** The page's picture, its box scaled to fill the place on the left. */
function drawArt(ctx, font, id, time) {
    const { art: place } = HOWTO;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.beginPath();
    ctx.roundRect(place.x, place.y, place.w, place.h, 18);
    ctx.fill();
    const scale = Math.min(place.w / ART_BOX.w, place.h / ART_BOX.h);
    ctx.save();
    ctx.translate(place.x + (place.w - ART_BOX.w * scale) / 2, place.y + (place.h - ART_BOX.h * scale) / 2);
    ctx.scale(scale, scale);
    ART[id](ctx, font, time);
    ctx.restore();
}

/** The page's lines: each a point, wrapped. */
function drawText(ctx, fonts, id) {
    const { text } = HOWTO;
    fonts.title.draw(ctx, t(`howto.${id}.title`), text.x, text.y, { size: 38, color: PALETTE.gold, outline: null, maxWidth: text.w });
    let y = text.y + 72;
    for (const point of t(`howto.${id}.text`).split('\n')) {
        ctx.fillStyle = PALETTE.gold;
        ctx.beginPath();
        ctx.arc(text.x + 6, y + 11, 4.5, 0, Math.PI * 2);
        ctx.fill();
        for (const line of wrapLines(ctx, fonts.body, point, 21, text.w - 28)) {
            fonts.body.draw(ctx, line, text.x + 24, y, { size: 21, color: TEXT.body, outline: null });
            y += 31;
        }
        y += 20;
    }
}

/** @type {import('./index.js').View} */
export const HOWTO_VIEW = (ctx, scene, app, entry, time) => {
    const { fonts } = scene;
    const id = HOWTO_PAGES[app.ui.howtoPage];
    drawBackdrop(ctx, scene, app, time);
    drawPanel(ctx, HOWTO, { radius: 20 });
    fonts.body.draw(ctx, t('howto.title'), HOWTO.x + 26, HOWTO.y + 20, { size: 26, color: PALETTE.gold });
    drawArt(ctx, fonts.body, id, time);
    drawText(ctx, fonts, id);
};
