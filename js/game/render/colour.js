/**
 * Colour arithmetic for the drawings, pure. Colours are CSS strings:
 * #rgb, #rrggbb, rgb() or rgba(); anything else is left alone.
 */
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const RGB = /^rgba?\(([^)]*)\)$/i;

/** @returns {[number, number, number, number]|null} red, green, blue (0..255), alpha (0..1) */
export function parseColour(colour) {
    const hex = HEX.exec(colour);
    if (hex) {
        const digits = hex[1].length === 3 ? [...hex[1]].map((d) => d + d).join('') : hex[1];
        const n = Number.parseInt(digits, 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
    }
    const rgb = RGB.exec(colour.trim());
    if (!rgb) return null;
    const parts = rgb[1].split(',').map(Number);
    if (parts.length < 3 || parts.length > 4 || parts.some(Number.isNaN)) return null;
    return [parts[0], parts[1], parts[2], parts[3] ?? 1];
}

/** `colour` moved `amount` (0..1) of the way to `target`, its alpha kept. */
export function mixColour(colour, target, amount) {
    const from = parseColour(colour);
    const to = parseColour(target);
    if (!from || !to) return colour;
    const channel = (i) => Math.round(from[i] + (to[i] - from[i]) * amount);
    if (from[3] === 1) return `rgb(${channel(0)}, ${channel(1)}, ${channel(2)})`;
    return `rgba(${channel(0)}, ${channel(1)}, ${channel(2)}, ${from[3]})`;
}
