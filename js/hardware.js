// Strings, tuners, string trees, locking nut, neck plate and bolts, strap buttons, springs and cover of the tremolo. The bridges are in bridges.js.
import * as THREE from 'three';
import { bake } from './bake.js';
import { opt } from './data.js';
import { bodySurface } from './surface.js';
import { woodMaterial } from './woods.js';
import { bodyMaterials } from './finish.js';
import { metal, plastic, cavity } from './materials.js';
import { slab, rect, circle, slot, box, lathe, knurled, tube, bend, spring, warp, place, batch, rounded, remap, refine, headMatrix } from './parts.js';
import { addBridge, bridgeRoutes, bridgeDeps } from './bridges.js';
export const deps = [...new Set([...bridgeDeps, 'shape', 'edges', 'scale', 'radius', 'frets', 'nut', 'head', 'reverse', 'joint', 'truss', 'hw', 'bridge', 'tuners', 'tremCover', 'relic'])];      // the matched cover needs no finish keys: bodyMaterials changes in place
const { PI, sin, cos, atan2, asin, sqrt, abs, min, max, hypot, ceil } = Math, UP = PI / 2, TAIL = { rx: UP }, NOSE = { rx: -UP }, OUT = { ry: UP }, BACK = { rx: PI };   // turn a part's +Z axis to -Y, +Y, +X or -Z
const lerp = (a, b, t) => a + (b - a) * t, steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));
const rod = (r, len) => lathe([[0, 0], [r, 0], [r, len], [0, len]], 24), oval = (a, b, n = 40, e = 2.35) => steps(0, 2 * PI, n).slice(1).map(t => [a * Math.sign(cos(t)) * abs(cos(t)) ** (2 / e), b * Math.sign(sin(t)) * abs(sin(t)) ** (2 / e)]);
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

// ---- tuners, after Gotoh's and Hipshot's own photos and sizes ----
// Frame: u from the post to the button, v along the row to the tip of the head, w out of the face. A tuner for the other side is its mirror image, like the real ones.
// Each draws one tuner: at(u, v, w) places a part, B: back of the head, h: top of the post, turn: direction of its string hole, pitch: distance to the next post
function hexBushing(b, C, at, r) {
  b.add(C.body, lathe([[0, 0], [r, 0], [r, .5], [r - 1, 1], [0, 1]], 48), at(0, 0, 0)); b.add(C.body, slab(circle(6.2, 0, 0, 6), 2.2, { bevel: [0, .7], corner: .5 }), at(0, 0, 1)); b.add(C.body, lathe([[0, 0], [4.7, 0], [4.7, .3], [4.1, .6], [0, .6]], 40), at(0, 0, 3.2));
}
function boredPost(b, C, at, h, r) { b.add(C.body, lathe([[3, 0], [3, 3.9], [r, 4.2], [r, h - 1.9], [3, h - 1.4], [3, h - .5], [2.4, h], [0, h]], 32), at(0, 0, 0)); }
const buttonStem = (b, C, at, v, w, u0, u1, r0, r1) => { b.add(C.body, lathe([[0, 0], [r0, 0], [r1, u1 - u0], [0, u1 - u0]], 28, .4), at(u0, v, w, OUT)); b.add(C.black, lathe([[0, 0], [2.5, 0], [2.5, .9], [0, .9]], 28, .3), at(u1, v, w, OUT)); };
function sg381(b, C, at, { B, h }) {      // sealed housing: gear barrel, worm block beside it, lug with a screw, locking wheel at the back
  const v = 5.5, w = B - 4.9; hexBushing(b, C, at, 7.1); boredPost(b, C, at, h, 2.4);
  b.add(C.body, lathe([[0, 0], [7.4, 0], [7.4, 8.6], [6.4, 9.6], [0, 9.6]], 48, .5), at(0, 0, B, BACK)); b.add(C.body, box(16.8, 8.6, 9.6, 1.5, 5), at(-.2, v, w)); buttonStem(b, C, at, v, w, 7.6, 14.2, 4, 2.9);
  b.add(C.body, slab([[-7.1, -9.4, 2], [-5, -11.6, 2], [-2.9, -9.4, 2], [1, -5, .5], [-7.4, -2, .5]], 2.2, { bevel: [.5, 0] }), at(0, 0, B - 2.2)); b.screw(C.steel, at(-5, -9.4, B - 2.9, BACK), 1.5, 'phillips', 'button', .6);
  b.add(C.black, rod(6, .8), at(0, 0, B - 9.4, BACK)); b.add(C.body, knurled(7.1, 3.8, { type: 'straight', pitch: .95, depth: .24, ends: .6 }), at(0, 0, B - 10, BACK)); b.add(C.badge, rod(5.7, .1), at(0, 0, B - 13.78, BACK));
  b.add(C.body, slab(oval(6.6, 8.9), 7, { bevel: 2.7, seg: 6 }), at(21.7, v, w - 3.5));
}
function sd91(b, C, at, { B, h, turn, pitch }) {      // pressed housing on a plate, slotted post in a round bushing
  const v = 5.6, w = B - 4.8, half = min(11.9, pitch / 2 - .35), mid = 2.8, end = half - 2.6;
  b.add(C.body, lathe([[0, 0], [5.6, 0], [5.6, .5], [4.5, 1.5], [0, 1.5]], 48, .3), at(0, 0, 0)); b.add(C.body, rod(2.7, 3.4), at(0, 0, 0));
  const g = .85, side = (r, s) => { const a = asin(g / r); return steps(a, PI - a, 16).map(t => [r * cos(t) * s, r * sin(t) * s]); };      // the slot leaves two half round prongs
  for (const s of [-1, 1]) { b.add(C.body, slab(side(2.7, s), h - 4.8, { bevel: 0, corner: .1 }), at(0, 0, 3.3, { rz: turn })); b.add(C.body, slab(side(3.1, s), 1.6, { bevel: [.3, .45], corner: .2 }), at(0, 0, h - 1.6, { rz: turn })); }
  b.add(C.body, slab(rect(15.4, 2 * half, 3.6, 1.6, mid), .9, { bevel: [.3, 0] }), at(0, 0, B - .9)); b.add(C.body, slab(rect(15.6, 2 * end - 1.6, 3.2, 1.6, mid), 9, { bevel: [2, 0], corner: 2.6, seg: 5 }), at(0, 0, B - 9.9));
  for (const y of [mid - end - .9, mid + end + .9]) b.screw(C.steel, at(1.6, y, B - 1.7, BACK), 1.6, 'phillips', 'button', .7);
  buttonStem(b, C, at, v, w, 9.2, 13.8, 3.1, 2.4); b.add(C.body, slab(oval(6.7, 8.6), 7.4, { bevel: 2.9, seg: 6 }), at(21.3, v, w - 3.7));
}
function gripLock(b, C, at, { B, h }) {      // open gear: worm and brass gear between a base plate and the big thumb wheel
  const v = 6.3, w = B - 5.7; hexBushing(b, C, at, 7.6); boredPost(b, C, at, h, 2.5);
  b.add(C.body, slab([[-7.4, 10.2, .8], [-7.4, -3, 3], [-1.9, -9.7, 1.9], [0, -11.5, 1.9], [1.9, -9.7, 1.9], [7.6, -3, 3], [7.6, 10.2, .8]], 2, { bevel: [.3, 0] }), at(0, 0, B - 2)); b.screw(C.steel, at(0, -9.6, B - 2.6, BACK), 1.4, 'phillips', 'button', .5);
  b.add(C.gear, warp(knurled(6.6, 5.6, { type: 'straight', pitch: 2, depth: .9, ends: .3 }), (x, y, z) => { const a = z * .035; return [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a), z]; }), at(0, 0, B - 2.1, BACK)); b.add(C.body, rod(3.2, 2.8), at(0, 0, B - 7.6, BACK));
  for (const u of [-6.4, 6.6]) b.add(C.body, box(2, 7, 7.8, .5), at(u, 6.6, B - 5.7)); b.add(C.body, box(15, 1.8, 7.8, .7), at(.1, 9.3, B - 5.7));      // bearings at both ends of the worm, wall behind it
  b.add(C.steel, rod(1.9, 11.4), at(-5.6, v, w, OUT)); b.add(C.steel, spring(2.1, 1.1, 10.6, 5), at(-5.2, v, w, OUT)); buttonStem(b, C, at, v, w, 7.4, 14.2, 3.8, 2.9);
  b.add(C.body, knurled(8.2, 3.7, { type: 'straight', pitch: 1.05, depth: .26, ends: .6 }), at(0, 0, B - 10.2, BACK)); b.add(C.black, rod(1, .06), at(0, 0, B - 13.88, BACK));
  const flare = [[0, 3.6, .6], [4.4, 4.4, 4], [9, 7.2, 8], [11.6, 9.9, .8], [16.8, 9.9, .8], [17.6, 0, 30]]; b.add(C.body, slab([...flare, ...flare.slice(0, -1).reverse().map(([x, y, r]) => [x, -y, r])].reverse(), 6.4, { bevel: 1.1, corner: 1.2 }), at(15, v, w - 3.2));
}
// low: height of the first wrap over the face, r: radius of the groove, h: height of the posts, from the nearest to the farthest
const TUNERS = {
  'gotoh-sg381-locking': { draw: sg381, r: 2.4, low: 4.3, h: [8.7, 8.7, 8.7, 7.8, 7.8, 7.8], turns: 2.1 },
  'gotoh-sd91-vintage': { draw: sd91, r: 2.7, low: 1.9, h: [8.6, 8.6, 8.6, 7.2, 7.2, 7.2], turns: 2.7, split: 1 },
  'hipshot-grip-lock-locking': { draw: gripLock, r: 2.5, low: 4.3, h: [8.9, 8.9, 8.3, 8.3, 7.7, 7.7], turns: 2.1 },
};
const LOCK = { len: 16, z: 4, fall: .17 }, BAR = { Y: 26.6, low: 7 }, TREE = { Y: 76.3, z: 5.2 };      // locking nut: length, height of its shelf, slope of its string grooves; retainer bar and string tree: mm behind the nut, height of the strings under them
// Draws everything on the headstock; returns the path of string t from the nut to the end in its post
function headstock(b, C) {
  const { s, L } = C, H = L.head, M = headMatrix(L), inv = M.clone().invert(), turn = (m, p) => new THREE.Vector3(...p).applyMatrix4(m).toArray(), T = TUNERS[s.tuners] || TUNERS['gotoh-sg381-locking'], lock = L.bridge.lock, Yn = L.nut.Y;
  const order = H.posts.map((q, i) => i).sort((a, c) => H.posts[a].Y - H.posts[c].Y), pitch = min(...order.slice(1).map((i, k) => hypot(H.posts[i].x - H.posts[order[k]].x, H.posts[i].Y - H.posts[order[k]].Y)));
  const ways = L.strings.map(t => {
    const q = H.posts[t.i], [x, Y, z] = t.nut, over = lock ? [x, Y + LOCK.len, z - LOCK.len * LOCK.fall] : [x, Y + 4.4, z - .22], from = turn(inv, over), k = -q.side, R = T.r + t.d / 2, dx = q.x - from[0], dy = q.Y - from[1];
    const a0 = atan2(dy, dx) - k * (asin(R / hypot(dx, dy)) + UP), at = (a, up, r = R) => [q.x + r * cos(a0 + k * a), q.Y + r * sin(a0 + k * a), H.faceZ + up], lift = a => T.low + t.d / 2 + a / (2 * PI) * t.d * 1.04, all = T.turns * 2 * PI;      // the string passes the post on the side away from its button and winds upwards
    const wraps = steps(0, all, ceil(T.turns * 18)).map(a => at(a, lift(a))), xAt = y => lerp(from[0], wraps[0][0], (y - from[1]) / (wraps[0][1] - from[1]));
    return { t, q, over, wraps, xAt, k: order.indexOf(t.i), end: T.split ? [at(all, lift(all), .4), at(all, lift(all) - 3, 0)] : [at(all, lift(all), 0), at(all + PI, lift(all), R + 1.4)], turn: a0 + k * all };
  });
  for (const { q, k, turn: a } of ways) {
    const m = M.clone().multiply(place(q.x, q.Y, H.faceZ, { rz: q.axis, s: [q.side, 1, 1] }));
    T.draw(b, C, (x, y, z, o) => m.clone().multiply(place(x, y, z, o)), { B: -H.thickness, h: T.h[k], pitch, turn: atan2(sin(a - q.axis), q.side * cos(a - q.axis)) });
  }
  const held = lock && H.tilt ? barOver(b, C, M, ways) : H.tilt ? {} : treeOver(b, C, M, ways.filter(w => w.k > 3));
  return t => { const w = ways[t.i]; return [t.nut, w.over, ...(held[t.i] ? [held[t.i]] : []).concat(w.wraps, w.end).map(p => turn(M, p))]; };
}
// String retainer bar behind a locking nut on an angled head
function barOver(b, C, M, ways) {
  const Y = C.L.nut.Y + BAR.Y, z = C.L.head.faceZ + BAR.low, at = (x, y, h, o) => M.clone().multiply(place(x, Y + y, z + h, o));
  b.add(C.body, box(47, 5.2, 4.6, .7), at(0, 0, 2.3)); for (const x of [-14.4, 14.4]) { b.add(C.steel, rod(1.5, BAR.low + 1), at(x, 0, -BAR.low - .5)); b.screw(C.body, at(x, 0, 5.2), 2.2, 'phillips', 'button', .6); }
  return Object.fromEntries(ways.map(({ t, xAt }) => [t.i, [xAt(Y), Y, z - t.d / 2]]));
}
// String tree over the two strings with the farthest posts: a bent plate on a spacer, its wings hold the strings down
function treeOver(b, C, M, pair) {
  const Y = C.L.nut.Y + TREE.Y, x = (pair[0].xAt(Y) + pair[1].xAt(Y)) / 2, z = C.L.head.faceZ, low = z + TREE.z, wing = u => { const a = min(1, max(0, (abs(u) - 1.9) / 1.2)); return (TREE.z - 2.9) * a * a * (3 - 2 * a) - .09 * max(0, abs(u) - 4.4) ** 2; };
  const o = [[-5.8, -3.1, 1], [-3, -3.1, 1], [-2.2, -2.5, 1], [2.2, -2.5, 1], [3, -3.1, 1], [5.8, -3.1, 1], [5.8, 3.1, 1], [3, 3.1, 1], [2.2, 2.5, 1], [-2.2, 2.5, 1], [-3, 3.1, 1], [-5.8, 3.1, 1]];
  b.add(C.body, warp(refine(slab(o, 1, { bevel: .25 }), (p, q) => hypot(p[0] - q[0], p[1] - q[1]) > .8), (u, v, h) => [u, v, h + wing(u) + .045 * v * v * min(1, abs(u) / 3)]), M.clone().multiply(place(x, Y, z + 2.9))); b.add(C.body, lathe([[0, 0], [2.6, 0], [2.1, .5], [2.1, 2.9], [0, 2.9]], 28), M.clone().multiply(place(x, Y, z)));
  b.screw(C.steel, M.clone().multiply(place(x, Y, z + 4.9)), 2.3, 'phillips', 'button', 1);
  return Object.fromEntries(pair.map(({ t, xAt }) => [t.i, [xAt(Y), Y, low - t.d / 2]]));
}
// Floyd Rose locking nut, R2: base on its shelf, three clamping blocks with a hex screw each, all following the fretboard radius
function lockingNut(b, C) {
  const { L } = C, w = L.nut.half - .05, Y = L.nut.Y, rest = 1.52, top = (x, y) => L.boardZ(x, Y) + rest - LOCK.fall * y, n = 14, xs = steps(-w, w, n), H = 5;
  b.add(C.body, warp(slab([...xs.map(x => [x, 0]), ...xs.reverse().map(x => [x, LOCK.len])], H, { bevel: [0, .35], corner: .4 }), (x, y, z) => [x, Y + y, z < H / 2 ? LOCK.z + z : top(x, y) + z - H]));
  for (let i = 0; i < L.n; i += 2) {
    const a = L.strings[i], c = L.strings[i + 1], x = (a.nut[0] + c.nut[0]) / 2, m = place(x, Y + 8.6, top(x, 8.6) + max(a.d, c.d), { rx: -Math.atan(LOCK.fall), ry: x / L.radiusAt(Y) }), at = (z, o) => m.clone().multiply(place(0, 0, z, o));
    b.add(C.body, slab(rect(12.4, 12.8, 1.1), 5, { bevel: [.3, 1], corner: 1.1, seg: 4 }), at(0)); b.add(cavity(), rod(4.5, .05), at(5)); b.screw(C.body, at(6.2), 3.8, 'hex', 'cap', 1.2);
  }
}

// ---- body hardware ----
const BOLT = 7.2;      // radius of a ferrule's recess
function neckJoint(b, C) {
  const { L, surf, steel } = C, P = L.neckPlate, down = (x, Y, h, o) => place(x, Y, surf.back(x, Y) - h, { ...BACK, ...o });
  if (P) {                                                                                     // bent along with the back where that is not flat
    const T = 1.5, g = refine(slab(rect(P.w, P.h, 4.5, P.x, P.Y), T, { bevel: [.4, 0] }), (p, q) => hypot(p[0] - q[0], p[1] - q[1]) > 7); b.add(C.bright, warp(g, (x, y, z) => [x, y, surf.back(x, y) - T + z]));
    for (const [x, Y] of L.bolts) b.screw(steel, down(x, Y, T + 1.9, { rz: x + Y }), 4.6, 'phillips', 'button', 2);
  } else for (const [x, Y] of L.bolts) {                                                       // drilled straight, so the rims show in a sloping heel
    b.add(C.body, lathe([[BOLT + .1, -3.4], [BOLT + .1, -.5], [BOLT - .4, -.1], [5.9, -.4, .3], [5.4, -1.9], [0, -1.9]], 48), down(x, Y, 0)); b.screw(metal(C.s.hw, 'satin'), down(x, Y, .1, { rz: x * 7 }), 5.2, 'phillips', 'button', 2);
  }
}
function strapButtons(b, C) {
  for (const q of C.L.strapButtons) {
    const x = -sin(q.angle), y = cos(q.angle), m = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(y, -x, 0), new THREE.Vector3(x, y, 0)).setPosition(q.x - x * .8, q.Y - y * .8, -22);
    b.add(plastic('#17171a', { gloss: .05 }), lathe([[0, 0], [7.2, 0], [7.2, 2], [0, 2]], 36, .5), m);
    b.add(C.bright, lathe([[5.8, 2], [5.8, 3], [3.8, 4.8, 1.5], [3.8, 8.6, 1.5], [7, 10.6, .8], [7, 12, .8], [5.6, 13, 1], [0, 13]], 40), m);
    b.screw(C.steel, m.clone().multiply(place(0, 0, 14.2)), 3.4, 'phillips', 'button', 1.2);
  }
}

// ---- back of a tremolo: cavity, claw and springs, cover ----
const COVER = { t: 1.6, deep: 16 };
const well = L => { const c = L.tremCover, l = max(-36, c.x - c.w / 2 + 3), r = min(36, c.x + c.w / 2 - 3), y0 = -21, y1 = c.Y + c.h / 2 - 9; return { y0, y1, outline: [[l, y0, 4], [r, y0, 4], [r, 6, 4], [28.5, 6, 3], [28.5, y1, 6], [-28.5, y1, 6], [-28.5, 6, 3], [l, 6, 4]].map(([x, y, q]) => [min(r, max(l, x)), y, q]) }; };
function tremBack(b, C) {
  const { s, L, steel } = C, c = L.tremCover, z = C.surf.back(c.x, c.Y), id = s.tremCover, y1 = well(L).y1, flush = L.bridge.lock;
  if (id === 'none' || flush) {                                                                 // seen in the open cavity, and through the slots of the cover
    const zs = -34, top = y1 - 9, end = -8;
    b.add(metal('nickel', 'brushed'), slab([[-26, top - 14, 1.5], [26, top - 14, 1.5], [26, top, 3], [-26, top, 3]], 1.6, { bevel: .4 }), place(0, 0, zs - .8));
    for (const x of [-14.5, 0, 14.5]) {
      const y = end + 5, l = top - 21 - y; b.add(steel, spring(3.6, 1, l, Math.round(l / 1.2), 12), place(x, y, zs, NOSE));
      b.add(steel, tube([[x, end - 2, zs], [x, y + 1, zs]], .5, 8)); b.add(steel, tube(bend([[x, top - 22, zs + 3.4], [x, top - 20, zs], [x, top - 11, zs], [x, top - 10.5, zs + 2.4]], 1.5), .5, 8));
    }
    for (const x of [-18, 18]) { b.add(steel, rod(1.9, 12), place(x, top - 2, zs, NOSE)); b.screw(steel, place(x, top - 2.4, zs, TAIL), 3.4, 'phillips', 'button'); }
  }
  if (id === 'none') return;
  const e = .3 * !!flush, F = L.FRAME, own = id === 'match-body', hex = opt(s, 'tremCover').c?.[0], in_ = flush ? 4 : 7.8, w = c.w / 2 - in_, h = c.h / 2 - in_;
  const holes = flush ? [-14.5, 14.5].map(x => slot(9, x, 18.5, x, 71.5)) : [rect(60, 10, 2, 2, -19.8)];
  const g = slab(rect(c.w - 2 * e, c.h - 2 * e, c.r, c.x, c.Y), COVER.t, { bevel: [own ? .15 : .4, 0], holes, inner: [.25, 0] });
  b.add(own ? bodyMaterials(s, L).back : hex ? plastic(hex, { gloss: .72 }) : woodMaterial(id, { region: [-50, -60, 110, 170], finish: 'satin', ppm: 8 }), own ? remap(g, (x, y) => [(x - F.x0) / F.w, (y - F.y0) / F.h]) : g, place(0, 0, flush ? z : z - COVER.t));
  for (const [x, Y] of [[-w, h], [w, h], [-w, 33 - c.Y], [w, 17 - c.Y], [-w, -h], [w, -h]]) b.screw(metal(s.hw, 'satin'), place(c.x + x, c.Y + Y, (flush ? z : z - COVER.t) - .5, { ...BACK, rz: x + Y }), 2, 'phillips', 'button', .5);
}

export function build(s, L, surf) {
  const b = batch(), dark = /black/.test(s.hw), C = { s, L, surf, body: metal(s.hw, finish(s.hw)), bright: metal(s.hw, 'polished'), steel: metal('steel', 'polished'), black: metal('black', 'satin'), badge: metal(dark ? 'black' : 'blacknickel', dark ? 'polished' : 'satin'), gear: dark ? metal('black', 'satin') : metal('brass', 'satin') };
  const before = addBridge(b, s, L, surf), after = headstock(b, C);
  if (L.bridge.lock) lockingNut(b, C);
  if (L.tremCover) tremBack(b, C);
  neckJoint(b, C); strapButtons(b, C);
  const strings = batch(); for (const t of L.strings) addString(strings, t, [...before[t.i], ...after(t)]);
  const g = strings.into(new THREE.Group()); g.children.forEach(m => { m.userData.noAO = true; });
  return b.into(g);
}
// Holes: the bridge's own, ferrules of the neck bolts, spring cavity on the back, room for the spoke wheel of the truss rod (drawn by neck.js)
export function routes(s, L) {
  const holes = [...bridgeRoutes(s, L)], c = L.tremCover;
  if (!L.neckPlate) { const { back } = bodySurface(s, L); holes.push(...L.bolts.map(([x, Y]) => ({ side: 'back', name: 'neck bolt', outline: circle(BOLT, x, Y, 40), depth: L.BODY_T + back(x, Y) + 3 }))); }
  if (s.truss === 'wheel') { const y1 = L.endAt(0) + 2, y0 = L.endAt(0) - 9.4; holes.push({ side: 'top', name: 'truss rod', outline: rect(17, y1 - y0, 3, 0, (y0 + y1) / 2), depth: 13 }); }
  if (c) { holes.push({ side: 'back', name: 'tremolo', outline: rounded(well(L).outline, .3).map(q => [q.x, q.y]), depth: COVER.deep }); if (L.bridge.lock && s.tremCover !== 'none') holes.push({ side: 'back', name: 'tremolo', outline: rect(c.w, c.h, c.r, c.x, c.Y), depth: COVER.t }); }
  return holes;
}
