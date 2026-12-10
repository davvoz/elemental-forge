/**
 * The player's view of the valley: how much it is enlarged past the fit
 * (wheel, pinch) and how far it is moved (drag), in world units. At 1 the
 * whole field is seen as laid out; enlarged, the valley still fills its area:
 * the view never moves off the field. Pure arithmetic on plain data.
 *
 * A field point seen at `s` = middle + offset + d * zoom, where `d` is its
 * place at the fit about the field's middle.
 *
 * @typedef {{zoom: number, x: number, y: number}} Camera
 * @typedef {{w: number, h: number, cx: number, cy: number}} Area the valley's area (app/layout.js mapArea)
 */
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 2.5;

/** The whole valley, as laid out. @returns {Camera} */
export const freshCamera = () => ({ zoom: MIN_ZOOM, x: 0, y: 0 });

/** `value` within [low, high]; never -0 (a still view is 0, 0). */
const clamp = (value, low, high) => Math.min(high, Math.max(low, value)) + 0;

/** The camera kept in bounds: zoom between the fit and the most, the area still covered. @param {Camera} camera @param {Area} area @returns {Camera} */
export function clampCamera(camera, area) {
    const zoom = clamp(camera.zoom, MIN_ZOOM, MAX_ZOOM);
    const spareX = ((zoom - 1) * area.w) / 2;
    const spareY = ((zoom - 1) * area.h) / 2;
    return { zoom, x: clamp(camera.x, -spareX, spareX), y: clamp(camera.y, -spareY, spareY) };
}

/**
 * Enlarged (or shrunk) by `factor` about a point seen on screen, which stays
 * over the same place of the field (as far as the bounds allow).
 * @param {Camera} camera @param {Area} area @param {{x: number, y: number}} point world units @param {number} factor
 * @returns {Camera}
 */
export function zoomAbout(camera, area, point, factor) {
    const zoom = clamp(camera.zoom * factor, MIN_ZOOM, MAX_ZOOM);
    const ratio = zoom / camera.zoom;
    const fromX = point.x - area.cx - camera.x;
    const fromY = point.y - area.cy - camera.y;
    return clampCamera({ zoom, x: point.x - area.cx - fromX * ratio, y: point.y - area.cy - fromY * ratio }, area);
}

/** Moved by (dx, dy) world units, as a dragged field follows the finger. @param {Camera} camera @param {Area} area @returns {Camera} */
export function panBy(camera, area, dx, dy) {
    return clampCamera({ ...camera, x: camera.x + dx, y: camera.y + dy }, area);
}
