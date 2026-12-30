// Headstock outlines and tuner posts, in the frame of layout.js. No three.js here: the Node test loads this file.
import { HEADS } from './shapes.js';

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
// Fender heads lie parallel to the fretboard, one step lower. The RG's leans back by `tilt` about a horizontal axis through (nut.Y, faceZ); see headMatrix() in parts.js
const KIND = { 'strat-style': { key: 'strat', thickness: 14.3, faceZ: 0, tilt: 0 }, 'tele-style': { key: 'tele', thickness: 14.3, faceZ: 0, tilt: 0 }, 'rg-style': { key: 'rg', thickness: 13.5, faceZ: 4, tilt: 13 * Math.PI / 180 } };
export function headLayout(s, nut) {
  const { key, ...kind } = KIND[s.head], H = HEADS[key], f = s.reverse === 'reversed' ? -1 : 1, up = nut.Y - 647.7, at = ([x, Y]) => [f * x, Y + up];
  const outline = spline(H.outline, 1).map(at), p = Array.from({ length: 6 }, (_, i) => at([H.posts[2 * i], H.posts[2 * i + 1]])), axis = Math.atan2(p[5][1] - p[0][1], p[5][0] - p[0][0]) - Math.PI / 2;
  if (f < 0) { outline.reverse(); p.reverse(); }                            // reversed: the treble string has the post nearest the nut
  return { key, reversed: f < 0, ...kind, outline, posts: p.map(([x, Y]) => ({ x, Y, side: -f, axis })), length: Math.max(...outline.map(q => q[1])) - nut.Y };
}
