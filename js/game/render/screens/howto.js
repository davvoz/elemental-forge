import { HOWTO } from '../../app/menuLayout.js';
import { HOWTO_PAGES } from '../../app/screens/howto.js';
import { ENEMIES } from '../../config/enemies.js';
import { BASE } from '../../config/materials.js';
import { INK, PALETTE, TEXT } from '../../config/palette.js';
import { combine, identify } from '../../sim/alchemy.js';
import { towerSpec } from '../../sim/towerSpec.js';
import { enemyName, materialName, t } from '../../text/i18n.js';
import { drawMaterial } from '../MaterialArt.js';
import { drawEnemyIcon, drawTower } from '../SpriteArt.js';
import { drawPanel, wrapLines } from '../ui.js';
import { drawBackdrop, drawTopTitle } from './menuKit.js';
import { drawWorldEmblem } from './worlds.js';

/**
 * How to play: the page's picture on the left (drawn with the game's own
 * art), its heading and its lines on the right, the page count at the
 * bottom. The tabs and the way through are widgets.
 */

const { art } = HOWTO;
const ACX = art.x + art.w / 2;
const ACY = art.y + art.h / 2;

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
    ids.forEach((id, i) => namedMaterial(ctx, font, material(id), art.x + 80 + (i % 3) * 120, art.y + 78 + Math.floor(i / 3) * 130, 60));
    namedMaterial(ctx, font, material('essence'), ACX, art.y + 300, 44);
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
        const x = art.x + 80 + i * 120;
        font.draw(ctx, t(`slot.${SLOT_KEYS[i]}`), x, art.y + 222, { size: 12, color: PALETTE.gold, align: 'center', outline: null });
        namedMaterial(ctx, font, material(id), x, art.y + 278, 54);
    });
}

function drawDefend(ctx, font, time) {
    Object.keys(ENEMIES).forEach((type, i) => {
        const x = art.x + 80 + (i % 3) * 120;
        const y = art.y + 110 + Math.floor(i / 3) * 150;
        drawEnemyIcon(ctx, type, x, y, 26, time);
        font.draw(ctx, enemyName(type), x, y + 44, { size: 13, color: TEXT.body, align: 'center', outline: null, maxWidth: 116 });
    });
}

/** A key on a keyboard, its letter on it. */
function keycap(ctx, font, label, x, y, w = 52) {
    ctx.save();
    ctx.fillStyle = '#bdae96';
    ctx.beginPath();
    ctx.roundRect(x, y, w, 50, 10);
    ctx.fill();
    ctx.fillStyle = '#efe7da';
    ctx.beginPath();
    ctx.roundRect(x, y, w, 45, 10);
    ctx.fill();
    ctx.restore();
    font.draw(ctx, label, x + w / 2, y + 13, { size: 18, color: INK, align: 'center', outline: null, maxWidth: w - 8 });
}

function drawKeys(ctx, font) {
    const rows = [['F', 'C', 'S', 'N'], ['Q', 'E']];
    rows.forEach((row, r) => row.forEach((key, i) => keycap(ctx, font, key, art.x + 76 + i * 64, art.y + 60 + r * 66)));
    keycap(ctx, font, 'Space', art.x + 76, art.y + 192, 180);
    keycap(ctx, font, 'Esc', art.x + 268, art.y + 192, 76);
}

const ART = Object.freeze({ goal: drawGoal, gather: drawGather, forge: drawForgeArt, build: drawBuild, defend: drawDefend, keys: drawKeys });

/** The page's lines: each a point, wrapped. */
function drawText(ctx, fonts, id) {
    const { text } = HOWTO;
    fonts.title.draw(ctx, t(`howto.${id}.title`), text.x, text.y, { size: 32, color: PALETTE.gold, outline: null, maxWidth: text.w });
    let y = text.y + 60;
    for (const point of t(`howto.${id}.text`).split('\n')) {
        ctx.fillStyle = PALETTE.gold;
        ctx.beginPath();
        ctx.arc(text.x + 5, y + 8, 3.5, 0, Math.PI * 2);
        ctx.fill();
        for (const line of wrapLines(ctx, fonts.body, point, 16, text.w - 24)) {
            fonts.body.draw(ctx, line, text.x + 20, y, { size: 16, color: TEXT.body, outline: null });
            y += 24;
        }
        y += 14;
    }
}

/** @type {import('./index.js').View} */
export const HOWTO_VIEW = (ctx, scene, app, entry, time) => {
    const { fonts } = scene;
    const page = app.ui.howtoPage;
    const id = HOWTO_PAGES[page];
    drawBackdrop(ctx, scene, app, time);
    drawTopTitle(ctx, fonts, t('howto.title'));
    drawPanel(ctx, HOWTO, { radius: 22 });
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.beginPath();
    ctx.roundRect(art.x, art.y, art.w, art.h, 16);
    ctx.fill();
    ART[id](ctx, fonts.body, time);
    drawText(ctx, fonts, id);
    const { nav } = HOWTO;
    fonts.body.draw(ctx, `${page + 1} / ${HOWTO_PAGES.length}`, HOWTO.x + HOWTO.w / 2, nav.y + 16, { size: 15, color: TEXT.muted, align: 'center', outline: null });
};
