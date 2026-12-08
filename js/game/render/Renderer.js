import { PALETTE } from '../config/palette.js';
import { MAP, WORLD } from '../app/layout.js';
import { drawHud, drawNotice, drawStoreCell, drawToasts } from './Hud.js';
import { drawMaterial } from './MaterialArt.js';
import { materialName } from '../text/i18n.js';
import { drawCard, drawOpenPanel, drawWorldCard } from './Panels.js';
import { drawButton, drawIconButton } from './ui.js';
import { WorldView } from './WorldView.js';

/**
 * Draws a frame: the sky, the valley, the column on the right, the open
 * panel, the widgets (from app.widgets(), the same list presses are read
 * against) and any card over it all. Reads the app, never changes it.
 */
export class Renderer {
    #canvas;
    #ctx;
    #viewport;
    #fonts;
    #effects;
    #world = new WorldView();

    /**
     * @param {HTMLCanvasElement} canvas
     * @param {import('../../render/Viewport.js').Viewport} viewport
     * @param {{title: import('../../render/Font.js').Font, body: import('../../render/Font.js').Font}} fonts
     * @param {import('./Effects.js').Effects} effects
     */
    constructor(canvas, viewport, fonts, effects) {
        this.#canvas = canvas;
        this.#ctx = canvas.getContext('2d');
        this.#viewport = viewport;
        this.#fonts = fonts;
        this.#effects = effects;
    }

    resize() {
        this.#canvas.width = this.#viewport.width;
        this.#canvas.height = this.#viewport.height;
    }

    /** @param {import('../app/App.js').App} app @param {number} time seconds */
    draw(app, time) {
        const ctx = this.#ctx;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = '#1c1426';
        ctx.fillRect(0, 0, this.#canvas.width, this.#canvas.height);
        this.#viewport.apply(ctx);
        this.#drawSky(ctx);
        const body = this.#fonts.body;
        this.#world.draw(ctx, app, this.#effects, body, time);
        this.#drawHeartFlash(ctx);
        drawHud(ctx, body, app, time);
        drawOpenPanel(ctx, body, app);
        drawToasts(ctx, body, app);
        drawCard(ctx, body, this.#fonts.title, app);
        for (const widget of app.widgets()) this.#drawWidget(ctx, app, widget, time);
    }

    #drawSky(ctx) {
        const sky = ctx.createLinearGradient(0, 0, 0, WORLD.height);
        sky.addColorStop(0, PALETTE.skyTop);
        sky.addColorStop(1, PALETTE.skyBottom);
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    }

    #drawHeartFlash(ctx) {
        const flash = this.#effects.heartFlash;
        if (flash <= 0) return;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 70, 90, ${flash * 0.7})`;
        ctx.lineWidth = 24;
        ctx.strokeRect(MAP.x, MAP.y, MAP.w, MAP.h);
        ctx.restore();
    }

    #drawWidget(ctx, app, widget) {
        const hover = app.ui.hoverWidget === widget.id;
        const body = this.#fonts.body;
        switch (widget.kind) {
            case 'button': drawButton(ctx, body, widget.rect, { label: widget.label, style: widget.style, enabled: widget.enabled, hover }); break;
            case 'icon': drawIconButton(ctx, widget.rect, widget.icon, { enabled: widget.enabled, hover }); break;
            case 'material': drawStoreCell(ctx, body, widget, app, hover); break;
            case 'slot': this.#drawSlot(ctx, app, widget, hover); break;
            case 'notice': drawNotice(ctx, body, widget, hover); break;
            case 'world': drawWorldCard(ctx, body, widget, hover); break;
            default: break;
        }
    }

    #drawSlot(ctx, app, widget, hover) {
        const { rect } = widget;
        const body = this.#fonts.body;
        ctx.save();
        ctx.fillStyle = hover ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.08)';
        ctx.strokeStyle = widget.selected ? PALETTE.gold : 'rgba(255,255,255,0.5)';
        ctx.lineWidth = widget.selected ? 4 : 2.5;
        if (!widget.material) ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 14);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        if (widget.caption) body.draw(ctx, widget.caption, rect.x + rect.w / 2, rect.y - 24, { size: 13, color: widget.selected ? PALETTE.gold : '#ffffff', align: 'center' });
        if (widget.hint) body.draw(ctx, widget.hint, rect.x + rect.w / 2, rect.y + rect.h + 10, { size: 11, color: '#bba8cc', align: 'center', outline: null });
        if (!widget.material) {
            body.draw(ctx, '+', rect.x + rect.w / 2, rect.y + rect.h / 2 - 14, { size: 28, color: 'rgba(255,255,255,0.5)', align: 'center', outline: null });
            return;
        }
        const material = app.state.materials[widget.material];
        drawMaterial(ctx, material, rect.x + rect.w / 2, rect.y + rect.h / 2 - 6, rect.w * 0.5);
        body.draw(ctx, materialName(material), rect.x + rect.w / 2, rect.y + rect.h - 22, { size: 11, align: 'center', maxWidth: rect.w - 8 });
    }
}
