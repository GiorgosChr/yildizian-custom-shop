// Headless hardware by Hipshot, after the maker's drawings: Solo 4HS, fixed bridge 4H600, tremolo 4HV060, headpieces 4HH600SP and 4HH600LP, bass bridge 5H500. The real ones carry no name.
// Origin of a bridge on the body under the saddle line, +y to the nut.
import * as THREE from 'three';
import { opt, isBass } from './data.js';
import { woodMaterial } from './woods.js';
import { bodyMaterials } from './finish.js';
import { metal, plastic, cavity } from './materials.js';
import { ballEnd, roller } from './bridges.js';
import { slab, rect, circle, slot, lathe, knurled, loft, tube, bend, spring, warp, place, rounded, remap, refine } from './parts.js';
const { PI, sin, cos, sqrt, min, max, hypot, abs } = Math, UP = PI / 2, TAIL = { rx: UP }, NOSE = { rx: -UP };   // turn a part's +Z axis to -Y or +Y
const lerp = (a, b, t) => a + (b - a) * t, clamp = v => min(1, max(0, v));
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n)), end = (y, a, b) => sqrt(1 - clamp((y - a) / (b - a)) ** 2);   // 1 up to a, then a quarter circle down to 0 at b
const mirrorX = p => [...p, ...p.map(([x, y, r]) => [-x, y, r]).reverse()], notch = (x, y, r = 2.9) => steps(0, -PI, 8).map(a => [x + r * cos(a), y + r * sin(a)]);
const rod = (r, len) => lathe([[0, 0], [r, 0], [r, len], [0, len]], 24);
// Side view [[y, z, r]...] extruded over the width w
const profile = (outline, w, o) => slab(outline, w, o).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)).setPosition(-w / 2, 0, 0));
const INTONATION = [0, 1, 2, .8, 1.7, 2.7, 3.1, 3.4, 3.7];                                       // mm behind the scale length, from the highest string down; on a bass 1.15 more for each
function context(s, L, surf) {
  const P = L.strings.map((t, i) => ({ x: t.saddle[0], y: t.saddle[1], back: isBass(s) ? 1.15 * (L.n - 1 - i) : INTONATION[L.n - 1 - i], zc: t.saddle[2], top: t.saddle[2] - t.d / 2, d: t.d })), fan = L.g.slope, finish = /chrome|nickel|gold/.test(s.hw) ? 'polished' : 'satin';
  return { s, L, surf, P, X: P.at(-1).x, Y: -L.g.dy, fan, bridge: L.bridge, body: metal(s.hw, finish), bright: metal(s.hw, 'polished'), steel: metal('steel', 'polished'), black: metal('black', 'satin'),
    wide: (y = 0, z = 0) => { const m = new THREE.Matrix4().makeTranslation(0, y - L.g.dy, z); m.elements[1] = fan; return m; },         // sheared along the fan, for parts under all strings
    at: (x, y, z, o) => place(x, y - L.g.dy + fan * x, z, o) };
}
const unit = (p, z0 = 0) => (x, y, z, o) => place(p.x + x, p.y + y, z0 + z, o);
const path = (p, ...q) => [[p.x, p.y, p.zc], ...q.map(([y, z, x = 0]) => [p.x + x, p.y + y, z])];
const thread = (r, len, pitch = .5) => { const n = max(2, Math.round(len / pitch)); return lathe([[0, 0], ...steps(0, 2 * n, 2 * n).map(i => [i % 2 ? r : r * .82, i / (2 * n) * len]), [0, len]], 14, .02); };
// Knob behind a unit: collar and diamond knurl, 9.9 mm across, 21.2 mm long, axis at height z. Black on every finish
function hipKnob(b, C, at, y, z) {
  b.add(C.black, lathe([[0, 0], [3.9, 0], [3.9, 1], [4.3, 1.2], [4.3, 3.6], [0, 3.6]], 40, .25), at(0, y, z, TAIL)); b.add(C.black, knurled(4.95, 17.6, { pitch: 1.05, depth: .3, ends: .9 }), at(0, y - 3.6, z, TAIL));
}
// Saddle with its front edge under the string's break point: V mouth, long slot, two height screws standing on the floor. It leans so that its rear stays on the intonation screw at height axis, with the spring behind it up to the wall
function hipSaddle(b, C, p, { w, len, r, slotW, slotEnd, floor, axis, wall, dx = 0, turns }) {
  const H = 4.7, top = p.top + 1.2, y0 = p.y - p.back, lean = Math.asin((top - H / 2 - axis) / len), M = place(p.x, y0, top, { rx: lean }), at = (x, y, z, o) => M.clone().multiply(place(x, y, z, o));
  const h = w / 2, g = slotW / 2, m = max(.75, p.d / 2 + .15), mat = /chrome|nickel/.test(C.s.hw) ? metal('steel', 'satin') : C.body, rear = y0 - len * cos(lean);
  b.add(mat, slab([[h, -len, r], [h, 0, .8], [-h, 0, .8], [-h, -len, r]], H - 1.5, { bevel: [.35, 0], holes: [slot(slotW, 0, slotEnd, 0, -1.7 - g)] }), at(0, 0, -H));
  b.add(mat, slab(mirrorX([[h, -len, r], [h, 0, .8], [m + 1, 0, .3], [m, -1.5, .6], [m + .1, -2.6, .5], [g, -4.4, .8], [g, slotEnd], [g * .7, slotEnd - g * .7], [.01, slotEnd - g]]), 1.5, { bevel: [0, .45] }), at(0, 0, -1.5));
  b.add(mat, tube([[-m - .2, 0, 0], [m + .2, 0, 0]], .9, 12), at(0, -.95, -2.1));
  for (const x of [1.95 - h, h - 1.95]) { b.screw(C.s.hw === 'black' ? C.black : C.steel, at(x, -2.45, .24), 1.25, 'hex', 'set', .24); b.add(C.steel, thread(1.25, top - H - floor + .6), at(x, -2.45, -(top - floor) / cos(lean))); }
  b.add(C.steel, thread(1.35, rear - wall + 2), place(p.x + dx, rear + 1.8, axis, TAIL)); b.add(C.steel, spring(2.3, .62, rear - wall, turns), place(p.x + dx, rear, axis, TAIL));
}
// Milled one-piece body: floor and side rails rising to a solid block (or thin wall) behind the window, open towards the pickups
function milledBody(b, C, { X, front, window, back, floor, H, lift = 0, lip, ramp, t, base }) {
  const xi = X - t, u = mirrorX([[X, back, 2.8], [X, front, 1.8], [xi, front, .6], [xi, window, 1.4]]), rise = y => lerp(lip, H, clamp((front - y) / ramp));
  const fine = u.flatMap((p, i) => { const q = u[(i + 1) % u.length], k = abs(q[1] - p[1]) > 6 ? 12 : 1; return steps(0, 1, k).slice(0, k).map((f, j) => [lerp(p[0], q[0], f), lerp(p[1], q[1], f), j ? 0 : p[2]]); });   // extra points so that the top follows the ramp
  b.add(C.body, warp(slab(fine, H, { bevel: [.3, 1.1], corner: 1.15, seg: 5 }), (x, y, z) => [x, y, z <= floor ? z : floor + (z - floor) * (rise(y) - floor) / (H - floor)]), C.wide(0, lift));
  b.add(C.body, slab(base ? mirrorX([[xi + .6, window - 3, .3], ...base]) : rect(2 * xi + 1.2, front - window + 3, .3, 0, (front + window - 3) / 2), floor, { bevel: [.3, .5], corner: .5 }), C.wide(0, lift));
}

// ---- tremolo parts ----
// Pivot studs in their bushings: grooved neck, hex recess, top at height z
function posts(b, C, z, pts) { for (const [x, y] of pts) { b.add(C.black, lathe([[5.4, -1], [5.4, .5], [4.6, .6], [4.6, 1.2], [3, 2.6], [3, z - 4.2], [4.5, z - 3], [4.5, z - .7]], 40, .2), C.at(x, y, 0)); b.screw(C.black, C.at(x, y, z), 4.5, 'hex', 'cap', 3); } }
// Bent arm from its hole at (x, y, z): points are mm from there
function arm(b, C, x, y, z, r, pts, tip) {
  const o = [x, y + C.Y + C.fan * x, z], p = bend([[0, 0, -4], ...pts].map(([a, c, e, q]) => [o[0] + a, o[1] + c, o[2] + e, q]), 9, 14), a = p.at(-1).slice(0, 3), q = p.at(-2), l = hypot(...a.map((v, i) => v - q[i])), u = a.map((v, i) => (v - q[i]) / l);
  b.add(C.body, tube([...p, ...[.5, .85, 1].map(k => a.map((v, i) => v + u[i] * k * .8))], r, 20, { taper: t => t > .985 ? 1 - .25 * ((t - .985) / .015) ** 2 : 1 }));
  if (tip) b.add(plastic(C.s.hw === 'white' ? '#e9e7e1' : '#141416', { gloss: .7 }), tube([-5, -4.4, -2, 4, 7, 8.4, 9.2, 9.6].map(k => a.map((v, i) => v + u[i] * k)), r + .8, 20, { taper: t => t < .04 ? .85 : end(t, .7, 1.001) }));
}
// Sustain block: 12.7 mm thick at the plate, thinner at the bottom, 38.9 mm deep
const sustain = (b, C, y, z) => b.add(C.black, profile([[y - 12.7, z, .3], [y, z, .3], [y, z - 38.9, .8], [y - 7.4, z - 38.9, .8], [y - 12.7, z - 17.8, 1]], 2 * C.X + 7, { bevel: .6 }), C.wide());
// Rear of the body: cover plate, or the open cavity with springs and claw
const well = L => { const X = L.bridge.saddles.at(-1)[0], w = X + 9, y1 = 78 - L.g.dy, low = x => -24 - L.g.dy + L.g.slope * x; return { X, w, y: (low(0) + y1) / 2, y1, low, plate: (i, r) => [[i - w, low(-w) + i, r], [w - i, low(w) + i, r], [w - i, y1 - i, r], [i - w, y1 - i, r]] }; };      // its lower edge follows a fanned bridge
function tremBack(b, C) {
  const COVER = well(C.L), z = C.surf.back(0, COVER.y), w = COVER.w, id = C.s.tremCover;
  if (id !== 'none') {
    const F = C.L.FRAME, own = id === 'match-body', hex = opt(C.s, 'tremCover').c?.[0], plate = slab(COVER.plate(.3, 3.7), 2, { bevel: [own ? .15 : .35, 0] });      // cut from the body: its wood and finish run on
    b.add(own ? bodyMaterials(C.s, C.L).back : hex ? plastic(hex, { gloss: .6 }) : woodMaterial(id), own ? remap(plate, (x, y) => [(x - F.x0) / F.w, (y - F.y0) / F.h]) : plate, place(0, 0, z));
    for (const x of [-1, 1]) for (const y of [-1, 0, 1]) b.screw(metal(C.s.hw, 'satin'), place(x * (w - 4.2), [COVER.low(x * w) + 4.5, (COVER.low(x * w) + COVER.y1) / 2, COVER.y1 - 4.5][y + 1], z - .15, { rx: PI }), 1.9, 'phillips', 'csk', .15); return;
  }
  const zs = z + 8.5, y1 = COVER.y1 - 8, y2 = C.Y - 7.8;                                       // claw, front of the sustain block
  b.add(metal('nickel', 'brushed'), slab([[-27, y1 - 14, 1.5], [27, y1 - 14, 1.5], [27, y1, 3], [-27, y1, 3]], 1.6, { bevel: .4 }), place(0, 0, zs - .8));
  for (const x of [-16, 0, 16]) {
    const y = y2 + C.fan * x, l = y1 - 21 - y - 3; b.add(C.steel, spring(3.6, 1, l, Math.round(l / 1.2), 12), place(x, y + 3, zs, NOSE));
    b.add(C.steel, tube([[x, y - 3, zs], [x, y + 4, zs]], .5, 8)); b.add(C.steel, tube(bend([[x, y1 - 22, zs + 3.4], [x, y1 - 20, zs], [x, y1 - 11, zs], [x, y1 - 10.5, zs + 2.4]], 1.5), .5, 8));
  }
  for (const x of [-18, 18]) { b.add(C.steel, rod(1.9, 14), place(x, y1 - 2, zs, NOSE)); b.screw(C.steel, place(x, y1 - 2.4, zs, TAIL), 3.6, 'phillips', 'button'); }
}

// ---- bridges. Each returns the string path from the saddle on, for string p ----
function hipshotSolo(b, C) {
  const H = 6.3, w = 5.2, ref = 4.5, back = ref - 47.5, wall = back + 4.3, screws = [[0, ref, 2.1], [-2.9, ref - 40.1, 1.75], [2.9, ref - 40.1, 1.75]], round = steps(0, UP, 10).map(a => [w * cos(a), ref - 1.9 + w * sin(a)]);
  const plan = mirrorX([[w, back + .4, .4], ...round.slice(0, -1), [.01, ref + 3.3]]);
  for (const p of C.P) {
    const at = unit(p);
    b.add(C.body, slab(plan, H - 1.6, { bevel: [.25, 0] }), at(0, 0, 0));
    b.add(C.body, slab(plan, 1.6, { bevel: [0, .45], corner: .5, holes: [...screws.map(([x, y, r]) => circle(r, x, y, 24)), slot(3.6, 0, ref - 26.5, 0, ref - 13.9), slot(1.8, -2.86, ref - 10.4, -2.86, ref - 2.4), slot(2.8, 2.8, ref - 9.9, 2.8, ref - 2.9)] }), at(0, 0, H - 1.6));
    b.add(cavity(), slab(slot(3.7, 0, ref - 26.5, 0, ref - 13.9), .06, { bevel: 0 }), at(0, 0, H - 1.6));
    for (const [x, y, r] of screws) b.screw(C.body, at(x, y, H - .55, { rz: p.x + y }), r - .04, 'phillips', 'csk', 1);
    b.add(C.body, slab([[-w, 0, .3], [w, 0, .3], [w, 13.8, 3.7], [-w, 13.8, 3.7]], 4.3, { bevel: .4 }), at(0, wall, 0, TAIL));
    hipSaddle(b, C, p, { w: 9.5, len: 20.9, r: 4.4, slotW: 4.6, slotEnd: -14.6, floor: H - 1.6, axis: 9.9, wall: p.y + wall, turns: 14 }); hipKnob(b, C, at, back, 2.55);
  }
  return p => path(p, [-p.back - .9, p.zc - .1], [-p.back - 11.5, H - 1]);
}
const SADDLE = { w: 9.9, len: 20.1, r: 1.3, slotW: 3.5, slotEnd: -14.8, dx: -2.5, turns: 11 };
function hipshotFixed(b, C) {
  const X = C.X + 8.45, window = -31.4;
  milledBody(b, C, { X, front: 5.5, window, back: -54.6, floor: 3, H: 12.7, lip: 7.4, ramp: 36, t: 3.1 });
  for (const p of C.P) { const at = unit(p); hipSaddle(b, C, p, { ...SADDLE, floor: 3, axis: 8.7, wall: p.y + window }); b.add(cavity(), slab(slot(7.6, 0, -34, 0, -26.8), .06, { bevel: 0 }), at(0, 0, 3)); hipKnob(b, C, at, -54.6, 2.55); }
  return p => path(p, [-p.back - .9, p.zc - .1], [-p.back - 22, 6.4, .7], [-32, 4.4, 1.2]);
}
function hipshotTremolo(b, C) {
  const lift = 1, X = C.X + 10.1, window = -30.1, back = -50.2, post = C.X + 2.1;
  milledBody(b, C, { X, front: 2.2, window, back, floor: 3, H: 12.7, lift, lip: 7, ramp: 32, t: 4.4, base: [[X - 3.8, 2.2, .3], [post + 5.2, 2.2, .3], [post + 5.2, 3.2, .3], [post - 5.1, 3.2, .3], [post - 5.1, 7, .8]] });
  b.add(C.body, slab([[X - 1, -30.5, .3], [X + 5.4, -28.1, 4], [X + 10.8, -24.6, 3], [X + 10.8, -11, 4], [X + 5.4, -6.1, 8], [X - 1, 2, 1]], 7.6, { bevel: [.3, 1.1], corner: 1.2, seg: 4 }), C.wide(0, lift));
  b.add(C.black, slab(rect(2 * X - 2, 41, 2, 0, back + 21.5), 6.4, { bevel: .3 }), C.wide(0, lift - 6.4)); sustain(b, C, -7.8, lift);
  posts(b, C, 8.6, [[-post, 6.4], [post, 7.2]]); arm(b, C, X + 1.5, -14.1, lift + 7.4, 2.9, [[0, 0, 19, 8], [7, 58, 21, 16], [-3, 104, 15]]); b.add(C.bright, lathe([[3, 0], [4.2, 0], [4.2, .9], [3, 1]], 32, .2), C.at(X + 1.5, -14.1, lift + 7.5));
  for (const p of C.P) { const at = unit(p, lift); hipSaddle(b, C, p, { ...SADDLE, floor: 3 + lift, axis: 8.7 + lift, wall: p.y + window }); b.add(cavity(), slab(slot(7.6, 0, -32.6, 0, -25.6), .06, { bevel: 0 }), at(0, 0, 3)); hipKnob(b, C, at, back, -3.4); }
  return p => path(p, [-p.back - .9, p.zc - .1], [-p.back - 22, 7, .7], [-31, 5, 1.2]);
}
// Bass bridge: 63.5 mm long, 28.5 mm wider than the strings. A slightly domed block with a slot for each ball end, side rails, and a floor that steps up towards the middle. Saddles: two bars with a grooved steel roller between them
function hipshotBass(b, C) {
  const { L, P } = C, f = 11.7, back = f - 63.5, wall = back + 21.5, X = C.X + 14.25, xi = X - 6.2, top = 15.8, ball = wall - 2.95, g = 3.35, dome = x => x * x / 1040, soft = 3.2, mat = /chrome|nickel/.test(C.s.hw) ? metal('steel', 'satin') : C.body;
  const slots = [...P].reverse().flatMap(p => [[p.x + g, wall, .4], ...steps(0, -PI, 12).map(a => [p.x + g * cos(a), ball + g * sin(a)]), [p.x - g, wall, .4]]);
  const bay = [[xi, wall + 5, .1], [xi, wall, 3.2], ...slots, [-xi, wall, 3.2], [-xi, wall + 5, .1]];
  // the block at the back, and the rails along its sides: crisp inside, outside and in front well rounded
  b.add(C.body, warp(refine(slab([[X - soft, back, .3], [X - soft, wall + 5, .1], ...bay, [soft - X, wall + 5, .1], [soft - X, back, .3]], top, { bevel: [0, .35], corner: .36 }), (p, q) => abs(p[0] - q[0]) > 7), (x, y, z) => [x, y, z > 5 ? z - dome(x) * (z - 5) / (top - 5) : z]), C.wide());
  const round = (d, r) => r - sqrt(r * r - max(0, d) ** 2), rail = y => {
    const x = X - round(y - f + 3.4, 3.4), z = x => min(top - dome(x), top - dome(xi) - round(y - f + 4.5, 4.5)) + .02, tilt = X / 520, k = y > wall + 3.4 ? .35 : .02, r = min(soft, x - xi - .4);
    return [[x, 0, 1, 0], ...steps(0, UP, 8).map(a => [x - r * (1 - cos(a)), z(x - r * (1 - cos(a))) - r * (1 - sin(a)), cos(a) + tilt * sin(a), sin(a)]), ...steps(UP, PI, 3).map(a => [xi + k * (1 + cos(a)), z(xi) - k * (1 - sin(a)), cos(a) + tilt * sin(a), sin(a)]), [xi, 0, -1, 0], [xi, 0, 0, -1], [x, 0, 0, -1]];
  }, ys = [...steps(UP, 0, 12).map(a => 4.5 - 4.5 * sin(a) - f), -wall - 3.5, -wall - 3.4, -back], end = slab(rail(back).map(p => p.slice(0, 2)), .3, { bevel: 0, corner: 0 });
  for (const sg of [-1, 1]) { const flip = g => sg > 0 ? g.map(([x, z, nx, nz]) => [-x, z, -nx, nz]).reverse() : g; b.add(C.body, loft(ys, y => flip(rail(-y).map(([x, ...q]) => [x - xi - 1.4, ...q]))), C.wide().multiply(place(sg * (xi + 1.4), 0, 0, { rz: PI }))); b.add(C.body, sg > 0 ? end : slab(rail(back).map(([x, z]) => [-x, z]), .3, { bevel: 0, corner: 0 }), C.wide().multiply(place(0, back + .3, 0, TAIL))); }
  b.add(C.black, slab(rect(2 * xi + 1, f - wall - 1, .3, 0, (f + wall) / 2 - .4), .4, { bevel: .1 }), C.wide());
  P.forEach((p, i) => {
    const at = unit(p), h = C.L.g.pitch / 2, F = 3 + .9 * (1 - (p.x / C.X) ** 2), l = i ? -h : -xi - .5 - p.x, r = i < L.n - 1 ? h : xi + .5 - p.x, screwed = L.n % 2 ? i % 2 === 0 : i % (L.n - 1) === 0;
    const key = [[4.75, wall - 1], ...steps(0, PI, 14).map(a => [4.75 * cos(a), wall + 8.15 + 4.75 * sin(a)]), [-4.75, wall - 1]];      // opening under the ball end, open towards the wall
    b.add(C.body, slab([[l, wall - 2, .1], [-4.75, wall - 2, .1], ...key.slice(1, -1).reverse(), [4.75, wall - 2, .1], [r, wall - 2, .1], [r, f - .3, .3], [l, f - .3, .3]], F, { bevel: [0, .25], holes: [slot(2.9, 5.5, f - 21.85, 5.5, f - 3.05), ...screwed ? [circle(3.7, 0, f - 23.8, 32)] : []], inner: [0, .3] }), at(0, 0, 0));
    if (screwed) b.screw(C.body, at(0, f - 23.8, F - .1, { rz: p.x }), 3.65, 'phillips', 'csk', 1);
    // saddle, level: its rest is the bottom of the roller's groove
    const y = -p.back, w = 7.92, s = 2.8, H = 7.4, Z = p.top + 1.3, y1 = y + 6.4, y0 = y1 - 21.5, bar = (x0, x1) => b.add(mat, slab([[x0, y0, .4], [x1, y0, .4], [x1, y1, .4], [x0, y1, .4]], H, { bevel: [.3, .35], corner: .4 }), at(0, 0, Z - H));
    bar(-w, -s); bar(s, w); b.add(mat, slab(rect(2 * s + 1, 9, .3, 0, y - .6), 2.6, { bevel: .2 }), at(0, 0, Z - H));
    b.add(C.steel, roller(s + .4, p.d), at(0, y, p.top));
    for (const [x, d] of [[-5.36, 2.06], [5.36, 2.06], [5.36, 9.6]]) { b.screw(C.steel, at(x, y1 - d, Z + .34, { rz: x + p.x + d }), 1.75, 'hex', 'set', .3); b.add(C.steel, thread(1.6, Z - H - F + 1.2), at(x, y1 - d, F - .2)); }
    b.add(C.steel, thread(1.45, y0 - wall + 2), at(-5.36, y0 + 1.8, F + 3.3, TAIL)); b.add(C.s.hw === 'black' ? C.black : C.steel, spring(2.2, .72, y0 - wall, max(5, (y0 - wall) * .82), 18), at(-5.36, y0, F + 3.3, TAIL));
    ballEnd(b, at(0, ball - .2, 7.2), i, L.n);
    const k = (y, z) => at(0, y, z, TAIL), K = 3.26; b.add(C.black, lathe([[0, 0], [4.8, 0], [4.8, .6], [5.5, .6], [5.85, 1.1], [5.85, 4.4], [0, 4.4]], 48, .2), k(back, K)); b.add(C.black, knurled(6.62, 18.5, { pitch: 1.12, depth: .34, ends: .8 }), k(back - 4.2, K));
  });
  return p => path(p, [-p.back, p.zc], [-p.back - 2.2, p.zc - .5], [ball - 2.2, 7.4 + p.d / 4]);
}
const BUILD = { 'hipshot-solo-individual-bridges': hipshotSolo, 'hipshot-fixed-one-piece': hipshotFixed, 'hipshot-tremolo': hipshotTremolo, 'hipshot-headless-bass': hipshotBass };

// ---- headpiece behind the nut. Returns the string path up to the nut, for string t ----
function headpiece(b, { s, L, body: mat, black }) {
  const H = L.head, to = H.lock, z0 = H.face, Y0 = H.base, k = H.k, half = L.nut.half - .3, xs = L.strings.map(t => t.nut[0]), n = xs.length, gap = xs[1] - xs[0], mid = i => (xs[i] + xs[i + 1]) / 2;
  // y counts from the front of the block; at() places a part, wide() shears one that runs under all strings
  const at = (x, y, z, o) => place(x, Y0 + k * x + y, z, o), wide = z => { const m = new THREE.Matrix4().makeTranslation(0, Y0, z); m.elements[1] = k; return m; }, across = (a, c) => wide(z0).multiply(place((a + c) / 2, 0, 0));
  const ribs = g => { const w = [-half, ...L.strings.flatMap((t, i) => [xs[i] - g(t), xs[i] + g(t)]), half]; return w.flatMap((x, i) => i % 2 ? [] : [[x, w[i + 1]]]); };      // from edge to edge, between the string grooves
  if (H.style === 'short') {                                                                     // LowPro 4HH600LP to 800LP: 12.7 mm high, 9.5 mm long, grooves 10.2 mm above the base that dive to 4.7 mm at the back, clamping screws in a 30 degree bevel
    const w = ribs(() => 1.03), a = w[0][1], c = w[n][0], turn = y => wide(z0).multiply(place(0, y, 0, TAIL)), sharp = { bevel: 0, corner: 0 };      // turn: for outlines in x and z that run towards the nut
    for (const [x0, x1] of w.slice(1, -1)) b.add(mat, profile([[0, 9.6, 0], [3.2, 9.6, 0], [to, 4.1, 0], [to, 9.75, .2], [4.4, 12.7, .3], [0, 12.7, .4]], x1 - x0, { bevel: .15 }), across(x0, x1));
    for (const [x, end] of [[a, -half], [c, half]]) { const o = [[x, 0], [end, 0], [end, 12.7, 1.6], [x, 12.7]]; b.add(mat, slab(o, 4.4, { bevel: [0, .15], corner: .15 }), turn(4.4)); b.add(mat, warp(slab(o, 5.1, { bevel: [.15, 0], corner: .15 }), (x, y, z) => [x, y > 6 ? y - 2.95 * (1 - z / 5.1) : y, z]), turn(to)); }
    b.add(mat, profile([[0, 4.7], [to, 4.7], [3.4, 10.2], [0, 10.2]], c - a + 2, sharp), across(a, c));
    b.add(mat, slab([[a - 1, 0], ...steps(PI - .15, .15, 16).map(t => [4 * cos(t), 4 * sin(t) - .6]), [c + 1, 0], [c + 1, 4.7], [a - 1, 4.7]], to, sharp), turn(to));      // foot, with the notch for the truss rod
    for (const x of xs) b.screw(black, at(x, 7, z0 + 11.66, { rx: -PI / 6 }), 2.05, 'hex', 'set', .4);
    for (const i of n > 6 ? [1, n - 3] : [0, n - 2]) b.screw(black, at(mid(i), to + .02, z0 + 3.6, NOSE), 2.3, 'phillips', 'csk', .02);
    return ({ d, nut: [x] }) => [[to + .7, 4.1], [3.4, 10.2], [0, 10.2]].map(([y, z]) => [x, Y0 + k * x + y, z0 + z + d / 2]);
  }
  if (isBass(s)) {                                                                               // for a bass, measured on the owner's own: 8.6 mm above the wood, flat for 26.2 mm, then a 30 degree bevel with a sunk clamping screw behind each string. Grooves 4 mm above the wood, wider in front, with a round pocket
    const T = 8.6, F = 4, stop = 24.9, back = z => 26.2 + (T - z) / sqrt(3), E = xs[n - 1] + 4.05, R = 3, hole = 9.35;
    const wall = (i, sg) => { const b = i ? 1.95 : 2.05, a = sg > 0 && i && i < n - 1 ? i < n - 2 ? 2.55 : 2.3 : b, t = Math.acos(b / R); return [[a, 0], ...a > b ? [[a, 14.3], [b, 15.2]] : [], ...steps(-t, t, 10).map(t => [R * cos(t), 20 + R * sin(t)]), [b, stop]].map(([x, y]) => [xs[i] + sg * x, y]); };
    b.add(mat, profile([[0, 0], [back(0) - .87, 0], [back(F) - .87, F], [0, F]], 2 * E - 1, { bevel: 0, corner: 0 }), across(-E, E));
    b.add(mat, slab(rect(2 * E - 1, F / cos(PI / 6), 0, 0, F / sqrt(3)), .75, { bevel: 0, corner: 0, holes: xs.map(x => circle(1.95, x, 2.2, 28)), inner: [0, .15] }), wide(z0).multiply(place(0, back(F) - .65, F - .375, { rx: -PI / 3 })));
    for (const sg of [-1, 1]) {                                                                  // sides, their outer edges rounded
      const w = wall(sg > 0 ? n - 1 : 0, sg), x = sg * (E - .95); b.add(mat, slab([...w, [x, stop], [x, 0]], T - F + .1, { bevel: 0, corner: 0 }), wide(z0 + F - .1));
      b.add(mat, profile([[0, 0, .2], [back(0), 0, .2], [26.2, T, 1.4], [0, T, .3]], 1, { bevel: sg > 0 ? [0, .9] : [.9, 0] }), across(sg * (E - 1), sg * E));
    }
    const wedge = (x0, x1) => b.add(mat, profile([[stop, F - .1], [back(F - .1), F - .1], [26.2, T, 1.4], [stop, T, .16]], x1 - x0, { bevel: .1, corner: .1 }), across(x0, x1)); wedge(1 - E, wall(0, -1).at(-1)[0]); wedge(wall(n - 1, 1).at(-1)[0], E - 1);
    for (let i = 0; i < n - 1; i++) {
      const r = wall(i + 1, -1), l = wall(i, 1), x = (r[0][0] + l[0][0]) / 2, a = min(2.95, (r[0][0] - l[0][0]) / 2 - .3), bolt = i === 0 || i === n - 2; wedge(l.at(-1)[0], r.at(-1)[0]);
      b.add(mat, slab([...r, ...l.reverse()], T - F + .1, { bevel: [0, .14], corner: .1, holes: bolt ? [circle(a, x, hole, 36)] : [], inner: [0, .12] }), wide(z0 + F - .1)); if (bolt) b.screw(black, at(x, hole, z0 + F + 1.4, { rz: x }), a - .1, 'phillips', 'button', 1.3);
    }
    for (const x of xs) { b.add(cavity(), slab(circle(R - .05, x, 20, 32), .03, { bevel: 0 }), wide(z0 + F)); b.screw(black, at(x, back(2.1) - .26, z0 + 1.95, { rx: -PI / 3 }).multiply(place(0, 0, 0, { rz: x })), 1.82, 'hex', 'set', .45); }
    return ({ d, nut: [x] }) => [[23, 0], [12, 0]].map(([y]) => [x, Y0 + k * x + y, z0 + F + d / 2]);
  }
  // Traditional 4HH600SP to 800SP: 12.7 mm high, 25.4 mm long, open grooves 5.9 mm above the base, clamping screws 17.5 mm and mounting screws 8.7 mm from the front
  const w = ribs(t => max(.55, t.d / 2 + .2)), a = w[0][1], c = w[n][0], R = 3.6, sweep = steps(0, UP, 8);
  for (const [x0, x1] of w.slice(1, -1)) b.add(mat, profile([[0, 5.7, 0], [to, 5.7, 0], [to, 12.7, R], [0, 12.7, .4]], x1 - x0, { bevel: .25 }), across(x0, x1));
  for (const x of [a, c]) {                                                                      // ends, with the corners at the back rounded
    const sg = Math.sign(x), r = half - abs(x) - .6, o = [[sg * half, 0, .3], [x, 0, .3], ...sweep.slice(0, 6).map(t => [x, to - R + R * sin(t)]), [x, to, .3], ...sweep.map(t => [x + sg * (.6 + r * sin(t)), to - r + r * cos(t)])];
    b.add(mat, warp(slab(o, 12.7, { bevel: [.3, .5] }), (x, y, z) => [x, y, z - (R - sqrt(R * R - max(0, y - to + R) ** 2)) * z / 12.7]), wide(z0));
  }
  b.add(mat, slab([[a - 1, 0], [c + 1, 0], [c + 1, to], [a - 1, to]], 5.9, { bevel: [.3, 0] }), wide(z0));
  for (const x of xs) b.screw(black, at(x, 17.5, z0 + 13.4), 2.55, 'hex', 'set', .7);
  for (const i of new Set([0, 2, n - 4, n - 2])) { b.add(cavity(), slab(circle(min(2.6, gap / 2 - .7), mid(i), 8.7, 32), .04, { bevel: 0 }), wide(z0 + 12.7)); b.screw(black, at(mid(i), 8.7, z0 + 12.76), min(2.2, gap / 2 - 1), 'phillips', 'csk', .02); }
  return ({ d, nut: [x, , z] }) => { const low = z0 + 5.9 + d / 2; return [[x, Y0 + k * x + to + .6, min(z - .4, low)], [x, Y0 + k * x, min(z - .2, low + .1)]]; };      // the middle strings of a round fretboard come down to the grooves
}


// Draws both ends of the strings. Returns the path of each from the bridge to the headpiece
export function addHeadless(b, s, L, surf) {
  const C = context(s, L, surf), after = BUILD[s.bridge](b, C), before = headpiece(b, C); if (L.bridge.arm) tremBack(b, C);
  return L.strings.map(t => [...after(C.P[t.i]).reverse(), t.nut, ...before(t).reverse()]);
}
// Holes of a tremolo: the spring cavity, or just the recess of its cover, and the openings under it. The owner's headless bass has a ledge in the tail for the knobs, a little narrower than the bridge
export function headlessRoutes(s, L) {
  if (s.shape === 'y5') { const r = L.bridge.half[1] - 1.85, y = 4 - L.g.dy - L.bridge.back; return [{ side: 'top', name: 'tail', painted: true, outline: [[-r, y - 60], [r, y - 60], [r, y], [-r, y]], depth: 22 }]; }
  if (!L.bridge.arm) return [];
  const { X, plate } = well(L), top = (o, depth) => ({ side: 'top', name: 'tremolo', open: true, outline: rounded(o, .3).map(q => [q.x, q.y - L.g.dy + L.g.slope * q.x]), depth });
  return [{ side: 'back', name: 'tremolo', outline: rounded(plate(0, 4), .3).map(q => [q.x, q.y]), depth: s.tremCover === 'none' ? 26 : 2.2 }, top(rect(2 * X + 9, 15.5, 2, 0, -13.9), 15), top([[-X - 11.2, -6], [-X - 11.2, -80], [X + 11.2, -80], [X + 11.2, -6]], 7.6)];
}
