// Bridges by Hipshot, Gotoh, Floyd Rose and EverTune after the makers' drawings and photos: plates, saddles, tremolo blocks, arms, string-through ferrules.
// y counts from the end of the scale towards the nut, z from the top of the body.
import * as THREE from 'three';
import { isBass } from './data.js';
import { metal, plastic, cavity, engraved } from './materials.js';
import { slab, rect, circle, slot, lathe, knurled, tube, bend, spring, warp, rounded, place } from './parts.js';
import { logo } from './logos.js';
export const bridgeDeps = ['shape', 'build', 'strings', 'edges', 'scale', 'radius', 'frets', 'hw', 'bridge', 'floyd', 'pu', 'puLay', 'relic'];
const { PI, sin, cos, tan, asin, atan2, acos, sqrt, abs, min, max, hypot, round, sign } = Math, UP = PI / 2, TAIL = { rx: UP };      // TAIL turns a part's +Z axis to -Y, and its +Y axis up
const lerp = (a, b, t) => a + (b - a) * t, steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n)), arc = (r, x, y, a, b, n = 10) => steps(a, b, n).map(t => [x + r * cos(t), y + r * sin(t)]);
const mirrorX = p => [...p, ...p.map(([x, y, r]) => [-x, y, r]).reverse()];
const rod = (r, len) => lathe([[0, 0], [r, 0], [r, len], [0, len]], 24);
// Thread as a wave: four rows of points to a turn are enough with its smooth normals
const thread = (r, len, pitch = .5) => {
  const n = max(2, round(len / pitch)), g = new THREE.LatheGeometry([[0, 0], ...steps(0, n, 4 * n).map(t => [r * (.91 - .09 * cos(2 * PI * t)), t / n * len]), [0, len]].map(q => new THREE.Vector2(...q)), 14).rotateX(UP), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * PI * r, uv.getY(i) * len); return g;
};
// Side view [[y, z, r]...] extruded from x0 to x1
const SIDE = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0));
const profile = (outline, x0, x1, o) => slab(outline, x1 - x0, o).applyMatrix4(SIDE).translate(x0, 0, 0);
// Side view of a bent sheet of thickness t along the path [[y, z, r]...]
const sheet = (path, t) => { const q = rounded(path, .3, false), side = s => q.map(p => [p.x + s * p.nx * t / 2, p.y + s * p.ny * t / 2]); return [...side(1), ...side(-1).reverse()]; };
// Hollow fillet of radius r along the foot of a wall that faces +y at (y, z)
const cove = (y, z, r, x0, x1) => profile([[y - .1, z - .1], [y + r, z - .1], ...arc(r, y + r, z + r, -UP, -PI, 6), [y - .1, z + r]], x0, x1, { bevel: 0, corner: 0 });
// The same along the outline [[x, y, r]...] of a wall, which stands to the left of it, on a plate at height z
const coveAlong = (path, z, r, n = 6) => {
  const q = rounded(path, .3, false), g = new THREE.BufferGeometry(), at = arc(r, r, z + r, -PI, -UP, n), idx = []; g.setAttribute('position', new THREE.Float32BufferAttribute(q.flatMap(p => at.flatMap(([d, h]) => [p.x + p.nx * d, p.y + p.ny * d, h])), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q.flatMap(p => at.flatMap(([d, h]) => [p.x + p.y, d + h])), 2));
  for (let i = 0; i < q.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, c = a + n + 1; idx.push(a, a + 1, c + 1, a, c + 1, c); } g.setIndex(idx); g.computeVertexNormals(); return g;
};
// Splits the triangles of g along the planes [[a, b, c, d]...]: ax + by + cz = d
const split = (g, planes) => {
  const A = ['position', 'normal', 'uv'].map(n => [g.attributes[n].itemSize, [...g.attributes[n].array]]), p = A[0][1]; let idx = g.index.array;
  for (const [a, b, c, d] of planes) {
    const out = [], mid = new Map(), off = i => { const v = a * p[3 * i] + b * p[3 * i + 1] + c * p[3 * i + 2] - d; return abs(v) < 1e-4 ? 0 : v; }, at = (i, j) => { const e = min(i, j) * 1e6 + max(i, j); if (!mid.has(e)) { mid.set(e, p.length / 3); const t = off(i) / (off(i) - off(j)); for (const [n, v] of A) for (let q = 0; q < n; q++) v.push(lerp(v[i * n + q], v[j * n + q], t)); } return mid.get(e); };
    for (let n = 0; n < idx.length; n += 3) {
      const T = [idx[n], idx[n + 1], idx[n + 2]], D = T.map(off), up = [], low = []; if (min(...D) >= 0 || max(...D) <= 0) { out.push(...T); continue; }
      T.forEach((i, e) => { const j = (e + 1) % 3; if (D[e] >= 0) up.push(i); if (D[e] <= 0) low.push(i); if (D[e] * D[j] < 0) { const m = at(i, T[j]); up.push(m); low.push(m); } }); for (const q of [up, low]) for (let e = 2; e < q.length; e++) out.push(q[0], q[e - 1], q[e]);
    }
    idx = out;
  }
  const r = new THREE.BufferGeometry(); ['position', 'normal', 'uv'].forEach((n, i) => r.setAttribute(n, new THREE.Float32BufferAttribute(A[i][1], A[i][0]))); return r.setIndex([...idx]);
};
const round90 = (r, n = 7) => steps(0, UP, n).slice(0, -1).map(a => r * sin(a));      // where a quarter circle needs its lines
// Rounds the front edge (dir -1: the rear edge) of a part, whose top is z = 0 and whose front is y1 (left: another one for x < 0), with radius r
const nosed = (g, y1, r, dir = 1, left = y1) => warp(split(g, [...new Set([y1, left])].flatMap(e => round90(r).map(d => [0, 1, 0, dir * (e - r + d)]))), (x, y, z) => { const d = dir * y - (x < 0 ? left : y1) + r; return [x, y, min(z, d > 0 ? sqrt(max(0, r * r - d * d)) - r : 0)]; });
// Shallow string groove, w to each side and d deep, in the nose in front of y0
const grooved = (g, y0, w, d) => warp(split(g, [[0, 1, 0, y0], ...[-1, -.7, -.35, 0, .35, .7, 1].map(k => [1, 0, 0, k * w])]), (x, y, z) => [x, y, y > y0 - .01 && z > -2.4 && abs(x) < w ? z - d * (1 - (x / w) ** 2) : z]);
// Plate whose top edge falls off gently: high over a width of wide
const cushion = (outline, t, wide, high, { holes = [], inner = .5 } = {}) => slab(outline, t * wide / high, { bevel: [.3, wide], corner: wide * 1.05, seg: 6, holes, inner: [0, inner] }).scale(1, 1, high / wide);

const STAGGER = [4.7, 3.8, 2.9, 1.9, 1, 2.2, 1.2, .2];                     // how far each saddle sits behind the scale length for the intonation, of eight strings from the lowest up
function context(s, L, surf) {
  const e = (L.n - 6) * 5.25, P = L.strings.map((t, i) => { const y = isBass(s) ? -1.3 * (L.n - 1 - i) : -STAGGER.at(i - L.n), [x, , z] = t.at(y); return { i, x, y, z, top: z - t.d / 2, d: t.d }; }), dark = s.hw === 'black', steel = metal('steel', 'polished'), black = metal('black', 'satin'), hip = /hipshot/.test(s.bridge);      // top: where the string rests on the saddle
  const body = metal(s.hw, s.hw === 'white' || dark && hip ? 'satin' : 'polished'), own = dark ? black : s.hw === 'gold' ? body : steel;      // Hipshot anodises its black parts, the others' are glossy
  return { s, L, surf, P, e, o: x => x + sign(x) * e, dark, body, steel, black, own, spring: dark ? black : metal('nickel', 'satin'), raw: metal('steel', 'satin'), sign: (b, name, width, m, ink = engraved(s.hw)) => b.add(ink, logo(name, width), m) };      // own: screws in the colour of the bridge. The drawings are for six strings: e is how much wider each half is with more, o(x) moves a place outwards by that
}
const unit = p => (x, y, z, o) => place(p.x + x, p.y + y, z, o), on = (m, x, y, z, o) => m.clone().multiply(place(x, y, z, o));

// ---- saddles ----
// Intonation screw at height z from inside a saddle (its rear at y0) to the wall, whose front is y1 and thickness t; spring and head
function intonation(b, C, x, y0, y1, z, t, { inside = 4, r = 2.7, coil = 2.05, screw = C.own, wire = C.spring } = {}) {
  b.add(screw, thread(1.35, y0 - y1 + inside), place(x, y0 + inside, z, TAIL)); b.add(wire, spring(coil, .55, y0 - y1, max(3, (y0 - y1) * .85), 20), place(x, y0, z, TAIL));
  b.screw(screw, on(place(x, y1 - t - r * .6, z, TAIL), 0, 0, 0, { rz: x }), r, 'phillips', 'button', 1.5);
}
// Milled or cast block saddles on two height screws. In their own frame y counts from the crest under the string and z from their flat top; the string rests `deep` below it, on the block, which ends in a round nose.
// lip: right half of the front edge of the flat top [[x, y, r]...], from the side to the string groove; way: right half of the slot from there to the middle of its round rear end; fall: slope of the string into the body
// They lean from the crest down to the intonation screw at height axis. foot: the plate, wall: [front, thickness] of the wall behind them
function saddles(b, C, { w = 10.3, len, H, front, nose, rear = .5, tail = 0, deep, lip, way, fall = 1.1, groove = [.8, .3], set: [sx, sy, sr = 1.35], proud, foot, axis, wall, mat = C.body, ...more }) {
  const h = w / 2, back = front - len, [g, s1] = way.at(-1), gw = way[0][0], side = [h, back, rear], bowl = arc(g, 0, s1, 0, -UP, 5).slice(1), top = -deep;
  let block = nosed(slab(mirrorX([side, [h, front, .4]]), H - deep, { bevel: [.35, 0], corner: .4, holes: [mirrorX([[gw, min(.1, front - nose * .5)], ...way, ...bowl])], inner: 0 }).translate(0, 0, deep - H), front, nose);
  if (groove) block = grooved(block, 0, ...groove);
  let flat = slab(mirrorX([side, ...lip, ...way, ...bowl]), deep, { bevel: [0, .24], corner: .25 }).translate(0, 0, -deep); if (tail) { flat = nosed(flat, -back, tail, -1); block = nosed(block, -back, tail - deep, -1); }
  const drop = H - deep - .25, ramp = profile([[.35, -H + .2], [.35, top - .02], [-.25, top - .02, 1.4], [-.25 - drop / fall, top - drop], [-.25 - drop / fall, -H + .2]], -gw - .05, gw + .05, { bevel: 0, corner: 0 });
  for (const p of C.P) {
    const z = p.top + deep, lean = asin((z - H / 2 - axis) / -back), M = place(p.x, p.y, z, { rx: lean }), leg = (z - foot) / cos(lean) + sy * tan(lean); b.add(mat, block, on(M, 0, 0, top)); b.add(mat, flat, M); b.add(mat, ramp, M);
    for (const x of [-sx, sx]) { b.screw(C.steel, on(M, x, sy, proud, { rz: x + p.x }), sr, 'hex', 'set', min(.7, deep + proud)); b.add(C.steel, thread(sr - .05, leg - H + .6), on(M, x, sy, -leg)); }
    intonation(b, C, p.x, p.y + back * cos(lean), wall[0], axis, wall[1], { inside: s1 - g - back + 4, ...more });
  }
}
// The flat top ends behind the screws at (x, y) in arcs of radius r. Both ends are blunt, g is half the string groove: a bevel does not fit into a sharp corner
const scallops = (h, x, y, r, g) => { const a = acos((h - .52 - x) / r); return [[h, y - r * sin(a), .1], ...arc(r, x, y, -a, .5 - PI, 12), [g, y - r * sin(.5), .1]]; };
// Countersunk screws at the points Q in a plate with its top at t: their holes, and the screws
const bores = (Q, r) => Q.map(([x, y]) => circle(r + .1, x, y, 36)), sunk = (b, mat, Q, r, t) => { for (const [x, y] of Q) b.screw(mat, place(x, y, t - .06, { rz: x + y }), r, 'phillips', 'csk', t - .1); };
// Dark holes for the strings in a plate, just above height z
const eyes = (b, C, y, z, len = 0, r = 1.9) => { for (const p of C.P) { const v = y.call ? y(p) : y; b.add(cavity(), slab(slot(2 * r, p.x, v, p.x, v + max(.01, len)), .04, { bevel: 0 }), place(0, 0, z)); } };

// ---- tremolos ----
// Stud in its bushing at (x, y). The edge of the plate, whose top is z, sits in its groove
function stud(b, mat, C, x, y, z, r = 3.2, h = 3, style = 'button', foot = 0) {      // foot: height of the wood it stands in
  b.add(C.raw, lathe([[5, -1], [5, .3], [r + .3, .4], [r + .3, -1]], 40), place(x, y, foot)); b.add(mat, lathe([[r, foot - 1], [r, z - 3], [r * .72, z - 1.8], [r * .72, z - .6], [r, z + .4], [r, z + h - 1.2]], 40, .2), place(x, y, 0)); b.screw(mat, place(x, y, z + h, { rz: .4 + x }), r, 'hex', style, 1.8);
}
// Bent bar of radius r from its hole at (x, y, z): points are mm from there. tip: colour of the plastic end, len and R its size
function arm(b, C, x, y, z, r, pts, tip, len = 34, R = 3.9) {
  const p = bend([[0, 0, -3], ...pts].map(([a, c, e, q]) => [x + a, y + c, z + e, q]), 9, 14), a = p.at(-1).slice(0, 3), q = p.at(-2), l = hypot(...a.map((v, i) => v - q[i])), u = a.map((v, i) => (v - q[i]) / l), out = k => a.map((v, i) => v + u[i] * k);
  b.add(C.body, tube(p, r, 26));
  if (tip) b.add(plastic(tip, { gloss: .75 }), tube(steps(0, 1, 18).map(t => out(len * (t - .8))), R, 24, { taper: t => t < .55 ? lerp((r + .7) / R, 1, t / .55) : sqrt(max(.02, 1 - ((t - .55) / .455) ** 3.2)) }));
  else b.add(C.body, tube(steps(0, 1, 8).map(k => out(r * sin(k * UP))), r, 26, { taper: t => sqrt(max(.001, 1 - t * t)) }));
}
// Sustain block. hardware.js hooks the springs into its front and leaves a slot in the cover over the bores for the strings
const BORE = -17.4;
function block(b, C, mat, x0, x1, z, y1 = -20.8, bored = true) {
  b.add(mat, slab([[x0, y1], [x1, y1], [x1, -8], [x0, -8]], z + 38, { bevel: .5, corner: .55, holes: bored ? C.P.map(p => circle(2.25, p.x, BORE, 32)) : [], inner: [.4, 0] }), place(0, 0, -38)); if (bored) eyes(b, C, BORE, -36.4, 0, 2.3);
}
const inBlock = z => p => [[p.x, BORE, -34], [p.x, -14.2, z]];
const tipOf = hw => hw === 'black' ? '#141416' : hw === 'white' ? '#e9e7e1' : '#ece6d3';
// Plate of the Gotoh tremolos: 83.5 x 40 x 2.6 mm with an ear for the arm, sharpened from below along the front f, its rear bent up. edge: outline of the front from right to left
function gotohPlate(b, C, f, x0, z, edge = [], holes = []) {
  const x1 = x0 + 73.5 + 2 * C.e, x2 = x1 + 10, r = f - 40, t = 2.6;
  b.add(C.body, warp(slab([[x0, r, .4], [x2, r, 2], [x2, f - 16.5, 4.9], [x1, f - 16.5, .5], [x1, f - 7], [x1, f, 5], ...edge, [x0, f, 5], [x0, f - 7]], t, { bevel: [.15, .5], corner: .55, holes, inner: [0, .4] }), (x, y, h) => [x, y, h < t / 2 && y > f - 7 ? h + (y - f + 7) / 7 * (t - .9) : h]), place(0, 0, z));
  b.add(C.body, slab([[x0, 0, .3], [x1, 0, .3], [x1, 8.5, 4.4], [x0, 8.5, 4.4]], t, { bevel: .5, corner: .55 }), place(0, r + t, z, TAIL)); b.add(C.body, cove(r + t, z + t, 1.3, x0 + .5, x1 - .5));
}
// 510TS-FE1: studs 56 mm apart, saddles 20 mm long, arm in a collar
function gotoh510(b, C) {
  const f = 12, lift = 3, z = lift + 2.6, { o } = C, notch = x => arc(3.2, x, f - 2.9, 0, -PI, 12), ax = o(38.8);
  gotohPlate(b, C, f, o(-36.75), lift, [[o(32.1), f, .5], ...notch(o(28)), [o(23.9), f, .5], [o(-23.9), f, .5], [o(-23.9), f - 6, 3], [o(-32), f - 6, 3], [o(-32), f, .5]]);
  for (const x of [-28, 28]) stud(b, C.body, C, o(x), f - 3.8, z);
  saddles(b, C, { len: 20, H: 6, front: 1.6, nose: 1.7, deep: .85, lip: scallops(5.15, 3.3, -.4, 1.95, .95), way: [[.95, -3.4, .4], [1.25, -4.1, .4], [1.25, -7.8, .3], [1.6, -8.4, .3], [1.6, -13.3]], set: [3.3, -.4], proud: -.25, foot: z, axis: z + 3.2, wall: [f - 37.4, 2.6] });
  eyes(b, C, -13, z, 5); block(b, C, C.raw, o(-32), o(32), lift + .3); C.sign(b, 'gotoh', 17, place(0, 6.3, z + .03));
  b.add(C.body, lathe([[0, 0], [6.1, 0], [6.1, 3.1, .3], [5.6, 3.4, .2], [5.6, 3.7, .2], [6.1, 4, .3], [6.1, 6.5, 1.3], [3.7, 6.5, .4], [3.4, 6], [3.4, 5.3], [0, 5.3]], 52, .2), place(ax, f - 29, z)); b.add(C.black, lathe([[3.5, 0], [3.5, 5.9], [2.8, 6.1], [2.8, 0]], 36, .1), place(ax, f - 29, z));
  arm(b, C, ax, f - 29, z, 2.75, [[0, 0, 22, 11], [26, 84, 30, 34], [27.5, 134, 32]], tipOf(C.s.hw));
  return inBlock(z - 2.4);
}
// GE101TS: six screws, saddles bent from 1.2 mm sheet
function vintage(b, C) {
  const f = 12.4, lift = 1.3, t = 2.6, z = lift + t, H = 5.5, axis = z + 2.6, hole = circle(3.1, 37.3, f - 29, 28);
  gotohPlate(b, C, f, -37.05, lift, [], [hole]); b.add(cavity(), slab(hole, .1, { bevel: 0 }), place(0, 0, lift + .2)); C.sign(b, 'gotoh', 8.4, place(41.6, f - 35.4, z + .03));
  for (const x of [-28, -16.8, -5.6, 5.6, 16.8, 28]) { b.screw(C.own, place(x, f - 4, z + 2.1, { rz: x }), 3.4, 'phillips', 'button', 1.6); b.add(C.own, rod(1.75, z + 1), place(x, f - 4, -.5)); }
  const nose = [[1.67, -H], [1.67, -.62, 1.7], [-1.74, -.62, 1.7], [-1.74, -4.9, 1.5]], hook = [[-17.6, -4.9, 1.65], [-17.6, -1.62, 1.6], [-13.5, -1.12]], strip = (path, x0, x1, bevel) => profile(sheet(path, 1.2), x0, x1, { bevel, corner: .1 });
  const leaf = [strip([...nose, ...hook], -5.15, -1.5, [.15, 0]), strip([...nose, ...hook], 1.5, 5.15, [0, .15]), strip([...nose, [-3.6, -4.9]], -1.5, 1.5, 0), strip([[-12.6, -4.9], ...hook], -1.5, 1.5, 0)];      // three strips leave the slot for the string open
  for (const p of C.P) {
    const lean = asin((p.top - 2.9 - axis) / 18.2), M = place(p.x, p.y, p.top, { rx: lean }), leg = (p.top - z) / cos(lean); for (const g of leaf) b.add(C.body, g, M);
    for (const x of [-3.77, 3.77]) { b.screw(C.steel, on(M, x, 0, .42, { rz: x + p.x }), 1.3, 'hex', 'set', .4); b.add(C.steel, thread(1.25, leg - .6), on(M, x, 0, -leg)); }
    intonation(b, C, p.x, p.y - 18.2 * cos(lean), f - 37.4, axis, t, { inside: 6 });
  }
  eyes(b, C, -13, z, 5); block(b, C, C.raw, -33.2, 41.3, lift + .3); arm(b, C, 37.3, f - 29, lift, 2.4, [[0, -3, 20, 11], [25, 82, 36, 34], [26.5, 132, 39]], tipOf(C.s.hw));
  return inBlock(z - 2);
}
// Milled tray of the Hipshot bridges: walls of height H round a floor, open at the front, which may end elsewhere on the left. outer: outline from the front of the right wall round the rear to the left one, inner: [left, right, rear] of the inside, bottom: outline of the floor
function tray(b, C, { outer, front, left = front, inner: [x0, x1, y0], floor, H, lift = 0, soft = 1.2, bottom, holes = [] }) {
  const m = place(0, 0, lift), rim = [[outer[0][0], front], ...outer, [outer.at(-1)[0], left]], inside = [[x0, left], [x0, y0, 3.4], [x1, y0, 3.4], [x1, front]], wall = (out, o) => b.add(C.body, nosed(slab([...out, ...inside], H, o).translate(0, 0, -H), front, 1.6, 1, left), place(0, 0, lift + H));
  wall(rim, { bevel: [.3, soft], corner: soft * 1.05, seg: 5 }); wall(rounded(rim, .3, false).map(q => [q.x - q.nx * soft * 1.15, q.y - q.ny * soft * 1.15]), { bevel: [.3, .25], corner: .3 });      // only the outer edge is round: the second one fills up the inner edge
  b.add(C.body, slab(bottom || [[x0 - .8, y0 - 1, .3], [x1 + .8, y0 - 1, .3], [x1 + .8, front, .3], [x0 - .8, front, .3]], floor, { bevel: [.2, .4], corner: .4, holes, inner: [0, .4] }), m);
}
// The saddles of both: round at the rear, 21 mm long, stainless on chrome and nickel
const hipSaddles = (b, C, o) => saddles(b, C, { len: 20.8, H: 4.8, front: 2.6, nose: .5, rear: 5, deep: 1, lip: [[5.15, 2.6, .5], [.62, 2.6, .3], [.5, 1.6, .5]], way: [[.55, .4], [1.35, -3.9, .3], [1.7, -4.4, .3], [1.7, -14.7]], fall: .75, groove: [.62, .5], set: [3.05, -.1, 1.6], proud: .9, coil: 2.3, r: 3.1, screw: C.raw, wire: C.raw, ...o, mat: /chrome|nickel/.test(C.s.hw) ? C.raw : C.body });
// Fixed bridges 41065, 41070 and 41080 for six to eight strings: 72.8, 83.2 or 94.05 x 38.1 mm, strings through the body. Those for more strings have their holes in a slanted line and a screw more
function hipshotHardtail(b, C) {
  const { o, L } = C, f = 6.6, back = f - 38.1, floor = 5, w = [0, 5.25, 10.65][L.n - 6], q = x => x + sign(x) * w, Q = [[-22.2, 0, 22.2], [-27.5, -5.3, 5.3, 27.5], [-32.8, -10.9, 10.9, 32.8]][L.n - 6].map(x => [x, back + 12.3]), side = [[q(34.95), f - 10.7, 5], [q(36.4), f - 19, 6], [q(36.4), back, 7.6]];
  const y = L.n === 6 ? () => back + 18 : p => back + 18.2 + .7 * p.i;
  tray(b, C, { outer: mirrorX(side), front: f, inner: [q(-31.8), q(31.8), back + 3], floor, H: 9.9, holes: [...C.P.map(p => circle(2, p.x, y(p), 24)), ...bores(Q, 3.7)] }); eyes(b, C, y, .1, 0, 2.1); sunk(b, C.steel, Q, 3.7, floor);
  hipSaddles(b, C, { foot: floor, axis: 7.6, wall: [back + 3, 3] }); C.sign(b, 'hipshot', 9.8, place(o(-21), f - 2.2, floor + .03));      // between the two lowest strings
  return through(b, C, y, floor);
}
// US Contour tremolo 42100: 85.1 x 38.1 mm, studs 56 mm apart; a string more makes it 10.5 mm wider
function contour(b, C) {
  const f = 8.4, back = f - 38.1, lift = 2.8, floor = 3, z = lift + floor, { o } = C, out = P => P.map(([x, ...q]) => [o(x), ...q]);
  tray(b, C, { lift, floor, H: 7.75, soft: 1, front: 4.2, left: f, inner: [o(-32.2), o(32.1), back + 2.2], outer: out([[34.6, 1.8, 2], [39.4, -2.4, 5], [43.4, -5.4, 4], [47, -10.4, 5], [47.1, back, 7.2], [-37.8, back, 7.2], [-37.8, -10.3, 5], [-36.35, -3.2, 5]]),
    bottom: out([[-33, back + 1.4, .3], [33, back + 1.4, .3], [33, 4.2, .4], [22.4, 4.2, 1.6], [22.4, f, .8], [-22.4, f, .8], [-22.4, 4.8, 1.6], [-33, 4.8, .4]]) });
  for (const x of [-28, 28]) stud(b, C.black, C, o(x), 8.7, z - .6, 3.7, 3.4, 'cap');
  b.add(C.steel, rod(1.15, 10.6), place(o(-33.2), 5.3, lift + 1.6, { ry: UP })); for (const x of [26.3, 29.7]) b.add(C.steel, lathe([[0, 0], [1.1, 0], [1.1, 1.6], [0, 2.9]], 20, .05), place(o(x), 4, lift + 1.7, { rx: -UP }));      // steel inserts that turn on the studs: a bar on the bass side, two points on the other
  C.sign(b, 'hipshot', 9.6, place(o(40.2), back + 7, lift + 7.78));
  hipSaddles(b, C, { foot: z, axis: z + 2.9, wall: [back + 2.2, 2.2] }); eyes(b, C, -13.4, z, 3); block(b, C, C.black, o(-32.9), o(42.5), lift + .3);
  arm(b, C, o(38.4), back + 15.4, lift + 7.6, 2.4, [[0, 0, 19, 8], [23, 82, 27, 40], [24.5, 128, 30]], '#141416', 27, 5.2);
  return inBlock(z - 2.4);
}

// ---- hardtails and Tele bridges ----
// Path of the strings from their ball end up through the body, and their ferrules on the back
function through(b, C, y, z) {
  const at = p => y.call ? y(p) : y; for (const p of C.P) { const m = place(p.x, at(p), C.surf.back(p.x, at(p)), { rx: PI }); b.add(C.body, lathe([[4.1, -1], [4.1, .12], [3.7, .3], [2, .3], [1.8, .1], [1.8, -1]], 36, .1), m); b.add(cavity(), lathe([[1.9, .05], [0, .05]], 24), m); }
  return p => [[p.x, at(p), -C.L.BODY_T + 7], [p.x, at(p), z - 1.2]];
}
// GTC101: 75 x 42 mm, five screws
function gotohHardtail(b, C) {
  const f = 11, back = f - 42, t = 3, X = 37.5, y = f - 21, Q = [[-33.5, f - 4], [33.5, f - 4], [-33.5, back + 7.5], [0, back + 7.5], [33.5, back + 7.5]];
  b.add(C.body, cushion([[-X, back, .5], [X, back, .5], [X, f, 4], [-X, f, 4]], t, .6, .6, { holes: [...C.P.map(p => circle(1.7, p.x, y, 20)), ...bores(Q, 3.2)], inner: 0 })); sunk(b, C.own, Q, 3.2, t); eyes(b, C, y, .1);
  b.add(C.body, slab([[-X, 0, .3], [X, 0, .3], [X, 10.2, 3], [-X, 10.2, 3]], 3.1, { bevel: .8, corner: .85, seg: 4 }), place(0, back + 3.1, 0, TAIL)); b.add(C.body, cove(back + 3.1, t, 1.2, 1 - X, X - 1)); C.sign(b, 'gotoh', 17, place(0, f - 5.6, t + .03));
  saddles(b, C, { len: 19.8, H: 4.9, front: 1.7, nose: 1.7, tail: 1.6, deep: .75, lip: [[5.15, .1, .3], ...arc(1.6, 3, -.3, .25, -PI - .25, 16), [.95, .1, .2], [.4, .1, .2]], way: [[.4, -.6, .3], [.8, -1.7], [1.25, -2.8], [1.52, -4], [1.6, -5.2], [1.6, -13.1]], fall: 1.6, set: [3, -.3], proud: -.15, foot: t, axis: t + 3.4, wall: [back + 3.1, 3.1] });
  return through(b, C, y, t);
}
// Opening for the bridge pickup of a Tele, g larger all round, and the maker's name behind it
const telePickup = L => L.pickups.find(p => p.tele && p.role === 'bridge') || { x: 0, Y: 40, angle: -.29 }, teleHole = (L, g) => { const p = telePickup(L), k = 26; return slot(21 + 2 * g, p.x - k * cos(p.angle), p.Y - k * sin(p.angle), p.x + k * cos(p.angle), p.Y + k * sin(p.angle), 24); };
const teleSign = (b, C, z, v = -15.4) => { const { x, Y, angle: a } = telePickup(C.L); C.sign(b, 'gotoh', 21, place(x - v * sin(a), Y + v * cos(a), z + .03, { rz: a })); };
// GTC202: flat plate, 79.8 x 101.5 mm, six saddles 24 mm long
function tele6(b, C) {
  const f = 64.5, back = -37, t = 2.4, X = 39.9, y = back + 20, Q = [-32.4, -10.8, 10.8, 32.4].map(x => [x, y + 8]);
  b.add(C.body, cushion([[-X, back, .5], [X, back, .5], [X, f, 5], [-X, f, 5]], t, 1.6, .7, { holes: [teleHole(C.L, 1), ...C.P.map(p => circle(1.75, p.x, y, 20)), ...bores(Q, 3.9)], inner: .8 })); sunk(b, C.own, Q, 3.9, t); eyes(b, C, y, .1); teleSign(b, C, t);
  b.add(C.body, slab([[-X, 0, .3], [X, 0, .3], [X, 10, 4], [-X, 10, 4]], 3, { bevel: .7, corner: .75, seg: 4 }), place(0, back + 3, 0, TAIL)); b.add(C.body, cove(back + 3, t, 1.2, 1 - X, X - 1));
  saddles(b, C, { len: 24, H: 6, front: 1.6, nose: 1, deep: .95, lip: scallops(5.15, 3.2, -.3, 1.95, .8), way: [[.8, -3, .4], [1.2, -3.8, .4], [1.2, -8, .3], [1.6, -8.7, .3], [1.6, -13.4]], groove: [.8, .45], set: [3.2, -.3], proud: -.3, foot: t, axis: t + 4, wall: [back + 3, 3], mat: metal(C.s.hw, C.dark ? 'polished' : 'satin') });
  return through(b, C, y, t);
}
// BS-TC1: 76.2 x 85.2 mm with a rim 9.6 mm high on three sides, three brass barrels of 8 mm for two strings each
function tele3(b, C) {
  const f = 64.5, back = f - 85.2, t = 1.4, X = 38.1, y = back + 4.2, H = 9.6, w = 1.25, zr = 5.4, brass = metal('brass', 'satin'), low = 3.15, Q = [-32.4, -10.8, 10.8, 32.4].map(x => [x, y + 8]);      // low: radius of the string grooves
  b.add(C.body, slab([[-X, back, 6], [X, back, 6], [X, f, .3], [-X, f, .3]], t, { bevel: [1, .2], corner: 1.05, holes: [teleHole(C.L, 1), ...C.P.map(p => circle(1.6, p.x, y, 20)), ...bores(Q, 3.2)], inner: [0, .3] })); sunk(b, C.steel, Q, 3.2, t); eyes(b, C, y, .1, 0, 1.65); teleSign(b, C, t);
  b.add(C.body, nosed(slab([[X, f, .3], [X, back, 6], [-X, back, 6], [-X, f, .3], [w - X, f, .3], [w - X, back + w, 4.8], [X - w, back + w, 4.8], [X - w, f, .3]], H - 1, { bevel: [0, .45], corner: .5 }).translate(0, 0, 1 - H), f, 3.2), place(0, 0, H));
  b.add(C.body, coveAlong([[X - w, f - .6], [X - w, back + w, 4.8], [w - X, back + w, 4.8], [w - X, f - .6]], t, 1.2));
  const barrel = lathe([[0, -10.35], [3.6, -10.35], [4, -9.95], ...[-5.25, 5.25].flatMap(g => [[4, g - 1.5, .6], [low, g - .4, .5], [low, g + .4, .5], [4, g + 1.5, .6]]), [4, 9.95], [3.6, 10.35], [0, 10.35]], 64, .1);
  for (const k of [0, 2, 4]) {
    const [p, q] = [C.P[k], C.P[k + 1]], x = (p.x + q.x) / 2, y0 = (p.y + q.y) / 2, z = (p.top + q.top) / 2 - low, tilt = atan2(q.top - p.top, q.x - p.x), M = place(x, y0, z, { rz: atan2(q.y - p.y, q.x - p.x), ry: -tilt }), a = atan2(z - zr, y0 - back), S = place(x, y0, z, { rx: UP + a }), l = (y0 - back) / cos(a);      // turned a little for the intonation
    b.add(brass, barrel, on(M, 0, 0, 0, { ry: UP }));
    for (const d of [-8.4, 8.4]) { b.screw(C.steel, on(M, d, 0, 4.4, { rz: d + x }), 1.5, 'hex', 'set', .42); b.add(C.steel, thread(1.45, z - t - 2 + d * sin(tilt)), on(M, d, 0, t - z - d * sin(tilt))); }
    b.add(C.steel, thread(1.55, l + 7.6), on(S, 0, 0, -7.6)); b.add(C.steel, spring(2.6, .75, l - 4.6, 9, 20), on(S, 0, 0, 3.4)); b.add(C.steel, lathe([[0, 0], [2.1, 0], [2.1, 1.2], [0, 1.2]], 28), on(S, 0, 0, l - .4)); b.screw(C.steel, on(S, 0, 0, l + 2.3, { rz: x }), 2.8, 'phillips', 'button', 1.5);
  }
  const rise = through(b, C, y, t);                                        // the strings follow the barrels: from the hole along the tangent, then round the groove
  return p => { const z = p.top - low, r = low + p.d / 2, v = p.y - y, h = t - z, a = atan2(v, h) - acos(r / hypot(v, h)); return [...rise(p), ...[1, .66, .33].map(k => [p.x, p.y - r * sin(a * k), p.z - r + r * cos(a * k)])]; };
}

// ---- bass bridges ----
// Ball end of string i of n on its side in the frame m, in the colours that tell the strings apart, from a low B up
const BALLS = ['#4d2a66', 'brass', '#a31c28', '#1b1b1d', '#0f6a45', 'steel'];
export const ballEnd = (b, m, i, n) => b.add(metal(BALLS[i + (n < 5)], 'satin'), lathe([[0, -2.5], [2.9, -2.5], [2.9, -1.5, .3], [2, -.9, .4], [2, .9, .4], [2.9, 1.5, .3], [2.9, 2.5], [0, 2.5]], 32, .15), m.clone().multiply(place(0, 0, 0, { ry: UP })));
// Roller across a saddle, from -s to s, in whose groove the string rests at height 0
export const roller = (s, d, R = 2.42) => { const m = 1.35, deep = min(1.1, d * .3); return lathe([[0, -s], [R, -s], [R, -m, .2], [R - deep, 0, .4], [R, m, .2], [R, s], [0, s]], 40, .05).rotateY(UP).translate(0, 0, deep - R); };
// KickAss: 82.3 x 68.25 mm for four strings, 19.05 mm wider for five. Plate with a channel under each string, a wall for the intonation screws, cast saddles with notched brass inserts
function kickass(b, C) {
  const { P, L } = C, f = 12, back = f - 68.25, wall = back + 11.3, X = P.at(-1).x + 12.6, t = 5.8, low = 3.7, g = 3.2, ys = f - 45.2, Q = steps(5.65 - X, X - 5.65, L.n).map(x => [x, ys]), side = i => i < L.n / 2 ? 1 : -1;
  b.add(C.body, slab([[-X, back + 2, .3], [X, back + 2, .3], [X, f - .16, .8], [-X, f - .16, .8]], low, { bevel: [.2, .15] }));
  for (let i = 0; i <= L.n; i++) {
    const x0 = i ? P[i - 1].x + g : -X, x1 = i < L.n ? P[i].x - g : X;
    b.add(C.body, nosed(slab([[x0, wall - 1, .1], [x1, wall - 1, .1], [x1, f, .3], [x0, f, .3]], t, { bevel: [.2, .35], corner: .4, holes: bores([Q[i]], 3.5), inner: [0, .3] }).translate(0, 0, -t), f, 3), place(0, 0, t));
    b.screw(C.own, place(...Q[i], t + 1.15, { rz: i * 1.7 }), 3.45, 'phillips', 'button', 1.2);
  }
  // wall, drilled from behind: a slanted slot for the screw and, below it, the ball end
  const block = [[X, -2.4, .1], [X, 12.8, 2.2], [-X, 12.8, 2.2], [-X, -2.4, .1]]; b.add(C.body, slab(block, 3.4, { bevel: [1.7, 0], corner: 1.8, seg: 5 }), place(0, wall, 0, TAIL)); b.add(C.body, slab(block, 7.9, { bevel: [0, 1.7], corner: 1.8, seg: 5, holes: P.map((p, i) => slot(7, p.x, 4.4, p.x + 4.3 * side(i), 8.15, 14)), inner: [0, .3] }), place(0, wall - 3.4, 0, TAIL));
  // saddle: a ring round the pit of the insert, two shoulders on it that leave a notch in front, and between them a ramp down to the back. Its rear face reaches further back at the foot
  const h = 8.85, H = 6.1, notch = 2.4, foot = (x, y, z) => [x, y < -5 ? y + 3.5 * z / H : y, z], ring = warp(slab([[h, -5.9, .6], [h, 4.8, 3.6], [-h, 4.8, 3.6], [-h, -5.9, .6]], H - notch, { bevel: [.3, 0], seg: 4, holes: [rect(14.6, 5.6, 1.4, 0, .5)] }).translate(0, 0, -H), foot);
  const shoulder = [[5.15, 3.3, .3], [5.15, 4.8, .4], [h, 4.8, 3.6], [h, -5.9, .6], [4.5, -5.9, .5], [4.5, -2.3, .4], [7.3, -2.3, 1.4], [7.3, 3.3, 1.4]], sides = [1, -1].map(e => warp(slab(shoulder.map(([x, y, r]) => [e * x, y, r]), notch, { bevel: [0, .35], corner: .4, seg: 4 }).translate(0, 0, -notch), (x, y, z) => foot(y > 3 && abs(x) < 5.6 ? x + e * 1.65 * z / notch : x, y, z)));
  const ramp = warp(profile([[-2.3, -H, .1], [-2.3, -1.6, .6], [-9.2, -H + .7, .5], [-9.2, -H, .1]], -4.8, 4.8, { bevel: 0, corner: .2 }), (x, y, z) => [x * (y < -5 ? .72 : 1), y, z]), cast = [ring, ...sides, ramp];
  const insert = slab([[7.1, -3.6, .1], [7.1, 2.75, .4], [4.7, 2.75, .5], [0, 0, 1], [-4.7, 2.75, .5], [-7.1, 2.75, .4], [-7.1, -3.6, .1]], 3.7, { bevel: .3, corner: .35 }), brass = metal('brass', 'satin');
  P.forEach((p, i) => {
    const at = unit(p), v = p.top - .09 * p.d, Z = v + 1.85, dx = 3.8 * side(i), z = 8.4, rear = p.y - 20.4;
    for (const g of cast) b.add(C.body, g, at(0, 0, Z)); b.add(brass, insert, at(0, 1.85, v, TAIL)); b.add(cavity(), slab(rect(14.4, 5.4, 1.2, 0, .5), .05, { bevel: 0 }), at(0, 0, Z - 5));
    for (const x of [-6.3, 6.3]) { b.add(C.body, slab(rect(4.5, 3.5, .5, x, -4.1), 1, { bevel: [0, .25] }), at(0, 0, Z - .45)); b.screw(C.steel, at(x, -4.1, Z + .9, { rz: x + p.x }), 1.5, 'hex', 'set', .35); b.add(C.steel, thread(1.45, Z - H - t + 1), at(x, -4.1, t)); }
    b.add(C.body, lathe([[0, 0], [2.4, 0], [2.4, 15.4], [1.95, 15.4], [0, 15.4]], 36, .2), at(dx, -5, z, TAIL)); b.add(C.steel, thread(1.95, rear - wall + 2, .7), place(p.x + dx, rear + .5, z, TAIL)); b.add(C.own, spring(2.22, .68, rear - wall, max(4, (rear - wall) * .62), 20), place(p.x + dx, rear, z, TAIL));
    b.screw(C.steel, place(p.x + 4.3 * side(i), wall - 5.6, 8.15, { ...TAIL }), 3, 'phillips', 'button', 1.6); ballEnd(b, place(p.x, wall - 7.4, 4.5), i, L.n);
  });
  return p => [[p.x, wall - 6, 4.5], [p.x, wall + .3, max(5.2, low + .1 + p.d / 2)]];
}
// A-Style: 105.1 x 50.8 mm for five strings. A solid block with a channel for each saddle, open in front, and slots for the strings in its rear edge
function aStyle(b, C) {
  const { P, L } = C, f = 14, back = f - 50.8, X = P.at(-1).x + 14.45, H = 10.8, floor = 2.6, w = 8.25, g = 2.15, yc = back + 10 + w, a = acos(g / w), soft = 1.25, ys = back + 17.8, z = 6.6;
  const Q = P.filter((_, i) => L.n % 2 ? i % 2 === 0 : L.n > 4 ? i % 5 === 0 || i === 2 || i === 3 : i % 3 === 0).map(p => [p.x, ys]);
  b.add(C.body, slab([[X, back, 2.8], [X, f, 2.8], [-X, f, 2.8], [-X, back, 2.8]], floor, { bevel: [.25, .3], holes: [...bores(Q, 3.9), ...P.map(p => circle(2.1, p.x, back + 8.2, 28))], inner: [0, .3] })); sunk(b, C.own, Q, 3.9, floor);
  for (let i = 0; i <= L.n; i++) for (const [e, o] of [[0, { bevel: [.2, soft], corner: soft * 1.04, seg: 5 }], [soft, { bevel: [.2, .3], corner: .32 }]]) {      // drawn twice: soft outside, then smaller with crisp edges along the channels
    const l = P[i - 1]?.x, r = P[i]?.x, left = i ? [[l + w, f], [l + w, yc], ...arc(w, l, yc, 0, -a, 12).slice(1), [l + g, back + e]] : [[e - X, f - e, 2.8 - e], [e - X, back + e, 2.8 - e]], right = i < L.n ? [[r - g, back + e], ...arc(w, r, yc, a - PI, -PI, 12), [r - w, f]] : [[X - e, back + e, 2.8 - e], [X - e, f - e, 2.8 - e]];
    b.add(C.body, warp(slab([...left, ...right], H, o), (x, y, h) => [x, y > f - 4 ? y - max(0, h - 3) * .2 : y, h]));
  }
  const gutter = slab([[-g - .3, 1], [g + .3, 1], [g + .3, 5.5], ...arc(g, 0, 5.4, 0, -PI, 12), [-g - .3, 5.5]], 6, { bevel: 0, corner: 0 });
  P.forEach((p, i) => {
    const at = unit(p), Z = p.top + 3.5, foot = p.top - 5.7, s = 8.15, m = 3.5; b.add(C.body, gutter, place(p.x, back + 6.05, 0, TAIL)); b.add(cavity(), slab(circle(2.05, p.x, back + 8.2, 28), .05, { bevel: 0 }), place(0, 0, 1.4));
    b.add(C.body, slab([[-s, foot, .4], [s, foot, .4], [s, Z, .9], [m + .6, Z, .5], [m, Z - 1.2, .4], [m, p.top - .6], ...arc(m, 0, p.top - .6, 0, -PI, 16).slice(1, -1), [-m, p.top - .6], [-m, Z - 1.2, .4], [-m - .6, Z, .5], [-s, Z, .9]], 2 * s, { bevel: .5, corner: .3, seg: 4 }), place(p.x, p.y + s, 0, TAIL));
    b.add(C.black, roller(m + .5, p.d, 2.1), at(0, 0, p.top));
    for (const [x, y] of [[5.85, 6], [5.85, -2.3], [-5.85, 6]]) { b.screw(C.black, at(x, y, Z + .3, { rz: x + y + p.x }), 1.75, 'hex', 'set', .3); b.add(C.black, thread(1.6, foot - floor + 1), at(x, y, floor)); }
    const y0 = p.y - s, y1 = back + 12.5; b.add(C.steel, thread(1.45, y0 - y1 + 2), place(p.x - 5.9, y0 + 1, z, TAIL)); b.add(C.own, spring(1.85, .6, y0 - y1, max(4, (y0 - y1) * .8), 18), place(p.x - 5.9, y0, z, TAIL));
    b.screw(C.own, place(p.x - 5.9, back - .02, z, { ...TAIL }), 2, 'hex', 'cap', .02); ballEnd(b, place(p.x, back - 2.8, 3.35 + p.d / 2), i, L.n);
  });
  return p => [[p.x, back - 1.6, 3.35 + p.d / 2], [p.x, back + 6, 3.4 + p.d / 2]];
}

// ---- Floyd Rose Original ----
// Plate 91.8 mm wide with studs 74.3 mm apart, 10.5 mm more for each further string. Its rear rises, with a window for each clamping screw, to a shelf with the fine tuners
function floyd(b, C) {
  const sunk = C.L.bridge.sunk || 0, f = 17.5, lift = 1.7 - sunk, t = 3.6, z = lift + t, shelf = 17.6, black = C.black, { o } = C, c = o(37.15), x0 = o(-34.2), x1 = o(33.2), under = shelf - t;
  const cut = x => [[x + 5.2, f, .5], ...arc(3.1, x, f - 5.7, 0, -PI, 12), [x - 5.2, f, .5]];
  b.add(C.body, slab([[x0, -22.6], [x1, -22.6], [x1, f - 37.2, .8], [o(47.7), f - 37.2, 5], [o(47.7), f, 1.6], ...cut(c), ...cut(-c), [o(-44.1), f, 1.6], [o(-44.1), f - 37.2, 5], [x0, f - 37.2, .8]], t, { bevel: [.3, .6], corner: .65, seg: 4 }), place(0, 0, lift)); C.sign(b, 'floyd-rose', 24.5, place(o(-38.1), -5.6, z + .03, { rz: UP }));
  const bent = sheet([[-19, z - t / 2 - .03], [-21.4, z - t / 2 - .03, 2.5], [-32.55, under + 1.2]], t), edges = [x0, ...C.P.flatMap(p => [p.x - 2.35, p.x + 2.35]), x1];
  for (let i = 0; i <= C.L.n; i++) b.add(C.body, profile(bent, edges[2 * i], edges[2 * i + 1], { bevel: .25, corner: .2 }));
  b.add(C.body, warp(split(slab([[x0, f - 59.2, 2.4], [x1, f - 59.2, 2.4], [x1, -28.9, .1], [x0, -28.9, .1]], t, { bevel: [.3, .6], corner: .65, seg: 4 }), [[0, 1, 0, -28.9 - t / 1.05]]), (x, y, h) => [x, y, min(h, max(0, (-28.9 - y) * 1.05))]), place(0, 0, under));      // its front goes on in the slope of the ramp
  for (const x of [-c, c]) stud(b, C.body, C, x, f - 5.7, z, 4.4, 3.2, 'cap', sunk && -RECESS);
  const w = 5.12, T = .7, base = -6.1, knob = knurled(5.1, 2.7, { type: 'straight', pitch: 1, depth: .35, ends: .5 });      // heights from the string's rest on
  const foot = [[w, 2], [w, 14.6, .5], [2, 14.6, .5], [1.65, 14, .3], [1.65, 6.4, .4]], cheek = [[5.9, base - .3], [5.9, -1.4, .3], [4.2, .3, .4], [-1.5, .3, .4], [-3.1, -2.2, .3], [-3.1, base - .3]];
  const jaw = nosed(slab(mirrorX([[w, -17.6, .5], [w, -4, .4], [2.35, -4, .3], [2.35, 2.7, .4], [1.25, 2.7, .3], [.92, 1.2, .5], [.92, -6.5, .3], [2.2, -7.1, 1.1], [2.2, -13.3, 1.2]]), 9.4, { bevel: .3, corner: .35, seg: 4 }).translate(0, 0, -9.4), 2.7, 2.7);
  const rest = profile([[2.6, -7], ...arc(2.62, 0, -2.62, .1, UP, 8), [-7.4, -4.3], [-7.4, -7]], -1, 1, { bevel: 0, corner: 0 }), ears = [w - 2.6, -w].map(x => profile(cheek, x, x + 2.6, { bevel: .25, corner: .3 })), bar = profile([[5.9, base - .3], [5.9, -3.8, .5], [2.9, -3.8, .3], [2.9, base - .3]], 2.4 - w, w - 2.4, { bevel: 0, corner: .3 });
  for (const p of C.P) {
    const at = (x, y, h, o) => place(p.x + x, p.y + y, p.top + h, o), M = at(0, 0, 0), S = place(p.x, p.y - 17.3, z + 4.7, { rx: UP - .066 });
    b.add(C.body, slab(mirrorX(foot), p.top + base - z, { bevel: [0, .4], corner: .45 }), place(p.x, p.y, z)); b.screw(black, at(0, 8.5, base + 3.6, { rz: p.x }), 2.7, 'hex', 'cap'); b.add(black, rod(1.5, 3), at(0, 8.5, base - 2.2));
    for (const g of [...ears, bar]) b.add(C.body, g, M); b.add(C.body, jaw, at(0, 0, T, { rx: -.03 })); b.add(C.body, rest, M);
    b.add(black, slab(rect(4.1, 3.9, .5, 0, -9.5), 5, { bevel: [0, .35] }), at(0, 0, -6)); b.add(cavity(), slab(rect(5, 6.6, .1, 0, -10.3), .1, { bevel: 0 }), at(0, 0, -5.9));      // clamping insert
    if (p.i % (C.L.n - 1) === 0) b.add(C.steel, lathe([[0, 0], [1.8, 0], [1.8, .3], [0, .3]], 32, .15), place(p.x + (p.i ? w : -w), p.y - .6, z + 4.4, { ry: p.i ? UP : -UP }));
    b.add(black, thread(2.1, 10.4, .8), on(S, 0, 0, -1)); b.add(black, lathe([[2.05, 9], [2.05, 11], [1.8, 12.2, .6], [1.8, 29.6], [3.1, 29.6, .3], [3.1, 30.6, .2], [3.4, 31, .3], [3.4, 34]], 36), S); b.screw(black, on(S, 0, 0, 35.4, { rz: p.x }), 3.4, 'hex', 'cap');      // clamping screw through the plate
    const K = h => place(p.x, f - 55, shelf + h); b.add(black, thread(2.8, 2.6, .7), K(-.6)); b.add(black, rod(2.3, 1.4), K(1.9)); b.add(black, knob, K(3)); b.add(black, rod(2.2, 3), K(-t - 2.4));
  }
  b.add(C.raw, profile([[-21, lift, .2], [-1.5, lift, .2], [-1.5, lift - 1.4, .2], [-21, lift - 1.4, .2]], o(-28.5), o(31.3), { bevel: .2 })); block(b, C, C.raw, o(-23.2), o(26.8), lift, -20, false);
  const y = f - 25.2, ax = o(39.1); b.add(C.body, lathe([[0, 0], [5.7, 0], [5.7, 1.5], [0, 1.5]], 44), place(ax, y, z)); b.add(C.body, knurled(6.1, 7.3, { type: 'straight', pitch: 1.1, depth: .35, ends: .7 }), place(ax, y, z + 1.4)); b.add(C.body, lathe([[4.7, 0], [4.7, .5], [3.6, .7], [3.6, 0]], 40), place(ax, y, z + 8.7));
  arm(b, C, ax, y, z + 6, 3, [[0, 0, 19, 8.5], [27, 72, 25, 24], [28, 134, 39]]);
  return p => [[p.x, p.y - 8.6, p.top - 5.6], [p.x, p.y - 7.2, p.top - 4.2]];
}

// ---- EverTune, model F: a frame round six modules, and the lid over their springs. F7 and F8 are the same but 10.4 and 20.8 mm wider ----
function evertune(b, C) {
  const f = 10.3, mid = -27.6, { o, e } = C, X = o(40.6), x = o(31.6), H = 13.2, nickel = C.s.hw === 'white' ? metal('nickel', 'polished') : C.body, black = C.black;
  b.add(C.body, slab([[X, mid - 2, .3], [X, f, 4.6], [-X, f, 4.6], [-X, mid - 2, .3], [-x, mid - 2, .3], [-x, 4.6, 2], [x, 4.6, 2], [x, mid - 2, .3]], 6.6, { bevel: [.1, 1.5], corner: 1.6, seg: 5 }));
  // The lid: rounded off at the sides, its rear slopes down over a rounded crest z = ky + m
  const crest = rounded([[mid, H], [-52.4, H, 2.4], [-58.2, .2]], .3, false), slopes = crest.slice(1).map((q, i) => { const p = crest[i], k = (q.y - p.y) / (q.x - p.x); return [k, p.y - k * p.x]; });
  const lid = slab(mirrorX([[X, 0, .2], ...steps(0, UP, 9).map(a => [35 + e + 5.6 * cos(a), 6.4 + 6.8 * sin(a)])]), mid + 58.2, { bevel: [.5, 0], corner: .5 }).rotateX(UP).translate(0, mid, 0);
  b.add(C.body, warp(split(lid, slopes.map(([k, m]) => [0, -k, 1, m])), (x, y, z) => [x, y, min(z, ...slopes.map(([k, m]) => k * y + m))])); C.sign(b, 'evertune', 49, place(.3, -42.6, H + .03), C.dark ? C.black : undefined);      // on black a relief in the same colour
  // saddle: a rim round a channel with the string hole, a sloping block and the height screw. Its front stands higher
  const way = [[2.2, -2.5, .5], [1.7, -3.7, .5], [1.7, -16.5, .6]], shell = nosed(slab(mirrorX([[4.15, -18.4, 2.4], [4, 1.6, 1.4]]), 7, { bevel: [.3, .7], corner: .75, seg: 4, holes: [mirrorX(way)], inner: [0, .8] }).translate(0, 0, -7), 1.6, 1.7);
  const inside = [profile([[-2.4, -7], [-2.4, -1.2, .4], [-3.4, -2.6, .5], [-7.3, -2.9], [-7.3, -7]], -1.75, 1.75, { bevel: 0, corner: 0 }), profile([[-7, -7], [-7, -1.5, .2], [-7.5, -1.5, .2], [-7.6, -7]], -1.7, 1.7, { bevel: 0, corner: .1 }), slab(rect(3.5, 5.4, 0, 0, -14.6), 4, { bevel: 0 }).translate(0, 0, -7)];
  const wedge = profile([[-7.5, -7], [-7.5, -1.7, .4], [-12.1, -2.4, .4], [-12.1, -7]], -1.6, 1.6, { bevel: .15, corner: .2 }), hole = slab(slot(2.7, 0, -5.8, 0, -4.4), .06, { bevel: 0 });
  for (const p of C.P) {
    const at = unit(p), M = at(0, 0, p.top, { rx: .2 }), E = place(p.x, -55.4, 6.5, { rx: 1.156 }), rear = p.y - 18.6; for (const g of [shell, ...inside]) b.add(nickel, g, M);
    b.add(metal('blacknickel', 'satin'), wedge, M); b.add(cavity(), hole, on(M, 0, 0, -2.75, { rx: .08 })); b.screw(C.steel, on(M, 0, -14.4, -2.4, { rz: p.x }), 1.55, 'hex', 'set', .55);
    b.add(black, lathe([[0, 0], [2.7, 0], [2.7, .7], [1.9, 1.2], [0, 1.2]], 28), place(p.x, rear + .5, 7, TAIL)); b.add(C.steel, rod(.6, 3), place(p.x, rear, 7, TAIL));      // the rod that pulls it
    b.add(black, profile([[mid - 1, -6, .2], [mid - 1, 7.4, .3], [rear - 1.6, 7.4, .5], [rear - 1.6, 2.6, .4], [2.6, 2.2, .8], [2.6, -6, .2]], -4.85, 4.85, { bevel: .3 }), place(p.x, 0, 0));      // module under the saddle
    b.screw(C.own, place(p.x + 1.4, -31.5, H + 1.4, { rz: p.x }), 2.3, 'hex', 'set', 1.4); b.add(cavity(), lathe([[3.4, 0], [0, 0]], 28), on(E, 0, 0, .12)); b.screw(C.own, on(E, 0, 0, .7, { rz: p.x }), 2.6, 'hex', 'cap', .55);
  }
  return p => [[p.x, p.y - 5.4, p.top - 6], [p.x, p.y - 5, p.top - 3.4], [p.x, p.y - 2.4, p.top - .5]];
}

const BUILD = {
  'hipshot-hardtail': hipshotHardtail, 'hipshot-contour-tremolo': contour, 'gotoh-510-tremolo': gotoh510, 'gotoh-vintage-tremolo': vintage, 'gotoh-hardtail': gotohHardtail,
  'hipshot-kickass': kickass, 'hipshot-a-style': aStyle, 'gotoh-tele-bridge-3-brass-saddles': tele3, 'gotoh-tele-bridge-6-saddles': tele6, 'floyd-rose-original': floyd, evertune,
};
// Draws the bridge into the batch b. Returns the path of each string from its ball end over the saddle to t.saddle
export function addBridge(b, s, L, surf) {
  const C = context(s, L, surf), from = BUILD[s.bridge](b, C);
  return C.P.map(p => [...from(p), [p.x, p.y, p.z], L.strings[p.i].saddle]);
}
// Holes in the top: room for the tremolo block and the foot of the arm, for the pickup in a Tele plate, for the EverTune's modules. The plates cover their edges
// Recess of a routed Floyd Rose: its plate, screws and fine tuners with room around them, one step wider in front, after routing templates
const RECESS = 7.9, recess = ({ front, back, half: [l, r] }, e) => rounded([[-35.9 - e, -back, 3.2], [36.3 + e, -back, 3.2], [36.3 + e, -20.9, .5], [r, -20.9, 4.7], [r, front, 3.2], [-l, front, 3.2], [-l, -20.9, 4.7], [-35.9 - e, -20.9, .5]], .3).map(q => [q.x, q.y]);
const ROOM = { 'gotoh-510-tremolo': [-34, 45.5, -25, -5.6], 'gotoh-vintage-tremolo': [-35, 43.5, -25, -5.6], 'hipshot-contour-tremolo': [-34.5, 44, -25, -6.4], 'floyd-rose-original': [-30, 46, -21, -1], evertune: [-33.5, 33.5, -54, 6.4] };
export function bridgeRoutes(s, L) {
  const r = ROOM[s.bridge], e = (L.n - 6) * 5.25, hole = (outline, depth, x) => ({ side: 'top', name: 'bridge', outline, depth, ...x });
  return [...L.bridge.tele ? [hole(teleHole(L, 1.6), 18)] : [], ...L.bridge.sunk ? [hole(recess(L.bridge, e), RECESS, { painted: true })] : [], ...r ? [hole(rect(r[1] - r[0] + 2 * e, r[3] - r[2], 2.5, (r[0] + r[1]) / 2, (r[2] + r[3]) / 2), 30)] : []];
}
