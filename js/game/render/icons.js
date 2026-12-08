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

const ICONS = Object.freeze({
    pause, play, close, back, plus, minus, map, book, help, gear, home,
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
