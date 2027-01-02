// Strings, tuners, string trees, locking nut, neck plate and bolts, strap buttons, springs and cover of the tremolo. The bridges are in bridges.js, headless ones in less.js.
import * as THREE from 'three';
import { bake } from './bake.js';
import { opt } from './data.js';
import { bodySurface } from './surface.js';
import { woodMaterial } from './woods.js';
import { bodyMaterials } from './finish.js';
import { metal, plastic, cavity, engraved } from './materials.js';
import { logo } from './logos.js';
import { curve } from './head.js';
import { slab, rect, circle, slot, box, lathe, knurled, tube, bend, spring, warp, place, batch, rounded, remap, loft, headMatrix } from './parts.js';
import { addBridge, bridgeRoutes, bridgeDeps } from './bridges.js';
import { addHeadless, headlessRoutes } from './less.js';
export const deps = [...new Set([...bridgeDeps, 'scaleType', 'multi', 'tip', 'hpiece', 'scale', 'radius', 'frets', 'fretless', 'nut', 'head', 'reverse', 'joint', 'guard', 'truss', 'hw', 'bridge', 'tuners', 'tremCover', 'tipCol', 'relic'])];      // the matched cover needs no finish keys: bodyMaterials changes in place
const { PI, sin, cos, atan2, asin, sqrt, abs, min, max, hypot, ceil, sign } = Math, UP = PI / 2, TAIL = { rx: UP }, NOSE = { rx: -UP }, OUT = { ry: UP }, BACK = { rx: PI };   // turn a part's +Z axis to -Y, +Y, +X or -Z
const lerp = (a, b, t) => a + (b - a) * t, steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n)), ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const rod = (r, len) => lathe([[0, 0], [r, 0], [r, len], [0, len]], 24), oval = (a, b, n = 40, e = 2.35) => steps(0, 2 * PI, n).slice(1).map(t => [a * sign(cos(t)) * abs(cos(t)) ** (2 / e), b * sign(sin(t)) * abs(sin(t)) ** (2 / e)]);
const finish = hw => /chrome|nickel|gold/.test(hw) ? 'polished' : 'satin';

// ---- strings ----
let windings;                                                                                 // one texture tile = 8 wraps, v counts wraps
const wound = () => windings ||= (() => {
  const b = bake({ region: [0, 0, 1, 8], ppm: 128, wrap: THREE.RepeatWrapping, frag: 'void bake(vec2 p){ float t = fract(p.y) * 2. - 1., c = sqrt(max(0., 1. - t * t)); outColor = vec3(.62, .59, .54) * mix(.25, 1., smoothstep(0., .6, c)); outNormal = normalize(vec3(0., t * .95, max(c, .32))) * .5 + .5; outOrm = vec3(1., .36, 1.); }' });
  for (const t of [b.color, b.normal, b.orm]) t.repeat.set(1, 1 / 8);
  return new THREE.MeshPhysicalMaterial({ name: 'wound string', map: b.color, normalMap: b.normal, roughnessMap: b.orm, roughness: 1, metalness: 1 });
})();
let bare; const plain = () => bare ||= (m => { delete m.defines.WORN; return m; })(metal('steel', 'polished').clone());      // its own copy: strings take no ambient occlusion, and are new on a relic too
function addString(b, t, path) {
  const g = tube(bend(path, 1.6, 5), t.d / 2, 10);
  if (t.wound) { const uv = g.attributes.uv, wrap = max(.18, t.d * .36); for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) / wrap); }
  b.add(t.wound ? wound() : plain(), g);
}

// ---- shapes of cast and pressed parts ----
const skin = (pos, nor, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.filter((_, i) => i % 3 < 2), 2)); g.setIndex(idx); return g; };
// Solid with curved faces: outline [[x, y, corner radius]...] seen from +z, half its thickness t(x, y), its edges rounded by r. Every point of the outline must be in sight of c
function pillow(outline, t, r, c, k = 7) {
  const P = rounded(outline, max(.3, r * 1.05)), m = P.length + 1, e = .05, pos = [], nor = [], idx = []; P.push(P[0]);
  const up = (x, y) => [(t(x - e, y) - t(x + e, y)) / (2 * e), (t(x, y - e) - t(x, y + e)) / (2 * e), 1], put = (x, y, z, n) => { const l = hypot(...n); pos.push(x, y, z); nor.push(...n.map(v => v / l)); };
  const rows = s => [...steps(0, UP, 4).map(a => q => { const x = q.x - q.nx * r, y = q.y - q.ny * r, n = up(x, y), l = hypot(...n); put(x + q.nx * r * cos(a), y + q.ny * r * cos(a), s * (t(x, y) - r + r * sin(a)), [q.nx * cos(a) + n[0] / l * sin(a), q.ny * cos(a) + n[1] / l * sin(a), s * n[2] / l * sin(a)]); }),
    ...steps(1, 0, k).slice(1).map(f => q => { const x = c[0] + (q.x - q.nx * r - c[0]) * f, y = c[1] + (q.y - q.ny * r - c[1]) * f, n = up(x, y); put(x, y, s * t(x, y), [n[0], n[1], s * n[2]]); })];
  const all = [...rows(-1).reverse(), ...rows(1)]; for (const f of all) P.forEach(f);
  for (let j = 0; j < all.length - 1; j++) for (let i = 0; i < m - 1; i++) { const a = j * m + i, d = a + m; idx.push(a, a + 1, d + 1, a, d + 1, d); }
  return skin(pos, nor, idx);
}
const both = p => [...p.map(([x, y, r]) => [x, -y, r]), ...[...p].reverse()], arc = (R, a, n) => steps(a, 0, n).slice(1, -1).map(q => [R * cos(q), R * sin(q)]);      // outline from its upper half; points of an arc round the origin down to the axis
const dent = (p, q, d) => steps(0, 1, 8).slice(0, -1).map(t => { const m = 4 * t * (1 - t) * d / hypot(q[0] - p[0], q[1] - p[1]); return [lerp(p[0], q[0], t) - (q[1] - p[1]) * m, lerp(p[1], q[1], t) + (q[0] - p[0]) * m]; });      // hollow curve from p towards q, d deep
// Hexagon head with the round chamfer a lathe leaves on its corners. R: over the corners
function hexHead(R, h) {
  const pos = [], nor = [], idx = [], rc = R * .89, k = .58, N = 10; let o = 0; const put = (x, y, z, ...n) => { const l = hypot(...n); pos.push(x, y, z); nor.push(...n.map(v => v / l)); };
  for (let f = 0; f < 6; f++) {
    const m = f * PI / 3; for (let i = 0; i <= N; i++) { const d = (i / N - .5) * PI / 3, a = m + d, q = R * cos(PI / 6) / cos(d), x = cos(a), y = sin(a), z = h - max(0, q - rc) * k; put(q * x, q * y, 0, cos(m), sin(m), 0); put(q * x, q * y, z, cos(m), sin(m), 0); put(q * x, q * y, z, k * x, k * y, 1); put(min(q, rc) * x, min(q, rc) * y, h, k * x, k * y, 1); put(min(q, rc) * x, min(q, rc) * y, h, 0, 0, 1); put(0, 0, h, 0, 0, 1); }
    for (let i = 0; i < N; i++) for (const s of [0, 2, 4]) { const a = o + i * 6 + s, b = a + 6; idx.push(a, b, b + 1, a, b + 1, a + 1); } o += 6 * (N + 1);
  }
  return skin(pos, nor, idx);
}
// Cross-section of a casting for loft(): n = 2 is an ellipse, larger ones are ever squarer. a2: half width on the other side
const squarish = (a, b, n, a2 = a) => steps(0, 2 * PI, 48).map(q => { const c = cos(q), s = sin(q), x = sign(c) * abs(c) ** (2 / n), z = sign(s) * abs(s) ** (2 / n), A = c > 0 ? a2 : a, u = sign(c) * abs(x) ** (n - 1) / A, w = sign(s) * abs(z) ** (n - 1) / b, l = hypot(u, w); return [A * x, b * z, u / l, w / l]; }), ALONG = { rz: -UP };      // loft's +Y to +u

// ---- tuners, after product photos and the makers' sizes ----
// Frame: u from the post to the button, v along the row to the tip of the head, w out of the face. A tuner for the other side is its mirror image, like the real ones.
// Each draws one tuner: at(u, v, w) places a part, mark(name, width, u, v, w) the maker's name, readable from behind. B: back of the head, h: top of the post, lo, hi: its groove, hole and turn: height and direction of its string hole, prev, next: distances to the neighbours, 0 at the ends of the row
function hexBushing(b, C, at, r, t, R, k) { b.add(C.body, lathe([[4.8, 0], [r, 0], [r, t], [4.8, t]], 56, .22), at(0, 0, 0)); b.add(C.body, hexHead(R, k), at(0, 0, t - .02)); b.add(C.body, lathe([[3.1, 0], [4.3, 0], [4.3, .2], [3.1, .2]], 40, .1), at(0, 0, t + k - .03)); }
function post(b, C, at, { h, lo, hi, hole, turn }, r, tip) {
  b.add(C.body, lathe([[3, 0], [3, lo - .15], [r, lo + .15, .4], [r, hi - .1, .5], [3, hi + .5, .2], ...tip.map(([q, z]) => [q, h + z])], 40, .12), at(0, 0, 0)); b.add(cavity(), rod(.92, 2 * r + .1), at(0, 0, hole, { rz: turn }).multiply(place(-r - .05, 0, 0, OUT)));
}
const ringOf = (b, C, at, v, w, u, r, l) => b.add(C.black, lathe([[0, 0], [r - .25, 0], [r, l / 2, l / 3], [r - .25, l], [0, l]], 32, .1), at(u, v, w, OUT));
function sg381(b, C, at, { B, mark, ...P }) {      // sealed die-cast housing: gear barrel, worm housing running into the sleeve, lug with a screw, locking wheel with the maker's plate
  const v = 5.4, w = B - 4.75; hexBushing(b, C, at, 7.25, .6, 6.35, 2.3); post(b, C, at, P, 2.4, [[3, -.35], [2.65, 0], [0, 0]]);
  const half = u => {      // block round the worm, then a cone; where they meet the barrel a cast radius of 3 fills the corner
    const k = ss(3, 8.6, u), e = u < -8.3 ? .7 * (1 - sqrt(max(0, 1 - ((-8.3 - u) / .7) ** 2))) : 0, s = lerp(3.7, 3, max(0, (u - 8.6) / 4.8)), a = lerp(4.1, s, k) - e, x = min(1, max(0, (u - 7.84) / 3.2)); return squarish(a, lerp(4.7, s, k) - e, lerp(7, 2, k), a + 2.74 * ss(3, 7.8, u) * (1 - sqrt(1 - (1 - x) ** 2)));
  };
  b.add(C.body, loft([-9, -8.96, -8.8, -8.55, -8.3, -4, 0, ...steps(3, 7.8, 8), 7.85, 7.9, 8, 8.15, 8.35, 8.6, 8.9, 9.3, 9.8, 10.4, 11.1, 13.4], half), at(0, v, w, ALONG)); b.add(C.plug, rod(2.6, .06), at(-8.98, v, w, { ry: -UP }));
  b.add(C.body, lathe([[0, 0], [7.9, 0, .3], [7.9, 8.2, .3], [7.5, 9.3, .9], [0, 9.3]], 64, .3), at(0, 0, B, BACK));
  b.add(C.body, slab(slot(4.8, -2.2, -4.2, -5.1, -9.6), 1.6, { bevel: [.4, 0] }), at(0, 0, B - 1.6)); b.add(C.body, lathe([[1.5, 0], [2.4, 0], [2.4, .9], [1.5, .9]], 32, .3), at(-5.1, -9.6, B - 1.5, BACK)); b.screw(C.body, at(-5.1, -9.6, B - 2.95, BACK), 1.85, 'phillips', 'button', .7);
  b.add(C.black, rod(6.7, .9), at(0, 0, B - 9.2, BACK)); b.add(C.body, knurled(7.2, 2.7, { type: 'straight', pitch: .8, depth: .2, ends: .3 }), at(0, 0, B - 10, BACK)); b.add(C.body, lathe([[6.8, 0], [7.1, .3], [7.1, .5], [6.15, 1.35, .2], [6, 1.35], [6, .9]], 64, .08), at(0, 0, B - 12.6, BACK));
  b.add(C.badge, rod(6.02, .3), at(0, 0, B - 13.4, BACK)); mark('gotoh', 8.4, 0, 0, B - 13.7, 'black');
  ringOf(b, C, at, v, w, 13.4, 3.05, 1); b.add(C.body, lathe([[0, 0], [3, 0], [3.15, .9, .5], [3, 1.9], [0, 1.9]], 32), at(14.4, v, w, OUT));
  const R = 12.9; b.add(C.body, pillow(both([[0, 3, .3], [1.1, 3.2, 1], [4.4, 8.4, 1.3], [9.6, 8.6, 1], ...arc(R, .7288, 7), [R, 0]]), (x, y) => 3.55 - 2.1 * (y / 8.6) ** 2, .55, [7, 0]), at(16, v, w)); b.screw(C.body, at(16 + R + .03, v, w, OUT), 2.45, 'phillips', 'csk', .02);
}
function sd91(b, C, at, { B, h, lo, hi, turn, prev, next }) {      // pressed cover on a plate, thin shaft, lens-shaped button, slotted post in a push-in bushing; the real cover carries no name
  const v = 5.8, w = B - 6.3, g = .95;
  b.add(C.body, lathe([[3.1, 0], [5.6, 0], [5.6, .7, .3], [4.7, 1.45, .5], [3.1, 1.45]], 56, .15), at(0, 0, 0)); b.add(C.body, lathe([[3, 0], [3, lo + .1], [2.35, lo + .5, .3], [2.35, hi], [0, hi]], 40, .1), at(0, 0, 0)); b.add(cavity(), rod(1.15, .03), at(0, 0, hi));
  const prong = y => { const r = lerp(2.95, 2.35, ss(.7, 2.1, y)) - .4 * max(0, 1 - y / .4) ** 2, a = asin(g / r); return [...steps(a, PI - a, 16).map(q => [r * cos(q), r * sin(q), cos(q), sin(q)]), [-r * cos(a), g, 0, -1], [r * cos(a), g, 0, -1]]; };      // the slot leaves two of them, flared at the top; y: down from it
  for (const q of [0, PI]) b.add(C.body, loft([0, .07, .16, .28, .4, .7, .95, 1.2, 1.45, 1.7, 2.1, h - hi + .05], prong), at(0, 0, h, { rx: -UP, rz: turn + q }));
  // ends of the plate: they meet halfway to the neighbour and share a screw there; at the ends of the row a star-shaped ear has its own
  const end = d => d ? [[7, d / 2 - 1.4], [5.8, d / 2 - .12], [-8.1, d / 2 - .12], [-9.3, d / 2 - 1.5]] : [...dent([7, 10.2], [2.6, 16.2], 1.2), ...dent([2.6, 16.2], [-5.7, 15.9], 1.6), ...dent([-5.7, 15.9], [-9.3, 10.7], 1), [-9.3, 10.7]];
  b.add(C.body, slab([...end(next), [-6.9, 8], [-6.9, -8], ...end(prev).map(([x, y]) => [x, -y]).reverse()], 1.6, { bevel: [.4, 0], corner: .35 }), at(0, 0, B - 1.6)); for (const y of [-(prev / 2 || 11.5), ...next ? [] : [11.5]]) b.screw(C.body, at(-1.9, y, B - 2.4, BACK), 1.9, 'phillips', 'button', .8);
  b.add(C.body, slab(rect(12.4, 18, 1.7, -.1, 0), 8.4, { bevel: [1, 0], corner: 1.7, seg: 5 }), at(0, 0, B - 9.9)); b.add(cavity(), rod(.95, .02), at(-1.1, 5.2, B - 9.9, BACK));      // oil hole
  b.add(cavity(), box(.06, 11.6, .5, .02), at(6.1, -2.6, B - 1.9)); b.add(cavity(), box(.06, .35, 6.8, .02), at(6.1, 3, B - 5.1));      // seams of the flap folded over the side
  b.add(cavity(), rod(2.15, .03), at(6.1, v, w, OUT)); b.add(C.body, rod(1.8, 10.4), at(6, v, w, OUT)); b.add(cavity(), rod(2.15, .03), at(-6.3, v, w, { ry: -UP })); b.add(C.steel, rod(1.75, .3), at(-6.2, v, w, { ry: -UP }));      // the shaft shows on both sides
  b.add(C.body, pillow(oval(6.7, 8.65, 64, 2.1), (x, y) => .35 + 3.5 * (1 - min(1, (x / 6.7) ** 2 + (y / 8.65) ** 2) ** 1.3), .3, [0, 0], 12), at(21.5, v, w));
}
function gripLock(b, C, at, { B, prev, mark, ...P }) {      // open gear: base plate with the block of the worm, helical brass gear, big thumb wheel
  const v = 6.1, w = B - 5.7, y = -min(10.8, (prev || 25) - 13.6); hexBushing(b, C, at, 7.7, 1.2, 6.5, 1.85); post(b, C, at, P, 2.45, [[3, -.9], [2.5, -.25], [1.4, 0], [0, 0]]);
  b.add(C.body, slab([[7.3, 10.9, .6], [-7.3, 10.9, .6], [-7.3, -1.5, 4], [-1.95, y - .4, 1.95], [0, y - 1.95, 1.95], [1.95, y - .4, 1.95], [7.3, -1.5, 4]], 2.3, { bevel: [.35, 0] }), at(0, 0, B - 2.3)); b.screw(C.body, at(0, y, B - 2.9, BACK), 1.5, 'phillips', 'button', .6);
  b.add(C.body, slab([[1.6, 1.9, .3], [10.2, 1.9, .9], [10.2, 11.1, 3.6], [1.6, 11.1, .4]], 14.6, { bevel: .35, corner: .4 }), at(-7.3, 0, B, OUT)); b.add(cavity(), rod(2.7, .03), at(-7.3, v, w, { ry: -UP })); b.add(C.steel, rod(1.8, .06), at(-7.3, v, w, { ry: -UP }));
  b.add(C.gear, warp(knurled(6.95, 5.9, { type: 'straight', pitch: 2.1, depth: 1, ends: .3 }), (x, y, z) => { const a = z * .045; return [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a), z]; }), at(0, 0, B - 2.4, BACK)); b.add(C.body, rod(3.7, 3.4), at(0, 0, B - 8.2, BACK));
  b.add(C.body, knurled(8, 2.7, { type: 'straight', pitch: .85, depth: .22, ends: .35 }), at(0, 0, B - 11.4, BACK)); b.add(C.body, lathe([[7.6, 0], [7.85, .3], [7.85, .9, .3], [7, 1.75, 1], [0, 1.75]], 64, .2), at(0, 0, B - 13.7, BACK)); b.add(cavity(), rod(1.05, .03), at(0, 0, B - 15.45, BACK));
  for (const s of [1, -1]) mark('hipshot', 8.6, 0, s * 3.7, B - 15.45, C.s.hw, s < 0 ? PI : 0);      // twice round the hole, as on the real wheel
  b.add(C.body, lathe([[0, 0], [3.75, 0], [3.25, 6.4], [0, 6.4]], 40, .3), at(7.2, v, w, OUT)); b.add(C.body, lathe([[0, 0], [3.45, 0], [3.45, 1.6], [0, 1.6]], 40, .25), at(13.6, v, w, OUT)); ringOf(b, C, at, v, w, 15.2, 3.35, .8);
  b.add(C.body, pillow(both([[0, 3.8, .4], [1.8, 4.3, 3], [3.7, 5.1, 3], [5.6, 6.25, 3], [7.5, 7.65, 3], [9.2, 8.9, 3], [10.4, 9.7, .5], [15.8, 9.7, .6], [16.35, 6], [16.6, 3], [16.7, 0]]), () => 3.2, .7, [11, 0]), at(16, v, w)); b.screw(C.body, at(32.72, v, w, OUT), 2.4, 'phillips', 'csk', .02);
}
// Hipshot Ultralite for basses: cast housing with an open gear, the post slotted for the string. Two shapes of key: a flat clover leaf let into the shaft, or a cast Y. lean: each key has stopped at another angle, as after tuning
const CLOVER = [[0, 2.8], [2.2, 3.4], [5.4, 4.4], [8.2, 6], [10.4, 8.5], [12, 11.7], [14.2, 15.5], [18, 18.6], [22.1, 19.9], [26.5, 18.9], [30, 16.1], [31.9, 12.6], [32.5, 9.1], [35, 8.2], [37.2, 5.7], [38.5, 2.8], [38.8, 0]], WYE = [[0, 3.2, .3], [3.2, 3.35, 9], [6.4, 4.5, 9], [9.6, 6.7, 9], [12.8, 10.3, 9], [15.1, 13.8, 9], [17.2, 16.1, 4], [20.2, 16.7, 6], [23.4, 15.5, 5], [25.3, 12.8, 4], [25.6, 8, 4], [25.6, 0]];
function ultralite(clover) { return (b, C, at, { B, h, hi, turn, mark }) => {
  const lean = { rx: .5 * Math.sin(turn * 20) }, v = 11.25, w = B - 4.7, cast = metal(C.s.hw, 'satin'), half = 9.15, arch = steps(-half + .9, half - .9, 14).map(u => [-u, 17 + 2.17 * (1 - (u / half) ** 2)]), g = 1.55, R = 4.74;
  hexBushing(b, C, at, 9.4, 1, 8.3, 2.3); b.add(C.body, lathe([[R, 0], [R, hi], [0, hi]], 56, .1), at(0, 0, 0)); b.add(cavity(), rod(2, .03), at(0, 0, hi));
  const prong = y => { const r = R - .7 * max(0, 1 - y / .7) ** 2, k = g + .5 * ss(h - hi - 2.6, h - hi - .6, y) * (1 - ss(h - hi - .8, h - hi, y)), a = asin(k / r); return [...steps(a, PI - a, 20).map(q => [r * cos(q), r * sin(q), cos(q), sin(q)]), [-r * cos(a), k, 0, -1], [r * cos(a), k, 0, -1]]; };      // y: down from the top
  for (const q of [0, PI]) b.add(C.body, loft([0, .1, .25, .45, .7, 1.5, 3, h - hi - 2.6, h - hi - 1.6, h - hi - .8, h - hi + .05], prong), at(0, 0, h, { rx: -UP, rz: turn + q }));
  b.add(cast, slab([[half, -1.2, 5], [half, 17, .8], ...arch, [-half, 17, .8], [-half, -1.2, 5], [0, -17.9, 3.1]], 2.6, { bevel: [.6, 0], corner: .65 }), at(0, 0, B - 2.6)); b.screw(C.body, at(0, -12.07, B - 3.5, BACK), 2.1, 'phillips', 'button', .8);
  b.add(cast, slab([[half, 4.2, .9], [half, 17, 1.6], ...arch, [-half, 17, 1.6], [-half, 4.2, .9], ...steps(-6.6, 6.6, 8).map(u => [u, 4.4 + 2 * (1 - (u / 6.6) ** 2)])], 9.37, { bevel: [1.5, 0], corner: 1.55, seg: 5 }), at(0, 0, B - 9.37)); mark('hipshot', 11.6, .4, 12.2, B - 9.37);
  b.add(C.body, warp(knurled(7.3, 4.7, { type: 'straight', pitch: 2.3, depth: 1.5, ends: .35 }), (x, y, z) => { const a = z * .055; return [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a), z]; }), at(0, 0, B - 2.7, BACK)); b.add(cast, lathe([[0, 0], [5.7, 0], [5.4, .35], [0, .35]], 48), at(0, 0, B - 7.35, BACK)); b.screw(C.body, at(0, 0, B - 9.5, BACK), 3.9, 'phillips', 'button', 1.7);
  b.add(cavity(), rod(4.3, .04), at(-half, v, w, { ry: -UP })); b.add(plastic('#8f9294', { gloss: .4 }), lathe([[0, 0], [3.6, 0], [3.6, .5], [0, .5]], 36), at(-half, v, w, { ry: -UP })); b.screw(C.body, at(-half - 1.9, v, w, { ry: -UP }), 2.7, 'hex', 'button', 1.2);
  b.add(cast, lathe([[0, 0], [5, 0], [4.1, .7, 1], [3.6, 1.8, 2], [3.4, 3], [0, 3]], 40, .15), at(half, v, w, OUT));
  if (clover) { b.add(C.body, lathe([[0, 0], [3.15, 0], [3.15, 12.7], [2.7, 14.6, 1.6], [1.6, 15.6, 1], [0, 15.8]], 36, .2), at(half, v, w, OUT)); b.add(C.body, slab(both(curve(CLOVER)), 1.5, { bevel: .4, corner: .5 }).translate(0, 0, -.75), at(half + 9.8, v, w, lean)); }
  else { b.add(C.body, rod(3.15, 13), at(half, v, w, OUT)); b.add(cast, pillow(both(WYE), (x, y) => 1.55 + 1.6 * (1 - ss(0, 10, x)) + 1.1 * ss(13, 24, x), .9, [16.5, 0]), at(half + 12.2, v, w, lean)); }
}; }
// r: radius of the post where the string winds, room: lower and upper end of that groove for a post of height h, h: tops of the posts over the face, from the nearest to the farthest
const TUNERS = {
  // the lists are for six strings: with more, the heights in between repeat
  'gotoh-sg381-locking': { draw: sg381, r: 2.4, room: h => [h - 4.55, h - 1.95], h: [8.9, 8.9, 8.9, 7.8, 7.8, 7.8], turns: 2.1 },
  'gotoh-sd91-vintage': { draw: sd91, r: 2.35, room: h => [1.7, h - 3], h: [8.6, 8.6, 8.6, 7.4, 7.4, 7.4], turns: 2.7, split: 1 },
  ...Object.fromEntries(['clover', 'y'].map((k, i) => [`hipshot-ultralite-${k}-keys`, { draw: ultralite(!i), r: 4.74, room: h => [3.9, h - 7.4], h: Array(6).fill(17.4), turns: 2.2, split: 1 }])),
  'hipshot-grip-lock-locking': { draw: gripLock, r: 2.45, room: h => [h - 5.4, h - 2.6], h: [10.8, 10.8, 9.8, 9.8, 8.9, 8.9], turns: 2.1 },
};
const LOCK = { len: 16, fall: .17 }, BAR = { Y: 25.7, low: 7 }, TREE = { Y: H => H.key === 'y1' ? 52 : 76.3, z: 5.2 };      // locking nut: length, slope of its string grooves; retainer bar and string tree: mm behind the nut, height of the strings under them
// Draws everything on the headstock; returns the path of string t from the nut to the end in its post
function headstock(b, C) {
  const { s, L } = C, H = L.head, M = headMatrix(L), inv = M.clone().invert(), turn = (m, p) => new THREE.Vector3(...p).applyMatrix4(m).toArray(), T = TUNERS[s.tuners] || TUNERS['gotoh-sg381-locking'], lock = L.bridge.lock, Yn = L.nut.Y;
  const order = H.posts.map((q, i) => i).sort((a, c) => H.posts[a].Y - H.posts[c].Y), gap = k => { const a = H.posts[order[k]], c = H.posts[order[k + 1]]; return a && c ? hypot(a.x - c.x, a.Y - c.Y) : 0; };
  const ways = L.strings.map(t => {
    const q = H.posts[t.i], [x, Y, z] = t.nut, over = lock ? [x, Y + LOCK.len, z - LOCK.len * LOCK.fall] : [x, Y + 4.4, z - .22], from = turn(inv, over), k = -q.side, R = T.r + t.d / 2, dx = q.x - from[0], dy = q.Y - from[1], n = order.indexOf(t.i), h = T.h[Math.round(n * 5 / (L.n - 1))], [lo, hi] = T.room(h), rise = t.d * 1.04;
    const top = T.split ? hi + t.d / 2 : min(hi - t.d / 2, max(lo + .95, lo + t.d / 2 + T.turns * rise)), all = min(T.turns, (top - lo - t.d / 2) / rise) * 2 * PI;      // height at which it enters the post, and as many turns below as the groove holds
    const a0 = atan2(dy, dx) - k * (asin(R / hypot(dx, dy)) + UP), at = (a, up, r = R) => [q.x + r * cos(a0 + k * a), q.Y + r * sin(a0 + k * a), H.faceZ + up], lift = a => top - (all - a) / (2 * PI) * rise;      // the string passes the post on the side away from its button and winds upwards
    const wraps = steps(0, all, ceil(all * 3)).map(a => at(a, lift(a))), xAt = y => lerp(from[0], wraps[0][0], (y - from[1]) / (wraps[0][1] - from[1]));
    return { t, q, over, wraps, xAt, k: n, P: { h, lo, hi, hole: top, prev: gap(n - 1), next: gap(n) }, end: T.split ? [at(all, top, .4), at(all, top - 3, 0)] : [at(all, top, 0), at(all + PI, top, R + 1.4)], turn: a0 + k * all };
  });
  for (const { q, P, turn: a } of ways) {
    const flat = M.clone().multiply(place(q.x, q.Y, H.faceZ, { rz: q.axis })), m = flat.clone().multiply(place(0, 0, 0, { s: [q.side, 1, 1] }));
    const mark = (name, width, u, v, w, hw = s.hw, rz = 0) => b.add(engraved(hw), logo(name, width), flat.clone().multiply(place(q.side * u, v, w - .03, { ry: PI })).multiply(place(0, 0, 0, { rz })));      // not mirrored with the tuner
    T.draw(b, /gotoh/.test(s.tuners) ? { ...C, body: C.bright } : C, (x, y, z, o) => m.clone().multiply(place(x, y, z, o)), { B: -H.thickness, ...P, mark, turn: atan2(sin(a - q.axis), q.side * cos(a - q.axis)) });
  }
  const held = H.key === 'y4' ? roundTree(b, C, M, ways.filter(w => w.k > L.n - 3)) : lock && H.tilt ? barOver(b, C, M, ways) : H.tilt || !T.split ? {} : treeOver(b, C, M, ways.filter(w => w.k > L.n - 3));
  return t => { const w = ways[t.i]; return [t.nut, w.over, ...(held[t.i] ? [held[t.i]] : []).concat(w.wraps, w.end).map(p => turn(M, p))]; };
}
// String retainer bar behind a locking nut on an angled head
function barOver(b, C, M, ways) {
  const Y = C.L.nut.Y + BAR.Y, z = C.L.head.faceZ + BAR.low, at = (x, y, h, o) => M.clone().multiply(place(x, Y + y, z + h, o));
  const e = (C.L.n - 6) * 3.6; b.add(C.body, slab(rect(47 + 2 * e, 5.2, .5), 4.6, { bevel: [.5, 1], corner: .5, seg: 5 }), at(0, 0, 0)); for (const x of [-14.4 - e, 14.4 + e]) { b.add(C.steel, rod(1.5, BAR.low + 1), at(x, 0, -BAR.low - .5)); b.add(cavity(), rod(2.1, .03), at(x, 0, 4.58)); b.screw(C.body, at(x, 0, 4.68), 1.85, 'phillips', 'csk'); }
  return Object.fromEntries(ways.map(({ t, xAt }) => [t.i, [xAt(Y - 2.4), Y - 2.4, z - t.d / 2 - .02]]));      // the strings bend at its front edge
}
// String tree over the two strings with the farthest posts, only for vintage tuners: locking ones have staggered posts, which make it unnecessary: a strip screwed down on a spacer, its ends bent into an arch over each string
function treeOver(b, C, M, pair) {
  const Y = C.L.nut.Y + TREE.Y(C.L.head), [x0, x1] = pair.map(w => w.xAt(Y)), x = (x0 + x1) / 2, o = abs(x1 - x0) / 2, z = C.L.head.faceZ, foot = 2.9, T = .4, D = 5.4, top = TREE.z + T, R = max(.95, ...pair.map(w => w.t.d / 2 + T + .15)), put = (y, h, m) => M.clone().multiply(place(x, Y + y, z + h, m));
  const half = [[o - R, foot + T, .6], [o - R, top, .98 * R], [o + R, top, .98 * R], [o + R, top - R - .45]], P = rounded([...half.map(([u, h, r]) => [-u, h, r]).reverse(), ...half], .2, false), off = k => P.map(q => [q.x + k * q.nx, q.y + k * q.ny]);
  b.add(C.body, slab([...off(T), ...off(-T).reverse()], D, { bevel: .2, corner: .15 }), put(D / 2, 0, TAIL));
  b.add(C.body, lathe([[0, 0], [2.6, 0], [2.1, .5], [2.1, foot], [0, foot]], 28), put(0, 0)); b.screw(C.body, put(0, foot + 2 * T + 1), 2.1, 'phillips', 'button', .95);
  return Object.fromEntries(pair.map(({ t, xAt }) => [t.i, [xAt(Y - 2.5), Y - 2.5, z + TREE.z - t.d / 2 - .02]]));      // bent at the edge towards the nut
}
// Round string retainer of the owner's basses: the two highest strings run under its rim, on both sides of the screw
function roundTree(b, C, M, pair) {
  const Y = C.L.nut.Y + 72.7, x = (pair[0].xAt(Y) + pair[1].xAt(Y)) / 2, z = C.L.head.faceZ, low = 5.2, put = h => M.clone().multiply(place(x, Y, z + h));
  b.add(C.body, lathe([[0, 0], [3.3, 0], [3.3, low], [9, low, .4], [9, low + .9, .4], [7.3, low + 1.7, 1], [5.5, low + 3, 1], [4.7, low + 3.1, .4], [4.2, low + 2.4, .3], [3.6, low + 1.4], [0, low + 1.4]], 64, .15), put(0)); b.screw(C.body, put(low + 2.5), 2.5, 'phillips', 'button', 1);
  return Object.fromEntries(pair.map(({ t, xAt }) => [t.i, [xAt(Y - 5), Y - 5, z + low - t.d / 2 - .03]]));
}
// Floyd Rose locking nut, R2: base on its shelf with a channel for each string, clamps for two strings with a counterbored hex screw each, all following the fretboard radius. For seven strings the middle one holds three and has two screws
function lockingNut(b, C) {
  const { L } = C, w = L.nut.half - .05, Y = L.nut.Y, rest = 1.52, top = (x, y) => L.boardZ(x, Y) + rest - LOCK.fall * y, n = 14, xs = steps(-w, w, n), H = 5, on = (x, y, z) => place(x, Y + y, top(x, y) + z, { rx: -Math.atan(LOCK.fall), ry: x / L.radiusAt(Y) });
  b.add(C.body, warp(slab([...xs.map(x => [x, 0]), ...xs.reverse().map(x => [x, LOCK.len])], H, { bevel: [0, .35], corner: .4 }), (x, y, z) => [x, Y + y, z < H / 2 ? L.BOARD_Z - L.BOARD_T + z : top(x, y) + z - H]));
  const sides = [.2 - w, ...L.strings.flatMap(t => [-1, 1].map(k => t.nut[0] + k * (t.d / 2 + .3))), w - .2];      // lands between the channels, before and behind the clamps
  for (let i = 0; i < sides.length; i += 2) for (const [y, l] of [[1.2, 1.8], [14.9, 1.6]]) b.add(C.body, box(sides[i + 1] - sides[i], l, 1.7, .3), on((sides[i] + sides[i + 1]) / 2, y, -.1));
  for (const [i, j] of L.n === 7 ? [[0, 1], [2, 4], [5, 6]] : L.strings.filter(t => t.i % 2).map(t => [t.i - 1, t.i])) {
    const a = L.strings[i], c = L.strings[j], wide = c.nut[0] - a.nut[0], m = on((a.nut[0] + c.nut[0]) / 2, 8, max(a.d, c.d)), at = (z, o, x = 0) => m.clone().multiply(place(x, 0, z, o)), Q = j - i > 1 ? [-wide / 4, wide / 4] : [0];
    b.add(C.body, slab(rect(wide + 4.1, 46.4), 4.9, { bevel: [.2, 1.35], holes: Q.map(q => circle(3.35, q, 0, 44).map(([x, y]) => [x, 4 * y])), inner: .2, seg: 5 }), at(0, { s: [1, .25, 1] }));      // built four times as long: the flanks are rounded, the ends nearly sharp
    for (const q of Q) { b.add(cavity(), rod(3.4, .05), at(2.6, {}, q)); b.screw(C.body, at(5.25, {}, q), 2.85, 'hex', 'cap'); }
  }
}

// ---- body hardware ----
function neckJoint(b, C) {
  const { L, surf } = C, P = L.neckPlate, r = L.recess, down = (x, Y, h, o) => place(x, Y, surf.back(x, Y) - h, { ...BACK, ...o });
  if (P) {
    b.add(C.bright, slab(rect(P.w, P.h, 4.5, P.x, P.Y), 1.5, { bevel: [.4, 0] }), place(0, 0, surf.back(P.x, P.Y) - 1.5));
    for (const [x, Y] of L.bolts) { b.add(cavity(), rod(4.25, .02), down(x, Y, 1.5)); b.screw(C.bright, down(x, Y, 3.15, { rz: x + Y }), 4.05, 'phillips', 'button', 1.6); }      // oval heads in countersunk holes
  } else for (const [x, Y] of L.bolts) {                                                       // drilled straight, so the rims show in a sloping heel
    const bare = r < 7; if (bare) b.add(cavity(), rod(r, .1), down(x, Y, -3.2)); else b.add(C.body, lathe([[r + .1, -3.4], [r + .1, -.5], [r - .4, -.1], [5.9, -.4, .3], [5.4, -1.9], [0, -1.9]], 48), down(x, Y, 0));
    b.screw(metal(C.s.hw, 'satin'), down(x, Y, bare ? -.9 : .1, { rz: x * 7 }), bare ? 4.6 : 5.2, 'phillips', 'button', 2);
  }
}
// Frame on the back of the body at (x, Y), +Z out of the wood
function onBack(surf, x, Y) { const e = .5, z = surf.back(x, Y), fx = (surf.back(x + e, Y) - z) / e, n = new THREE.Vector3(fx, (surf.back(x, Y + e) - z) / e, -1).normalize(), u = new THREE.Vector3(1, 0, fx).normalize(); return new THREE.Matrix4().makeBasis(u, n.clone().cross(u), n).setPosition(x, Y, z); }
function strapButtons(b, C) {
  for (const q of C.L.strapButtons) {
    const x = -sin(q.angle), y = cos(q.angle), m = q.back ? onBack(C.surf, q.x, q.Y) : new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(y, -x, 0), new THREE.Vector3(x, y, 0)).setPosition(q.x - x * .8, q.Y - y * .8, -22);
    b.add(plastic('#17171a', { gloss: .05 }), lathe([[0, 0], [7.2, 0], [7.2, 2], [0, 2]], 36, .5), m);
    b.add(C.bright, lathe([[5.8, 2], [5.8, 3], [3.8, 4.8, 1.5], [3.8, 8.6, 1.5], [7, 10.6, .8], [7, 12, .8], [5.6, 13, 1], [0, 13]], 40), m);
    b.screw(C.bright, m.clone().multiply(place(0, 0, 14.2)), 3.4, 'phillips', 'button', 1.2);
  }
}

// ---- back of a tremolo: cavity, claw and springs, cover ----
const COVER = { t: 1.6, deep: 16 };
// The cavity: wide round the sustain block, narrower for the springs; plain under the cover of a Floyd Rose
const well = L => {
  const c = L.tremCover, e = 37 + (L.n - 6) * 5.25, l = -min(e, c.w / 2 - c.x - 1.5), r = min(e, c.w / 2 + c.x - 1.5), y0 = -27, y1 = c.Y + c.h / 2 - 9, n = 28.5 + (L.n - 6) * 5.25;
  return { y1, outline: L.bridge.lock ? [[l, y0, 5], [r, y0, 5], [r, y1, 5], [l, y1, 5]] : [[l, y0, 4], [r, y0, 4], [r, 6, 4], [n, 6, 3], [n, y1, 6], [-n, y1, 6], [-n, 6, 3], [l, 6, 4]] };
};
function tremBack(b, C) {
  const { s, L, steel } = C, c = L.tremCover, z = C.surf.back(c.x, c.Y), id = s.tremCover, y1 = well(L).y1, flush = L.bridge.lock;
  if (id === 'none' || flush) {                                                                 // seen in the open cavity, and through the slots of the cover
    const zs = -34, top = y1 - 9, end = -8, hooks = [-21, -14.5, 0, 14.5, 21], claw = metal('nickel', 'brushed');
    b.add(claw, slab([[-26, top, .5], [-26, top - 11, 1.5], ...hooks.flatMap(x => [[x - 2.2, top - 11, 1], [x - 1.1, top - 7.4, .8], [x + 1.1, top - 7.4, .8], [x + 2.2, top - 11, 1]]), [26, top - 11, 1.5], [26, top, .5]], 1.6, { bevel: .3 }), place(0, 0, zs + 1.4)); b.add(claw, box(52, 1.6, 8.4, .5), place(0, top, zs - 1.2));
    for (const x of [-14.5, 0, 14.5]) {
      const y = end + 4, y2 = top - 13; b.add(steel, spring(3.6, 1, y2 - y, Math.round((y2 - y) / 1.15), 12), place(x, y, zs, NOSE));
      b.add(steel, tube([[x, end - 2, zs], [x, y + 1, zs]], .5, 8)); b.add(steel, tube(bend([[x, y2 - 1, zs], [x, top - 9.6, zs], [x, top - 7.7, zs + .6], [x, top - 7.7, zs + 4]], 1), .5, 8));
    }
    for (const x of [-18, 18]) { b.add(steel, rod(1.9, 12), place(x, top - 1, zs - 1.6, NOSE)); b.screw(steel, place(x, top - 2.9, zs - 1.6, TAIL), 3.4, 'phillips', 'button'); }
  }
  if (id === 'none') return;
  const e = .3 * !!flush, F = L.FRAME, own = id === 'match-body', hex = opt(s, 'tremCover').c?.[0], in_ = flush ? 4 : 7.8, w = c.w / 2 - in_, h = c.h / 2 - in_;
  const holes = flush ? [-14.5, 14.5].map(x => slot(9, x, 18.5, x, 71.5)) : [rect(62 + 10.5 * (L.n - 6), 10, 2, 0, -17.4)];
  const g = slab(rect(c.w - 2 * e, c.h - 2 * e, c.r, c.x, c.Y), COVER.t, { bevel: [own ? .15 : .4, 0], holes, inner: [.25, 0] });
  b.add(own ? bodyMaterials(s, L).back : hex ? plastic(hex, { gloss: .72 }) : woodMaterial(id, { region: [-50, -60, 110, 170], finish: 'satin', ppm: 8 }), own ? remap(g, (x, y) => [(x - F.x0) / F.w, (y - F.y0) / F.h]) : g, place(0, 0, flush ? z : z - COVER.t));
  for (const [x, Y] of [[-w, h], [w, h], [-w, 33 - c.Y], [w, 17 - c.Y], [-w, -h], [w, -h]]) b.screw(metal(s.hw, 'satin'), place(c.x + x, c.Y + Y, (flush ? z : z - COVER.t) - .5, { ...BACK, rz: x + Y }), 2, 'phillips', 'button', .5);
}

// ---- plate on the back of an EverTune: black, white, black, with bevelled edges. Its slots give access to the screws that set the tension of each string ----
function everBack(b, { L, surf, s }) {      // drawn upside down, so y counts backwards
  const e = 5.2 * (L.n - 6), SLOTS = L.strings.map(t => -4.5 + (t.i - (L.n - 1) / 2) * 10.44), { x, Y, w, h, r } = L.backPlate, z = surf.back(x, Y), slots = d => SLOTS.map(u => slot(7.2 + 2 * d, u, 30.7, u, 44.9));
  for (const [c, z0, t, d] of [['#121214', 0, .75, 0], ['#f0eee8', .75, .55, .5], ['#121214', 1.3, 1, 1.1]]) b.add(plastic(c, { gloss: .6 }), slab(rect(w - 2 * d, h - 2 * d, r - d, x, -Y), t, { bevel: 0, corner: 0, holes: slots(d), inner: 0 }), place(0, 0, z - z0, BACK));
  for (const u of SLOTS) b.screw(metal('blacknickel', 'satin'), place(u, -43.6, z + 9, BACK), 2.2, 'hex', 'cap');
  for (const u of [-39.7 - e, 39.7 + e]) for (const v of [-82, 0, 82]) b.screw(metal(s.hw, 'satin'), place(x + u, Y + v, z - 2.9, { ...BACK, rz: u + v }), 2.1, 'phillips', 'button', .6);
}

export function build(s, L, surf) {
  const b = batch(), dark = /black/.test(s.hw), C = { s, L, surf, body: metal(s.hw, finish(s.hw)), bright: metal(s.hw, 'polished'), steel: metal('steel', 'polished'), black: metal('black', 'satin'), badge: metal(dark ? 'black' : '#3c3227', dark ? 'polished' : 'satin'), plug: metal('steel', 'satin'), gear: dark ? metal('black', 'satin') : metal('brass', 'satin') };
  const from = L.less ? addHeadless(b, s, L, surf) : (([a, z]) => a.map((p, i) => [...p, ...z(L.strings[i])]))([addBridge(b, s, L, surf), headstock(b, C)]);
  if (L.bridge.lock) lockingNut(b, C);
  if (L.tremCover) tremBack(b, C);
  if (L.backPlate) everBack(b, C);
  neckJoint(b, C); strapButtons(b, C);
  const strings = batch(); for (const t of L.strings) addString(strings, t, from[t.i]);
  const g = strings.into(new THREE.Group()); g.children.forEach(m => { m.userData.noAO = true; });
  return b.into(g);
}
// Holes: the bridge's own, ferrules of the neck bolts, spring cavity on the back, room for the spoke wheel of the truss rod (drawn by neck.js)
export function routes(s, L) {
  const holes = L.less ? headlessRoutes(s, L) : bridgeRoutes(s, L), c = L.tremCover;
  if (!L.neckPlate) { const { back } = bodySurface(s, L); holes.push(...L.bolts.map(([x, Y]) => ({ side: 'back', name: 'neck bolt', painted: L.recess < 7, outline: circle(L.recess, x, Y, 40), depth: L.BODY_T + back(x, Y) + 3 }))); }
  // the body of a Strandberg is open beside the neck where its tongue is narrower, so the side of the neck shows
  if (L.flares && s.joint !== 'neck-through') { const h = L.halfAt, y0 = L.end + 8; holes.push({ side: 'top', name: 'neck pocket', painted: true, depth: 16.05, outline: [[1 - h(y0), y0], [h(y0) - 1, y0], [h(189) - 1, 189], [h(189) + 9, 189], [h(230) + 9, 285], [-h(285) - .8, 285], [-h(245) - .8, 244.5], [1 - h(244), 244.5]] }); }
  if (s.truss === 'wheel') { const y1 = L.endAt(0) + 2, y0 = L.wheelY - 1.6; holes.push({ side: 'top', name: 'truss rod', outline: rect(17, y1 - y0, 3, 0, (y0 + y1) / 2), depth: 13 }); }
  if (c) { holes.push({ side: 'back', name: 'tremolo', outline: rounded(well(L).outline, .3).map(q => [q.x, q.y]), depth: COVER.deep }); if (L.bridge.lock && s.tremCover !== 'none') holes.push({ side: 'back', name: 'tremolo', outline: rect(c.w, c.h, c.r, c.x, c.Y), depth: COVER.t }); }
  if (L.backPlate) holes.push({ side: 'back', name: 'tremolo', outline: rect(L.backPlate.w - 17.8, 160, 5, L.backPlate.x, L.backPlate.Y), depth: COVER.deep });
  return holes;
}
