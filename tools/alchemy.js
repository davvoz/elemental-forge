/**
 * The forge's matrix, for tuning: every pair (and, with --triples, every
 * triple) of base materials, what it makes, which reactions fired, and
 * which mechanism the result would be. Ends with how varied that is.
 *
 *     node tools/alchemy.js [--triples] [--deep] [--lang it]
 *
 * --deep also mixes every result once more with every base material;
 * --lang names the materials in another language.
 */
import { BASE_MATERIALS } from '../js/game/config/materials.js';
import { combine, identify } from '../js/game/sim/alchemy.js';
import { mechanismOf } from '../js/game/sim/towerSpec.js';
import { materialName, setLanguage } from '../js/game/text/i18n.js';

const args = process.argv.slice(2);
if (args.includes('--lang')) setLanguage(args[args.indexOf('--lang') + 1]);
const bases = BASE_MATERIALS.map((m) => identify(m.props));

function multisets(items, size, start = 0) {
    if (size === 0) return [[]];
    const out = [];
    for (let i = start; i < items.length; i++) {
        for (const rest of multisets(items, size - 1, i)) out.push([items[i], ...rest]);
    }
    return out;
}

const showProps = (props) => Object.entries(props).map(([id, v]) => `${id} ${v}`).join(', ');

function report(groups) {
    const materials = new Map();
    const kinds = new Map();
    const reactions = new Map();
    for (const group of groups) {
        const { material, fired } = combine(group.map((m) => m.props));
        const kind = mechanismOf(material.props).kind;
        materials.set(material.id, material);
        kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
        for (const f of fired) reactions.set(f.id, (reactions.get(f.id) ?? 0) + 1);
        const names = group.map(materialName).join(' + ');
        const how = fired.map((f) => f.id).join(' ') || '-';
        console.log(`${names.padEnd(30)} -> ${materialName(material).padEnd(22)} [${showProps(material.props)}]  {${how}}  ${kind}`);
    }
    return { materials, kinds, reactions };
}

const groups = multisets(bases, 2);
if (args.includes('--triples')) groups.push(...multisets(bases, 3));
const first = report(groups);
let summary = first;
if (args.includes('--deep')) {
    const made = [...first.materials.values()];
    const second = report(made.flatMap((m) => bases.map((b) => [m, b])));
    summary = { materials: new Map([...first.materials, ...second.materials]), kinds: second.kinds, reactions: second.reactions };
}
console.log('\nmixtures:', groups.length, ' distinct materials:', summary.materials.size);
console.log('mechanisms:', Object.fromEntries(summary.kinds));
console.log('reactions:', Object.fromEntries(summary.reactions));
