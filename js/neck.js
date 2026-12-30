// Neck: shaft and heel, headstock, fretboard, frets, inlays, side dots, nut and the access to the truss rod.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { opt, WOODS } from './data.js';
import { fillet } from './head.js';
import { woodMaterial } from './woods.js';
import { paintMaterial } from './finish.js';
import { wornPart } from './relic.js';
import { metal, plastic, cavity } from './materials.js';
import { bake } from './bake.js';
import { logo } from './logos.js';
import { mesh, batch, place, lathe, slab, inside, refine, drill, headMatrix } from './parts.js';
export const deps = ['shape', 'scale', 'frets', 'radius', 'neck', 'profile', 'neckFin', 'head', 'reverse', 'overlay', 'headFin', 'truss', 'joint', 'topType', 'top', 'body', 'board', 'treat', 'bridge', 'floyd', 'inlay', 'inlayMat', 'side', 'boardBind', 'scallop', 'nut',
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
const THICK = kind => kind === 'thin-flat-d' ? [18, 20] : [21, 23];         // at the 1st and the 12th fret, fretboard included
// Cross-section from the bass edge round the back to the treble edge: [x, depth below the joint]. k: 0 at the nut .. 1 at the body, sq: 0 for the playing profile .. 1 for the square heel
// The asymmetric ones lean: their crest m runs from the bass side at the nut to the treble side at the body
export function profile(kind, hw, D, k, sq = 0) {
  const round = ROUND[kind], m = kind.startsWith('asymmetric') ? hw * lerp(-.24, .2, k) : 0, o = 1 - sq, pins = f => [lerp(m - f * hw, 2 - hw, sq), lerp(m + f * hw, hw - 2, sq)];
  if (round) {
    const c = [lerp(...round, k), lerp(round[1], round[0], k)].map(p => lerp(2 / p, .12, sq)), x = m * o;
    return { flat: pins(m ? .5 : .66), p: range(100, 0, Math.PI).map(a => { const q = Math.cos(a), far = +(q < 0); return [x + (far ? hw - x : -hw - x) * Math.abs(q) ** c[far], D * Math.abs(Math.sin(a)) ** c[far]]; }) };
  }
  const at = pins(.1), c = lerp(2.8, D - 2, sq), r = lerp(5, 1.5, sq), R = lerp(8, 1.5, sq), z = o * (k - 1);
  return { flat: pins(.5), p: fillet([[-hw, 0, 0], [-hw, c, r], [at[0], D - z, R], [at[1], D - z, R], [hw, c, r], [hw, 0, 0]], 4) };
}
// Picture of a profile for the option panel: cut across at the nut, with a dashed line where it differs at the body
export function sectionSwatch({ id }) {
  const c = Object.assign(document.createElement('canvas'), { width: 168, height: 112 }), g = c.getContext('2d'), w = 25, line = k => { g.beginPath(); for (const [x, d] of profile(id, w, THICK(id)[0] - 5, k).p) g.lineTo(x, d); }; g.translate(84, 42); g.scale(2.9, 2.9);
  g.fillStyle = '#dcb67f'; line(0); g.fill(); if (id.startsWith('asymmetric')) { g.lineWidth = .7; g.setLineDash([2, 1.6]); g.strokeStyle = '#a0a2a8'; line(1); g.stroke(); }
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
function plateSection(b, t, zt, zb, r) {
  const B = side(b.p, b.n, zt, zb, r), T = side(t.p, t.n, zt, zb, r).reverse(), p = B.at(-1), q = T[0];
  return [...B, ...range(FLAT, 0, 1).slice(1, -1).map(k => [...mix(p.slice(0, 3), q.slice(0, 3), k), 0, 0, -1]), ...T];
}

// How the face of the headstock runs, before it leans back. y: mm above the nut. On Fender heads the fretboard goes on a little behind the nut, then a hollow of radius R drops to the face. A locking nut stands on a flat shelf 16 mm long
// from: where the face begins, end: where it is flat, z: its height, at: where the hollow is `d` above the face, shelf: top of the neck wood in front of the face
function faceLine({ head: { tilt, faceZ }, bridge: { lock }, BOARD_Z }) {
  const k = Math.tan(tilt); if (tilt && !lock) return { from: 4.4, end: 4.4, z: () => faceZ, shelf: y => Math.min(JOINT + y * k, faceZ) };
  const R = tilt ? 9 : 14, y0 = lock ? 16 * Math.cos(tilt) : 6.8, h = lock ? JOINT + 16 * Math.sin(tilt) - faceZ : BOARD_Z - faceZ, run = d => Math.sqrt(R * R - (R - d) ** 2), end = y0 + run(h), at = d => end - run(d);
  return { from: lock ? y0 : at(JOINT - faceZ), end, at, z: y => faceZ + R - Math.sqrt(R * R - clamp(end - y, 0, R) ** 2), shelf: y => JOINT + y * k };
}
// Edge of neck and headstock at height y above the nut. ring: the outline from the bass side of the nut round the tip to the treble side, with outward normals and an edge radius that never exceeds the corner radius
function rimOf({ nut, head, halfAt }, R) {
  const o = head.outline, low = Math.min(...o.map(p => p[1])) + .5, mid = o.reduce((a, p, i) => p[1] < low && (a < 0 || Math.abs(p[0]) < Math.abs(o[a][0])) ? i : a, -1), out = [...o.slice(mid), ...o.slice(0, mid)].reverse();
  const ring = out.map((p, i) => {
    const a = out[Math.max(i - 1, 0)], b = out[Math.min(i + 1, out.length - 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), turn = Math.atan2((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]), (p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1]));
    return { p, n: [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], y: p[1] - nut.Y, r: Math.min(R, turn < 0 ? .85 * l / 2 / -turn : R) };
  });
  for (const o of [ring, [...ring].reverse()]) o.forEach((q, i) => { const a = o[i - 1]; if (a) q.r = Math.min(q.r, a.r + .4 * Math.hypot(q.p[0] - a.p[0], q.p[1] - a.p[1])); });
  const back = [...ring].reverse(), edge = (y, sg) => {
    const Y = nut.Y + y, h = sg * halfAt(Math.min(Y, nut.Y)), f = smooth(8, 15, y); if (!f) return { p: [h, Y], n: [sg, 0], y, r: R };
    const o = sg < 0 ? ring : back, i = Math.max(1, o.findIndex(q => q.y >= y)), a = o[i - 1], b = o[i], t = clamp((y - a.y) / (b.y - a.y || 1), 0, 1), n = mix([sg, 0], mix(a.n, b.n, t), f), l = Math.hypot(...n);
    return { p: [lerp(h, lerp(a.p[0], b.p[0], t), f), Y], n: n.map(v => v / l), y, i, r: lerp(a.r, b.r, t) };
  };
  return { ring, edge };
}
const HEEL = 262, BLOCK = 19.9;                                            // the heel block begins here; its depth below the joint
const LAP = 1.2;                                                           // the face reaches this far under what ends in front of it
function neckAndHead(s, L) {
  const { nut, head } = L, F = faceLine(L), fender = !head.tilt, M = headMatrix(L), N = new THREE.Matrix3().getNormalMatrix(M), v3 = new THREE.Vector3(), zb = head.faceZ - head.thickness;
  const lean = p => { const a = v3.set(p[0], p[1], p[2]).applyMatrix4(M).toArray(); return p.length > 3 ? [...a, ...v3.set(p[3], p[4], p[5]).applyMatrix3(N).toArray()] : a; };
  const R = fender ? 2.4 : 1.4, soft = fender ? 1 : .6, thick = s.overlay === 'neck' ? soft : .6, { ring: whole, edge } = rimOf(L, R), wide = [-1, 1].map(sg => { let y = 8; while (Math.abs(edge(y, sg).p[0]) < (fender ? 29.5 : 22.6)) y += .5; return y; }), joinY = Math.max(...wide) + 8;      // soft: radius of the front edge, thick: of the veneer; without one just its rounded edge
  const topAt = y => y < F.from - LAP ? F.shelf(y) : Math.min(F.shelf(y), F.z(y)) - thick;
  // thickness of the shaft; a cutter of radius 30 has left the turn into the heel block
  const [d1, d12] = THICK(s.profile), Y1 = L.fretAt(1), Y12 = L.fretAt(12), plain = Y => lerp(d12, d1, (Y - Y12) / (Y1 - Y12)) - (L.BOARD_Z - JOINT), more = BLOCK - plain(HEEL), run = Math.sqrt(900 - (30 - more) ** 2);
  const depth = Y => Y <= HEEL ? BLOCK : plain(Y) + 30 - Math.sqrt(900 - clamp(HEEL + run - Y, 0, run) ** 2);
  const flatPlate = y => plateSection(edge(y, -1), edge(y, 1), topAt(y), zb, R);
  const shaft = y => {
    const b = edge(y, -1), t = edge(y, 1), Y = nut.Y + y, D = depth(Y), hw = (t.p[0] - b.p[0]) / 2, up = q => y > 0 ? lean([...q.p, topAt(y)]) : [...q.p, JOINT], B = up(b), T = up(t);
    return resample(profile(s.profile, hw, D, clamp((nut.Y - Y) / (nut.Y - HEEL), 0, 1), smooth(HEEL + 26, HEEL, Y)), lengths(flatPlate(y))).map(([x, d]) => { const u = (x / hw + 1) / 2; return [lerp(B[0], T[0], u), B[1], lerp(B[2], JOINT - D, d / D)]; });
  };
  // Back of the headstock: a flat that begins in a U, `mid` above the nut in the middle and where the head has got `wide` at its sides. In front of it a round cutter has hollowed out the shaft, crisp on the RG, sanded soft on the others
  const ya = fender ? -40 : -30, grid = range(Math.round((joinY - ya) / .5), ya, joinY), plates = grid.map(y => flatPlate(y).map(lean)), shafts = grid.map(shaft), last = grid.length - 1, cols = plates[0].map((_, i) => i), flat = WALL + ARC, mid = fender ? 6 : 5, cut = fender ? 140 : 40;
  const look = (rows, y, i) => { const t = clamp((y - ya) / (joinY - ya), 0, 1) * last, k = Math.min(t | 0, last - 1); return mix(rows[k][i].slice(0, 3), rows[k + 1][i], t - k); }, hollow = (v, e) => range(8, -e, e).reduce((a, d) => a + clamp(v + d, 0, 1) ** 2, 0) / 9;      // e: how far the edge of the flat is sanded round
  const ease = cols.map(i => fender ? .22 : .4 * smooth(3, ARC + 1, flat - Math.min(i, cols.length - 1 - i))), yc = cols.map(i => { const q = clamp((i - flat) / FLAT, 0, 1) * 2 - 1; return lerp(mid, wide[+(q > 0)], Math.abs(q) ** 3.6); }), y0 = cols.map(i => yc[i] - Math.max(5, Math.sqrt(cut * apart(look(plates, yc[i], i), look(shafts, yc[i], i)))));
  const turn = [...range(28).map(t => i => lerp(ya, yc[i], 1 - (1 - t) ** 1.5)), ...range(34).slice(1).map(t => i => lerp(yc[i], joinY, t ** 1.4))].map(f => cols.map(i => { const y = f(i); return [...mix(look(shafts, y, i), look(plates, y, i), hollow((y - y0[i]) / (yc[i] - y0[i]), ease[i])), y]; }));
  const h0 = L.heel - nut.Y, h1 = HEEL - nut.Y, straight = [h0, h0 + 1.5, ...range(8, h0 + 6, h1 - 1), ...range(26, h1, h1 + 32), ...range(34, h1 + 40, ya - 5)].map(y => shaft(y).map(p => [...p, y])), rows = [...straight, ...turn];
  const wood = sheet(rows.map(r => r.map(p => p.slice(0, 3))), true), { uv } = wood.attributes;
  rows.forEach((r, j) => { const l = lengths(r.map(p => [p[0], p[2]])), a = r.findIndex(p => p[0] > -16.5), b = r.findLastIndex(p => p[0] < 16.5); r.forEach((p, i) => uv.setXY(j * r.length + i, i < a ? r[a][0] + l[i] - l[a] : i > b ? r[b][0] + l[i] - l[b] : p[0], nut.Y + p[3])); });      // straight laminations in the middle, and the grain goes round the sides without a break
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
  const drop = s.truss === 'head' && fender ? dropHole(L, F) : null, front = mergeGeometries(face).applyMatrix4(M);
  return { wood: mergeGeometries(parts), face: drop ? drop.cut(front) : front, F, edge, drop };
}

// ---- fretboard ----
// Local surface of the board, scallops included
function boardSurface(s, L) {
  if (s.scallop !== 'yes') return L.boardZ;
  return (x, Y) => {
    let f = 1; while (f <= L.frets && L.fretAt(f) > Y) f++; if (f > L.frets || L.fretAt(0) < Y) return L.boardZ(x, Y);
    const a = L.fretAt(f), h = L.fretAt(f - 1) - a, m = 1.7 / h, t = clamp(((Y - a) / h - m) / (1 - 2 * m), 0, 1); return L.boardZ(x, Y) - Math.min(1.7, h * .09) * (1 - Math.abs(2 * t - 1) ** 2.4);
  };
}
function boardParts(s, L, topZ, { F, edge }) {
  const N = L.frets, { nut, head } = L, scallop = s.scallop === 'yes', bound = s.boardBind !== 'none', bw = 1.6, roll = .9, runs = !head.tilt && !L.bridge.lock;      // runs: goes on behind the nut and ends in the hollow of the head
  // row across the board at Y(x) with the height z(x, Y): side, top, side
  const row = (Y, z = topZ, drop = 0) => {
    const at = (x, dz = 0) => { const y = Y(x); return [x, y, Math.max(JOINT, z(x, y) - drop - dz)]; }, half = sg => { const y = Y(sg * L.halfAt(Math.min(Y(0), nut.Y))) - nut.Y; return Math.abs(edge(y, sg).p[0]); }, hb = half(-1), ht = half(1);
    const sideAt = (sg, h) => { const e = Math.min(roll, .9 * (at(sg * h)[2] - JOINT)); return [[sg * h, Y(sg * h), JOINT], [sg * h, Y(sg * h), lerp(JOINT, at(sg * h, e)[2], .5)], ...range(6, 0, Math.PI / 2).map(a => at(sg * (h - roll * (1 - Math.cos(a))), e * (1 - Math.sin(a))))]; };
    const a = -hb + (bound ? bw : roll), b = ht - (bound ? bw : roll); return { bass: [...sideAt(-1, hb), ...(bound ? [at(-hb + bw)] : [])], top: range(26, a, b).map(x => at(x)), treble: [...(bound ? [at(ht - bw)] : []), ...sideAt(1, ht).reverse()] };
  };
  const fretLine = q => () => q <= N ? L.fretAt(q) : lerp(L.fretAt(N), L.end, q - N), per = scallop ? 16 : 2, end = [N + 1, N + .98, N + .7].map(q => row(fretLine(q), topZ, q === N + 1 ? .12 : 0));
  const rows = [...(bound ? [end[2]] : end.slice(0, 2)), ...range(N * per, N, 0).map(q => row(fretLine(q)))];
  if (runs) {
    const flat = (x, y) => L.boardZ(x, nut.Y), lip = x => F.at(flat(x) - head.faceZ); for (const t of [.5, 1]) rows.push(row(x => nut.Y + lip(x) * t, flat));
    for (const t of range(9).slice(1)) rows.push(row(x => nut.Y + lerp(lip(x), F.from, t ** 1.4), (x, y) => Math.min(flat(x), F.z(y - nut.Y))));
  }
  const out = { board: [], binding: [] }, join = r => [...r.bass, ...r.top.slice(1, -1), ...r.treble];
  out.board.push(sheet(rows.map(bound ? r => r.top : join)));
  if (bound) { for (const k of ['bass', 'treble']) out.binding.push(sheet([...end.slice(0, 2), ...rows].map(r => r[k]))); out.binding.push(sheet(end.map(r => r.top))); }
  out.board.push(sheet([end[0], ...rows].map(r => [r.bass[0], r.treble.at(-1)].map(p => [...p, 0, 0, -1])), true));   // underside, seen past the rounded shaft and behind the heel
  (bound ? out.binding : out.board).push(cap(join(end[0]), [0, -1, 0])); if (!runs) out.board.push(cap(join(rows.at(-1)), [0, 1, 0]));
  // glue line and the filled ends of the fret slots
  const strip = (sg, Ys, z0, z1) => sheet(Ys.map(Y => { const x = sg * (Math.abs(edge(Y - nut.Y, sg).p[0]) + .012); return [[x, Y, z0], [x, Y, z1]]; }), sg < 0), dark = [];
  for (const sg of [-1, 1]) {
    dark.push(strip(sg, range(8, L.end + .1, nut.Y + (runs ? F.from : 0) - .1), JOINT - .05, JOINT + .06));
    if (!bound) for (let f = 1; f <= N; f++) { const Y = L.fretAt(f), z = topZ(sg * L.halfAt(Y), Y); dark.push(strip(sg, [Y - .27, Y + .27], z - 2.5, z - roll)); }
  }
  out.dark = dark; return out;
}

// ---- frets ----
function fret(L, f) {
  const { w, h } = L.wire, c = w * .5, Y = L.fretAt(f), half = L.halfAt(Y), X = [-half + .5, half - .5], radius = L.radiusAt(Y);
  // rounded ends: the section shrinks like a sphere over the last c mm
  const st = [...range(5, 0, Math.PI / 2).map(a => [X[0] + c * (1 - Math.cos(a)), -Math.cos(a), Math.sin(a)]), ...range(14, X[0] + c, X[1] - c).slice(1, -1).map(x => [x, 0, 1]), ...range(5, Math.PI / 2, 0).map(a => [X[1] - c * (1 - Math.cos(a)), Math.cos(a), Math.sin(a)])];
  return sheet(st.map(([x, t, e]) => {
    const ux = x / radius, uz = Math.sqrt(1 - ux * ux), z = L.boardZ(x, Y) - .03;                       // u: up
    return range(12, 0, Math.PI).map(a => { const co = -Math.cos(a), si = Math.sin(a), A = co * e * w / 2, U = si * e * h; let n = [t / c, co * e / (w / 2), 0], v = si * e / h; n = [n[0] + v * ux, n[1], v * uz]; const l = Math.hypot(...n) || 1; return [x + U * ux, Y + A, z + U * uz, n[0] / l, n[1] / l, n[2] / l]; });
  }), true);
}

// ---- nut ----
// Slotted bar behind the end of the fretboard. Its slots run straight on under the strings and fall a little towards the tuners. On Fender heads it sits in a slot of the fretboard, which goes on behind it, on the RG on the neck itself
function nutBar(s, L, add) {
  const { nut, strings, n, head } = L, len = 4.4, base = head.tilt ? JOINT - 1.3 : JOINT + 2.4, w = nut.half + (head.tilt ? -.05 : .03), fl = strings.map(t => t.nut[2] - t.d / 2), tops = strings.map((t, i) => fl[i] + .62 * t.d + .3);
  const xs = [...new Set([...range(54, -w, w), ...[-w + .2, -w + .5, w - .5, w - .2], ...strings.flatMap(t => { const r = t.d / 2 + .04; return [...range(10, 0, Math.PI).map(a => t.nut[0] - Math.cos(a) * r), t.nut[0] - r - .02, t.nut[0] + r + .02]; })])].sort((a, b) => a - b);
  const top = x => { const i = strings.findIndex(t => t.nut[0] > x), j = i < 0 ? n - 1 : Math.max(1, i), a = strings[j - 1], b = strings[j], t = (x - a.nut[0]) / (b.nut[0] - a.nut[0]); return lerp(tops[j - 1], tops[j], t) - .9 * (1 - Math.sqrt(1 - clamp((Math.abs(x) - w + .9) / .9, 0, 1) ** 2)); };
  const shape = [[0, 1e3], [0, .55], [.1, .2], [.35, .02], [len * .3, 0], [len * .62, .12], [len - .5, .55], [len - .12, .95], [len, 1.4], [len, 1e3]];
  const rows = shape.map(([y, down]) => xs.map(x => {
    let z = down > 99 ? base : top(x) - down; if (down < 99) for (let i = 0; i < n; i++) { const r = strings[i].d / 2 + .04, dx = Math.abs(x - strings[i].nut[0]); if (dx <= r) z = Math.min(z, fl[i] + r - Math.sqrt(r * r - dx * dx) - .05 * y); }
    return [x, nut.Y + y, z];
  }));
  add(mergeGeometries([sheet(rows), ...[0, xs.length - 1].map(i => cap(rows.map(r => r[i]), [i ? 1 : -1, 0, 0]))]), s.nut === 'brass' ? metal('brass', 'satin') : plastic(opt(s, 'nut').c[0], { gloss: .55 }));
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
    else if (kind === 'shark-teeth') { const y = one.h / 2 - L.wire.w / 2 - 1.6, x0 = (s.boardBind === 'none' ? .8 : 2.3) - e, w = e * (dbl ? .84 : lerp(1.32, .86, (f - 3) / 18)), tooth = sg => { const p = [[sg * x0, y], [sg * x0, -y], [sg * (x0 + w), -y]]; patch(0, one.y, t => mix(p[0], p[2], t), t => mix(p[1], p[2], t), i, 30, 8, e); }; tooth(1); if (dbl) tooth(-1); }
    else if (kind === 'hexagons') mid.forEach(q => { const r = fit(5.6, q.h); patch(q.x, q.y, zero, poly(range(5, 0, 5).map(k => [r * Math.cos(k * Math.PI / 3), r * Math.sin(k * Math.PI / 3)])), i, 36, 5, r); });
    else if (kind.startsWith('crescent')) (kind === 'crescent-moons' ? mid : [one]).forEach(q => moon(q, i, fit(kind === 'crescent-moons' ? 5 : 7, q.h)));
    else if (kind === 'yin-yang') mid.forEach(q => yin(q, i, fit(5.4, q.h)));
    else if (kind.startsWith('neo') && f === 12) ring(one, i, fit(8.4, one.h), 1.5);
  });
  groups.forEach((g, i) => g.length && add(mergeGeometries(g), inlayMaterial(s.inlayMat, mat.c[i]))); if (under.length) add(mergeGeometries(under), plastic('#120e0b', { gloss: .3 }));
  if (blacks.length) add(mergeGeometries(blacks.map(([cx, cy, A, B, lift]) => sheet(range(44).map(t => { const a = A(t), b = B(t); return range(5).map(u => on(cx + lerp(a[0], b[0], u), cy + lerp(a[1], b[1], u), lift)); }), sheetFlip(A, B)))), acrylic('#101012'));
}
function sideDots(s, L, add) {
  const c = { 'luminlay-green': ['#b4f2a8', .3], 'luminlay-blue': ['#9bd6ff', .3], 'luminlay-orange': ['#ffbd74', .3], white: ['#f4f3ee', 0], black: ['#0c0c0d', 0], 'white-side-bars': ['#f4f3ee', 0] }[s.side], bar = s.side.includes('bars'), g = [], rim = [];
  for (const f of MARKS) if (f <= L.frets) for (const o of f % 12 ? [0] : bar ? [-3.4, 3.4] : [-2.3, 2.3]) {
    const x0 = -L.halfAt(L.fretAt(f - .5, 0)), Y = (L.fretAt(f, x0) + L.fretAt(f - 1, x0)) / 2 + o, z = (JOINT + L.boardZ(x0, Y) - .9) / 2 + .35, a = bar ? 2.6 : 0, r = bar ? .75 : 1.15;
    for (const [k, d, to] of [[0, .03, g], [.1, .018, rim]]) { const x = -L.halfAt(Y) - d, p = range(31, 0, 2 * Math.PI * 31 / 32).map(t => [x, Y + Math.cos(t) * (r + k) + Math.sign(Math.cos(t)) * a, z + Math.sin(t) * (r + k), -1, 0, 0]); to.push(sheet([p, p.map(() => [x, Y, z, -1, 0, 0])].map(r => [...r, r[0]]), true)); }
  }
  add(mergeGeometries(g), acrylic(...c)); add(mergeGeometries(rim), plastic('#120e0b', { gloss: .3 }));
}
// ---- access to the truss rod ----
// Fender heads have a drop-shaped hole there: its floor falls towards the neck, with a round trough for the wrench in it. half: half width of the hole at 0 (round, next to the nut) .. 1 (its point)
const DROP = { len: 23.5, w: 5.3, half: t => t < .32 ? Math.sqrt(1 - ((.32 - t) / .32) ** 2) : 1 - ((t - .32) / .68) ** 1.7 };
function dropHole({ nut, boardZ, bridge }, F) {
  const Y0 = nut.Y + (bridge.lock ? 17.5 : 8.8), at = t => Y0 + t * DROP.len, z = (x, Y) => Math.min(boardZ(x, nut.Y), F.z(Y - nut.Y)), ts = range(40).map(i => (1 - Math.cos(i * Math.PI)) / 2), rim = [...ts.map(t => [DROP.w * DROP.half(t), at(t)]), ...ts.slice(1, -1).reverse().map(t => [-DROP.w * DROP.half(t), at(t)])].map(([x, Y]) => [x, Y, z(x, Y)]);
  const near = (x, Y) => { let b = 1e9, q; rim.forEach((p, i) => { const o = rim[(i + 1) % rim.length], u = o[0] - p[0], v = o[1] - p[1], t = clamp(((x - p[0]) * u + (Y - p[1]) * v) / (u * u + v * v), 0, 1), X = p[0] + u * t, W = p[1] + v * t, d = Math.hypot(x - X, Y - W); if (d < b) { b = d; q = [X, W, z(X, W)]; } }); return { d: b, q }; };
  const within = (x, Y) => { const t = (Y - Y0) / DROP.len; return t > 0 && t < 1 && Math.abs(x) < DROP.w * DROP.half(t); };
  const cut = g => drill(refine(g, (p, q) => { const l = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), x = (p[0] + q[0]) / 2, Y = (p[1] + q[1]) / 2; return l > .5 && p[2] > -1 && q[2] > -1 && Math.abs(x) < DROP.w + l / 2 + .5 && Math.abs(Y - at(.5)) < DROP.len / 2 + l / 2 + .5 && near(x, Y).d < l / 2 + .4; }), (x, Y, h) => h > -1 && within(x, Y) ? near(x, Y).q : null);
  const floor = (x, Y) => { const s = at(1) - Y, z = -.2 - .16 * s, r = 3.5 * Math.sqrt(1 - clamp((11.5 - s) / 3.5, 0, 1) ** 2); return s > 8 && Math.abs(x) < r ? z + .9 - Math.max(.9, Math.sqrt(r * r - x * x)) : z; };
  const inner = sheet(range(70).map(i => { const e = (1 - Math.cos(i * Math.PI)) / 2, Y = at(e), w = Math.max(.02, DROP.w * DROP.half(e)); return [[-w, Y, z(w, Y)], ...range(36, -1, 1).map(k => [k * w * .995, Y, floor(k * w, Y)]), [w, Y, z(w, Y)]]; }));
  return { cut, inner };
}
// The RG's cover, seen from the front. Behind a locking nut it starts after the string retainer bar
const onCover = ({ nut, head, bridge }) => (x, y) => [head.reversed ? -x : x, nut.Y + y + (bridge.lock ? 31.5 : 8.5)];
export const trussCover = L => [[-18.6, 0], [18.6, 0], [17.4, 4.3], [8.2, 36.4], [-5.2, 32.4], [-17.8, 4.8]].map(p => onCover(L)(...p));
function trussHead(s, L, { F, drop }, add) {
  const { nut, head, bridge: { lock } } = L, M = headMatrix(L), g = new THREE.Group(), b = batch();
  if (drop) { add(drop.inner, plastic('#111113', { gloss: .55, coat: .6 })); return; }
  b.add(plastic('#0f0f11', { gloss: .7, coat: .6 }), slab(trussCover(L), 1.5, { bevel: [0, .4], corner: 1.1 }), place(0, 0, head.faceZ));
  for (const p of [[6.6, 32.8], [-14, 4.2], [14, 4.2]]) { const [x, Y] = onCover(L)(...p); b.screw(metal('black', 'polished'), place(x, Y, head.faceZ + 2.1), 1.9, 'phillips', 'button'); }
  if (lock) add(sheet(range(10, F.from + .5, 28).map(y => [-9.2, 9.2].map(x => [x, nut.Y + y, F.z(y) + .06]))).applyMatrix4(M), cavity());      // the channel behind the locking nut
  b.into(g); g.applyMatrix4(M); add(g);
}
// Spoke wheel, 1/2" across, on the end of the rod between the fretboard and the neck pickup. hardware.js cuts its hole
const WHEEL = { r: 6.35, len: 7, hole: 1.3, z: 5 };
function trussWheel(L, add) {
  const { r, len, hole, z } = WHEEL, { PI, hypot, cos, sin } = Math, b = batch(), black = metal('black', 'satin'), steel = metal('steel', 'polished'), M = place(0, L.end - .8 - len, JOINT - z, { rx: -PI / 2 }), put = (mat, g, m) => b.add(mat, g, m ? M.clone().multiply(m) : M);
  const next = (x, y, h) => { const a = Math.round(Math.atan2(y, x) * 4 / PI) * PI / 4; return { a, t: y * cos(a) - x * sin(a), h: h - len / 2 }; }, on = (x, y) => hypot(x, y) > r - .1;      // the nearest of the eight holes
  const g = refine(lathe([[0, 0], [r, 0, .7], [r, len, .7], [0, len]], 64), (p, q) => { const l = hypot(...p.map((v, i) => v - q[i])), m = next(...p.map((v, i) => (v + q[i]) / 2)); return l > .4 && on(...p) && on(...q) && hypot(m.t, m.h) < hole + l / 2 + .3; });
  put(black, drill(g, (x, y, h) => { const n = next(x, y, h), d = hypot(n.t, n.h), k = hole / (d || 1), t = n.t * k, R = Math.sqrt(r * r - t * t); return on(x, y) && d < hole ? [R * cos(n.a) - t * sin(n.a), R * sin(n.a) + t * cos(n.a), len / 2 + n.h * k] : null; }));
  for (let i = 0; i < 8; i++) { const a = i * PI / 4, u = new THREE.Vector3(cos(a), sin(a), 0), v = new THREE.Vector3(-sin(a), cos(a), 0); put(black, inside(lathe([[hole, r - 2.6], [hole, r - .12]], 24)), new THREE.Matrix4().makeBasis(v, new THREE.Vector3(0, 0, 1), u).setPosition(0, 0, len / 2)); }
  put(cavity(), lathe([[r - 2.5, .5], [r - 2.5, len - .5]], 32)); put(steel, lathe([[0, -.9], [2.3, -.9, .4], [2.3, .2]], 32)); put(steel, lathe([[2.9, len - .2], [2.9, len + 5]], 32)); add(b.into(new THREE.Group()));
}

// The owner's logo, where tuners, string tree and truss rod cover leave the head free: width, x and height above the nut of its middle, slant. For the usual and the reversed head, then the same for left-handed guitars, where it reads from the tip to the nut. In black or white, whichever shows better on the face
const LOGO = { strat: [[68, 28.2, 86, .14], [68, -27.5, 84, -.14], [68, 23.7, 98, .1], [68, -25.2, 94, -.14]], tele: [[62, 20.8, 114, 0], [57, -20.8, 111, .07], [57, 22.2, 102, .07], [57, -23, 100, -.1]], rg: [[70, 20, 88, .14], [70, -20, 92, -.07], [70, 19.2, 96, 0], [70, -20, 94, -.07]] };
const BESIDE = { strat: [LOGO.strat[0], LOGO.strat[1], [68, 28, 80, .1], [68, -29, 80, -.15]], tele: [[58, 24, 112, .1], [57, -24, 104, 0], [47, 25, 100, .05], [53, -25, 100, -.1]], rg: [[62, 24, 80, .05], [60, -25, 76, -.05], [52, 23, 96, 0], [52, -24, 92, -.05]] };      // next to the dark strips of the pinstriped neck
export const logoAt = (s, head) => (s.overlay === 'neck' && opt(s, 'neck').polish ? BESIDE : LOGO)[head.key][+head.reversed + 2 * (s.hand === 'left-handed')];
function headLogo(s, L, spec, treat, add) {
  const { head } = L, [w, x, y, slant] = logoAt(s, head), wood = treat === 'none' ? WOODS[spec.wood].a : opt(s, 'treat').c[0];
  const face = s.headFin === 'black' ? '#0c0c0e' : s.headFin === 'natural' || s.finish === 'natural' ? wood : s.finish === 'custom' ? s.customColor : opt(s, s.finish).c?.[0] || wood, { r, g, b } = new THREE.Color(face);
  add(logo('yildizian', w).applyMatrix4(headMatrix(L).multiply(place(x, L.nut.Y + y, head.faceZ + .05, { rz: Math.PI / 2 + slant }))), plastic((.2126 * r + .7152 * g + .0722 * b) * (s.finish === 'sparkle' ? .4 : 1) > .16 ? '#131315' : '#eae7df', { gloss: .6 }));
}

export function build(s, L, surf) {
  JOINT = L.BOARD_Z - L.BOARD_T;
  const g = new THREE.Group(), add = (o, mat) => g.add(o.isObject3D ? o : mesh(o, mat)), { head } = L, hw = 72, region = [-hw, Math.floor(L.end) - 12, 2 * hw, Math.ceil(L.top - L.end) + 24];
  // relic: the playing hand rubs the lacquer off the middle of the neck, and the edges of the head get knocked
  const onNeck = { region, ppm: 7 }, straight = { ...onNeck, shift: 200 }, wood = opt(s, 'neck'), painted = s.neckFin.startsWith('painted'), finish = { 'raw-satin': 'raw', 'tung-oil': 'oil', 'clear-satin': 'satin', 'clear-gloss': 'gloss' }[s.neckFin], [y0, y1] = [L.fretAt(s.relic === 'heavy' ? 16 : 11), L.fretAt(s.relic === 'heavy' ? 1 : 2.5)], hem = head.outline;
  const neckMat = wornPart(s.relic, painted ? paintMaterial(s, { gloss: /gloss/.test(s.neckFin), rear: true, wood, ...straight }) : woodMaterial(wood, { ...straight, finish }), s.relic !== 'none' && woodMaterial(wood, { ...straight, finish: 'raw' }), onNeck,
    { hem, soft: { raw: 10, oil: 10, satin: 2, gloss: 1.2 }[finish], grime: .2, amber: !painted && /satin|gloss/.test(finish), spots: { medium: [[-1, (y0 + y1) / 2, 19, (y1 - y0) / 2, 0]], heavy: [[0, (y0 + y1) / 2, 52, (y1 - y0) / 2, 0]] }[s.relic] });
  const onBoard = { region: [-44, region[1], 88, Math.ceil(L.nut.Y - L.end) + 40], ppm: 9 }, boardMat = wornPart(s.relic, woodMaterial(opt(s, 'board'), { ...onBoard, finish: 'satin', treat: s.treat }), null, onBoard, { board: L, amber: /maple/.test(s.board) });
  // face of the head: the neck itself, or a veneer of the wood of the fretboard, of the body top or another one
  const own = s.overlay === 'neck', spec = opt(s, { neck: 'neck', board: 'board', top: s.topType === 'none' ? 'body' : 'top' }[s.overlay] || 'overlay'), cut = own ? straight : { region: [-hw, Math.floor(L.nut.Y) - 14, 2 * hw, Math.ceil(head.length) + 28], ppm: 9 }, treat = s.overlay === 'board' ? s.treat : 'none';
  const worn = (m, amber) => wornPart(s.relic, m, s.relic !== 'none' && woodMaterial(spec, { ...cut, finish: 'raw' }), cut, { hem, amber });
  const faceMat = s.headFin === 'black' ? worn(plastic('#0c0c0e', { gloss: .6, coat: 1 })) : s.headFin !== 'natural' ? worn(paintMaterial(s, { gloss: /gloss/.test(s.coat), wood: spec, ...cut })) : worn(woodMaterial(spec, { ...cut, treat, finish: 'gloss' }), true);
  const topZ = boardSurface(s, L), body = neckAndHead(s, L), board = boardParts(s, L, topZ, body), bind = opt(s, 'boardBind');
  add(body.wood, neckMat); add(body.face, faceMat); { const g = mergeGeometries(board.board); add(body.drop ? body.drop.cut(g) : g, boardMat); }
  if (board.binding.length) add(mergeGeometries(board.binding), s.boardBind === 'flamed-maple' ? woodMaterial('flamed-maple', { region, finish: 'gloss' }) : plastic(bind.c[0], { gloss: .6 }));
  add(mergeGeometries(board.dark), plastic('#1d140d', { gloss: .2 }));
  add(mergeGeometries(range(L.frets - 1, 1, L.frets).map(f => fret(L, f))), metal('steel', 'polished'));
  if (!L.bridge.lock) nutBar(s, L, add); inlays(s, L, topZ, add); sideDots(s, L, add);
  headLogo(s, L, spec, treat, add);
  s.truss === 'wheel' ? trussWheel(L, add) : trussHead(s, L, body, add);
  return g;
}
