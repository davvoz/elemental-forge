/**
 * The interface's little pictures, drawn in one colour about a centre, `s`
 * their half size: on icon buttons, and before a button's words.
 */

/** A round arrow about (0, 0), turning clockwise; mirrored for the other way. */
function turnArrow(ctx, s) {
    const end = Math.PI * 0.35;
    ctx.arc(0, 0, s, -Math.PI * 0.95, end);
    ctx.stroke();
    const tip = { x: Math.cos(end) * s, y: Math.sin(end) * s };
    const along = { x: -Math.sin(end), y: Math.cos(end) };
    const out = { x: Math.cos(end), y: Math.sin(end) };
    const k = s * 0.6;
    ctx.beginPath();
    ctx.moveTo(tip.x + along.x * k * 0.6, tip.y + along.y * k * 0.6);
    ctx.lineTo(tip.x - along.x * k * 0.5 + out.x * k, tip.y - along.y * k * 0.5 + out.y * k);
    ctx.lineTo(tip.x - along.x * k * 0.5 - out.x * k, tip.y - along.y * k * 0.5 - out.y * k);
    ctx.closePath();
    ctx.fill();
}

function pause(ctx, cx, cy, s) {
    ctx.roundRect(cx - s, cy - s, s * 0.7, s * 2, 2);
    ctx.roundRect(cx + s * 0.3, cy - s, s * 0.7, s * 2, 2);
    ctx.fill();
}

function play(ctx, cx, cy, s) {
    ctx.moveTo(cx - s * 0.7, cy - s);
    ctx.lineTo(cx + s, cy);
    ctx.lineTo(cx - s * 0.7, cy + s);
    ctx.closePath();
    ctx.fill();
}

function turn(name) {
    return (ctx, cx, cy, s) => {
        ctx.translate(cx, cy);
        ctx.scale(name === 'turnLeft' ? -1 : 1, 1);
        ctx.lineWidth = 2.5;
        turnArrow(ctx, s * 1.1);
    };
}

function close(ctx, cx, cy, s) {
    ctx.moveTo(cx - s, cy - s);
    ctx.lineTo(cx + s, cy + s);
    ctx.moveTo(cx + s, cy - s);
    ctx.lineTo(cx - s, cy + s);
    ctx.stroke();
}

function chevron(d) {
    return (ctx, cx, cy, s) => {
        ctx.moveTo(cx - d * s * 0.5, cy - s);
        ctx.lineTo(cx + d * s * 0.6, cy);
        ctx.lineTo(cx - d * s * 0.5, cy + s);
        ctx.stroke();
    };
}

/** An arrow pointing left, with its shaft: the way back. */
function back(ctx, cx, cy, s) {
    ctx.moveTo(cx + s, cy);
    ctx.lineTo(cx - s, cy);
    ctx.moveTo(cx - s * 0.2, cy - s * 0.8);
    ctx.lineTo(cx - s, cy);
    ctx.lineTo(cx - s * 0.2, cy + s * 0.8);
    ctx.stroke();
}

function plus(ctx, cx, cy, s) {
    ctx.moveTo(cx - s, cy);
    ctx.lineTo(cx + s, cy);
    ctx.moveTo(cx, cy - s);
    ctx.lineTo(cx, cy + s);
    ctx.stroke();
}

function minus(ctx, cx, cy, s) {
    ctx.moveTo(cx - s, cy);
    ctx.lineTo(cx + s, cy);
    ctx.stroke();
}

/** A folded map: three panels. */
function map(ctx, cx, cy, s) {
    const w = (s * 2) / 3;
    ctx.lineJoin = 'round';
    ctx.moveTo(cx - s, cy - s * 0.7);
    ctx.lineTo(cx - s + w, cy - s);
    ctx.lineTo(cx - s + 2 * w, cy - s * 0.7);
    ctx.lineTo(cx + s, cy - s);
    ctx.lineTo(cx + s, cy + s * 0.7);
    ctx.lineTo(cx - s + 2 * w, cy + s);
    ctx.lineTo(cx - s + w, cy + s * 0.7);
    ctx.lineTo(cx - s, cy + s);
    ctx.closePath();
    ctx.moveTo(cx - s + w, cy - s);
    ctx.lineTo(cx - s + w, cy + s * 0.7);
    ctx.moveTo(cx - s + 2 * w, cy - s * 0.7);
    ctx.lineTo(cx - s + 2 * w, cy + s);
    ctx.stroke();
}

/** An open book. */
function book(ctx, cx, cy, s) {
    ctx.lineJoin = 'round';
    ctx.moveTo(cx, cy - s * 0.6);
    ctx.quadraticCurveTo(cx - s * 0.5, cy - s, cx - s, cy - s * 0.75);
    ctx.lineTo(cx - s, cy + s * 0.85);
    ctx.quadraticCurveTo(cx - s * 0.5, cy + s * 0.6, cx, cy + s);
    ctx.quadraticCurveTo(cx + s * 0.5, cy + s * 0.6, cx + s, cy + s * 0.85);
    ctx.lineTo(cx + s, cy - s * 0.75);
    ctx.quadraticCurveTo(cx + s * 0.5, cy - s, cx, cy - s * 0.6);
    ctx.lineTo(cx, cy + s);
    ctx.stroke();
}

/** A question mark in a ring. */
function help(ctx, cx, cy, s) {
    ctx.arc(cx, cy, s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy - s * 0.25, s * 0.38, Math.PI * 1.1, Math.PI * 2.25);
    ctx.lineTo(cx, cy + s * 0.25);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy + s * 0.58, s * 0.1, 0, Math.PI * 2);
    ctx.fill();
}

/** A cog: a ring with eight teeth. */
function gear(ctx, cx, cy, s) {
    const teeth = 8;
    for (let i = 0; i < teeth; i++) {
        const a = (i / teeth) * Math.PI * 2;
        ctx.moveTo(cx + Math.cos(a) * s * 0.62, cy + Math.sin(a) * s * 0.62);
        ctx.lineTo(cx + Math.cos(a) * s, cy + Math.sin(a) * s);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.2, 0, Math.PI * 2);
    ctx.fill();
}

/** A house. */
function home(ctx, cx, cy, s) {
    ctx.lineJoin = 'round';
    ctx.moveTo(cx - s, cy - s * 0.05);
    ctx.lineTo(cx, cy - s);
    ctx.lineTo(cx + s, cy - s * 0.05);
    ctx.moveTo(cx - s * 0.7, cy - s * 0.3);
    ctx.lineTo(cx - s * 0.7, cy + s);
    ctx.lineTo(cx + s * 0.7, cy + s);
    ctx.lineTo(cx + s * 0.7, cy - s * 0.3);
    ctx.stroke();
}

/** A sword, point up and leaning: damage. A filled blade, a guard, a grip. */
function sword(ctx, cx, cy, s) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.moveTo(0, -s * 1.15);
    ctx.lineTo(s * 0.3, -s * 0.8);
    ctx.lineTo(s * 0.3, s * 0.3);
    ctx.lineTo(-s * 0.3, s * 0.3);
    ctx.lineTo(-s * 0.3, -s * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-s * 0.7, s * 0.4);
    ctx.lineTo(s * 0.7, s * 0.4);
    ctx.moveTo(0, s * 0.4);
    ctx.lineTo(0, s * 1.05);
    ctx.stroke();
    ctx.restore();
}

/** A clock face: how often. */
function clock(ctx, cx, cy, s) {
    ctx.arc(cx, cy, s, 0, Math.PI * 2);
    ctx.moveTo(cx, cy - s * 0.6);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + s * 0.45, cy + s * 0.25);
    ctx.stroke();
}

/** A ring with a dot: how far. */
function target(ctx, cx, cy, s) {
    ctx.arc(cx, cy, s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.3, 0, Math.PI * 2);
    ctx.fill();
}

/** Rays out of a centre: a blast that hits round where it lands. */
function burst(ctx, cx, cy, s) {
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const inner = i % 2 ? 0.3 : 0.45;
        ctx.moveTo(cx + Math.cos(a) * s * inner, cy + Math.sin(a) * s * inner);
        ctx.lineTo(cx + Math.cos(a) * s, cy + Math.sin(a) * s);
    }
    ctx.stroke();
}

/** Two links: a hit that jumps on. */
function link(ctx, cx, cy, s) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-Math.PI / 4);
    ctx.roundRect(-s, -s * 0.38, s * 1.15, s * 0.76, s * 0.38);
    ctx.roundRect(-s * 0.15, -s * 0.38, s * 1.15, s * 0.76, s * 0.38);
    ctx.stroke();
    ctx.restore();
}

/** A filled heart: health. */
function heart(ctx, cx, cy, s) {
    ctx.moveTo(cx, cy + s * 0.9);
    ctx.bezierCurveTo(cx - s * 1.4, cy - s * 0.1, cx - s * 0.7, cy - s * 1.2, cx, cy - s * 0.4);
    ctx.bezierCurveTo(cx + s * 0.7, cy - s * 1.2, cx + s * 1.4, cy - s * 0.1, cx, cy + s * 0.9);
    ctx.fill();
}

/** A filled flame, a tongue licking up its left side: fire (not a drop of water). */
function flame(ctx, cx, cy, s) {
    const at = (x, y) => [cx + x * s, cy + y * s];
    ctx.moveTo(...at(0.15, -1));
    ctx.bezierCurveTo(...at(0.35, -0.45), ...at(0.85, -0.2), ...at(0.8, 0.35));
    ctx.bezierCurveTo(...at(0.75, 0.8), ...at(0.4, 1), ...at(0, 1));
    ctx.bezierCurveTo(...at(-0.45, 1), ...at(-0.8, 0.7), ...at(-0.75, 0.25));
    ctx.bezierCurveTo(...at(-0.72, -0.05), ...at(-0.6, -0.3), ...at(-0.5, -0.55));
    ctx.bezierCurveTo(...at(-0.35, -0.3), ...at(-0.2, -0.15), ...at(-0.1, -0.15));
    ctx.bezierCurveTo(...at(-0.15, -0.5), ...at(0, -0.8), ...at(0.15, -1));
    ctx.fill();
}

/** Points round the centre, `s` times each (x, y) pair, filled: the shapes drawn from an outline. */
function filled(ctx, cx, cy, s, points) {
    points.forEach(([x, y], i) => (i ? ctx.lineTo(cx + x * s, cy + y * s) : ctx.moveTo(cx + x * s, cy + y * s)));
    ctx.closePath();
    ctx.fill();
}

/** A lump of rock: physical damage. */
function rock(ctx, cx, cy, s) {
    filled(ctx, cx, cy, s, [[-1, 0.35], [-0.6, -0.55], [0.1, -0.9], [0.85, -0.45], [1, 0.4], [0.4, 0.85], [-0.6, 0.8]]);
}

/** Six spokes, a snowflake: frost. */
function snow(ctx, cx, cy, s) {
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 2;
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * s, cy + Math.sin(a) * s);
    }
    ctx.stroke();
}

/** A lightning bolt: shock. */
function bolt(ctx, cx, cy, s) {
    filled(ctx, cx, cy, s, [[0.3, -1], [-0.6, 0.15], [-0.05, 0.15], [-0.3, 1], [0.6, -0.15], [0.05, -0.15]]);
}

/** A skull, the eyes left empty: poison. */
function skull(ctx, cx, cy, s) {
    ctx.arc(cx, cy - s * 0.2, s * 0.8, 0, Math.PI * 2);
    ctx.rect(cx - s * 0.45, cy + s * 0.3, s * 0.9, s * 0.65);
    ctx.moveTo(cx - s * 0.1, cy - s * 0.15);
    ctx.arc(cx - s * 0.32, cy - s * 0.15, s * 0.22, 0, Math.PI * 2, true);
    ctx.moveTo(cx + s * 0.54, cy - s * 0.15);
    ctx.arc(cx + s * 0.32, cy - s * 0.15, s * 0.22, 0, Math.PI * 2, true);
    ctx.fill();
}

/** A four-pointed sparkle: arcana. */
function star(ctx, cx, cy, s) {
    const points = [];
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 ? 0.32 : 1;
        points.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    filled(ctx, cx, cy, s, points);
}

/** A shield: armour. */
function shield(ctx, cx, cy, s) {
    ctx.moveTo(cx, cy - s);
    ctx.lineTo(cx + s * 0.85, cy - s * 0.65);
    ctx.quadraticCurveTo(cx + s * 0.85, cy + s * 0.55, cx, cy + s);
    ctx.quadraticCurveTo(cx - s * 0.85, cy + s * 0.55, cx - s * 0.85, cy - s * 0.65);
    ctx.closePath();
    ctx.fill();
}

/** A hammer, leaning: blows against buildings. */
function hammer(ctx, cx, cy, s) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-s * 0.8, -s, s * 1.6, s * 0.6);
    ctx.moveTo(0, -s * 0.4);
    ctx.lineTo(0, s);
    ctx.stroke();
    ctx.restore();
}

/** A wing: it flies. */
function wing(ctx, cx, cy, s) {
    filled(ctx, cx, cy, s, [[-1, 0.85], [-0.95, -0.2], [-0.5, -0.75], [1, -0.95], [0.45, -0.4], [0.8, -0.3], [0.2, 0.15], [0.45, 0.25], [-0.2, 0.7]]);
}

/** An arrow up: more. */
function up(ctx, cx, cy, s) {
    ctx.moveTo(cx, cy + s * 0.9);
    ctx.lineTo(cx, cy - s * 0.8);
    ctx.moveTo(cx - s * 0.65, cy - s * 0.15);
    ctx.lineTo(cx, cy - s * 0.85);
    ctx.lineTo(cx + s * 0.65, cy - s * 0.15);
    ctx.stroke();
}

const ICONS = Object.freeze({
    pause, play, close, back, plus, minus, map, book, help, gear, home,
    sword, clock, target, burst, link, heart, flame,
    rock, snow, bolt, skull, star, shield, hammer, wing, up,
    turnLeft: turn('turnLeft'), turnRight: turn('turnRight'),
    left: chevron(-1), right: chevron(1),
});

/** Draws an icon by its name (a name it does not know: an arrow right). */
export function drawIcon(ctx, name, cx, cy, s, colour, width = 3) {
    ctx.save();
    ctx.fillStyle = colour;
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    (ICONS[name] ?? ICONS.right)(ctx, cx, cy, s);
    ctx.restore();
}
