import { GLASS, PALETTE, TEXT } from '../config/palette.js';
import { SCREENS } from '../app/screens/index.js';
import { layerWidgets, screenShift, visibleLayers } from '../app/widgets.js';
import { drawNotice, drawStoreCell, drawToasts } from './Hud.js';
import { drawMaterial } from './MaterialArt.js';
import { materialName, t } from '../text/i18n.js';
import { drawWorldCard } from './screens/worlds.js';
import { VIEWS } from './screens/index.js';
import { fillScreen } from './screens/menuKit.js';
import { drawRotate } from './screens/rotate.js';
import { drawTutorialPointer } from './Tutorial.js';
import { drawButton, drawIconButton, drawToggle } from './ui.js';
import { WorldView } from './WorldView.js';

/**
 * Draws a frame: the screens that show (the front one, and those it stands
 * over), each by its view (render/screens/) with its widgets over it (the
 * same list presses are read against), then the answers to presses over
 * all. A screen coming in eases in. On a wide screen each screen's drawing
 * moves to the side it keeps to, as its widgets do. A phone held upright
 * sees only a request to turn it. Reads the app, never changes it.
 */
export class Renderer {
    #canvas;
    #ctx;
    #viewport;
    /** @type {import('./screens/index.js').Scene} */
    #scene;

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
        this.#scene = { fonts, effects, world: new WorldView() };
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
        if (app.portrait) {
            drawRotate(ctx, this.#scene.fonts, time);
            return;
        }
        this.#viewport.apply(ctx);
        const layers = visibleLayers(app);
        for (const layer of layers) this.#drawLayer(ctx, app, layer, time);
        const front = layers.at(-1).entry.id;
        if (front === 'play') drawTutorialPointer(ctx, app, time);
        drawToasts(ctx, this.#scene.fonts.body, app, front === 'play');
        this.#ease(app, front);
    }

    /** A screen and its widgets; one that is not in front does not light up under the pointer. */
    #drawLayer(ctx, app, { entry, front }, time) {
        const fade = front && SCREENS[entry.id].over ? app.ui.nav.fade : 0;
        ctx.save();
        if (fade > 0) ctx.globalAlpha = 1 - fade * fade;
        ctx.save();
        ctx.translate(screenShift(app, entry), 0);
        VIEWS[entry.id](ctx, this.#scene, app, entry, time);
        ctx.restore();
        const widgets = front ? app.widgets() : layerWidgets(app, entry);
        for (const widget of widgets) this.#drawWidget(ctx, app, widget, front && app.ui.hoverWidget === widget.id);
        ctx.restore();
    }

    /** A whole screen just come in rises out of the dark. */
    #ease(app, front) {
        const { fade } = app.ui.nav;
        if (fade <= 0 || SCREENS[front].over) return;
        fillScreen(this.#ctx, `rgba(28, 20, 38, ${fade * fade})`);
    }

    #drawWidget(ctx, app, widget, hover) {
        const body = this.#scene.fonts.body;
        switch (widget.kind) {
            case 'button': drawButton(ctx, body, widget.rect, { label: widget.label, style: widget.style, enabled: widget.enabled, hover, icon: widget.icon, detail: widget.detail }); break;
            case 'icon': drawIconButton(ctx, widget.rect, widget.icon, { enabled: widget.enabled, hover }); break;
            case 'toggle': drawToggle(ctx, body, widget.rect, { on: widget.on, hover, enabled: widget.enabled, words: { on: t('settings.on'), off: t('settings.off') } }); break;
            case 'material': drawStoreCell(ctx, body, widget, app, hover); break;
            case 'slot': this.#drawSlot(ctx, app, widget, hover); break;
            case 'notice': drawNotice(ctx, body, widget, hover); break;
            case 'world': drawWorldCard(ctx, body, widget, hover); break;
            default: break;
        }
    }

    #drawSlot(ctx, app, widget, hover) {
        const { rect } = widget;
        const body = this.#scene.fonts.body;
        ctx.save();
        ctx.fillStyle = hover ? GLASS.wellHover : GLASS.well;
        ctx.strokeStyle = widget.selected ? PALETTE.gold : 'rgba(255,255,255,0.32)';
        ctx.lineWidth = widget.selected ? 2.5 : 1.5;
        if (!widget.material) ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 14);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        if (widget.caption) body.draw(ctx, widget.caption, rect.x + rect.w / 2, rect.y - 24, { size: 13, color: widget.selected ? PALETTE.gold : '#ffffff', align: 'center' });
        if (widget.hint) body.draw(ctx, widget.hint, rect.x + rect.w / 2, rect.y + rect.h + 10, { size: 11, color: TEXT.muted, align: 'center', outline: null });
        if (!widget.material) {
            body.draw(ctx, '+', rect.x + rect.w / 2, rect.y + rect.h / 2 - 14, { size: 28, color: 'rgba(255,255,255,0.5)', align: 'center', outline: null });
            return;
        }
        const material = app.state.materials[widget.material];
        drawMaterial(ctx, material, rect.x + rect.w / 2, rect.y + rect.h / 2 - 6, rect.w * 0.5);
        body.draw(ctx, materialName(material), rect.x + rect.w / 2, rect.y + rect.h - 22, { size: 11, align: 'center', maxWidth: rect.w - 8 });
    }
}
