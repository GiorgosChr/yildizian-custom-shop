// Outlines of the headstocks with their tuner posts, and of the ends of headless necks, in the frame of layout.js. No three.js here: the Node test loads this file.
import { HEADS } from './shapes.js';
import { isBass } from './data.js';

// Open polyline through [x, y, r]: every corner becomes a circular arc of radius r (mm), reduced where the edges are too short
export function fillet(p, step = 6) {
  const n = p.length, cut = p.map(() => 0), half = p.map(() => 0), len = (i, j) => Math.hypot(p[j][0] - p[i][0], p[j][1] - p[i][1]);
  for (let i = 1; i < n - 1; i++) {
    const a = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]), b = Math.atan2(p[i + 1][1] - p[i][1], p[i + 1][0] - p[i][0]);
    half[i] = Math.atan2(Math.sin(b - a), Math.cos(b - a)) / 2; cut[i] = p[i][2] * Math.tan(Math.abs(half[i]));
  }
  const k = p.map((_, i) => i && i < n - 1 ? Math.min(1, len(i - 1, i) / (cut[i - 1] + cut[i] || 1), len(i, i + 1) / (cut[i] + cut[i + 1] || 1)) : 1), out = [p[0].slice(0, 2)];
  for (let i = 1; i < n - 1; i++) {
    const t = cut[i] * k[i], [x, y] = p[i], u = len(i - 1, i), v = len(i, i + 1), a = [x + (p[i - 1][0] - x) * t / u, y + (p[i - 1][1] - y) * t / u];
    if (t < 1e-3) { out.push([x, y]); continue; }
    const dir = [(x - a[0]) / t, (y - a[1]) / t], h = half[i], R = t / Math.tan(Math.abs(h)), s = Math.sign(h), m = Math.max(2, Math.ceil(Math.abs(h) * 360 / Math.PI / step));
    for (let j = 0; j <= m; j++) { const f = 2 * Math.abs(h) * j / m, c = R * Math.sin(f), d = s * R * (1 - Math.cos(f)); out.push([a[0] + dir[0] * c - dir[1] * d, a[1] + dir[1] * c + dir[0] * d]); }
  }
  out.push(p[n - 1].slice(0, 2)); return out.filter((q, i) => !i || Math.hypot(q[0] - out[i - 1][0], q[1] - out[i - 1][1]) > 1e-6);
}
// Same line with a point at least every `max` mm
const dense = (p, max = 1.5) => p.flatMap((a, i) => { const b = p[i + 1]; if (!b) return [a]; const m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / max)); return Array.from({ length: m }, (_, j) => [a[0] + (b[0] - a[0]) * j / m, a[1] + (b[1] - a[1]) * j / m]); });

// Closed quadratic B-spline through flat control points x, Y; a point about every `step` mm
export function spline(a, step = .8) {
  const P = Array.from({ length: a.length / 2 }, (_, i) => [a[2 * i], a[2 * i + 1]]), out = [];
  P.forEach((q, i) => {
    const p = P.at(i - 1), r = P[(i + 1) % P.length], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], k = [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2], c = Math.max(2, Math.ceil(Math.hypot(k[0] - m[0], k[1] - m[1]) / step));
    for (let j = 0; j < c; j++) { const t = j / c, v = 1 - t; out.push([v * v * m[0] + 2 * v * t * q[0] + t * t * k[0], v * v * m[1] + 2 * v * t * q[1] + t * t * k[1]]); }
  });
  return out;
}

// outline: closed, counter-clockwise, its straight end lies under the nut. posts: one per string from the bass side, side: which edge the button points to, axis: turn of the button's axis from X
// Fender heads lie parallel to the fretboard, one step lower. An angled one leans back by `tilt` about a horizontal axis through (nut.Y, faceZ); see headMatrix() in parts.js
const deg = Math.PI / 180, KIND = {
  'strat-style': { key: 'strat', thickness: 14.3, faceZ: 0, tilt: 0 }, 'tele-style': { key: 'tele', thickness: 14.3, faceZ: 0, tilt: 0 }, 'rg-style': { key: 'rg', thickness: 13.5, faceZ: 4, tilt: 13 * deg },
  'yildizian-curved': { key: 'y1', thickness: 14.3, faceZ: 2, tilt: 0 }, 'yildizian-angular': { key: 'y2', thickness: 14, faceZ: 4, tilt: 4.5 * deg }, 'yildizian-pointed': { key: 'y3', thickness: 14, faceZ: 4, tilt: 11.2 * deg }, 'kyber-style': { key: 'kyber', thickness: 14, faceZ: 4, tilt: 10 * deg },
  'yildizian-bass': { key: 'y4', thickness: 14.3, faceZ: 2, tilt: 0, close: .92 },
};
export function headLayout(s, n, nut) {
  const { key, ...kind } = KIND[s.head], H = HEADS[key], f = s.reverse === 'reversed' ? -1 : 1, up = nut.Y - 647.7, at = ([x, Y]) => [f * x, Y + up];
  // For another number of strings the side of the tuners grows by one tuner each, and both ends of that side follow the width of the nut. close: with more strings the tuners stand closer together by this factor
  const Q = Array.from({ length: H.posts.length / 2 }, (_, i) => [H.posts[2 * i], H.posts[2 * i + 1]]), a = Q[0], z = Q.at(-1), wide = nut.half - (H.half || 21.4), k = n - Q.length, step = (z[1] - a[1]) / (Q.length - 1), pitch = step * (k > 0 && kind.close || 1), taller = k * step - (n - 1) * (step - pitch);
  const grow = ([x, Y]) => { const t = Math.min(1, Math.max(0, (Y - a[1]) / (z[1] - a[1]))), c = a[0] + 14 + (z[0] - a[0]) * t, side = Math.min(1, Math.max(0, (c + 8 - x) / 16)); return [x + wide * (1 - side * (2 - 2 * t)), Y + taller * t]; };
  const outline = spline(H.outline, 1).map(grow).map(at), p = (k ? Array.from({ length: n }, (_, i) => [a[0] - wide + (z[0] - a[0] + 2 * wide) * i / (n - 1), a[1] + i * pitch]) : Q.map(grow)).map(at), axis = Math.atan2(p.at(-1)[1] - p[0][1], p.at(-1)[0] - p[0][0]) - Math.PI / 2;
  if (f < 0) { outline.reverse(); p.reverse(); }                            // reversed: the treble string has the post nearest the nut
  return { key, reversed: f < 0, ...kind, outline, posts: p.map(([x, Y]) => ({ x, Y, side: -f, axis })), length: Math.max(...outline.map(q => q[1])) - nut.Y };
}

// ---- headless necks ----
// Smooth curve through the points (Catmull-Rom), its ends included
export const curve = p => p.slice(1).flatMap((b, i) => { const a = p[i], o = p[i - 1] || a, c = p[i + 2] || b; return [0, .25, .5, .75].map(t => [0, 1].map(k => { const m0 = (b[k] - o[k]) / 2, m1 = (c[k] - a[k]) / 2; return a[k] + t * m0 + t * t * (3 * (b[k] - a[k]) - 2 * m0 - m1) + t ** 3 * (2 * (a[k] - b[k]) + m0 + m1); })); }).concat([p.at(-1)]);

// Mini Kyber style, traced from the real one: mm outside the neck edge and mm behind the string lock, from the bass edge round the horn; the last run gives the way across from the tip to the corner as 0..1
const KYBER = {
  bass: [[0, -5], [.1, 2], [.5, 8.7], [1.6, 13], [4, 17.7], [7.4, 22.5], [10.9, 25.5], [13.1, 27.4]], horn: [[13.1, 27.4], [12.2, 29.8], [10, 35.5], [8.6, 40.7], [8.1, 45], [8.7, 50.2], [10, 55.4], [10.7, 60.6]],
  top: [[0, 60.6], [.11, 53.6], [.182, 48.6], [.265, 43.4], [.35, 38.8], [.463, 33.9], [.578, 30.3], [.689, 27.7], [.804, 25.8], [.917, 24.4], [1, 23.5]], treble: [[7.6, 23.5], [6.3, 19], [4, 15.4], [1.7, 11.2], [.3, 6.2], [0, 1], [0, -5]],
};
function kyber(w) {
  const x0 = -w - 10.7, x1 = w + 7.6, runs = [KYBER.bass.map(([x, y]) => [-w - x, y]), KYBER.horn.map(([x, y]) => [-w - x, y]), KYBER.top.map(([t, y]) => [x0 + (x1 - x0) * t, y]), KYBER.treble.map(([x, y]) => [w + x, y])].map(curve);
  const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 2.4, line = [];                 // corners get a small radius, with room for it
  runs.forEach((r, i) => { const a = i && r[0], b = i < 3 && r.at(-1); line.push(...r.filter(p => !(a && near(p, a)) && !(b && near(p, b))).map(p => [...p, 0])); if (b) line.push([...b, [1.6, .55, .9][i]]); });
  return line;
}

// Wave at the end of a Strandberg head: [x as part of the half width, mm behind the nut]. Mean of seven necks
const WAVE = [[-1, 40.8], [-.875, 41.5], [-.75, 42], [-.625, 42.3], [-.5, 42.3], [-.375, 41.8], [-.25, 41], [-.125, 39.9], [0, 38.6], [.125, 37.4], [.25, 36.2], [.375, 35.2], [.5, 34.5], [.625, 34.2], [.75, 34.4], [.875, 35], [1, 35.8]];
const FLARE = 2.6, SHORT = 6.7;                                           // the wood is this much wider than the neck beside the nut; the slab on top ends this much before it

// nut: { half, bass: Y, treble: Y, Y }. Outlines run from the bass edge of the neck round the tip to the treble edge. base: Y where the headpiece starts, k: its slope, lock: its length
// short: the neck ends under the LowPro
// block: the back gets flat between start and join, the sides flare as far as the headpiece, 3.3 mm longer than that (mm behind the nut)
// wave: join: where the head starts beside the nut. wave and flush: step: where the fretboard drops to the slab, slab: outline of the slab (join and step: mm behind the nut)
// A bass headpiece is a little wider than the neck at the nut, so the wood gets wider under it: broad
export function tipLayout(s, n, nut) {
  const w = nut.half, slope = (nut.treble - nut.bass) / (2 * w), low = s.hpiece === 'hipshot-lowpro', style = low ? 'short' : { flush: 'flush', 'mini-kyber-style': 'kyber', 'yildizian-style': 'block' }[s.tip] || 'wave', late = s.nut === 'zero-fret' ? 2.6 : 0, lock = low ? 9.5 : isBass(s) ? 31.2 : 25.4, more = low ? 0 : lock - 25.4, broad = w + (isBass(s) ? .9 : 0), step = late + 4.9;
  if (style === 'kyber') {                                                 // straight across, whatever the slant of the nut
    const base = Math.max(nut.bass, nut.treble) + (late ? 7.2 : 5), flat = dense(fillet(kyber(broad).map(([x, y, r]) => [x, y > 0 ? y + 5 + more : y, r]), 8));      // longer than the real one, whose string lock is shorter
    return { style, w, back: -11.5, outline: flat.map(([x, y]) => [x, base + y]), base, k: 0, lock, length: base - nut.Y + 65 + more };
  }
  const g = late + 5 + more, at = ([x, y]) => [x, nut.Y + y + slope * x], common = { style, back: style === 'wave' ? -14.8 : -11.5, base: nut.Y + late + 5.4, k: slope, lock };      // g: room for the block, which is longer than Strandberg's string locks
  if (style === 'block') {                                                 // as on the owner's headless bass
    const start = late - 9, join = late + .9, length = late + 5.4 + lock + 3.3, W = w + 4.1, end = [[w, start, 0], [w, late - 4, 60], [W, late + 27, 60], [W, length, 6.5]];
    return { ...common, back: -13.2, start, join, outline: dense(fillet([...end.map(([x, y, r]) => [-x, y, r]), ...end.reverse()], 8)).map(at), length };
  }
  if (style !== 'wave') { const length = low ? late + 5.3 + lock : 31 + (g + more) / 2, line = (from, r) => dense(fillet([[-w, from, 0], ...(broad > w ? [[-broad, from + 9, 30]] : []), [-broad, length, r], [broad, length, r], ...(broad > w ? [[broad, from + 9, 30]] : []), [w, from, 0]], 8)).map(at); return { ...common, outline: line(0, low ? 0 : 2), length, ...!low && { step, slab: line(step - 1.7, 2) } }; }
  const join = 6.2 + late, end = (half, back, r) => { const c = curve(WAVE.map(([x, y]) => [x * half, y + g - back])); return c.map((p, i) => [...p, i === 0 ? r[0] : i === c.length - 1 ? r[1] : 0]).filter((p, i) => !i || i === c.length - 1 || half - Math.abs(p[0]) > (p[0] < 0 ? 2.2 : .9)); };      // no points inside the rounded corners
  const flat = dense(fillet([[-w - FLARE, join, 0], ...end(broad + .2, 0, [2, .6]), [w + FLARE, join, 0]], 8)), slab = dense(fillet([[-w, join - 3, 0], ...(broad > w ? [[-broad, join + 6, 30]] : []), ...end(broad, SHORT, [1.3, .5]), ...(broad > w ? [[broad, join + 6, 30]] : []), [w, join - 3, 0]], 8));
  return { ...common, outline: flat.map(at), slab: slab.map(at), join, step, length: Math.max(...flat.map(q => q[1])) };
}
