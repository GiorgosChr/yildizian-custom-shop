// Bridges by Hipshot, Gotoh, Floyd Rose and EverTune, tremolo arms, string-through ferrules. In mm from the saddle line, z = 0 is the top of the body.
import * as THREE from 'three';
import { metal, plastic, cavity } from './materials.js';
import { slab, rect, circle, slot, box, lathe, knurled, tube, bend, spring, place, batch } from './parts.js';
export const bridgeDeps = ['shape', 'edges', 'scale', 'radius', 'hw', 'bridge', 'pu', 'puLay', 'relic'];
const { PI, sin, cos, sqrt, abs, min, max, hypot, round } = Math, UP = PI / 2, TAIL = { rx: UP }, NOSE = { rx: -UP };   // turn a part's +Z axis to -Y or +Y
const lerp = (a, b, t) => a + (b - a) * t, clamp = v => min(1, max(0, v)), steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));
const mirrorX = p => [...p, ...p.map(([x, y, r]) => [-x, y, r]).reverse()], notch = (x, y, r) => steps(0, -PI, 10).map(a => [x + r * cos(a), y + r * sin(a)]);
const rod = (r, len) => lathe([[0, 0], [r, 0], [r, len], [0, len]], 24), disc = r => lathe([[r, 0], [0, 0]], 24);
const thread = (r, len, pitch = .5) => { const n = max(2, round(len / pitch)); return lathe([[0, 0], ...steps(0, 2 * n, 2 * n).map(i => [i % 2 ? r : r * .84, i / (2 * n) * len]), [0, len]], 14, .02); };
// Side view [[y, z, r]...] extruded over the width w
const profile = (outline, w, o) => slab(outline, w, o).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)).setPosition(-w / 2, 0, 0));
const finish = hw => /chrome|nickel|gold/.test(hw) ? 'polished' : 'satin';

function context(s, L, surf) {
  const P = L.strings.map(t => ({ i: t.i, x: t.saddle[0], zc: t.saddle[2], top: t.saddle[2] - t.d / 2, d: t.d }));      // top: where the string rests
  return { s, L, surf, P, X: P.at(-1).x, body: metal(s.hw, finish(s.hw)), bright: metal(s.hw, 'polished'), steel: metal('steel', 'polished'), black: metal('black', 'satin') };
}
const unit = p => (x, y, z, o) => place(p.x + x, y, z, o);

// ---- saddles ----
// Block saddle with a V mouth between two height screws. low: its underside, foot: where the screws stand, wall: front of the wall with the intonation screw at height axis
function blockSaddle(b, C, p, { w = 9.9, len = 17, r = .8, slotW = 3.6, slotEnd = -12.6, H = 5.6, foot, wall, axis, head = 2.6, mat = C.body }) {
  const at = unit(p), top = p.top + .5, h = w / 2, g = slotW / 2, m = max(.8, p.d / 2 + .15), low = top - H, cut = 1.5;
  b.add(mat, slab([[h, -len, r], [h, 1.2, .8], [-h, 1.2, .8], [-h, -len, r]], H - cut, { bevel: [.35, 0], holes: [slot(slotW, 0, slotEnd, 0, -1.6 - g)] }), at(0, 0, low));
  b.add(mat, slab(mirrorX([[h, -len, r], [h, 1.2, .8], [m + 1, 1.2, .3], [m, 0, .6], [m + .1, -1.8, .5], [g, -3.6, .8], [g, slotEnd], [g * .7, slotEnd - g * .7], [.01, slotEnd - g]]), cut, { bevel: [0, .4] }), at(0, 0, top - cut));
  b.add(mat, tube([[-m - .2, 0, 0], [m + .2, 0, 0]], .9, 12), at(0, 0, p.top - .9));
  for (const x of [1.9 - h, h - 1.9]) { b.screw(C.steel, at(x, -1.4, top + .5), 1.3, 'hex', 'set', .4); b.add(C.steel, thread(1.25, low - foot + .5), at(x, -1.4, foot)); }
  intonation(b, C, at, -len, wall, axis ?? low + H / 2, head);
}
// Intonation screw and its spring between a saddle (y0) and the wall (y1) with the screw head behind it
function intonation(b, C, at, y0, y1, z, t = 0, r = 2.8) {
  b.add(C.steel, thread(1.3, y0 - y1 + 1.5), at(0, y0 + 1.4, z, TAIL)); b.add(C.steel, spring(2.1, .55, y0 - y1, max(4, (y0 - y1) * .8)), at(0, y0, z, TAIL));
  if (t) b.screw(C.steel, at(0, y1 - t - r * .42, z, TAIL), r, 'phillips', 'button', 1.6);
}
// Bent steel saddle: a stamped plate whose front rolls down under the string
function bentSaddle(b, C, p, { foot, wall, axis, back = -15.5 }) {
  const at = unit(p), h = 5.05, t = p.top, mat = C.body;
  b.add(mat, profile([[back, axis - 3.4], [back + 1.3, axis - 3.4], [back + 1.3, t - 3.6, .8], [-2.4, t - 1.4, 1.4], [-.4, t - 1.5, .8], [.2, t - 4.4], [1.5, t - 4.4], [1.1, t - .6, 1.2], [-.6, t, 1.4], [back + 2, t - 2.2, 2], [back, t - 3, 1.4]].reverse(), 2 * h, { bevel: .15, corner: .2 }), at(0, 0, 0));
  b.add(cavity(), slab(slot(3, 0, -12, 0, -5.4), .06, { bevel: 0 }), at(0, 0, t - 1.35, { rx: .055 }));
  for (const x of [-3.3, 3.3]) { b.screw(C.steel, at(x, -2, t + .7), 1.3, 'hex', 'set', .3); b.add(C.steel, thread(1.25, t - foot), at(x, -2, foot)); }
  intonation(b, C, at, back, wall, axis, 1.6);
}

// ---- tremolos ----
// Pivot studs with a grooved neck in their bushings, top at height z
function posts(b, C, z, pts, r = 4.5, type = 'hex') { for (const [x, y] of pts) { b.add(C.body, lathe([[5.4, -1], [5.4, .5], [3.2, .8], [3.2, z - 4.4], [r, z - 3.4], [r, z - .7]], 40, .2), place(x, y, 0)); b.screw(C.body, place(x, y, z, { rz: .4 }), r, type, 'cap', 3); } }
// Bent bar from its hole at (x, y, z): points are mm from there
function arm(b, C, x, y, z, r, pts, tip) {
  const p = bend([[0, 0, -4], ...pts].map(([a, c, e, q]) => [x + a, y + c, z + e, q]), 9, 14), a = p.at(-1).slice(0, 3), q = p.at(-2), l = hypot(...a.map((v, i) => v - q[i])), u = a.map((v, i) => (v - q[i]) / l);
  b.add(C.body, tube(p, r, 20));
  b.add(plastic(tip, { gloss: .75 }), tube([-6, -5.4, -2, 6, 14, 20, 23, 24.4, 25].map(k => a.map((v, i) => v + u[i] * k)), 3.9, 20, { taper: t => t < .02 ? .8 : t < .3 ? .88 + .4 * t : sqrt(max(.02, 1 - ((t - .3) / .71) ** 4)) }));
}
const sustain = (b, C, y, z, w = 2 * C.X + 14) => b.add(metal('steel', 'satin'), profile([[y - 11, z, .3], [y, z, .3], [y, z - 38, .8], [y - 11, z - 38, .8]], w, { bevel: .6 }), place());
const tipOf = s => /white/.test(s.hw) ? '#e9e7e1' : /parchment|cream|white|mint/.test(s.tipCol || '') ? '#ece6d3' : '#141416';

// ---- bridges. Each returns the string path from its ball end up to the saddle, without the saddle itself ----
const through = (C, p, y) => [[p.x, y, -C.L.BODY_T + 6], [p.x, y, 1]];
function hipshotHardtail(b, C) {
  const X = 41.3, back = -33, floor = 3.2;
  b.add(C.body, slab(rect(2 * X, 42, 4, 0, -12), floor, { bevel: [.2, .7], corner: 2 }), place());
  b.add(C.body, slab(rect(2 * X, 3.4, .8, 0, back + 1.7), 10.6, { bevel: [.2, .8], corner: .9 }), place());
  for (const p of C.P) { blockSaddle(b, C, p, { len: 18, r: 4, foot: floor, wall: back + 3.4, axis: 7.6, head: 3.4 }); b.add(cavity(), disc(2), unit(p)(0, -11, floor + .03)); }
  return p => [...through(C, p, -11), [p.x, -10.6, floor]];
}
function twoPost(b, C) {
  const hip = C.s.bridge.startsWith('hip'), lift = 2.4, t = 2.8, z = lift + t, X = 36, back = -29, c = hip ? 28 : 37;
  b.add(C.body, slab([[-X, back, 1.5], [X + 6, back, 1.5], [X + 6, 2, 5], [X + 4, 7, 2], [X + 4, 9.4, .8], ...notch(c, 9.4, 2.6).filter(q => q[0] < X + 4), [c - 5, 11, .8], [5 - c, 11, .8], ...notch(-c, 9.4, 2.6).filter(q => q[0] > -X - 4), [-X - 4, 9.4, .8], [-X - 4, 7, 2], [-X, 2, 3]], t, { bevel: [.2, .6], corner: .7 }), place(0, 0, lift));
  b.add(C.body, slab(rect(2 * X + 6, 2.6, .8, 3, back + 1.3), 9.6, { bevel: [.2, .8], corner: .9 }), place(0, 0, lift));
  for (const p of C.P) blockSaddle(b, C, p, { len: 17, r: hip ? 4 : .8, foot: z, wall: back + 2.6, axis: z + 3.8 });
  posts(b, C, z + 2.2, [[-c, 9.4], [c, 9.4]]); sustain(b, C, -6, lift + .3);
  arm(b, C, 37.6, -15, z, 2.6, [[0, 0, 22, 12], [24, 76, 33, 40], [25, 116, 32]], tipOf(C.s)); b.add(C.body, lathe([[2.7, 0], [4.6, 0], [4.6, 2.4], [2.7, 2.8]], 32), place(37.6, -15, z));
  return p => [[p.x, -11, lift - 30], [p.x, -11, z], [p.x, -8.6, z + 4]];
}
function vintage(b, C) {
  const lift = 1.4, t = 2, z = lift + t, X = 34.5, back = -27;
  b.add(C.body, slab([[-X, back, 1], [X + 9.5, back, 1], [X + 9.5, -7, 2], [X, -4, 2], [X, 12.6, 2.5], [-X, 12.6, 2.5]], t, { bevel: [.15, .4], corner: .5 }), place(0, 0, lift));
  b.add(C.body, slab(rect(2 * X + 9.5, 1.8, .5, 4.75, back + .9), 10, { bevel: [.2, .5], corner: .6 }), place(0, 0, lift));
  for (const p of C.P) { bentSaddle(b, C, p, { foot: z, wall: back + 1.8, axis: 9 }); b.screw(C.steel, unit(p)(0, 8.4, z + 1.6), 3.1, 'phillips', 'button', 1.6); }
  sustain(b, C, -3, lift + .3); arm(b, C, 39.4, -17, z, 2.6, [[0, 0, 20, 12], [26, 78, 33, 40], [27, 118, 32]], tipOf(C.s));
  return p => [[p.x, -10, lift - 30], [p.x, -10, z], [p.x, -8, z + 5]];
}
function gotohHardtail(b, C) {
  const X = 41, back = -28, floor = 2.6;
  b.add(C.body, slab(rect(2 * X, 41, 2.5, 0, -7.5), floor, { bevel: [.2, .6], corner: 1 }), place()); b.add(C.body, slab(rect(2 * X, 2.6, .8, 0, back + 1.3), 10, { bevel: [.2, .8], corner: .9 }), place());
  for (const p of C.P) { blockSaddle(b, C, p, { len: 17, foot: floor, wall: back + 2.6, axis: 6.8 }); b.add(cavity(), disc(2), unit(p)(0, -10.6, floor + .03)); }
  for (const x of [-35.6, 0, 35.6]) b.screw(C.steel, place(x, 9, floor + .1), 3, 'phillips', 'csk', .15);
  return p => [...through(C, p, -10.6), [p.x, -10.2, floor]];
}
// Opening for the bridge pickup of a Tele, grown by g
const telePickup = (L, g = 1) => { const p = L.pickups.find(p => p.tele && p.role === 'bridge') || { x: 0, Y: 40, angle: -.29 }, w = 21 + 2 * g, k = 36.5 + g - w / 2; return slot(w, p.x - k * cos(p.angle), p.Y - k * sin(p.angle), p.x + k * cos(p.angle), p.Y + k * sin(p.angle), 20); };
function tele(b, C) {
  const three = /brass/.test(C.s.bridge), X = 41, front = 66, back = -36, t = three ? 1.4 : 2.4;
  b.add(C.body, slab([[-X, back, 2], [X, back, 2], [X, front, 2.5], [-X, front, 2.5]], t, { bevel: [.1, .35], corner: .5, holes: [telePickup(C.L)] }), place());
  b.add(C.body, slab(rect(2 * X, 1.6, .6, 0, back + .8), 10.5, { bevel: [.1, .5], corner: .5 }), place());
  if (three) for (const s of [-1, 1]) b.add(C.body, slab(rect(1.6, front - back, .6, s * (X - .8), (front + back) / 2), 10.5, { bevel: [.1, .5], corner: .5 }), place());
  if (three) for (const k of [0, 2, 4]) {
    const [p, q] = [C.P[k], C.P[k + 1]], x = (p.x + q.x) / 2, z = (p.top + q.top) / 2 - 3.2; b.add(metal('brass', 'satin'), rod(3.2, 20.4), place(x - 10.2, 0, z, { ry: UP }));
    for (const d of [-7.4, 7.4]) { b.add(C.steel, thread(1.4, z - t + 2.6), place(x + d, 0, t)); b.screw(C.steel, place(x + d, 0, z + 3.3), 1.4, 'hex', 'set', .2); }
    b.add(C.steel, thread(1.5, -back - 2), place(x, 0, z, TAIL)); b.add(C.steel, spring(2.6, .7, -back - 5, 14), place(x, -3.2, z, TAIL)); b.screw(C.steel, place(x, back - 1.4, z, TAIL), 3, 'phillips', 'button', 1.6);
  } else for (const p of C.P) blockSaddle(b, C, p, { len: 22, foot: t, wall: back + 1.6, axis: 6.8, head: 1.6 });
  for (const p of C.P) b.add(cavity(), disc(2), unit(p)(0, -21, t + .03));
  for (const x of three ? [-31, -10.5, 10.5, 31] : [-34, 34]) b.screw(C.steel, place(x, three ? -29 : -9, t + 1.4), 3, 'phillips', 'button', 1.4);
  return p => [...through(C, p, -21), [p.x, -20.4, t + .6]];
}
function floyd(b, C) {
  const lift = 2.4, t = 2.8, z = lift + t, X = 33, c = 37.15;
  b.add(C.body, slab([[-X, -28, 3], [X, -28, 3], [X + 4, -20, 3], [X + 11.5, -16, 5], [X + 11.5, 4, 4], [X + 8, 8.4, .8], ...notch(c, 8.4, 2.8), [X, 8.4, .5], [-X, 8.4, .5], ...notch(-c, 8.4, 2.8), [-X - 8, 8.4, .8], [-X - 8, 0, 4], [-X - 2, -14, 5]], t, { bevel: [.2, .7], corner: .8 }), place(0, 0, lift));
  b.add(C.body, profile([[-21, z - 1], [-24, 13, 3], [-33, 18.6, 1], [-35, 16, 1], [-28, 11, 3], [-25, z - 1]], 2 * X - 4, { bevel: .5, corner: .6 }), place());
  for (const p of C.P) {
    const at = unit(p), t = p.top;
    b.add(C.bright, profile([[2.9, z + .1, .4], [2.9, t - 2.4, 1.6], [.5, t, .9], [-.5, t, .9], [-5.4, t - 2.6, .6], [-5.4, t - 6, .3], [-13.4, t - 6, .3], [-13.4, t - 3.4, .8], [-19.6, t - 4.6, 1.4], [-19.6, z + .1, .4]].reverse(), 10.1, { bevel: .35, corner: .35 }), at(0, 0, 0));
    for (const s of [-1, 1]) b.add(C.bright, profile([[-13.6, t - 6.4], [-5.2, t - 6.4], [-5.2, t - 2.9, .5], [-13.6, t - 3.6, .5]], 1.9, { bevel: .2 }), at(s * 4.05, 0, 0));
    b.add(C.steel, box(5.8, 4.2, 4.2, .4), at(0, -8, t - 4)); b.add(C.steel, box(5.8, 3.2, 4.2, .4), at(0, -11.8, t - 4.2));
    b.screw(C.steel, at(0, 1.7, t - 1.1, { rx: -.75 }), 1.4, 'hex', 'button', .7);
    b.add(C.steel, rod(1.9, 15), at(0, -19.5, z + 3, TAIL)); b.screw(C.bright, at(0, -38.4, z + 3, TAIL), 3, 'hex', 'cap');
    b.add(C.steel, rod(1.7, 9), at(0, -26.6, 10.6, { rx: .5 })); b.add(C.bright, knurled(4.3, 7.4, { pitch: .9, depth: .25 }), at(0, -30.2, 18.2, { rx: .5 }));
  }
  posts(b, C, z + 2.4, [[-c, 8.4], [c, 8.4]]); sustain(b, C, -6, lift + .3);
  arm(b, C, 40, -7, z, 3, [[0, 0, 24, 9], [22, 78, 33, 60], [24, 112, 32]], '#141416'); b.add(C.body, lathe([[0, -1], [5.6, -1], [5.6, 3.6], [4.6, 5], [3.2, 5]], 40), place(40, -7, z));
  return p => [[p.x, -7.4, p.top - 3.6]];
}
function evertune(b, C) {
  const X = 48, back = -60, front = 20;
  b.add(C.body, slab([[-X, back, 5], [X, back, 5], [X, front, 5], [-X, front, 5]], 3, { bevel: [.2, .8], corner: 1 }), place());
  b.add(C.body, profile([[-20, 2], [-20.6, 10, 1.4], [-52, 10, 4], [-56, 6, 2], [-56, 2]].reverse(), 2 * X - 8, { bevel: .9, corner: .5 }), place());
  for (const p of C.P) { const at = unit(p); blockSaddle(b, C, p, { w: 8.8, len: 17.6, r: 3.4, foot: 3, wall: -20.4, axis: 7 }); b.screw(C.steel, at(0, -28, 10.4), 2, 'hex', 'set', .4); b.screw(C.steel, at(0, -44, 10.4), 1.6, 'hex', 'set', .4); }
  return p => [[p.x, -15, 5], [p.x, -8, 6.4]];
}
const BUILD = {
  'hipshot-hardtail': hipshotHardtail, 'hipshot-contour-tremolo': twoPost, 'gotoh-510-tremolo': twoPost, 'gotoh-vintage-tremolo': vintage, 'gotoh-hardtail': gotohHardtail,
  'gotoh-tele-bridge-3-brass-saddles': tele, 'gotoh-tele-bridge-6-saddles': tele, 'floyd-rose-original': floyd, evertune,
};
const HOLED = { 'hipshot-hardtail': -11, 'gotoh-hardtail': -10.6, 'gotoh-tele-bridge-3-brass-saddles': -21, 'gotoh-tele-bridge-6-saddles': -21 };      // Y of the ferrules on the back
export function addBridge(b, s, L, surf) {
  const C = context(s, L, surf), from = BUILD[s.bridge](b, C), y = HOLED[s.bridge];
  if (y) for (const p of C.P) { const z = surf.back(p.x, y), at = (h, o) => place(p.x, y, z - h, { rx: PI, ...o }); b.add(C.bright, lathe([[4.1, -.6], [4.1, .3], [3.4, .7], [1.9, .7], [1.9, -.6]], 32), at(0)); b.add(cavity(), disc(1.95), at(.1)); }
  return C.P.map((p, i) => [...from(p), L.strings[i].saddle]);
}
export function bridgeRoutes(s, L) {
  const br = L.bridge;
  return [...br.tele ? [{ side: 'top', outline: telePickup(L, -.2), depth: 18 }] : [], ...br.arm ? [{ side: 'top', outline: rect(2 * 26.25 + 18, 17, 2.5, 0, -11.5), depth: 30 }] : [], ...s.bridge === 'evertune' ? [{ side: 'top', outline: rect(90, 74, 3, 0, -20), depth: 28 }] : []];
}
