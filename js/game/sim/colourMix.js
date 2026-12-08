/**
 * Weighted average of #rrggbb colours: a material's colour is its
 * properties' colours, each as strong as the property. Pure.
 * @param {{colour: string, weight: number}[]} parts
 * @returns {string} #rrggbb
 */
export function mixColours(parts) {
    const total = parts.reduce((sum, p) => sum + p.weight, 0);
    if (total <= 0) return '#888888';
    const channels = [0, 0, 0];
    for (const { colour, weight } of parts) {
        const n = Number.parseInt(colour.slice(1), 16);
        channels[0] += ((n >> 16) & 255) * weight;
        channels[1] += ((n >> 8) & 255) * weight;
        channels[2] += (n & 255) * weight;
    }
    return `#${channels.map((c) => Math.round(c / total).toString(16).padStart(2, '0')).join('')}`;
}
