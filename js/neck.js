// Neck: shaft and heel, headstock or the end of a headless neck, fretboard, frets, inlays, side dots, nut and the access to the truss rod.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { opt, fretless, WOODS } from './data.js';
import { fillet } from './head.js';
import { woodMaterial } from './woods.js';
import { paintMaterial } from './finish.js';
import { wornPart } from './relic.js';
import { metal, plastic, cavity } from './materials.js';
import { bake } from './bake.js';
import { logo } from './logos.js';
import { mesh, batch, place, lathe, slab, rect, inside, refine, drill, screw, headMatrix } from './parts.js';
export const deps = ['shape', 'build', 'strings', 'scaleType', 'multi', 'tip', 'hpiece', 'scale', 'frets', 'fretless', 'radius', 'neck', 'profile', 'neckFin', 'head', 'reverse', 'overlay', 'headFin', 'truss', 'joint', 'topType', 'top', 'body', 'board', 'treat', 'bridge', 'floyd', 'inlay', 'inlayMat', 'side', 'boardBind', 'scallop', 'nut',
  'finish', 'trans', 'burst', 'solid', 'metal', 'sparkle', 'special', 'customColor', 'customKind', 'crack', 'under', 'coat', 'relic'];   // the last ones for painted necks and heads

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const range = (n, a = 0, b = 1) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n), mix = (p, q, t) => p.map((v, i) => lerp(v, q[i], t));
let JOINT = 4;                                                           // z of the glue joint between fretboard and neck, set by build()

// ---- surfaces ----
function geometry(pos, nor, idx) {
  const g = new THREE.BufferGeometry(), uv = new Float32Array(pos.length / 3 * 2), turned = v => smooth(.55, .95, Math.abs(v)); for (let i = 0; i < uv.length / 2; i++) { const [x, y, z] = pos.slice(i * 3, i * 3 + 3), nx = nor[i * 3] || 0, ny = nor[i * 3 + 1] || 0; uv[i * 2] = x + Math.sign(nx) * turned(nx) * (JOINT - z); uv[i * 2 + 1] = y - 12 * turned(ny) * (JOINT - z); }      // the sides unfold, so their grain runs lengthwise; the ends show short end grain
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
// Smooth surface through rows of points [x, y, z] or [x, y, z, nx, ny, nz]; missing normals come from the neighbours. Faces row direction x column direction, or the other way when flipped.
function sheet(rows, flip) {
  const nv = rows.length, nu = rows[0].length, pos = [], nor = [], idx = [], f = flip ? -1 : 1;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const p = rows[j][i]; pos.push(p[0], p[1], p[2]);
    if (p.length > 3) nor.push(p[3], p[4], p[5]);
    else {
      const a = rows[j][Math.min(i + 1, nu - 1)], b = rows[j][Math.max(i - 1, 0)], c = rows[Math.min(j + 1, nv - 1)][i], d = rows[Math.max(j - 1, 0)][i], ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = c[0] - d[0], vy = c[1] - d[1], vz = c[2] - d[2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = f / (Math.hypot(x, y, z) || 1); nor.push(x * l, y * l, z * l);
    }
    if (i < nu - 1 && j < nv - 1) { const k = j * nu + i; flip ? idx.push(k, k + nu, k + 1, k + 1, k + nu, k + nu + 1) : idx.push(k, k + 1, k + nu, k + 1, k + nu + 1, k + nu); }
  }
  return geometry(pos, nor, idx);
}
// Flat polygon through 3D points with normal n
function cap(points, n) {
  const [i, j] = Math.abs(n[2]) > .7 ? [0, 1] : Math.abs(n[0]) > .7 ? [1, 2] : [0, 2], tri = THREE.ShapeUtils.triangulateShape(points.map(p => new THREE.Vector2(p[i], p[j])), []), idx = [];
  for (const [a, b, c] of tri) {
    const [p, q, r] = [points[a], points[b], points[c]], u = q.map((v, i) => v - p[i]), v = r.map((v, i) => v - p[i]), d = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
    d > 0 ? idx.push(a, b, c) : idx.push(a, c, b);
  }
  return geometry(points.flatMap(p => p.slice(0, 3)), points.flatMap(() => n), idx);
}

// ---- shaft and headstock ----
const WALL = 5, ARC = 13, FLAT = 60;                                        // points down the wall, round its lower edge and across the back
// Exponents of a superellipse, next to the crest and on the far side of it: the higher, the flatter the back and the fuller the shoulder; below 2 it turns into a V
const ROUND = { 'rounded-c': [2.25, 2.25], 'rounded-d': [3.2, 3.2], 'thin-flat-d': [4.6, 4.6], 'soft-v': [1.62, 1.62], 'asymmetric-c': [2.6, 1.6] };
const LEANS = /^(asymmetric|endur)/, THICK = kind => kind === 'thin-flat-d' ? [18, 20] : [21, 23];         // at the 1st and the 12th fret, fretboard included
// Cross-section from the bass edge round the back to the treble edge: [x, depth below the joint]. k: 0 at the nut .. 1 at the body, sq: 0 for the playing profile .. 1 for the square heel
// The asymmetric ones and the EndurNeck style lean: their crest m runs from the bass side at the nut to the treble side at the body. The EndurNeck style has a flat for the thumb there, its far edge a little lower
export function profile(kind, hw, D, k, sq = 0) {
  const round = ROUND[kind], v = kind === 'asymmetric-v', m = LEANS.test(kind) ? hw * lerp(-.24, .2, k) : 0, o = 1 - sq, pins = f => [lerp(m - f * hw, 2 - hw, sq), lerp(m + f * hw, hw - 2, sq)];
  if (round) {
    const c = [lerp(...round, k), lerp(round[1], round[0], k)].map(p => lerp(2 / p, .12, sq)), x = m * o;
    return { flat: pins(m ? .5 : .66), p: range(100, 0, Math.PI).map(a => { const q = Math.cos(a), far = +(q < 0); return [x + (far ? hw - x : -hw - x) * Math.abs(q) ** c[far], D * Math.abs(Math.sin(a)) ** c[far]]; }) };
  }
  const at = pins(v ? .1 : .36), c = lerp(2.8, D - 2, sq), r = lerp(v ? 5 : 3, 1.5, sq), R = lerp(v ? 8 : 3.6, 1.5, sq), z = v ? [k - 1, k - 1] : [1.1 * k, 1.1 * (1 - k)];
  return { flat: v ? pins(.5) : at, p: fillet([[-hw, 0, 0], [-hw, c, r], [at[0], D - o * z[0], R], [at[1], D - o * z[1], R], [hw, c, r], [hw, 0, 0]], 4) };
}
// Picture of a profile for the option panel: cut across at the nut, with a dashed line where it differs at the body
export function sectionSwatch({ id }) {
  const c = Object.assign(document.createElement('canvas'), { width: 168, height: 112 }), g = c.getContext('2d'), w = 25, line = k => { g.beginPath(); for (const [x, d] of profile(id, w, THICK(id)[0] - 5, k).p) g.lineTo(x, d); }; g.translate(84, 42); g.scale(2.9, 2.9);
  g.fillStyle = '#dcb67f'; line(0); g.fill(); if (LEANS.test(id)) { g.lineWidth = .7; g.setLineDash([2, 1.6]); g.strokeStyle = '#a0a2a8'; line(1); g.stroke(); }
  g.fillStyle = '#6b4632'; g.beginPath(); g.moveTo(-w, 0); g.lineTo(-w, -5); g.quadraticCurveTo(0, -7.6, w, -5); g.lineTo(w, 0); g.fill(); return c;
}
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), lengths = p => p.reduce((a, q, i) => (a.push(i ? a[i - 1] + Math.hypot(...q.slice(0, 3).map((v, k) => v - p[i - 1][k])) : 0), a), []);
// Points of a profile that go with the points of the section of the head: corner to corner, evenly in between. l: lengths along that section
function resample({ p, flat }, l) {
  const own = lengths(p), total = own.at(-1), at = x => { const i = Math.max(1, p.findIndex(q => q[0] >= x)); return lerp(own[i - 1], own[i], clamp((x - p[i - 1][0]) / (p[i][0] - p[i - 1][0] || 1), 0, 1)); }, c = WALL + (ARC + 1 >> 1), a = l[c], b = l.at(-1 - c), A = at(flat[0]), B = at(flat[1]);
  let i = 0; return l.map(v => { const t = v <= a ? v / a * A : v <= b ? A + (v - a) / (b - a) * (B - A) : B + (v - b) / (l.at(-1) - b) * (total - B); while (i < p.length - 2 && own[i + 1] < t) i++; return mix(p[i], p[i + 1], clamp((t - own[i]) / (own[i + 1] - own[i] || 1), 0, 1)); });
}
// Side of a flat plate at outline point p: from the top edge down the wall and round the back edge, with normals
const side = (p, n, zt, zb, r) => [...range(WALL - 1, 0, (WALL - 1) / WALL).map(t => [p[0], p[1], lerp(zt, zb + r, t), n[0], n[1], 0]),
  ...range(ARC, 0, Math.PI / 2).map(a => { const c = Math.cos(a), o = r * (1 - c); return [p[0] - n[0] * o, p[1] - n[1] * o, zb + r - r * Math.sin(a), n[0] * c, n[1] * c, -Math.sin(a)]; })];
function plateSection(b, t, zt, zb, r, zT = zt) {
  const B = side(b.p, b.n, zt, zb, r), T = side(t.p, t.n, zT, zb, r).reverse(), p = B.at(-1), q = T[0];
  return [...B, ...range(FLAT, 0, 1).slice(1, -1).map(k => [...mix(p.slice(0, 3), q.slice(0, 3), k), 0, 0, -1]), ...T];
}

// How the face of the headstock runs, before it leans back. y: mm above the nut. On Fender heads the fretboard goes on a little behind the nut, then a hollow of radius R drops to the face. A locking nut stands on a flat shelf 16 mm long
// from: where the face begins, end: where it is flat, z: its height, at: where the hollow is `d` above the face, shelf: top of the neck wood in front of the face
function faceLine({ head: { tilt, faceZ }, bridge: { lock }, BOARD_Z }) {
  const k = Math.tan(tilt); if (tilt && !lock) return { from: 4.4, end: 4.4, z: () => faceZ, shelf: y => Math.min(JOINT + y * k, faceZ) };
  const R = tilt ? 9 : 14, y0 = lock ? 16 * Math.cos(tilt) : 6.8, h = lock ? JOINT + 16 * Math.sin(tilt) - faceZ : BOARD_Z - faceZ, run = d => Math.sqrt(R * R - (R - d) ** 2), end = y0 + run(h), at = d => end - run(d);
  return { from: lock ? y0 : at(JOINT - faceZ), end, at, z: y => faceZ + R - Math.sqrt(R * R - clamp(end - y, 0, R) ** 2), shelf: y => JOINT + y * k };
}
// Outline with outward normals, heights above the nut line (slanted on a multiscale) and an edge radius that never exceeds the corner radius
function ringOf(out, { nut }, R, slope = 0) {
  const ring = out.map((p, i) => {
    const a = out[Math.max(i - 1, 0)], b = out[Math.min(i + 1, out.length - 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), turn = Math.atan2((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]), (p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1]));
    return { p, n: [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], y: p[1] - nut.Y - slope * p[0], r: Math.min(R, turn < 0 ? .85 * l / 2 / -turn : R) };
  });
  for (const o of [ring, [...ring].reverse()]) o.forEach((q, i) => { const a = o[i - 1]; if (a) q.r = Math.min(q.r, a.r + .4 * Math.hypot(q.p[0] - a.p[0], q.p[1] - a.p[1])); });
  return ring;
}
// Edge of neck and headstock at height y above the nut. ring: the outline from the bass side of the nut round the tip to the treble side, with outward normals and an edge radius that never exceeds the corner radius
function rimOf({ nut, head, halfAt }, R) {
  const o = head.outline, low = Math.min(...o.map(p => p[1])) + .5, mid = o.reduce((a, p, i) => p[1] < low && (a < 0 || Math.abs(p[0]) < Math.abs(o[a][0])) ? i : a, -1), out = [...o.slice(mid), ...o.slice(0, mid)].reverse();
  const ring = ringOf(out, { nut }, R), back = [...ring].reverse(), edge = (y, sg) => {
    const Y = nut.Y + y, h = sg * halfAt(Math.min(Y, nut.Y)), f = smooth(8, 15, y); if (!f) return { p: [h, Y], n: [sg, 0], y, r: R };
    const o = sg < 0 ? ring : back, i = Math.max(1, o.findIndex(q => q.y >= y)), a = o[i - 1], b = o[i], t = clamp((y - a.y) / (b.y - a.y || 1), 0, 1), n = mix([sg, 0], mix(a.n, b.n, t), f), l = Math.hypot(...n);
    return { p: [lerp(h, lerp(a.p[0], b.p[0], t), f), Y], n: n.map(v => v / l), y, i, r: lerp(a.r, b.r, t) };
  };
  return { ring, edge };
}
// Where the neck gets thicker at the body. depth: below the joint at Y, square: 0 for the playing profile .. 1 for the block that fills the pocket. A cutter of radius 30 has left the turn into the block.
// A Strandberg flares just before the body, measured on a real one, and a neck-through goes on as it is
function heelOf(s, L) {
  const [d1, d12] = THICK(s.profile), Y1 = L.fretAt(1), Y12 = L.fretAt(12), plain = Y => lerp(d12, d1, (Y - Y12) / (Y1 - Y12)) - (L.BOARD_Z - JOINT), { tongue: T, block: H } = L;
  if (s.joint === 'neck-through' || L.round) return { depth: plain, square: () => 0 };
  if (L.flares) return { depth: Y => lerp(plain(Y), JOINT + 16, clamp((T + 18 - Y) / 20, 0, 1) ** 2), square: Y => smooth(T - 6, T - 72, Y) };
  const block = Math.max(L.pocket, plain(H) + .5), more = block - plain(H), run = Math.sqrt(900 - (30 - more) ** 2);
  return { depth: Y => Y <= H ? block : plain(Y) + 30 - Math.sqrt(900 - clamp(H + run - Y, 0, run) ** 2), square: Y => smooth(H + 26, H, Y) };
}
// The shaft from the body end of the fretboard on. Heights are above the nut line; on a multiscale the rows are slanted. A neck-through follows the carved heel up to a paint line between the two cutaways, where the body gets wider than the neck
function shaftOf(s, L, surf) {
  const { nut, halfAt, tongue } = L, slope = L.fretAt(0, 1) - L.fretAt(0, 0), endSlope = L.endAt(1) - L.endAt(0), through = s.joint === 'neck-through', { depth, square } = heelOf(s, L), y0 = (L.less || through ? L.endAt(0) : L.heel) - nut.Y, yb = tongue - nut.Y, h1 = L.block - nut.Y, half = halfAt(230);
  const wider = sg => 1 + Math.max(...L.outline.filter(p => p[1] > 190 && sg * p[0] > halfAt(p[1]) - .3 && sg * p[0] < half + 3).map(p => p[1])), lineB = through && wider(-1), lineT = through && wider(1), line = (lineB + lineT) / 2 - nut.Y;
  const edge = (y, sg) => {                                                // the side at height y
    const Y0 = nut.Y + y, k = slope * smooth(-120, -25, y) + endSlope * smooth(y0 + 60, y0 + 4, y) + (through ? (lineT - lineB) / 2 / half * smooth(line + 75, line + 2, y) * smooth(line - 60, line - 1, y) : 0); let Y = Y0 + k * sg * nut.half; Y = Y0 + k * sg * halfAt(Y);
    return { p: [sg * halfAt(Math.min(Y, sg < 0 ? nut.bass : nut.treble)), Y], n: [sg, 0], y };
  };
  // points [x, Y, z] across the back at height y, spaced like `like`: lengths along a section of the head
  const row = (y, like) => {
    const b = edge(y, -1), t = edge(y, 1), Y = nut.Y + y, hw = (t.p[0] - b.p[0]) / 2, h = through ? smooth(yb + 78, yb + 3, y) : 0, carved = h > 0 && plateSection(b, t, JOINT, -12, 8);
    return resample(profile(s.profile, hw, depth(Y), clamp(y / h1, 0, 1), square(Y)), like).map(([x, d], i) => {
      const u = (x / hw + 1) / 2, p = [lerp(b.p[0], t.p[0], u), lerp(b.p[1], t.p[1], u), JOINT - d]; if (!carved) return p;
      const [X, W, z] = carved[i]; return mix(p, [X, W, JOINT + (z - JOINT) * (JOINT - surf.facet(X, W) + (y < line - .1 ? -3 : .3)) / (JOINT + 12)], h);
    });
  };
  // heights that need rows, up to y1
  const ys = y1 => through ? [y0, y0 + 1.5, ...range(Math.max(2, Math.round((line - y0) / 9)), y0 + 6, line - .2), line, ...range(44, line + .1, yb + 78).slice(0, -1), ...range(34, yb + 78, y1)]
    : L.flares ? [y0, y0 + 1.5, ...range(Math.max(2, Math.round((yb - 72 - y0) / 9)), y0 + 6, yb - 72).slice(0, -1), ...range(44, yb - 72, yb + 18).slice(0, -1), ...range(34, yb + 18, y1)]
    : [y0, y0 + 1.5, ...range(8, y0 + 6, h1 - 1), ...range(26, h1, h1 + 32), ...range(34, h1 + 40, y1)];
  return { slope, endSlope, edge, row, ys, y0 };
}
// Laminations run straight in the middle, and the grain goes round the sides without a break. at: position along the neck of each point
function straightGrain(g, rows, at) {
  const { uv } = g.attributes; rows.forEach((r, j) => { const l = lengths(r.map(p => [p[0], p[2]])), a = r.findIndex(p => p[0] > -16.5), b = r.findLastIndex(p => p[0] < 16.5); r.forEach((p, i) => uv.setXY(j * r.length + i, i < a ? r[a][0] + l[i] - l[a] : i > b ? r[b][0] + l[i] - l[b] : p[0], at(p))); });
}
const LAP = 1.2;                                                           // the face reaches this far under what ends in front of it
function neckAndHead(s, L, surf) {
  const { nut, head } = L, F = faceLine(L), fender = !head.tilt, broad = nut.half + (fender ? 8.1 : 1.2), M = headMatrix(L), N = new THREE.Matrix3().getNormalMatrix(M), v3 = new THREE.Vector3(), zb = head.faceZ - head.thickness;
  const lean = p => { const a = v3.set(p[0], p[1], p[2]).applyMatrix4(M).toArray(); return p.length > 3 ? [...a, ...v3.set(p[3], p[4], p[5]).applyMatrix3(N).toArray()] : a; };
  const R = fender ? 2.4 : 1.4, soft = fender ? 1 : .6, thick = s.overlay === 'neck' ? soft : .6, { ring: whole, edge } = rimOf(L, R), wide = [-1, 1].map(sg => { let y = 8; while (Math.abs(edge(y, sg).p[0]) < broad && y < 80) y += .5; return y; }), joinY = Math.max(...wide) + 8;      // soft: radius of the front edge, thick: of the veneer; without one just its rounded edge
  const topAt = y => y < F.from - LAP ? F.shelf(y) : Math.min(F.shelf(y), F.z(y)) - thick;
  const { depth, square } = heelOf(s, L), lower = shaftOf(s, L, surf);
  const flatPlate = y => plateSection(edge(y, -1), edge(y, 1), topAt(y), zb, R);
  const shaft = y => {
    const b = edge(y, -1), t = edge(y, 1), Y = nut.Y + y, D = depth(Y), hw = (t.p[0] - b.p[0]) / 2, up = q => y > 0 ? lean([...q.p, topAt(y)]) : [...q.p, JOINT], B = up(b), T = up(t);
    return resample(profile(s.profile, hw, D, clamp((nut.Y - Y) / (nut.Y - L.block), 0, 1), square(Y)), lengths(flatPlate(y))).map(([x, d]) => { const u = (x / hw + 1) / 2; return [lerp(B[0], T[0], u), B[1], lerp(B[2], JOINT - D, d / D)]; });
  };
  // Back of the headstock: a flat that begins in a U, `mid` above the nut in the middle and where the head has got `wide` at its sides. In front of it a round cutter has hollowed out the shaft, crisp on the RG, sanded soft on the others
  const ya = fender ? -40 : -30, grid = range(Math.round((joinY - ya) / .5), ya, joinY), plates = grid.map(y => flatPlate(y).map(lean)), shafts = grid.map(shaft), last = grid.length - 1, cols = plates[0].map((_, i) => i), flat = WALL + ARC, mid = fender ? 6 : 5, cut = fender ? 140 : 40;
  const look = (rows, y, i) => { const t = clamp((y - ya) / (joinY - ya), 0, 1) * last, k = Math.min(t | 0, last - 1); return mix(rows[k][i].slice(0, 3), rows[k + 1][i], t - k); }, hollow = (v, e) => range(8, -e, e).reduce((a, d) => a + clamp(v + d, 0, 1) ** 2, 0) / 9;      // e: how far the edge of the flat is sanded round
  const ease = cols.map(i => fender ? .22 : .4 * smooth(3, ARC + 1, flat - Math.min(i, cols.length - 1 - i))), yc = cols.map(i => { const q = clamp((i - flat) / FLAT, 0, 1) * 2 - 1; return lerp(mid, wide[+(q > 0)], Math.abs(q) ** 3.6); }), y0 = cols.map(i => yc[i] - Math.max(5, Math.sqrt(cut * apart(look(plates, yc[i], i), look(shafts, yc[i], i)))));
  const turn = [...range(28).map(t => i => lerp(ya, yc[i], 1 - (1 - t) ** 1.5)), ...range(34).slice(1).map(t => i => lerp(yc[i], joinY, t ** 1.4))].map(f => cols.map(i => { const y = f(i); return [...mix(look(shafts, y, i), look(plates, y, i), hollow((y - y0[i]) / (yc[i] - y0[i]), ease[i])), y]; }));
  const straight = lower.ys(ya - 5).map(y => lower.row(y, lengths(flatPlate(y))).map(p => [...p, p[1] - nut.Y])), rows = [...straight, ...turn];
  const wood = sheet(rows.map(r => r.map(p => p.slice(0, 3))), true); straightGrain(wood, rows, p => nut.Y + p[3]);
  // headstock: wall and rounded back edge along the outline, flat back
  const eb = edge(joinY, -1), et = edge(joinY, 1), ring = [{ ...eb, r: R }, ...whole.slice(eb.i, whole.length - et.i), { ...et, r: R }], walls = ring.map(q => side(q.p, q.n, head.faceZ - thick, zb, q.r)), seam = flatPlate(joinY).slice(WALL + ARC + 1, -(WALL + ARC + 1)).reverse();
  const wall = sheet(walls, true), back = cap([...walls.map(r => r.at(-1)), ...seam].map(p => p.slice(0, 3)), [0, 0, -1]);
  walls.forEach((c, j) => { const l = lengths(c), x = ring[j].n[0], t = Math.sign(x) * smooth(.55, .95, Math.abs(x)); c.forEach((_, i) => wall.attributes.uv.setX(j * c.length + i, c.at(-1)[0] + t * (l.at(-1) - l[i]))); });      // the grain of the sides runs on from the shaft
  const parts = [wood, cap(straight[0].map(p => p.slice(0, 3)), [0, -1, 0]), wall.applyMatrix4(M), back.applyMatrix4(M)];
  if (!fender || L.bridge.lock) parts.push(sheet([0, F.from].map(y => [-1, 1].map(sg => { const q = edge(y, sg); return [q.p[0], q.p[1], F.shelf(y) - .02, 0, 0, 1]; }))).applyMatrix4(M));      // shelf under the nut, where the fretboard does not cover it
  // face: a strip round the edge, the hollow, and the flat
  const curve = F.end > F.from ? range(18, F.from - LAP, F.end) : [F.from - LAP], sides = [...curve, ...range(Math.ceil((joinY - F.end) / 1.2), F.end, joinY).slice(1, -1)], zf = y => Math.min(F.shelf(y), F.z(y)), rise = y => (zf(y + .01) - zf(y - .01)) / .02;
  const strip = [...sides.map(y => edge(y, -1)), ...ring, ...[...sides].reverse().map(y => edge(y, 1))].map(q => {
    const r = Math.min(soft, q.r), low = zf(q.y) - thick; return [[...q.p, Math.min(low, zf(q.y) - r), ...q.n, 0], ...range(6, 0, Math.PI / 2).map(a => { const c = Math.cos(a), e = Math.sin(a), o = r * (1 - c), Y = q.p[1] - q.n[1] * o, d = rise(Y - nut.Y), l = Math.hypot(1, d * e); return [q.p[0] - q.n[0] * o, Y, zf(Y - nut.Y) - r + r * e, q.n[0] * c / l, (q.n[1] * c - d * e) / l, e / l]; })];
  });
  const inner = strip.map(r => r.at(-1).slice(0, 3)), m = curve.length, face = [sheet(strip), cap(inner.slice(m - 1, inner.length - m + 1), [0, 0, 1])];
  if (m > 1) face.push(sheet(curve.map((_, j) => range(24).map(t => { const p = mix(inner[j], inner.at(-1 - j), t); return [p[0], p[1], zf(p[1] - nut.Y)]; }))));
  const hole = s.truss === 'head' && head.key !== 'rg' ? trussHole(L, F) : null, front = mergeGeometries(face);
  return { wood: mergeGeometries(parts), face: (hole ? hole.cut(front) : front).applyMatrix4(M), F, edge, hole };
}

// ---- headless necks ----
const ROD = 4.1, rodZ = ({ head }) => head.style === 'short' ? head.face - .6 : -3.8;      // access hole for the truss rod in the end, as on the real one: radius, and height of its middle. The LowPro has a notch for it in its foot
const tipY = (L, x) => Math.max(...L.head.outline.slice(1).map((q, i) => { const p = L.head.outline[i]; return (p[0] - x) * (q[0] - x) <= 0 ? lerp(p[1], q[1], (x - p[0]) / (q[0] - p[0] || 1)) : -Infinity; }));      // where the head ends at x
const LID = .5;                                                            // edge radius of the bare wood on top of the end
// Flat plate from z0 to z1 with softened upper edges. line: [{ p, n: outward normal, r: largest radius }]
const lid = (line, z0, z1, R) => {
  const rows = line.map(({ p, n, r: most = R }) => { const r = Math.min(R, most); return [[p[0], p[1], z0, n[0], n[1], 0], ...range(6, 0, Math.PI / 2).map(k => { const c = Math.cos(k), o = r * (1 - c); return [p[0] - n[0] * o, p[1] - n[1] * o, z1 - r + r * Math.sin(k), n[0] * c, n[1] * c, Math.sin(k)]; })]; });
  return mergeGeometries([sheet(rows), cap(rows.map(r => r.at(-1).slice(0, 3)), [0, 0, 1])]);
};
// Shaft and the end of a headless neck: a Strandberg-style `wave` with a slab of other wood on it, a `kyber` with a small horn, a `flush` end, a `short` one with a ledge for a headpiece that is screwed on, or a `block` with a flat back
function neckAndTip(s, L, surf) {
  const { nut, head } = L, slope = head.k, wave = head.style === 'wave', ky = head.style === 'kyber', short = head.style === 'short', block = head.style === 'block', o = ky || short || block ? head.base - nut.Y : 0, joinY = wave || block ? head.join : short ? head.length : 7.5 + o, startY = wave || short ? Infinity : ky ? o - 5 : block ? head.start : 0;      // startY: where the outline of the head begins
  // top of the walls: the wave is flat on top, with a slab of other wood on it. The Mini Kyber has 1 mm of veneer from the headpiece on
  const zb = head.back, R = wave ? 1.2 : block ? 1.8 : 2.8, pts = ringOf(head.outline, L, R, slope), back = [...pts].reverse(), TOP = JOINT, topAt = q => wave ? TOP - (q.y < joinY - .01 ? 0 : LID) : block && q.y >= o ? JOINT - LID : ky && q.y >= o ? head.face - 1 : JOINT, lower = shaftOf(s, L, surf);
  const edge = (y, sg) => {
    const q = lower.edge(y, sg); if (y <= startY) return q;
    const o = sg < 0 ? pts : back, i = Math.max(1, o.findIndex(q => q.y >= y)), a = o[i - 1], b = o[i], t = clamp((y - a.y) / (b.y - a.y || 1), 0, 1), n = mix(a.n, b.n, t), l = Math.hypot(...n), p = mix(a.p, b.p, t);
    return { p: [lerp(q.p[0], p[0], smooth(startY, startY + 4, y)), p[1]], n: n.map(v => v / l), y, i, r: lerp(a.r, b.r, t) };
  };
  // The wave starts with a crease that leans back. Below it a round cutter has scooped out the shaft: the flat of its back widens in two arcs to the corners of the head
  const LEAN = 2.4, start = i => ({ p: pts.at(i).p, n: [i ? 1 : -1, 0], y: joinY, i: 1, r: R }), lean = p => [p[0], p[1] + LEAN * clamp((TOP - p[2]) / (TOP - zb), 0, 1), ...p.slice(2)], section = (b, t) => plateSection(b, t, topAt(b), zb, R, topAt(t));
  const last = wave ? { b: start(0), t: start(-1) } : { b: edge(joinY, -1), t: edge(joinY, 1) }, corner = section(last.b, last.t), like = lengths(corner), crease = wave && corner.map(lean);
  // short: the neck keeps its shape to the end, with a ledge cut into it for the headpiece and its last edge eased
  const ledge = (r, y) => {
    const i = r.findIndex(p => p[2] < head.face), j = r.findLastIndex(p => p[2] < head.face), at = (a, b) => mix(r[a], r[b], (head.face - r[a][2]) / (r[b][2] - r[a][2])), e = .6 - Math.sqrt(Math.max(0, .36 - Math.max(0, y - joinY + .6) ** 2));
    return r.map((p, k) => k < i ? at(i - 1, i) : k > j ? at(j + 1, j) : p).map(([x, Y, z]) => { const l = Math.hypot(x, z + 3); return [x - e * x / l, Y, z - e * (z + 3) / l]; });
  };
  const ys = [...lower.ys(-34).slice(0, -1), ...(ky || short ? [...range(30, -34, o - .01), ...range(9, o + .01, joinY - (short ? .6 : 0)), ...(short ? range(5, 0, Math.PI / 2).slice(1).map(a => joinY - .6 * (1 - Math.sin(a))) : [])] : block ? [...range(12, -34, startY).slice(0, -1), ...range(26, startY, joinY)] : wave ? [...range(8, -34, joinY - 19).slice(0, -1), ...range(28, joinY - 19, joinY - 3.2).slice(0, -1), ...range(12, 0, Math.PI / 2).map(a => joinY - 3.2 * Math.cos(a))] : range(38, -34, joinY))];
  const rows = ys.map(y => {
    const m = wave || short ? 0 : block ? clamp((y - startY) / (joinY - startY), 0, 1) ** 2 : smooth(o - (ky ? 8 : 16), o + 6.5, y), plate = m > 0 && section(edge(y, -1), edge(y, 1)); if (m === 1) return plate;
    const row = lower.row(y, like).map((p, i) => {
      if (wave && joinY - y < 19) {
        const c = crease[i], v = clamp((TOP - c[2]) / (TOP - zb), 0, 1), q = joinY - y, t = clamp(1 - q / lerp(3.2, 19, v ** .8), 0, 1), x = lerp(p[0], c[0], 1 - Math.sqrt(1 - t * t));
        return [x, nut.Y + y + slope * x + LEAN * v * clamp(1 - q / 19, 0, 1) ** 2, i % (crease.length - 1) ? lerp(p[2], c[2], clamp(1 - q / 19, 0, 1) ** 2) : p[2]];      // both ends of the row stay at the fretboard
      }
      return m > 0 ? mix(p, plate[i].slice(0, 3), m) : p;
    });
    return short && y > o ? ledge(row, y) : row;
  });
  const shaft = sheet(rows, true); straightGrain(shaft, rows, p => p[1]);
  const across = k => [-k, 1, 0].map(v => v / Math.hypot(1, k)), geo = [shaft, cap(rows[0].map(p => p.slice(0, 3)), across(lower.endSlope).map(v => -v))]; let ring, wall, bore = null, face = null;
  if (short) {                                                             // end grain, and the ledge as far as the hole for the truss rod leaves it
    wall = cap(rows.at(-1).map(p => p.slice(0, 3)), across(slope));
    const at = (r, x) => [x, r[0][1] + slope * (x - r[0][0]), r[0][2]];
    for (const q of s.truss === 'head' ? [r => [r[0], at(r, -ROD)], r => [at(r, ROD), r.at(-1)]] : [r => [r[0], r.at(-1)]]) geo.push(sheet(rows.filter((_, i) => ys[i] > o).map(q)));
  } else {                                                                 // head: wall and rounded back edge along the outline, flat back
    ring = [{ p: last.b.p, n: last.b.n, y: joinY, r: R }, ...pts.slice(last.b.i, pts.length - last.t.i).filter(q => !wave || q.y > joinY + LEAN + .3), { p: last.t.p, n: last.t.n, y: joinY, r: R }];
    for (const o of [ring, [...ring].reverse()]) o.forEach((q, i) => { const a = o[i - 1]; if (a) o[i] = Object.assign(q, { r: Math.min(q.r, a.r + .4 * Math.hypot(q.p[0] - a.p[0], q.p[1] - a.p[1])) }); });
    const walls = ring.map((q, i) => { const c = side(q.p, q.n, topAt(q), zb, q.r); return wave && i % (ring.length - 1) === 0 ? c.map(lean) : c; }), seam = rows.at(-1).slice(WALL + ARC + 1, -(WALL + ARC + 1)).reverse();
    geo.push(cap([...walls.map(r => r.at(-1)), ...seam].map(p => p.slice(0, 3)), [0, 0, -1])); wall = sheet(walls, true);
    walls.forEach((c, j) => { const l = lengths(c), x = ring[j].n[0], t = Math.sign(x) * smooth(.55, .95, Math.abs(x)); c.forEach((_, i) => wall.attributes.uv.setX(j * c.length + i, c.at(-1)[0] + t * (l.at(-1) - l[i]))); });      // the grain of the sides runs on from the shaft
  }
  if (s.truss === 'head') {                                                 // a round hole in the end of the head, plain wood at the rim, dark further in
    const r = ROD, z = rodZ(L), tip = x => tipY(L, x), hoop = (d, n = 40) => range(n, 0, 2 * Math.PI).map(a => { const c = Math.cos(a), e = Math.sin(a); return [r * c, tip(r * c) - d, z + r * e, -c, 0, -e]; });
    wall = drill(refine(wall, (p, q) => { const l = Math.hypot(...p.map((v, i) => v - q[i])); return l > .5 && Math.hypot((p[0] + q[0]) / 2, (p[2] + q[2]) / 2 - z) < r + l / 2 + .4; }), (x, y, h) => { const d = Math.hypot(x, h - z), k = r / (d || 1); return d < r ? [x * k, tip(x * k), z + (h - z) * k] : null; });
    geo.push(sheet([hoop(0), hoop(1.3)], true)); bore = sheet([hoop(1.3), hoop(14)], true);
  }
  geo.push(wall);
  if (wave) {                                                              // the bare wood on top, and the slab
    geo.push(lid(ring, TOP - LID, TOP, LID)); geo.push(sheet(rows.filter((_, i) => ys[i] > joinY - 3.21).map(r => [r[0], r.at(-1)])));
  } else if (ky) {                                                         // the veneer starts at the rows beside the nut
    const sideRows = ys.filter(y => y > o && y < joinY); face = lid([...sideRows.map(y => edge(y, -1)), ...ring, ...sideRows.reverse().map(y => edge(y, 1))], head.face - 1, head.face, .55);
  }
  if (head.slab) face = lid(head.slab.map((p, i, a) => { const q = a[i - 1] || p, r = a[i + 1] || p, l = Math.hypot(r[0] - q[0], r[1] - q[1]); return { p, n: [-(r[1] - q[1]) / l, (r[0] - q[0]) / l] }; }), JOINT, head.face, .35);
  if (block) geo.push(lid(ring.map(q => ({ ...q, r: q.y < o ? .01 : LID })), JOINT - LID, JOINT, LID));      // the bare wood on top, under the headpiece
  return { wood: mergeGeometries(geo), face, bore, edge: y => ({ p: [L.halfAt(nut.Y + Math.min(y, 0))] }) };
}

// ---- fretboard ----
// Local surface of the board, scallops included
function boardSurface(s, L) {
  if (s.scallop !== 'yes') return L.boardZ;
  return (x, Y) => {
    let f = 1; while (f <= L.frets && L.fretAt(f, x) > Y) f++; if (f > L.frets || L.fretAt(0, x) < Y) return L.boardZ(x, Y);
    const a = L.fretAt(f, x), h = L.fretAt(f - 1, x) - a, m = 1.7 / h, t = clamp(((Y - a) / h - m) / (1 - 2 * m), 0, 1); return L.boardZ(x, Y) - Math.min(1.7, h * .09) * (1 - Math.abs(2 * t - 1) ** 2.4);
  };
}
function boardParts(s, L, topZ, { F, edge }) {
  const N = L.frets, { nut, head, less } = L, bare = fretless(s), scallop = s.scallop === 'yes', bound = s.boardBind !== 'none', bw = 1.6, roll = .9, runs = !less && !head.tilt && !L.bridge.lock, nutAt = x => L.fretAt(0, x);      // runs: goes on behind the nut and ends in the hollow of the head
  // headless: where the wood behind the nut ends, and the radius of its edge where it drops to the face of a Strandberg head
  const tail = less && { flush: x => nutAt(x) + head.step, kyber: () => head.base, short: x => nutAt(x) + head.base - nut.Y, block: x => nutAt(x) + head.base - nut.Y, wave: x => nutAt(x) + head.step }[head.style], soft = head.slab ? Math.min(2.3, head.step - 4.6) : 0;
  // row across the board at Y(x) with the height z(x, Y): side, top, side
  const row = (Y, z = topZ, drop = 0) => {
    const at = (x, dz = 0) => { const y = Y(x); return [x, y, Math.max(JOINT, z(x, y) - drop - dz)]; }, half = sg => { const y = Y(sg * L.halfAt(Math.min(Y(0), nut.Y))) - nut.Y; return Math.abs(edge(y, sg).p[0]); }, hb = half(-1), ht = half(1);
    const sideAt = (sg, h) => { const e = Math.min(roll, .9 * (at(sg * h)[2] - JOINT)); return [[sg * h, Y(sg * h), JOINT], [sg * h, Y(sg * h), lerp(JOINT, at(sg * h, e)[2], .5)], ...range(6, 0, Math.PI / 2).map(a => at(sg * (h - roll * (1 - Math.cos(a))), e * (1 - Math.sin(a))))]; };
    const a = -hb + (bound ? bw : roll), b = ht - (bound ? bw : roll); return { bass: [...sideAt(-1, hb), ...(bound ? [at(-hb + bw)] : [])], top: range(26, a, b).map(x => at(x)), treble: [...(bound ? [at(ht - bw)] : []), ...sideAt(1, ht).reverse()] };
  };
  // cross lines: q in 0..N follows the frets, N..N+1 the end of the board, 0..-1 from the nut to the end of the wood behind it
  const fretLine = q => q < 0 ? x => lerp(nutAt(x), tail(x), -q) : q <= N ? x => L.fretAt(q, x) : x => lerp(L.fretAt(N, x), L.endAt(x), q - N), per = scallop ? 16 : 2, end = [N + 1, N + .98, N + .7].map(q => row(fretLine(q), topZ, q === N + 1 ? .12 : 0));
  const rows = [...(bound ? [end[2]] : end.slice(0, 2)), ...range(N * per, N, 0).map(q => row(fretLine(q)))];
  if (runs) {
    const flat = (x, y) => L.boardZ(x, nut.Y), lip = x => F.at(flat(x) - head.faceZ); for (const t of [.5, 1]) rows.push(row(x => nut.Y + lip(x) * t, flat));
    for (const t of range(9).slice(1)) rows.push(row(x => nut.Y + lerp(lip(x), F.from, t ** 1.4), (x, y) => Math.min(flat(x), F.z(y - nut.Y))));
  }
  if (tail) {
    const hold = (x, y) => topZ(x, Math.min(y, nutAt(x))); rows.push(...range(6, 0, soft ? soft / head.step - 1 : -.985).slice(1).map(q => row(fretLine(q), hold)));
    rows.push(...(soft ? range(6, 0, Math.PI / 2).slice(1).map(a => row(fretLine(soft / head.step * (1 - Math.sin(a)) - 1), hold, soft * (1 - Math.cos(a)))) : [row(fretLine(-1), hold, .4)]));
  }
  const out = { board: [], binding: [] }, join = r => [...r.bass, ...r.top.slice(1, -1), ...r.treble], across = k => [-k, 1, 0].map(v => v / Math.hypot(1, k)); out.board.push(sheet(rows.map(bound ? q => q.top : join)));
  if (bound) { for (const k of ['bass', 'treble']) out.binding.push(sheet([...end.slice(0, 2), ...rows].map(r => r[k]))); out.binding.push(sheet(end.map(r => r.top))); }
  out.board.push(sheet([end[0], ...rows].map(r => [r.bass[0], r.treble.at(-1)].map(p => [...p, 0, 0, -1])), true));   // underside, seen past the rounded shaft and behind the heel
  (bound ? out.binding : out.board).push(cap(join(end[0]), across(L.endAt(1) - L.endAt(0)).map(v => -v))); if (!runs) out.board.push(cap(join(rows.at(-1)), across(less ? head.k : 0)));
  // glue line and the filled ends of the fret slots
  const strip = (sg, Ys, z0, z1) => sheet(Ys.map(Y => { const x = sg * (Math.abs(edge(Y - nut.Y, sg).p[0]) + .012); return [[x, Y, z0], [x, Y, z1]]; }), sg < 0), dark = [];
  for (const sg of [-1, 1]) {
    dark.push(strip(sg, range(8, L.endAt(sg * L.halfAt(L.end)) + .1, (tail ? tail(sg * nut.half) : nut.Y + (runs ? F.from : 0)) - .1), JOINT - .05, JOINT + .06));
    if (!bound && !bare) for (let f = 1; f <= N; f++) { const Y = L.fretAt(f, sg * L.halfAt(L.fretAt(f))), z = topZ(sg * L.halfAt(Y), Y); dark.push(strip(sg, [Y - .27, Y + .27], z - 2.5, z - roll)); }
  }
  // fretless: the slots are filled with strips of another wood, which one also sees on the sides
  if (s.fretless === 'with-lines' && bare) out.lines = raise(mergeGeometries(range(N - 1, 1, N).map(f => sheet([.3, -.3].map(o => {
    const r = row(x => L.fretAt(f, x) + o), deep = q => [[q[2][0], q[2][1], q[2][2] - 1.5], ...q.slice(2)]; return bound ? r.top : join({ bass: deep(r.bass), top: r.top, treble: deep([...r.treble].reverse()).reverse() });
  }), true))), .02);
  out.dark = dark; return out;
}
const raise = (g, d) => { const { position: p, normal: n } = g.attributes; p.array.forEach((v, i) => { p.array[i] = v + n.array[i] * d; }); return g; };
// Step for the fingers after a slanted end of the fretboard, on the top of the body: a cove leads down to it, its far corners are round
function fingerStep(L) {
  const { len, drop } = L.ramp, R = 4, e = .9, arc = (r, t) => r - Math.sqrt(Math.max(0, r * r - Math.max(0, t) ** 2)), ts = [...range(8, 0, Math.PI / 2).map(a => drop * (1 - Math.cos(a))), ...range(6, drop, len - R).slice(1), ...range(14, 0, Math.PI / 2).slice(1).map(a => len - R + R * Math.sin(a))];
  const rows = ts.map(t => {
    const at = (x, dz = 0) => { const Y = L.endAt(x) - t; return [x, Y, L.boardZ(x, Y) - (t < drop ? Math.sqrt(drop * drop - (drop - t) ** 2) : drop) - arc(e, t - len + e) - dz]; }, w = sg => { let h = L.halfAt(L.end); for (let i = 0; i < 4; i++) h = L.halfAt(L.endAt(sg * h) - t); return h - arc(R, t - len + R); }, [a, b] = [w(-1), w(1)];
    const side = (sg, h) => [[sg * h, L.endAt(sg * h) - t, -.5], ...range(5, 0, Math.PI / 2).map(k => at(sg * (h - e * (1 - Math.cos(k))), e * (1 - Math.sin(k))))]; return [...side(-1, a), ...range(24, e - a, b - e).slice(1, -1).map(x => at(x)), ...side(1, b).reverse()];
  });
  const k = L.ramp.slope, l = Math.hypot(1, k); return mergeGeometries([sheet(rows, true), cap(rows.at(-1), [k / l, -1 / l, 0])]);
}

// ---- frets ----
function fret(L, f, lift = 0) {
  const { w } = L.wire, h = L.wire.h + lift, c = w * .5, Y0 = L.fretAt(f, 0), k = L.fretAt(f, 1) - Y0, half = L.halfAt(Y0 + k * -L.halfAt(Y0)), X = [-half + .5, L.halfAt(Y0 + k * half) - .5], q = Math.hypot(1, k);
  // rounded ends: the section shrinks like a sphere over the last c mm
  const st = [...range(5, 0, Math.PI / 2).map(a => [X[0] + c * (1 - Math.cos(a)) / q, -Math.cos(a), Math.sin(a)]), ...range(14, X[0] + c / q, X[1] - c / q).slice(1, -1).map(x => [x, 0, 1]), ...range(5, Math.PI / 2, 0).map(a => [X[1] - c * (1 - Math.cos(a)) / q, Math.cos(a), Math.sin(a)])];
  return sheet(st.map(([x, t, e]) => {
    const Y = Y0 + k * x, ux = x / L.radiusAt(Y), uz = Math.sqrt(1 - ux * ux), z = L.boardZ(x, Y) - .03, sx = -k / q, sy = 1 / q;                       // u: up, s: across the fret
    return range(12, 0, Math.PI).map(a => { const co = -Math.cos(a), si = Math.sin(a), A = co * e * w / 2, U = si * e * h; let n = [t / c * sy + co * e / (w / 2) * sx, -t / c * sx + co * e / (w / 2) * sy, 0], v = si * e / h; n = [n[0] + v * ux, n[1], v * uz]; const l = Math.hypot(...n) || 1; return [x + A * sx + U * ux, Y + A * sy, z + U * uz, n[0] / l, n[1] / l, n[2] / l]; });
  }), true);
}

// ---- nut ----
// Slotted bar along the nut line, from y0 to y0 + len behind it. Its slots run straight on under the strings and fall a little towards the tuners. base: its underside, w: half its width, drop: slot depth below the string, over: how far it stands above the slot
function slottedBar(L, base, w, { y0 = 0, len = 4.4, drop = 0, over = d => .62 * d + .3 } = {}) {
  const { strings, n } = L, fl = strings.map(t => t.nut[2] - t.d / 2 - drop), tops = strings.map((t, i) => fl[i] + over(t.d));
  const xs = [...new Set([...range(54, -w, w), ...[-w + .2, -w + .5, w - .5, w - .2], ...strings.flatMap(t => { const r = t.d / 2 + .04; return [...range(10, 0, Math.PI).map(a => t.nut[0] - Math.cos(a) * r), t.nut[0] - r - .02, t.nut[0] + r + .02]; })])].sort((a, b) => a - b);
  const top = x => { const i = strings.findIndex(t => t.nut[0] > x), j = i < 0 ? n - 1 : Math.max(1, i), a = strings[j - 1], b = strings[j], t = (x - a.nut[0]) / (b.nut[0] - a.nut[0]); return lerp(tops[j - 1], tops[j], t) - .9 * (1 - Math.sqrt(1 - clamp((Math.abs(x) - w + .9) / .9, 0, 1) ** 2)); };
  const shape = [[0, 1e3], [0, .55], [.1, .2], [.35, .02], [len * .3, 0], [len * .62, .12], [len - .5, .55], [len - .12, .95], [len, 1.4], [len, 1e3]];
  const rows = shape.map(([y, down]) => xs.map(x => {
    let z = down > 99 ? base : top(x) - down; if (down < 99) for (let i = 0; i < n; i++) { const r = strings[i].d / 2 + .04, dx = Math.abs(x - strings[i].nut[0]); if (dx <= r) z = Math.min(z, fl[i] + r - Math.sqrt(r * r - dx * dx) - .05 * y); }
    return [x, L.fretAt(0, x) + y0 + y, z];
  }));
  return mergeGeometries([sheet(rows), ...[0, xs.length - 1].map(i => cap(rows.map(r => r[i]), [i ? 1 : -1, 0, 0]))]);
}
// On Fender heads the nut sits in a slot of the fretboard, which goes on behind it, on angled ones on the neck itself. On a headless neck a fret can take its place, with a bar behind it that only guides the strings
function nutParts(s, L, add) {
  const { nut, head, less } = L;
  if (less && s.nut === 'zero-fret') { add(fret(L, 0, .3), metal('steel', 'polished')); add(slottedBar(L, JOINT + 1, nut.half - .05, { y0: 3.1, len: 3.4, drop: .25, over: d => d + .1 }), plastic('#17171a', { gloss: .45 })); return; }
  add(slottedBar(L, less ? JOINT + 1 : head.tilt ? JOINT - 1.3 : JOINT + 2.4, nut.half + (less || head.tilt ? -.05 : .03)), s.nut === 'brass' ? metal('brass', 'satin') : plastic(opt(s, 'nut').c[0], { gloss: .55 }));
}


// ---- inlays ----
const MARKS = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24];
const NOISE = `
float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + 1.), f.x), f.y); }
float fb(vec2 p){ return vn(p) * .5 + vn(p * 2.1 + 7.) * .28 + vn(p * 4.3 + 3.) * .15 + vn(p * 9.1) * .07; }
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
`;
const cached = {}, once = (k, f) => cached[k] ||= f();
// Tiling 48 mm texture; field(p) returns the pattern height that also bends the normals
const shell = (name, body, params, ppm = 14) => once(name, () => {
  const b = bake({ region: [0, 0, 48, 48], ppm, wrap: THREE.MirroredRepeatWrapping, frag: NOISE + body }); for (const t of [b.color, b.normal, b.orm]) t.repeat.set(1 / 48, 1 / 48);
  return new THREE.MeshPhysicalMaterial({ name, map: b.color, normalMap: b.normal, roughnessMap: b.orm, metalnessMap: b.orm, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: .06, ...(params.iridescence ? { iridescenceThicknessMap: b.orm } : {}), ...params });
});
const BUMP = 'float e = .04, a0 = field(p); vec2 g = vec2(field(p + vec2(e, 0.)) - a0, field(p + vec2(0., e)) - a0) / e;';
const pearl = () => shell('mother of pearl', `
float field(vec2 p){ vec2 q = p * vec2(.09, .17) + 1.5 * fb(p * .08 + 3.); return fb(q); }
void bake(vec2 p){ ${BUMP} float w = .5 + .5 * sin(a0 * 21.), s = .5 + .5 * sin(a0 * 85. + p.y * .6); vec3 c = mix(vec3(.63, .66, .67), vec3(.91, .895, .86), smoothstep(.22, .75, a0) * .7 + .3 * w); c += .04 * cos(6.283 * (a0 * 3.2 + vec3(0., .36, .68))); c *= .965 + .05 * s;
  outColor = lin(c); outNormal = normalize(vec3(-g * .9, 1.)) * .5 + .5; outOrm = vec3(1., .2 + .16 * w, 0.); }`, { iridescence: .28, iridescenceIOR: 1.6, iridescenceThicknessMinimum: 100, iridescenceThicknessMaximum: 1500 });
const abalone = () => shell('abalone', `
float field(vec2 p){ vec2 q = p * vec2(.13, .2) + 2.8 * fb(p * .09 + 11.); return fb(q + 1.9 * fb(q * 1.3 + 5.)); }
void bake(vec2 p){ ${BUMP} float t = a0 * 5.2 + fb(p * .5) * .7, k = fract(t), i = h1(vec2(floor(t), 3.)); vec3 c = .5 + .5 * cos(6.283 * (vec3(.52, .30, .12) + (i * .45 + k * .36) + a0 * .9)); c = mix(c, vec3(.06, .56, .58), .5); c *= .5 + .75 * fb(p * vec2(.8, 1.6));
  float line = smoothstep(.0, .06, k) * smoothstep(1., .9, k); c = mix(vec3(.05, .07, .08), c, line); outColor = lin(clamp(c, 0., 1.)); outNormal = normalize(vec3(-g * 1.4, 1.)) * .5 + .5; outOrm = vec3(1., .24 + .16 * a0, .45); }`, { iridescence: .4, iridescenceIOR: 1.6, iridescenceThicknessMinimum: 100, iridescenceThicknessMaximum: 1500 });
// Every piece of size r round (cx, cy) is cut from its own spot of the 48 mm texture, clear of the mirror seams
const own = (g, cx, cy, r) => { const uv = g.attributes.uv, j = Math.max(0, 22 - r), k = cx * .7 + cy * 1.3; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) - cx + 24 + j * Math.sin(k * 12.9), uv.getY(i) - cy + 24 + j * Math.sin(k * 7.3)); return g; };
const CELL = `vec3 cell(vec2 p){ vec2 i = floor(p); float d = 9., d2 = 9.; vec2 id; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 c = i + vec2(x, y), o = c + vec2(h1(c), h1(c + 17.)); float l = dot(o - p, o - p); if (l < d) { d2 = d; d = l; id = c; } else d2 = min(d2, l); } return vec3(id, sqrt(d2) - sqrt(d)); }`;
const flake = () => shell('metal flake', `${CELL}
void bake(vec2 p){ vec3 c = cell(p * 3.4); float r = h1(c.xy + 3.), a = 6.283 * h1(c.xy + 9.); outColor = lin(vec3(.86, .63, .22) * (.55 + .7 * r)); outNormal = normalize(vec3(.55 * h1(c.xy + 5.) * vec2(cos(a), sin(a)), 1.)) * .5 + .5; outOrm = vec3(1., .3, .95); }`, {}, 18);
const acrylic = (c, glow = 0) => once('acrylic' + c + glow, () => new THREE.MeshPhysicalMaterial({ name: 'acrylic ' + c, color: c, roughness: glow ? .42 : .16, clearcoat: glow ? .4 : 1, clearcoatRoughness: .05, ...(glow ? { emissive: c, emissiveIntensity: glow } : {}) }));
const inlayMaterial = (id, c) => id === 'mother-of-pearl' ? pearl() : id === 'abalone' ? abalone() : id.startsWith('gold-metal') ? flake() : id === 'mirror-gold' ? metal('gold', 'polished') : acrylic(c, id.startsWith('luminlay') ? .22 : 0);

function inlays(s, L, topZ, add) {
  const kind = s.inlay, mat = opt(s, 'inlayMat'), groups = mat.c.map(() => []), under = [], all = MARKS.filter(f => f <= L.frets), E = .01;
  if (kind.startsWith('none')) return;
  const on = (x, Y, lift) => { const z = topZ(x, Y), a = (topZ(x + E, Y) - z) / E, b = (topZ(x, Y + E) - z) / E, l = Math.hypot(a, b, 1); return [x, Y, z + lift, -a / l, -b / l, 1 / l]; };
  // area between two curves A(t) and B(t), laid on the board, with a hairline of dark filler round it
  const patch = (cx, cy, A, B, i, n = 40, m = 8, r = 3) => { for (const [k, lift, to] of [[1, .035, groups[i % groups.length]], [1 + .08 / r, .015, under]]) to.push(own(sheet(range(n).map(t => { const a = A(t), b = B(t); return range(m).map(u => on(cx + k * lerp(a[0], b[0], u), cy + k * lerp(a[1], b[1], u), lift)); }), sheetFlip(A, B)), cx, cy, r)); };
  const sheetFlip = (A, B) => { const a = A(.4), b = B(.4), c = A(.6), d = B(.6), u = [b[0] - a[0], b[1] - a[1]], v = [(c[0] + d[0] - a[0] - b[0]), (c[1] + d[1] - a[1] - b[1])]; return u[0] * v[1] - u[1] * v[0] < 0; };
  const circle = r => t => [r * Math.cos(t * 2 * Math.PI), r * Math.sin(t * 2 * Math.PI)], poly = p => t => { const k = t * p.length, i = Math.min(p.length - 1, k | 0); return mix(p[i], p[(i + 1) % p.length], k - i); }, zero = () => [0, 0];
  const place = (f, x) => { const a = L.fretAt(f, x), b = L.fretAt(f - 1, x); return { x, y: (a + b) / 2, h: b - a }; }, half = f => L.halfAt(L.fretAt(f - .5, 0));
  const dot = (q, i, r) => patch(q.x, q.y, zero, circle(r), i, 48, 5, r), ring = (q, i, r, th = 1.15) => patch(q.x, q.y, circle(r - th), circle(r), i, 56, 2, r);
  const moon = (q, i, r) => { const a = .72, o = t => { const k = lerp(a, 2 * Math.PI - a, t); return [r * Math.cos(k), r * Math.sin(k)]; }, x = r * Math.cos(a), y = r * Math.sin(a), R = r * .8, d = Math.asin(y / R), c = x - R * Math.cos(d); patch(q.x - r * .1, q.y, o, t => { const k = lerp(d, 2 * Math.PI - d, t); return [c + R * Math.cos(k), R * Math.sin(k)]; }, i, 48, 5, r); };
  const yin = (q, i, r) => { const e = (y, k) => { const o = Math.sqrt(Math.max(0, r * r - y * y)), m = Math.sqrt(Math.max(0, r * r / 4 - (Math.abs(y) - r / 2) ** 2)) * Math.sign(y); return k < 0 ? [-o, m] : [m, o]; }, Yt = t => -r * Math.cos(t * Math.PI);
    patch(q.x, q.y, t => [e(Yt(t), -1)[0], Yt(t)], t => [e(Yt(t), -1)[1], Yt(t)], i, 48, 6, r); blacks.push([q.x, q.y, t => [e(Yt(t), 1)[0], Yt(t)], t => [e(Yt(t), 1)[1], Yt(t)], .025]); const eye = r * .15; dot({ x: q.x, y: q.y - r / 2 }, i, eye); blacks.push([q.x, q.y + r / 2, zero, circle(eye), .045]); };
  const blacks = [];
  if (kind.includes('fret-lines')) for (let f = 1; f <= L.frets; f++) { const a = L.wire.w / 2 + .35, X = half(f) - .1, y0 = L.fretAt(f, 0), k = L.fretAt(f, 1) - y0; if (L.fretAt(f - 1, 0) - y0 > 6) patch(0, y0, t => [lerp(-X, X, t), k * lerp(-X, X, t) + a], t => [lerp(-X, X, t), k * lerp(-X, X, t) + a + 1.5], f - 1, 30, 2, 400); }
  if (kind !== 'acrylic-fret-lines') all.forEach((f, i) => {
    const e = half(f), dbl = f % 12 === 0, sg = f <= 12 ? -1 : 1, near = e - 6.4, stag = (dbl ? [near, near - 9.5] : [near]).map(x => place(f, sg * x)), mid = (dbl ? [-.5, .5] : [0]).map(k => place(f, k * e)), one = place(f, 0), fit = (r, h, k = .5) => Math.min(r, k * (h - L.wire.w - 1.4));
    if (kind === 'staggered-offset-dots' || kind === 'crescent-moon-staggered-dots' && f !== 12) stag.forEach(q => dot(q, i, fit(2, q.h)));
    else if (kind.startsWith('offset-dots')) (dbl ? [near, near - 9.5] : [near]).forEach(x => { const q = place(f, -x); dot(q, i, fit(2, q.h)); });
    else if (/dots$/.test(kind) && !kind.startsWith('crescent')) mid.forEach(q => dot(q, i, fit(3.1, q.h)));
    else if (kind === 'staggered-offset-rings') stag.forEach(q => ring(q, i, fit(3.7, q.h), 1.1));
    else if (kind === 'centre-rings') mid.forEach(q => ring(q, i, fit(5, q.h), 1.35));
    else if (kind === 'blocks') { const X = e * .6, m = Math.max(.2, (L.wire.w / 2 + 1.4) / one.h), edge = k => t => { const x = lerp(-X, X, t); return [x, lerp(L.fretAt(f, x), L.fretAt(f - 1, x), k) - one.y]; }; patch(0, one.y, edge(m), edge(1 - m), i, 26, 3, X); }
    else if (kind === 'diamonds') mid.forEach(q => { const h = fit(7.5, q.h, .46), x = Math.min(4.6, h * .8); patch(q.x, q.y, zero, poly([[0, h], [-x, 0], [0, -h], [x, 0]]), i, 24, 5, x); });
    else if (kind === 'shark-teeth') { const y = one.h / 2 - L.wire.w / 2 - 1.6, x0 = (s.boardBind === 'none' ? .8 : 2.3) - e, w = e * (dbl ? .84 : lerp(1.32, .86, (f - 3) / 18)), tooth = sg => { const p = [[sg * x0, y], [sg * x0, -y], [sg * (x0 + w), -y]].map(([x, y]) => [x, y + place(f, x).y - one.y]); patch(0, one.y, t => mix(p[0], p[2], t), t => mix(p[1], p[2], t), i, 30, 8, e); }; tooth(1); if (dbl) tooth(-1); }
    else if (kind === 'hexagons') mid.forEach(q => { const r = fit(5.6, q.h); patch(q.x, q.y, zero, poly(range(5, 0, 5).map(k => [r * Math.cos(k * Math.PI / 3), r * Math.sin(k * Math.PI / 3)])), i, 36, 5, r); });
    else if (kind.startsWith('crescent')) (kind === 'crescent-moons' ? mid : [one]).forEach(q => moon(q, i, fit(kind === 'crescent-moons' ? 5 : 7, q.h)));
    else if (kind === 'yin-yang') mid.forEach(q => yin(q, i, fit(5.4, q.h)));
    else if (kind.startsWith('neo') && f === 12) ring(one, i, fit(8.4, one.h), 1.5);
  });
  groups.forEach((g, i) => g.length && add(mergeGeometries(g), inlayMaterial(s.inlayMat, mat.c[i]))); if (under.length) add(mergeGeometries(under), plastic('#120e0b', { gloss: .3 }));
  if (blacks.length) add(mergeGeometries(blacks.map(([cx, cy, A, B, lift]) => sheet(range(44).map(t => { const a = A(t), b = B(t); return range(5).map(u => on(cx + lerp(a[0], b[0], u), cy + lerp(a[1], b[1], u), lift)); }), sheetFlip(A, B)))), acrylic('#101012'));
}
function sideDots(s, L, topZ, add) {
  const c = { 'luminlay-green': ['#b4f2a8', .3], 'luminlay-blue': ['#9bd6ff', .3], 'luminlay-orange': ['#ffbd74', .3], white: ['#f4f3ee', 0], black: ['#0c0c0d', 0], 'white-side-bars': ['#f4f3ee', 0] }[s.side], bar = s.side.includes('bars'), g = [], rim = [];
  for (const f of MARKS) if (f <= L.frets) for (const o of f % 12 ? [0] : bar ? [-3.4, 3.4] : [-2.3, 2.3]) {
    const x0 = -L.halfAt(L.fretAt(f - .5, 0)), Y = (L.fretAt(f, x0) + L.fretAt(f - 1, x0)) / 2 + o, a = bar ? 2.6 : 0, r = bar ? .75 : 1.15, z = Math.min((JOINT + L.boardZ(x0, Y) - .9) / 2 + .35, topZ(x0, Y) - r - .1);      // below the edge of a scallop as well
    for (const [k, d, to] of [[0, .03, g], [.1, .018, rim]]) { const x = -L.halfAt(Y) - d, p = range(31, 0, 2 * Math.PI * 31 / 32).map(t => [x, Y + Math.cos(t) * (r + k) + Math.sign(Math.cos(t)) * a, z + Math.sin(t) * (r + k), -1, 0, 0]); to.push(sheet([p, p.map(() => [x, Y, z, -1, 0, 0])].map(r => [...r, r[0]]), true)); }
  }
  add(mergeGeometries(g), acrylic(...c)); add(mergeGeometries(rim), plastic('#120e0b', { gloss: .3 }));
}
// ---- access to the truss rod ----
// Fender heads have a drop-shaped hole there: its floor falls towards the neck, with a round trough for the wrench in it. half: half width of the hole at 0 (round, next to the nut) .. 1 (its point)
const DROP = { from: 8.8, len: 23.5, w: 5.3, half: t => t < .32 ? Math.sqrt(1 - ((.32 - t) / .32) ** 2) : 1 - ((t - .32) / .68) ** 1.7 };
// The owner's heads and the Kyber's have an open slot with round ends, one shows the wood of the neck in it: mm above the nut, length, half width
const SLOT = { y1: [16, 30, 5], y2: [14, 33, 7], y3: [15, 35, 7.5], y4: [15, 18, 3.3], kyber: [6.5, 31, 4.6] }, slotted = ([from, len, w]) => ({ from, len, w, half: t => { const d = Math.min(t, 1 - t) * len; return d < w ? Math.sqrt(1 - (1 - d / w) ** 2) : 1; } });
// Cuts a hole into finely split surfaces. rim: its outline as [x, Y, z], z(x, Y): the surface there, within(x, Y): in the hole, low: what lies deeper stays
function holeIn(rim, z, within, low) {
  const near = (x, Y) => { let b = 1e9, q; rim.forEach((p, i) => { const o = rim[(i + 1) % rim.length], u = o[0] - p[0], v = o[1] - p[1], t = clamp(((x - p[0]) * u + (Y - p[1]) * v) / (u * u + v * v), 0, 1), X = p[0] + u * t, W = p[1] + v * t, d = Math.hypot(x - X, Y - W); if (d < b) { b = d; q = [X, W, z(X, W)]; } }); return { d: b, q }; };
  const [x0, x1, y0, y1] = [0, 1].flatMap(k => [Math.min(...rim.map(p => p[k])), Math.max(...rim.map(p => p[k]))]);
  return g => drill(refine(g, (p, q) => { const l = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), x = (p[0] + q[0]) / 2, Y = (p[1] + q[1]) / 2, e = l / 2 + .5; return l > .5 && p[2] > low && q[2] > low && x > x0 - e && x < x1 + e && Y > y0 - e && Y < y1 + e && near(x, Y).d < l / 2 + .4; }), (x, Y, h) => h > low && within(x, Y) ? near(x, Y).q : null);
}
function trussHole({ nut, boardZ, bridge, head }, F) {
  const slit = SLOT[head.key], H = slit ? slotted(slit) : DROP, Y0 = nut.Y + (bridge.lock ? Math.max(17.5, H.from) : H.from), at = t => Y0 + t * H.len, z = (x, Y) => Math.min(boardZ(x, nut.Y), F.z(Y - nut.Y)), ts = range(40).map(i => (1 - Math.cos(i * Math.PI)) / 2), rim = [...ts.map(t => [H.w * H.half(t), at(t)]), ...ts.slice(1, -1).reverse().map(t => [-H.w * H.half(t), at(t)])].map(([x, Y]) => [x, Y, z(x, Y)]);
  const cut = holeIn(rim, z, (x, Y) => { const t = (Y - Y0) / H.len; return t > 0 && t < 1 && Math.abs(x) < H.w * H.half(t); }, -1);
  const floor = slit ? (x, Y) => { const s = (at(1) - Y) / H.len, u = clamp(Math.abs(x) / H.w, 0, 1); return head.faceZ - lerp(3.5, 8.5, smooth(0, .5, s)) + 2.4 * (1 - Math.sqrt(1 - u ** 4)); } : (x, Y) => { const s = at(1) - Y, z = -.2 - .16 * s, r = 3.5 * Math.sqrt(1 - clamp((11.5 - s) / 3.5, 0, 1) ** 2); return s > 8 && Math.abs(x) < r ? z + .9 - Math.max(.9, Math.sqrt(r * r - x * x)) : z; };
  const inner = sheet(range(70).map(i => { const e = (1 - Math.cos(i * Math.PI)) / 2, Y = at(e), w = Math.max(.02, H.w * H.half(e)); return [[-w, Y, z(w, Y)], ...range(36, -1, 1).map(k => [k * w * .995, Y, floor(k * w, Y)]), [w, Y, z(w, Y)]]; }));
  return { cut, inner, slit, Y0 };
}
// The RG's cover, seen from the front. Behind a locking nut it starts after the string retainer bar
const onCover = ({ nut, head, bridge }) => (x, y) => [head.reversed ? -x : x, nut.Y + y + (bridge.lock ? 31.5 : 8.5)];
// What lies over the truss rod: its slot, or the RG's cover
export const trussRoom = L => { const at = SLOT[L.head.key]; if (!at) return L.head.tilt ? trussCover(L) : null; const [from, len, w] = at, Y = L.nut.Y + from; return [[-w, Y], [w, Y], [w, Y + len], [-w, Y + len]]; };
export const trussCover = L => [[-18.6, 0], [18.6, 0], [17.4, 4.3], [8.2, 36.4], [-5.2, 32.4], [-17.8, 4.8]].map(p => onCover(L)(...p));
function trussHead(s, L, { F, hole }, add) {
  const { nut, head, bridge: { lock } } = L, M = headMatrix(L), g = new THREE.Group(), b = batch();
  if (hole) {                                                              // in a slot the wood of the neck shows, and the end of the rod
    add(hole.inner.applyMatrix4(M), hole.slit ? woodMaterial('mahogany', { region: [-20, Math.floor(nut.Y), 40, 60], finish: 'raw' }) : plastic('#111113', { gloss: .55, coat: .6 }));
    if (hole.slit) { b.add(metal('black', 'satin'), lathe([[1.7, 0], [2.9, 0, .4], [2.9, 12]], 32), place(0, hole.Y0 + Math.min(9, hole.slit[1] / 2), head.faceZ - 4.6, { rx: Math.PI / 2 })); b.into(g); g.applyMatrix4(M); add(g); }
    return;
  }
  b.add(plastic('#0f0f11', { gloss: .7, coat: .6 }), slab(trussCover(L), 1.5, { bevel: [0, .4], corner: 1.1 }), place(0, 0, head.faceZ));
  for (const p of [[6.6, 32.8], [-14, 4.2], [14, 4.2]]) { const [x, Y] = onCover(L)(...p); b.screw(metal('black', 'polished'), place(x, Y, head.faceZ + 2.1), 1.9, 'phillips', 'button'); }
  if (lock) add(sheet(range(10, F.from + .5, 28).map(y => [-9.2, 9.2].map(x => [x, nut.Y + y, F.z(y) + .06]))).applyMatrix4(M), cavity());      // the channel behind the locking nut
  b.into(g); g.applyMatrix4(M); add(g);
}
// Spoke wheel, 1/2" across, on the end of the rod between the fretboard and the neck pickup. hardware.js cuts its hole
const WHEEL = { r: 6.35, len: 7, hole: 1.3 };
function trussWheel(L, add, z = 5) {
  const { r, len, hole } = WHEEL, { PI, hypot, cos, sin } = Math, b = batch(), black = metal('black', 'satin'), steel = metal('steel', 'polished'), M = place(0, L.wheelY, JOINT - z, { rx: -PI / 2 }), put = (mat, g, m) => b.add(mat, g, m ? M.clone().multiply(m) : M);
  const next = (x, y, h) => { const a = Math.round(Math.atan2(y, x) * 4 / PI) * PI / 4; return { a, t: y * cos(a) - x * sin(a), h: h - len / 2 }; }, on = (x, y) => hypot(x, y) > r - .1;      // the nearest of the eight holes
  const g = refine(lathe([[0, 0], [r, 0, .7], [r, len, .7], [0, len]], 64), (p, q) => { const l = hypot(...p.map((v, i) => v - q[i])), m = next(...p.map((v, i) => (v + q[i]) / 2)); return l > .4 && on(...p) && on(...q) && hypot(m.t, m.h) < hole + l / 2 + .3; });
  put(black, drill(g, (x, y, h) => { const n = next(x, y, h), d = hypot(n.t, n.h), k = hole / (d || 1), t = n.t * k, R = Math.sqrt(r * r - t * t); return on(x, y) && d < hole ? [R * cos(n.a) - t * sin(n.a), R * sin(n.a) + t * cos(n.a), len / 2 + n.h * k] : null; }));
  for (let i = 0; i < 8; i++) { const a = i * PI / 4, u = new THREE.Vector3(cos(a), sin(a), 0), v = new THREE.Vector3(-sin(a), cos(a), 0); put(black, inside(lathe([[hole, r - 2.6], [hole, r - .12]], 24)), new THREE.Matrix4().makeBasis(v, new THREE.Vector3(0, 0, 1), u).setPosition(0, 0, len / 2)); }
  put(cavity(), lathe([[r - 2.5, .5], [r - 2.5, len - .5]], 32)); put(steel, lathe([[0, -.9], [2.3, -.9, .4], [2.3, .2]], 32)); put(steel, lathe([[2.9, len - .2], [2.9, len + 5]], 32)); add(b.into(new THREE.Group()));
}
// The same wheel in a slot of the fretboard, as on the owner's headless bass
function trussSlot(L, topZ, add, mat) {
  const [w, h, r] = [24, 9, 3.5], out = rect(w, h, r, 0, L.slotY).flatMap((p, i, a) => { const q = a[(i + 1) % a.length], m = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 2); return range(m).slice(0, -1).map(t => mix(p, q, t)); }), rim = out.map(([x, Y]) => [x, Y, topZ(x, Y)]), round = f => sheet([...rim, rim[0]].map(f), true), deep = .2;      // deep: its dark floor, just above the body
  add(round(([x, Y, z]) => [[x, Y, z], [x, Y, JOINT]]), mat); add(mergeGeometries([round(([x, Y]) => [[x, Y, JOINT], [x, Y, deep]]), cap(out.map(([x, Y]) => [x, Y, deep]), [0, 0, 1])]), cavity()); trussWheel(L, add, 2);
  return holeIn(rim, topZ, (x, Y) => Math.hypot(Math.max(0, Math.abs(x) - w / 2 + r), Math.max(0, Math.abs(Y - L.slotY) - h / 2 + r)) < r, JOINT + .5);
}

// The owner's logo, where tuners, string tree and truss rod cover leave the head free: width, x and height above the nut of its middle (y2: both from the farthest tuner), slant. For the usual and the reversed head, then the same for left-handed guitars, where it reads from the tip to the nut. In black or white, whichever shows better on the face
const LOGO = { strat: [[68, 28.2, 86, .14], [68, -27.5, 84, -.14], [68, 23.7, 98, .1], [68, -25.2, 94, -.14]], tele: [[62, 20.8, 114, 0], [57, -20.8, 111, .07], [57, 22.2, 102, .07], [57, -23, 100, -.1]], rg: [[70, 20, 88, .14], [70, -20, 92, -.07], [70, 19.2, 96, 0], [70, -20, 94, -.07]],
  y1: [[59, 16.5, 101.5, 0], [66, -13.5, 96, .04], [66, 13.5, 95, -.12], [66, -15.5, 93, .04]], y2: [[14, 14.5, -3.6, 0], [14, -15.5, -1.6, .04], [14, 15.5, -1.6, -.04], [14, -14.5, -3.6, 0]], y3: [[52, 16.5, 89, -.12], [52, -17.5, 90, .12], [52, 17.5, 89, -.12], [52, -17.5, 89, .08]], y4: [[60, 25.8, 104.8, .19], [60, -25.8, 104.8, -.19], [60, 25.8, 104.8, .19], [60, -25.8, 104.8, -.19]], kyber: [[11, 16.5, 29, 0], [11, -15.5, 31, 0], [11, 16.5, 31, 0], [11, -16.5, 31, 0]] };
const BESIDE = { strat: [LOGO.strat[0], LOGO.strat[1], [68, 28, 80, .1], [68, -29, 80, -.15]], tele: [[58, 24, 112, .1], [57, -24, 104, 0], [47, 25, 100, .05], [53, -25, 100, -.1]], rg: [[62, 24, 80, .05], [60, -25, 76, -.05], [52, 23, 96, 0], [52, -24, 92, -.05]],
  y1: [[50, 22.5, 103, .04], [55, -23, 104, 0], [50, 22.5, 99, -.04], [50, -23.5, 100, -.04]], y2: [[12.9, 17, -2.6, .12], [12.9, -17.5, -1.6, .04], [12.9, 17.5, -1.6, -.04], [12.9, -17, -2.6, -.12]], y3: [[52, 25.5, 118, -.12], [52, -24.5, 118, .08], [52, 25.5, 119, -.12], [52, -24.5, 111, .08]], y4: [[56, 27.7, 104.8, .19], [56, -27.5, 104.8, -.19], [56, 27, 104.8, .19], [56, -26.8, 104.8, -.19]], kyber: [[10, -21.5, 31, 0], [10, 21.5, 31, -.04], [10, -21.5, 32, -.08], [10, 22.5, 32, -.08]] };      // next to the dark strips of the pinstriped neck
const LETTER = /^(y2|kyber)$/;      // heads that carry only its first letter. On the Kyber it stands upright when the guitar is played, like Kiesel's K; on the owner's angular head, when the guitar stands
// Headless necks have the letter too: on the wing of a Mini Kyber end, otherwise on the flat back of the head, as on the owner's headless bass, where it is stretched. The LowPro leaves no place for it
export function logoAt(s, { head, nut }) {
  if (head.style) return head.style === 'short' ? null : head.style === 'kyber' ? { name: 'y', w: 11, x: .5 - head.w, y: head.length - 28.5, turn: Math.PI / 2 } : head.style === 'block' ? { name: 'y', w: .436 * head.length, x: .076 * head.length, y: (head.join + head.length) / 2 - 2.25, turn: 0, back: true, tall: 1.31 } : { name: 'y', w: 14, x: 0, y: head.join ? (head.join + head.length) / 2 + 1 : head.length - 14, turn: 0, back: true };
  const [w, x, y, slant] = (s.overlay === 'neck' && opt(s, 'neck').polish ? BESIDE : LOGO)[head.key][+head.reversed + 2 * (s.hand === 'left-handed')], from = head.key === 'y2' ? head.posts.reduce((a, b) => b.Y > a.Y ? b : a) : { x: 0, Y: nut.Y };
  return { name: LETTER.test(head.key) ? 'y' : 'yildizian', w, x: from.x + x, y: from.Y - nut.Y + y, turn: slant + (head.key === 'y2' ? 0 : Math.PI / 2) };
}
const light = c => { const { r, g, b } = new THREE.Color(c); return .2126 * r + .7152 * g + .0722 * b; };
function headLogo(s, L, spec, treat, add) {
  const { head } = L, spot = logoAt(s, L); if (!spot) return; const { name, w, x, y, turn, back, tall = 1 } = spot, wood = back ? WOODS[opt(s, 'neck').wood].a : treat === 'none' ? WOODS[spec.wood].a : opt(s, 'treat').c[0], bare = back ? !s.neckFin.startsWith('painted') : s.headFin === 'natural';
  const face = !back && s.headFin === 'black' ? '#0c0c0e' : bare || s.finish === 'natural' ? wood : s.finish === 'custom' ? s.customColor : opt(s, s.finish).c?.[0] || wood;
  add(logo(name, w).scale(1, tall, 1).applyMatrix4(back ? place(x, L.nut.Y + y, head.back - .05, { ry: Math.PI }) : L.less ? place(x, L.nut.Y + y, head.face + .05, { rz: turn }) : headMatrix(L).multiply(place(x, L.nut.Y + y, head.faceZ + .05, { rz: turn }))), plastic(light(face) * (s.finish === 'sparkle' ? .4 : 1) > .16 ? '#131315' : '#eae7df', { gloss: .6 }));
}

export function build(s, L, surf) {
  JOINT = L.BOARD_Z - L.BOARD_T;
  const g = new THREE.Group(), add = (o, mat) => g.add(o.isObject3D ? o : mesh(o, mat)), { head } = L, hw = 72, under = L.ramp ? L.ramp.len + 4 : 12, region = [-hw, Math.floor(L.end) - under, 2 * hw, Math.ceil(L.top - L.end) + 12 + under], { less } = L, hb = Math.max(44, Math.ceil(L.halfAt(L.end)) + 6);
  // relic: the playing hand rubs the lacquer off the middle of the neck, and the edges of the head get knocked
  const onNeck = { region, ppm: 7 }, straight = { ...onNeck, shift: 200 }, wood = opt(s, 'neck'), painted = s.neckFin.startsWith('painted'), finish = { 'raw-satin': 'raw', 'tung-oil': 'oil', 'clear-satin': 'satin', 'clear-gloss': 'gloss' }[s.neckFin], [y0, y1] = [L.fretAt(s.relic === 'heavy' ? 16 : 11), L.fretAt(s.relic === 'heavy' ? 1 : 2.5)], hem = head.outline;
  const neckMat = wornPart(s.relic, painted ? paintMaterial(s, { gloss: /gloss/.test(s.neckFin), rear: true, wood, ...straight }) : woodMaterial(wood, { ...straight, finish }), s.relic !== 'none' && woodMaterial(wood, { ...straight, finish: 'raw' }), onNeck,
    { hem, soft: { raw: 10, oil: 10, satin: 2, gloss: 1.2 }[finish], grime: .2, amber: !painted && /satin|gloss/.test(finish), spots: { medium: [[-1, (y0 + y1) / 2, 19, (y1 - y0) / 2, 0]], heavy: [[0, (y0 + y1) / 2, 52, (y1 - y0) / 2, 0]] }[s.relic] });
  const onBoard = { region: [-hb, region[1], 2 * hb, Math.ceil(L.nut.Y - L.end) + (less ? 80 : 28) + under], ppm: 9 }, boardMat = wornPart(s.relic, woodMaterial(opt(s, 'board'), { ...onBoard, finish: 'satin', treat: s.treat }), null, onBoard, { board: L, amber: /maple/.test(s.board) });
  // face of the head: the neck itself, or a veneer of the wood of the fretboard, of the body top or another one
  const own = s.overlay === 'neck', spec = opt(s, { neck: 'neck', board: 'board', top: s.topType === 'none' ? 'body' : 'top' }[s.overlay] || 'overlay'), cut = own ? straight : { region: [-hw, Math.floor(L.nut.Y) - 14, 2 * hw, Math.ceil(head.length) + 28], ppm: 9 }, treat = s.overlay === 'board' ? s.treat : 'none';
  const worn = (m, amber) => wornPart(s.relic, m, s.relic !== 'none' && woodMaterial(spec, { ...cut, finish: 'raw' }), cut, { hem: head.slab || hem, amber });
  const faceMat = s.headFin === 'black' ? worn(plastic('#0c0c0e', { gloss: .6, coat: 1 })) : s.headFin !== 'natural' ? worn(paintMaterial(s, { gloss: /gloss/.test(s.coat), wood: spec, ...cut })) : less && s.overlay === 'board' ? boardMat : worn(woodMaterial(spec, { ...cut, treat, finish: 'gloss' }), true);
  const topZ = boardSurface(s, L), body = (less ? neckAndTip : neckAndHead)(s, L, surf), board = boardParts(s, L, topZ, body), bind = opt(s, 'boardBind');
  const slot = L.slotY && trussSlot(L, topZ, add, boardMat);
  add(body.wood, neckMat); if (body.face) add(body.face, faceMat); { const g = mergeGeometries(board.board); add(slot ? slot(g) : body.hole && !head.tilt ? body.hole.cut(g) : g, boardMat); }
  if (L.ramp) add(fingerStep(L), woodMaterial(opt(s, 'board'), { ...onBoard, finish: 'gloss', treat: s.treat }));
  if (body.bore) { const nut = screw(metal('steel', 'polished'), 3.9, 'hex', 'cap'); nut.position.set(0, tipY(L, 0) - 8, rodZ(L)); nut.rotation.x = -Math.PI / 2; add(nut); add(body.bore, cavity()); }
  if (board.binding.length) add(mergeGeometries(board.binding), s.boardBind === 'flamed-maple' ? woodMaterial('flamed-maple', { region, finish: 'gloss' }) : plastic(bind.c[0], { gloss: .6 }));
  add(mergeGeometries(board.dark), plastic('#1d140d', { gloss: .2 }));
  if (board.lines) add(board.lines, plastic(light(s.treat === 'none' ? WOODS[opt(s, 'board').wood].a : opt(s, 'treat').c[0]) > .16 ? '#3b2415' : '#d9c79c', { gloss: .3 }));
  if (!fretless(s)) add(mergeGeometries(range(L.frets - 1, 1, L.frets).map(f => fret(L, f))), metal('steel', 'polished'));
  if (less || !L.bridge.lock) nutParts(s, L, add); inlays(s, L, topZ, add); sideDots(s, L, topZ, add);
  headLogo(s, L, spec, treat, add);
  s.truss === 'wheel' ? trussWheel(L, add) : less || trussHead(s, L, body, add);
  return g;
}
