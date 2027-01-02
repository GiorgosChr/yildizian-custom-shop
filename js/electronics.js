// Pickups, pickguard, control plate, knobs, switches, output jacks and the rear covers.
import * as THREE from 'three';
import { WOODS, opt } from './data.js';
import { bake, keep, toCanvas } from './bake.js';
import { fillet } from './head.js';
import { woodMaterial } from './woods.js';
import { edgeOf } from './surface.js';
import { bodyMaterials, FINISH_KEYS } from './finish.js';      // the rear cover can match the body
import { metal, plastic, cavity, F0 } from './materials.js';
import { slab, rect, circle, slot, box, lathe, knurled, spring, loft, place, batch, remap, refine, rounded, warp, join } from './parts.js';
export const deps = [...new Set([...FINISH_KEYS, 'shape', 'build', 'strings', 'scaleType', 'multi', 'guard', 'bridge', 'floyd', 'truss', 'frets', 'scale', 'radius', 'hand', 'edges', 'edgeSize', 'neckSlant', 'pu', 'puLay', 'fluence', 'puCover', 'puMetal', 'bobOut', 'bobIn', 'puCore', 'poles', 'poleCol', 'puSolid', 'puSingle', 'rods', 'aged', 'mount', 'cavity', 'controls', 'knob', 'switch', 'tipCol', 'mini', 'jack', 'hw', 'cover', 'inst', 'bpu', 'bpole', 'fretless'])];
const { PI, sin, cos, sqrt, hypot, abs, min, max } = Math, TAU = PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---- helpers ----
const geo = (pos, nor, uv, idx) => { const g = new THREE.BufferGeometry().setIndex(idx); [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]].forEach(([k, a, n]) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n))); return g; };
const bright = s => metal(s.hw, /chrome|nickel|gold/.test(s.hw) ? 'polished' : 'satin');
const at = (M, x = 0, y = 0, z = 0, o) => M.clone().multiply(place(x, y, z, o));
const turn = (p, q) => q.map(([x, y]) => [p.x + x * cos(p.angle) - y * sin(p.angle), p.Y + x * sin(p.angle) + y * cos(p.angle)]);
const within = (q, x, y) => q.reduce((c, [a, b], i) => { const [d, e] = q.at(i - 1); return b > y !== e > y && x < (d - a) * (y - b) / (e - b) + a ? !c : c; }, false);
const grow = (q, d) => q.map((p, i) => { const n = (u, v) => { const l = hypot(v[0] - u[0], v[1] - u[1]) || 1; return [(v[1] - u[1]) / l, (u[0] - v[0]) / l]; }, a = n(q.at(i - 1), p), c = n(p, q[(i + 1) % q.length]), k = max(.4, 1 + a[0] * c[0] + a[1] * c[1]); return [p[0] + d * (a[0] + c[0]) / k, p[1] + d * (a[1] + c[1]) / k]; });
// Frame on a surface z = f(x, Y): z outwards (side -1: the back of the body), x at angle a
function seat(f, x, Y, a = 0, side = 1, lift = 0) {
  const z = V(f(x - 5, Y) - f(x + 5, Y), f(x, Y - 5) - f(x, Y + 5), 10).normalize().multiplyScalar(side), u = V(cos(a), sin(a), 0).projectOnPlane(z).normalize();
  return new THREE.Matrix4().makeBasis(u, z.clone().cross(u), z).setPosition(V(x, Y, f(x, Y)).addScaledVector(z, lift));
}
// Lays a flat plate on the surface z = f(x, Y), split finely enough for the middle to follow too
function drape(g, f, step = 10) {
  g = refine(g, (p, q) => hypot(p[0] - q[0], p[1] - q[1]) > step); const { position: p, normal: n } = g.attributes;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = f(x, y), w = n.getZ(i); n.setXYZ(i, n.getX(i) - w * (f(x + .5, y) - z) * 2, n.getY(i) - w * (f(x, y + .5) - z) * 2, w); p.setZ(i, p.getZ(i) + z); } return g;
}
// Oval-head Phillips screw standing in its countersink on the surface of M. sunk: that is a cone in the metal around it, elsewhere a dark line
const SINK = .5;
function oval(b, s, M, r, rz = 0, sunk) { b.add(sunk || cavity(), lathe(sunk ? [[r + SINK, 0], [r * .7, -.8]] : [[r + .22, .02], [r - .4, .02]], 40), M); b.screw(metal(s.hw, 'satin'), at(M, 0, 0, r * .42, { rz }), r, 'phillips', 'button', r * .42); }
// Hex nut standing on z = 0: width across the flats, height, hole. Its corners are turned off at 30 degrees
const nut = (flats, h, hole) => once(`nut${[flats, h, hole]}`, () => {
  const a = flats / 2, top = a * .965, strips = [], n = 12;
  for (let k = 0; k < 6; k++) {
    const mid = (k + .5) * PI / 3, P = Array.from({ length: n + 1 }, (_, i) => { const w = (k + i / n) * PI / 3, r = a / cos(w - mid); return { c: cos(w), s: sin(w), r, z: h - (r - top) * .577 }; });
    for (const [lo, hi, nor] of [[p => [p.r, 0], p => [p.r, p.z], () => [cos(mid), sin(mid), 0]], [p => [p.r, p.z], () => [top, h], p => [.5 * p.c, .5 * p.s, .866]], [() => [top, h], () => [hole, h], () => [0, 0, 1]], [() => [hole, h], () => [hole, 0], p => [-p.c, -p.s, 0]]]) {
      const pos = [], N = [], uv = [], idx = []; P.forEach((p, i) => { for (const [r, z] of [lo(p), hi(p)]) { pos.push(r * p.c, r * p.s, z); N.push(...nor(p)); uv.push(r * p.c, r * p.s); } if (i) { const q = 2 * i; idx.push(q - 2, q, q + 1, q - 2, q + 1, q - 1); } }); strips.push(geo(pos, N, uv, idx));
    }
  }
  return join(strips);
});

// ---- own textures ----
const cache = new Map(), once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const NOISE = `
  vec2 h2(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), u = p - i; u = u * u * (3. - 2. * u); return mix(mix(h2(i).x, h2(i + vec2(1., 0.)).x, u.x), mix(h2(i + vec2(0., 1.)).x, h2(i + 1.).x, u.x), u.y); }
  float fbm(vec2 p){ return (vn(p) * 8. + vn(p * 2.03 + 3.1) * 4. + vn(p * 4.1 + 7.7) * 2. + vn(p * 8.3 + 1.9)) / 15.; }`;
const baked = (name, region, ppm, frag, { wrap, uniforms, ...o } = {}) => once(name, () => {
  const b = bake({ region, ppm, frag: NOISE + frag, wrap, uniforms }), [x, y, w, h] = region;
  for (const t of [b.color, b.normal, b.orm]) { t.repeat.set(1 / w, 1 / h); t.offset.set(-x / w, -y / h); }
  return new THREE.MeshPhysicalMaterial({ name, map: b.color, normalMap: b.normal, roughnessMap: b.orm, metalnessMap: b.orm, roughness: 1, metalness: 1, ...o });
});
const SHELLS = { pearloid: [0, [-90, -50, 246, 300], 6], tortoise: [1, [-90, -50, 246, 300], 6], abalone: [2, [-9, -9, 18, 18], 48], pearl: [3, [-9, -9, 18, 18], 48] };
const shell = kind => baked(kind, SHELLS[kind][1], SHELLS[kind][2], `
  uniform int mode;
  void bake(vec2 p){
    if (mode == 0) {
      vec2 q = p / vec2(6.4, 4.8) + .9 * vec2(fbm(p / 9.), fbm(p / 9. + 9.)), i = floor(q), f = q - i, tilt = vec2(0.); float v = 0., sum = 0.;      // overlapping flakes, each a soft ramp in its own direction
      for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), c = h2(i + g), d = g + c - f, r = h2(i + g + 17.); float a = r.x * 6.283, w = exp(-11. * dot(d, d)); v += w * (r.y + 1.1 * dot(d, vec2(cos(a), sin(a)))); tilt += w * (r - .5); sum += w; }
      v = v / sum + .5 * (fbm(q * vec2(5., 1.6)) - .5);
      outColor = pow(mix(.78, .97, smoothstep(-.1, 1.05, v)) * vec3(1., 1.002, .985), vec3(2.2)); outNormal = normalize(vec3(tilt / sum * .22, 1.)) * .5 + .5; outOrm = vec3(1., .3, .12);
    } else if (mode == 1) {
      vec2 w = p + 11. * vec2(fbm(p / 13.), fbm(p / 13. + 9.)); float a = fbm(w / 12.), b = fbm(w / 6. + 4.);
      outColor = mix(mix(vec3(.17, .016, .008), vec3(.36, .062, .018), smoothstep(.4, .75, b)), vec3(.014, .005, .004), smoothstep(.43, .6, a)); outOrm = vec3(1., .35, 0.);
    } else {
      vec2 w = p + 3. * vec2(fbm(p / 3.4), fbm(p / 3.4 + 5.)); float t = w.x * .34 + w.y * .16 + 2.2 * fbm(w / 3.4), n = fbm(w * 1.1 + 3.), k = fract(t * 1.7 + n * 1.3); vec3 hue = .5 + .5 * cos(6.28318 * (t * .45 + .8 * n + vec3(.05, .38, .62)));
      float vein = smoothstep(0., .08, k) * smoothstep(1., .82, k);
      outColor = mode == 2 ? mix(vec3(.02, .16, .15), hue * hue * vec3(.34, .5, .46), .5) * (.3 + 1.3 * n * n + .5 * k) * mix(.2, 1., vein) : vec3(.72, .71, .66) * (.78 + .4 * n) + (hue - .5) * vec3(.07, .06, .08);
      outNormal = normalize(vec3(sin(t * 9.) * .12, cos(t * 7. + n * 6.) * .12, 1.)) * .5 + .5; outOrm = vec3(1., .3, mode == 2 ? .45 : .25);
    }
  }`, { uniforms: { mode: SHELLS[kind][0] }, clearcoat: 1, clearcoatRoughness: .04 });
// Finishes of pickup covers and bobbins. p: mm from the middle of the pickup, with the sides folded flat; size: half of its length and width
const HEAT = `vec3 heat(float t){      // chrome that has been heated: bare metal, straw, bronze, purple, blue, pale, blue again
    vec3 k[10] = vec3[10](vec3(.55, .54, .5), vec3(.76, .5, .16), vec3(.6, .24, .025), vec3(.2, .03, .06), vec3(.022, .03, .2), vec3(.03, .12, .42), vec3(.13, .36, .66), vec3(.42, .64, .74), vec3(.24, .47, .68), vec3(.05, .19, .47));
    t = clamp(t, 0., .9999) * 9.; int i = int(t); return mix(k[i], k[i + 1], smoothstep(0., 1., fract(t))); }`;
const FILM = `${HEAT}
  uniform int mode; uniform vec3 a, b, c, cut; uniform vec2 size; uniform float metal, rough, worn, bare;
  // cuts filed in from the edges; u: along the edge, v: distance from it
  float cuts(float u, float v, float seed){
    float s = 0.; for (int k = 0; k < 2; k++) { float w = k == 0 ? 3.9 : 6.1, i = floor(u / w); for (int j = -1; j < 2; j++) {
      vec2 g = vec2(i + float(j), seed + float(k) * 7.), r = h2(g), q = h2(g + 31.7); if (q.x < .28) continue;
      float l = mix(1.8, 7.4, r.y * r.y), x = (g.x + .15 + .7 * r.x) * w + (q.y - .5) * .9 * v; s = max(s, smoothstep(.07, -.07, abs(u - x) - .6 * (1. - max(v, 0.) / l) * smoothstep(-4.5, -1., v)) * step(v, l)); } } return s; }
  void bake(vec2 p){
    vec3 col = a, n = vec3(0., 0., 1.); float m = metal, r = rough, k = 0.; vec2 v = size - abs(p), e = sign(p);
    if (mode == 1) {                                             // raw nickel: brushed and blotchy
      float l = fbm(p * vec2(.4, 9.)), h = fbm(p / vec2(12., 7.)); col = a * (.78 + .3 * l) * mix(vec3(1.), vec3(.84, .83, .74), smoothstep(.35, .7, h)); r = .3 + .12 * l + .1 * h; n.y = (l - .5) * .16;
    } else if (mode == 2) {                                      // burnt chrome: marks of a torch, hottest in the middle
      vec2 q = p / 27. + .05 * vec2(vn(p / 6.), vn(p / 6. + 7.)); float t = 0.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = floor(q) + vec2(x, y), s = h2(g + 5.3), u = h2(g + 9.1); t = max(t, .74 + .3 * u.y - pow(length(q - g - .1 - .8 * s) * (.85 + .5 * u.x), 1.35)); }
      col = heat(t + .025 * (vn(p * .7) - .5)) * (.94 + .1 * vn(p * vec2(.5, 6.)));
    } else if (mode == 3) {                                      // tyger: brushed, with stripes that thin out between the edges
      float l = fbm(p * vec2(.4, 9.)); col = a * (.8 + .28 * l); r = .32 + .1 * l; n.y = (l - .5) * .14; float i = floor(p.x / 7.4 + .5);
      for (int j = -1; j < 2; j++) { vec2 g = h2(vec2(i + float(j), 3.)), o = h2(vec2(i + float(j), 8.)); float y = clamp(p.y / size.y, -1., 1.), x = (i + float(j) + .32 * (g.x - .5)) * 7.4 + (o.x - .5) * 1.8 * y, h = .13 + 1.05 * pow(abs(y - .7 * (g.y - .5)) / 1.35, 1.5) * (.6 + .8 * o.y); if (abs(x) < size.x - 3.) k = max(k, smoothstep(.07, -.07, abs(p.x - x) - h)); }
      vec2 z = h2(vec2(floor(p.y / 4.6), e.x)); float w = (fract(p.y / 4.6) - .3 - .4 * z.x) * 4.6; if (z.y > .3) k = max(k, smoothstep(.07, -.07, abs(w) - .5 * (1. - v.x / (2. + 2. * z.x))) * step(v.x, 2. + 2. * z.x) * step(-3., v.x));
    } else if (mode == 4) {                                      // camo: overlapping spots etched into the metal
      vec3 t[4] = vec3[4](vec3(.028, .026, .018), vec3(.075, .066, .046), vec3(.2, .175, .115), vec3(.5, .45, .3)); float z = -1.; col = t[1]; vec2 w = p + 1.3 * vec2(fbm(p / 2.6), fbm(p / 2.6 + 5.));
      for (int l = 0; l < 3; l++) { float s = l == 0 ? 9. : l == 1 ? 6.3 : 4.2; vec2 q = w / s + float(l) * 7.3; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = floor(q) + vec2(x, y), o = h2(g + float(l) * 31.), u = h2(g + 77. + float(l) * 13.); float R = .36 + .3 * u.x, f = length(q - g - o), i = h2(g * 1.7 + 3.).y + .2 * float(l); if (f < R && i > z) { z = i; col = mix(t[int(pow(u.y, 1.35) * 3.99)], t[int(fract(u.y * 7.) * 3.99)], .35 * smoothstep(.2, .8, f / R)); col = mix(col, u.x > .5 ? t[3] : t[0], .7 * smoothstep(R - .1, R - .02, f)); } } }
      float y = fbm(p * 1.5 + 11.); col = mix(col, t[0], .85 * smoothstep(.53, .62, y)); col *= .7 + .6 * vn(p * 5.); r = .36 + .2 * y; m = .8;
    } else if (mode == 5) {                                      // carbon: 2/2 twill
      vec2 q = p / 1.05, i = floor(q), f = q - i - .5; bool up = mod(i.x + i.y, 4.) < 2., lead = mod(i.x + i.y, 4.) == (up ? 0. : 2.); float t = up ? f.x : f.y, l = (up ? f.y : f.x) + (lead ? -.5 : .5), w = vn(up ? vec2(p.x * 22., p.y * .8) : vec2(p.x * .8, p.y * 22.));      // l: along a thread that lies on top for two squares
      col = (up ? vec3(.02, .019, .024) : vec3(.052, .047, .054)) * (.8 + .4 * w) * (1. - 1.2 * t * t) * (1. - .5 * l * l); n.xy = (up ? vec2(t, l * .5) : vec2(l * .5, t)) * .5; r = .34 + .12 * w;
    } else if (mode == 6) {                                      // camo print
      vec2 w = mat2(.8, .6, -.6, .8) * (p * vec2(.5, 1.) + 1.6 * vec2(vn(p / 5.), vn(p / 5. + 9.))); float f = .6 * vn(w / 3.7 + 3.) + .4 * vn(w.yx / 2.9 + 21.) + .16 * vn(w / 1.6), g = .6 * vn(w / 3.4 + 41.) + .4 * vn(w.yx / 2.7 + 8.) + .16 * vn(w / 1.5 + 60.), o = .02; col = mix(col, b, smoothstep(.66 - o, .66, f)); col = mix(col, c, smoothstep(.66 - o, .66, g)); col *= .94 + .12 * vn(p * 9.);
    } else if (mode == 7) {                                      // stained wood: coloured, with the open grain filled black
      vec2 w = vec2(p.x * .05, p.y + 3.4 * fbm(vec2(p.x * .045, p.y * .12) + 4.)); float g = vn(vec2(w.x * 1.5, w.y * 1.5)) * .6 + vn(vec2(w.x * 6., w.y * 3.1) + 7.) * .4, f = vn(vec2(p.x * .5, p.y * 11.)); k = max(smoothstep(.5, .57, g + .12 * (f - .5)), .7 * smoothstep(.74, .86, f)); col = a * (.85 + .25 * f); n.y = (g - .5) * .1;
    } else if (mode == 8) {                                      // stripes masked off by hand
      for (int i = 0; i < 26; i++) { vec2 g = h2(vec2(float(i), 1.7)), o = h2(vec2(float(i), 5.9)); float t = mix(.45, 2.7, g.x), x = (float(i) - 12.5) * 5.4 + 7. * (g.y - .5), s = abs((p.x - x) * sin(t) - p.y * cos(t)) - mix(.4, 2.2, o.x * o.x); col = mix(col, i % 3 == 2 ? c : b, smoothstep(.05, -.05, s)); }
    } else if (mode == 9) {                                      // plating worn dull
      float l = fbm(p / vec2(26., 11.)), g = fbm(p * vec2(.12, 7.)), h = smoothstep(.3, .75, l), y = fbm(p * 1.3 + 9.); col = a * mix(vec3(1.), vec3(.76, .72, .64), h) * (.88 + .2 * g); col = mix(col, vec3(.4, .36, .27), .8 * smoothstep(.62, .72, y) * h + .5 * smoothstep(3., .4, min(v.x, v.y)) * smoothstep(.35, .7, y)); n.y = (g - .5) * .12; r = .24 + .14 * h + .1 * g;
    }
    if (worn > 0.) {
      k = max(cuts(p.x, v.y, 11. + 5. * e.y), cuts(p.y, v.x, 47. + 9. * e.x));
      for (int i = 0; i < 5; i++) { vec2 g = h2(vec2(float(i), 2.3)); float t = mix(.15, .75, g.x), s = abs(dot(p, vec2(-sin(t), cos(t))) - (g.y - .5) * 34.); k = max(k, .5 * smoothstep(.09, .03, s) * smoothstep(.42, .6, vn(p * .16 + float(i) * 9.))); }
    }
    outColor = mix(col, cut, k); outNormal = normalize(n) * .5 + .5; outOrm = vec3(1., mix(r, bare > 0. ? .3 : .6, k), mix(m, bare, k));
  }`;
function filmUniforms(o, old, size) {
  const { id, tex } = o, plate = /gold/.test(id) ? 'gold' : /chrome/.test(id) ? 'chrome' : 'nickel', tone = c => new THREE.Color(...[].concat(c)), print = /print|grain|stripes/.test(tex), black = id === 'black-battleworn', bare = +(tex === 'burnt' || black);
  return { mode: { burnt: 2, tyger: 3, camo: 4, carbon: 5, print: 6, grain: 7, stripes: 8 }[tex] || (id === 'raw-nickel' && !old ? 1 : old ? 9 : 0), a: tone(print ? o.c[0] : id === 'tyger' ? [.63, .61, .45] : id === 'raw-nickel' ? [.5, .48, .4] : black ? [.017, .017, .018] : F0[plate]), b: tone(o.c?.[1] || '#000'), c: tone(o.c?.[2] || '#000'), cut: tone(bare ? [.6, .57, .46] : tex === 'grain' ? [.008, .007, .006] : [.012, .011, .01]),
    size: new THREE.Vector2(...size), metal: +!(print || tex === 'carbon' || black), rough: print ? .34 : black ? .42 : .13, worn: +/battleworn/.test(id), bare };
}
function film(o, old, p) {
  const size = [p.len / 2, p.wid / 2], gloss = /print|grain|stripes/.test(o.tex) ? { clearcoat: .7, clearcoatRoughness: .12 } : {};
  return keep('film' + [o.id, old, ...size], () => {
    const [x, y, w, h] = [-68, -36, 136, 72], b = bake({ region: [x, y, w, h], ppm: 13, key: 'pickup finish', frag: NOISE + FILM, uniforms: filmUniforms(o, old, size) }); for (const t of [b.color, b.normal, b.orm]) { t.repeat.set(1 / w, 1 / h); t.offset.set(-x / w, -y / h); }
    return new THREE.MeshPhysicalMaterial({ name: o.id, map: b.color, normalMap: b.normal, roughnessMap: b.orm, metalnessMap: b.orm, roughness: 1, metalness: 1, ...gloss });
  });
}
// Swatch of a patterned finish: a piece as wide as given here; cuts and stripes show with the edge they start from
export function filmSwatch(o) { const w = { burnt: 42, camo: 26, carbon: 17, print: 34, grain: 15, stripes: 34 }[o.tex] || 24; return toCanvas(bake({ region: [-w / 2, -w / 2, w, w], ppm: 96 / w, maps: ['color'], key: 'pickup finish', frag: NOISE + FILM, uniforms: filmUniforms(o, false, [w / 2, w / 2]) })); }
const burntPole = () => baked('burnt pole', [-2.7, -2.7, 5.4, 5.4], 36, HEAT + 'void bake(vec2 p){ outColor = heat(.72 - .1 * length(p) + .5 * (fbm(p * .8) - .5)); outOrm = vec3(1., .16, 1.); }');
const weave = () => baked('gold mesh', [0, 0, 1.3, 1.3], 100, `void bake(vec2 p){
  vec2 q = p / .65, i = floor(q), f = q - i - .5; bool up = mod(i.x + i.y, 2.) < .5, x = abs(f.x) < .3, y = abs(f.y) < .3, on = up ? x : y; vec3 g = vec3(.66, .44, .15);      // round wires, over and under
  bool along = on ? up : x; float t = (along ? f.x : f.y) / .3, l = along ? f.y : f.x; outColor = vec3(.006); outOrm = vec3(1., .8, 0.);
  if (x || y) { outColor = g * (on ? 1. - .5 * l * l : .4) * (1. - .45 * t * t); outNormal = normalize(vec3(along ? vec2(t * .9, on ? l : 0.) : vec2(on ? l : 0., t * .9), 1.)) * .5 + .5; outOrm = vec3(1., .34, 1.); } }`, { wrap: THREE.RepeatWrapping });
// Ribbed cloth tape: fine ribs across the band
const tape = () => baked('coil tape', [0, 0, 6, 3], 40, 'void bake(vec2 p){ float r = p.x * 6.28318 / .3, k = .8 + .4 * h2(vec2(floor(p.x / .3), 3.)).x; outNormal = normalize(vec3(sin(r) * .55 * k, sin(p.y * 6.28318 / .5) * .12, 1.)) * .5 + .5; outColor = vec3(.013) * (.6 + .4 * cos(r)) * k; outOrm = vec3(1., .55, 0.); }', { wrap: THREE.RepeatWrapping });
const led = () => once('led', () => new THREE.MeshPhysicalMaterial({ name: 'led', color: '#5a0704', emissive: '#ff0a02', emissiveIntensity: .9, roughness: .4 }));

// ---- pickups. Local frame: x along the pickup, y to the neck, z = 0 at its top face ----
const ROW = 8.85;                                              // from the middle of a humbucker to its rows of poles
const shutUp = s => /^(active|fishman)/.test(s.pu), HARD = /^(black|white|red)$/;      // pickups that come closed as sets; covers of plastic, the others are plated
// Of a bass: a P is split in two, a J has ears on its long sides, a soapbar is a closed box. r: corners of the cover, deep: height of its sides
const BASS = { p: { r: 1.8, deep: 13.7 }, j: { r: 2.8, deep: 15 }, soap: { r: 2.4, deep: 19 } };
// bar: the long closed pickup for 7 strings and more, with its mounting screw in a notch at each end. hang: what holds it: the pickguard, a ring, the bridge plate of a Tele, the body or its own two screws (bar)
function pickup(s, L, p) {
  if (BASS[p.kind]) return { ...p, r: BASS[p.kind].r, bass: true, hang: 'own' };
  const twin = p.kind === 'humbucker', shut = shutUp(s), small = !twin && !shut && s.rods !== 'magnet-rods';      // small: a humbucker in the size of a single coil
  const style = p.tele && !(small && p.role === 'neck') ? 'tele ' + p.role : !twin ? 'single' : !shut ? s.puCover : s.pu === 'fishman-style' ? s.fluence : 'active', core = style.startsWith('open-core'), open = core || style === 'uncovered-open-coils', span = (L.n - 1) * 10.3;
  const bar = twin && shut && !core && (L.n > 7 || L.n === 7 && s.mount === 'direct-mount' && HARD.test(s.puSolid)), [len, wid, r] = { 'tele neck': [66, 14.4, 7.2], 'tele bridge': [73, 21, 10.5] }[style] || (bar ? [12.5 * L.n + 1.6, 37.6, 3.4] : open ? [span + 17.4, 35.1, 3.2] : twin ? [span + 18.8, 38.2, 3.2] : [span + 18.6, 17.8, 8.9]);
  return { ...p, twin, shut, small, core, bar, style, open, span, len, wid, r, hang: style === 'tele bridge' ? 'plate' : bar ? 'bar' : L.guard ? 'guard' : s.mount === 'direct-mount' || s.mount === 'metal-rings' && !twin ? 'body' : 'ring' };
}
// Outline of a rectangle with something else in the middle of its short sides
const ends = (q, f) => { const k = q.length / 4; return [...q.slice(0, k), ...f(1), ...q.slice(k, 3 * k), ...f(-1), ...q.slice(3 * k)]; };
const notched = (len, wid, r, w = 3.7) => ends(rect(len, wid, r), e => [[e * len / 2, -e * w], ...Array.from({ length: 15 }, (_, i) => { const t = (i / 14 - .5) * PI; return [e * (len / 2 - 3.2 - w * cos(t)), e * w * sin(t)]; }), [e * len / 2, e * w]]);
const opening = ({ len, wid, r }, gap) => rect(len + 2 * gap, wid + 2 * gap, r + gap);
// Cavity: tight around the pickup, with a round well for the mounting screw at each end when it is screwed to the body
function well(p) {
  if (p.bass) return bassShape(p, .8);
  const { twin, len, wid } = p, a = len / 2 + 1.2, b = wid / 2 + 1.2, q = opening(p, 1.2); if (p.hang !== 'body') return q; if (!twin) return slot(b * 2, b - a - 8, 0, a + 8 - b, 0, 18);
  return ends(q, e => Array.from({ length: 19 }, (_, i) => { const t = (i / 18 - .5) * 2.92; return [e * (a - .9 + 8.3 * cos(t)), e * 8.3 * sin(t)]; }));
}
// Outline of a bass pickup with its ears, gap wider all round
function bassShape({ kind, len, wid, r, ear }, gap = 0) {
  const q = rect(len + 2 * gap, wid + 2 * gap, r + gap), R = 5.7 + gap, k = q.length / 2; if (kind === 'soap') return q;
  if (kind === 'p') { const x = len / 2 - 1.05, a = Math.acos((1.05 + gap) / R); return ends(q, e => Array.from({ length: 15 }, (_, i) => { const t = (i / 7 - 1) * a; return [e * (x + R * cos(t)), e * R * sin(t)]; })); }
  const y = wid / 2 - 1.05, bump = (x, e) => { const a = Math.asin((1.05 + gap) / R); return Array.from({ length: 15 }, (_, i) => { const t = a + (PI - 2 * a) * i / 14; return [x + e * R * cos(t), e * (y + R * sin(t))]; }); };
  return [...q.slice(0, k), ...bump(ear, 1), ...bump(-ear, 1), ...q.slice(k), ...bump(-ear, -1), ...bump(ear, -1)];
}
// Ring round a pickup: a plain frame, or the metal one on the owner's guitars, with an ear at each corner
function bezel(s, { len, wid }) {
  if (s.mount !== 'metal-rings') return rect(len + 18, wid + 6.2, 4.5);
  const a = len / 2 + 9.5, b = wid / 2 + 4.4, ear = [[a, b - 7, 9], [a + 3.7, b + .4, 1.6], [a - .3, b + 4.4, 1.6], [a - 7.7, b, 9]], back = [...ear].reverse();
  return [...ear, ...back.map(([x, y, r]) => [-x, y, r]), ...ear.map(([x, y, r]) => [-x, -y, r]), ...back.map(([x, y, r]) => [x, -y, r])];
}
// Plane through the undersides of the outer strings, lowered by gap
function under(L, p, gap) {
  const [a, z] = [L.strings[0], L.strings.at(-1)], low = (t, Y) => t.at(Y)[2] - t.d / 2, xa = a.at(p.Y)[0], k = (low(z, p.Y) - low(a, p.Y)) / (z.at(p.Y)[0] - xa), v = (low(z, p.Y + 10) - low(z, p.Y - 10)) / 20;
  return (x, Y) => low(a, p.Y) + (x - xa) * k + (Y - p.Y) * v - gap;
}
// Positions under the strings along a row at distance c from the pickup's centre line
const poleX = (L, p, c) => L.strings.map(t => { let x = 0; for (let i = 0; i < 3; i++) x = (t.at(p.Y + x * sin(p.angle) + c * cos(p.angle))[0] - p.x + c * sin(p.angle)) / cos(p.angle); return x; });
const PLATED = { 'brushed-nickel': ['nickel', 'brushed'], 'brushed-stainless': ['#85837f', 'brushed'], 'brushed-black-nickel': ['blacknickel', 'brushed'], black: ['black', 'satin'], 'black-nickel': ['blacknickel', 'polished'], 'black-chrome': ['black', 'polished'], 'white-powder-coat': ['white', 'satin'] };
const cover = (o, old, p) => o.tex || old || o.id.startsWith('raw') ? film(o.id.startsWith('raw') ? { id: 'raw-nickel' } : o, old, p) : o.id === 'eliminator-red' ? plastic('#a5121a', { gloss: .8, coat: 1 }) : metal(...PLATED[o.id] || [o.id, 'polished']);
const plated = o => metal(...PLATED[o.id] || [o.id, 'polished']);
const yellowed = hex => { const c = new THREE.Color(hex); return '#' + c.lerp(new THREE.Color('#94702c'), .05 + .17 * max(c.r, c.g, c.b)).getHexString(); };
// Openings of a cover: a slot over each row of poles, one window, or a slot under every string
const openings = (L, { style, span }) => style === 'radiator' ? [1, -1].map(e => slot(12.4, .5 - span / 2, e * ROW, span / 2 - .5, e * ROW, 14)) : style === 'tv' ? [rect(span + 9, 27.4, 3.4)] : style === 'mesh' ? L.strings.map((_, i) => slot(5, i * 10.3 - span / 2, -11, i * 10.3 - span / 2, 11, 10)) : [];
// Domed pole screw, slotted right across: one half of the head, the other is the same turned round
const poleHalf = () => once('pole', () => {
  const R = 2.42, g = .42, z = (x, y) => .28 + .6 * sqrt(1 - .92 * (x * x + y * y) / (R * R));
  return remap(loft([0, .25, .5, .7, .85, .95, 1].map(t => g + (R - g) * t), y => { const X = sqrt(max(1e-6, R * R - y * y)); return [[X, -.6, 1, 0], [X, z(X, y), 1, 0], ...Array.from({ length: 11 }, (_, i) => { const x = X * cos(i / 10 * PI); return [x, z(x, y), .55 * x / (R * R) / ((z(x, y) - .28) / .6), 1]; }), [-X, z(X, y), -1, 0], [-X, -.6, -1, 0]]; }), (x, y) => [x, y]);
});
function poleScrew(b, mat, M) { for (const rz of [0, PI]) b.add(mat, poleHalf(), at(M, 0, 0, 0, { rz })); b.add(mat, lathe([[2.3, -.12], [0, -.12]], 24), M); }
// Engraved line on Fishman's pickups, from x0 to x1: straight, a smooth step of height h round (x, y), straight again. w: half its width
function stepLine(x0, x1, x, y, h, w = .4) {
  const d = h / 2.8, p = fillet([[x0, y - h / 2, 0], [x - d, y - h / 2, .36 * h], [x + d, y + h / 2, .36 * h], [x1, y + h / 2, 0]], 8), side = e => p.map(([x, y], i) => { const a = p[max(0, i - 1)], c = p[min(p.length - 1, i + 1)], l = hypot(c[0] - a[0], c[1] - a[1]); return [x + e * w * (c[1] - a[1]) / l, y - e * w * (c[0] - a[0]) / l]; });
  return [...side(1), ...side(-1).reverse()];
}
// Outline of two coils side by side in the size of one: two round ends on each side
function lobes(len, wid) {
  const r = .275 * wid, x = len / 2 - r, y = wid / 2 - r, a = Math.asin(y / r), arc = (cx, cy, u, v) => Array.from({ length: 13 }, (_, i) => [cx + r * cos(u + (v - u) * i / 12), cy + r * sin(u + (v - u) * i / 12)]);
  return [...arc(x, -y, -PI / 2, a), ...arc(x, y, -a, PI / 2), ...arc(-x, y, PI / 2, PI + a), ...arc(-x, -y, PI - a, 1.5 * PI)];
}
function addBassPickup(b, s, L, p) {
  const { kind, len, wid, r, ear } = p, { deep } = BASS[kind], M = seat(under(L, p, kind === 'soap' ? 4 : 3.4), p.x, p.Y), screw = metal(s.hw, 'polished'), rods = metal('steel', 'satin');
  if (kind === 'soap') {                                       // sealed box with a round pit for the mounting screw at each end, open to the outside
    const black = plastic('#17171a', { gloss: .34, coat: .15 }), x = p.screws / 2, R = 3.1, a = .56, pits = ends(rect(len, wid, r), e => [[e * len / 2, -e * R * sin(a)], ...Array.from({ length: 21 }, (_, i) => { const t = -a - (2 * PI - 2 * a) * i / 20; return [e * (x + R * cos(t)), e * R * sin(t)]; }), [e * len / 2, e * R * sin(a)]]);
    b.add(black, slab(pits, 5.4, { bevel: [0, .75], corner: .2, seg: 4 }), at(M, 0, 0, -5.4)); b.add(black, slab(rect(len, wid, r), deep - 5.4, { bevel: 0 }), at(M, 0, 0, -deep)); for (const e of [-1, 1]) b.screw(screw, at(M, e * x, 0, -3.6, { rz: e }), 2.7, 'phillips', 'button', 1.8);
    return;
  }
  const black = plastic('#121214', { gloss: .55 }), low = -5.6; b.add(black, slab(rect(len, wid, r), deep, { bevel: [0, .6], seg: 4 }), at(M, 0, 0, -deep));
  b.add(black, slab(bassShape(p), deep + low, { bevel: [0, .5] }), at(M, 0, 0, -deep));
  for (const [x, y] of kind === 'p' ? [[len / 2 + 1.5, 0], [-len / 2 - 1.5, 0]] : [1, -1].flatMap(e => [[ear, e * 11.56], [-ear, e * 11.56]])) b.screw(screw, at(M, x, y, low + 1.5, { rz: x + y }), 2.35, 'phillips', 'button', 1.5);
  const X = kind === 'p' ? Array.from({ length: p.rods }, (_, i) => (i - (p.rods - 1) / 2) * p.gap) : poleX(L, p, 0).flatMap(x => [x - 3.75, x + 3.75]);      // two for each string
  for (const [i, x] of X.entries()) {
    if (kind === 'j' && s.bpole === 'hex-screws') { b.add(cavity(), lathe([[2.75, .02], [2.35, .02]], 32), at(M, x)); b.screw(metal('black', 'satin'), at(M, x, 0, .12, { rz: i * 1.3 }), 2.3, 'hex', 'set', .12); }
    else { b.add(cavity(), lathe([[2.7, .02], [2.4, .02]], 32), at(M, x)); b.add(rods, remap(lathe([[2.55, -1], [2.55, .3], [0, .34]], 36, .25), (u, v) => [u, v]), at(M, x)); }
  }
}
// Box for the battery of active pickups, let into the back: a frame with four screws, a lid with a latch at its lower end
function addBattery(b, s, { x, Y, w, h }, surf) {
  const black = plastic('#151517', { gloss: .4 }), M = seat(surf.back, x, Y, 0, -1); b.add(black, slab(rect(w, h, 3.4), 2, { bevel: [0, .7], holes: [rect(w - 15, h - 13, 2)], inner: [0, .3], seg: 4 }), M); b.add(cavity(), slab(rect(w - 14, h - 12, 1), .1, { bevel: 0 }), at(M, 0, 0, .05));
  b.add(black, slab(rect(w - 15.8, h - 13.8, 1.7), 1.7, { bevel: [0, .5], seg: 4 }), M); const e = at(M, 0, -h / 2 + 11.4, 1.7); b.add(black, slab(rect(13, 5, 1.2), 1.1, { bevel: [0, .5] }), e); for (let i = -2; i < 3; i++) b.add(black, slab(rect(11, .5, .2, 0, i * .85), .25, { bevel: [0, .1] }), at(e, 0, 0, 1.05));
  for (const u of [-1, 1]) for (const v of [-1, 1]) b.screw(metal('black', 'satin'), at(M, u * (w / 2 - 3.9), v * (h / 2 - 3.7), 2.5, { rz: u + 2 * v }), 2.1, 'phillips', 'button', .7);
}
const plateTop = s => /6-saddles/.test(s.bridge) ? 2.4 : 1.4;      // of a Tele bridge
function addPickup(b, s, L, p, surf) {
  if (p.bass) return addBassPickup(b, s, L, p);
  const { len, wid, span, twin, shut, small, core, bar, style, open, hang } = p, fishman = s.pu === 'fishman-style', deck = style === 'tele bridge', M = deck ? place(p.x, p.Y, plateTop(s) + 4.2, { rz: p.angle }) : seat(under(L, p, p.role === 'neck' ? 3.3 : 2.8), p.x, p.Y, p.angle), hw = metal(s.hw, 'polished'), black = plastic('#101012', { gloss: .7 }), nickel = metal('nickel', 'brushed'), out = p.role === 'bridge' ? -1 : 1;
  const old = o => s.aged === 'aged' && !!o.age, vinyl = (o, gloss) => old(o) ? plastic(yellowed(o.c[0]), { gloss: gloss - .32 }) : plastic(o.c[0], { gloss });
  // g: a shape d high, its top at z and its middle at y. Patterns carry on over the edges and from bobbin to bobbin
  const put = (mat, g, d, z = 0, y = 0) => b.add(mat, remap(g, (x, v, h, nx, ny) => [x + nx * (d - h), v + y + ny * (d - h)]), at(M, 0, y, z - d)), dark = (r, x, y, z = 0) => b.add(cavity(), lathe([[r, .02], [0, .02]], 24), at(M, x, y, z));
  const coils = open || style === 'radiator' || style === 'tv', top = coils && !open ? -1 : 0, rail = open && !core && /rails/.test(s.poles), blades = rail && s.poles === 'double-rails', bobbin = e => { if (!core) return opt(s, e === out ? 'bobOut' : 'bobIn'); const { c } = opt(s, 'puCore'); return { c: [c[+(e !== out)] || c[0]] }; };
  const groove = (hex, g, z, y = 0) => b.add(plastic('#' + new THREE.Color(hex).multiplyScalar(.3).getHexString(), { gloss: .3 }), g, at(M, 0, y, z)), gap = L.n % 2 ? 15.45 : 10.3;      // the floor under engraved lines; between which poles they step up
  const ROW2 = .245 * wid, rows2 = { rails: [[1, 'rail'], [-1, 'rail']], screws: [[1, 'screw'], [-1, 'screw']], split: [[1, 'screw', i => i > 2], [-1, 'screw', i => i < 3]], hex: [[out, 'screw'], [-out, 'bolt']] }[s.rods]?.map(([e, ...k]) => [e * ROW2, ...k]);
  const face = small ? lobes(len, wid) : bar ? notched(len, wid, p.r) : rect(len, wid, p.r), slots = small && s.rods === 'rails' ? rows2.map(([y]) => slot(2, -span / 2 - 4.6, y, span / 2 + 4.6, y)) : [];
  if (coils) for (const e of [1, -1]) {                        // bobbins, one half millimetre behind the openings of a cover
    const c = e * ROW, o = bobbin(e), marked = core && e < 0, mat = o.tex ? film(o, false, p) : vinyl(o, .86), x = poleX(L, p, c), coil = w => blades ? rect(span + w, w, 3) : slot(w, -span / 2, 0, span / 2, 0, 22);
    put(mat, slab(coil(17.4), 1.7, { bevel: [.5, .7], seg: 4, holes: marked ? [stepLine(-span / 2 - 3.8, span / 2 + 4.4, gap, -.4, 12)] : [], inner: [0, .1] }), 1.7, top, c); if (marked) groove(o.c[0], slab(coil(15.4), .1, { bevel: 0 }), -.6, c); if (!rail && !core) for (const k of [0, L.n - 2]) dark(.6, (x[k] + x[k + 1]) / 2, c, top);
    if (open) { put(mat, slab(coil(17.4), 1.6, { bevel: .5 }), 1.6, -7.8, c); b.add(cavity(), slab(coil(15), 6.3, { bevel: 0 }), at(M, 0, c, -7.9)); }
  }
  if (open) {                                                  // one band of cloth tape around both coils, steel base
    b.add(tape(), slab(rect(len - 1.4, wid - 1.4, 8), 6.2, { bevel: 0, holes: [rect(len - 2.6, wid - 2.6, 7.4)] }), at(M, 0, 0, -7.85)); b.add(black, slab(rect(len - 9, 30, 1), 3.6, { bevel: .2 }), at(M, 0, 0, -13)); b.add(core ? black : nickel, slab(rect(len + .5, 36.8, 3.2), 1, { bevel: .2 }), at(M, 0, 0, -13.9));
  } else if (style === 'active') {
    const o = opt(s, 'puSolid'), hard = HARD.test(o.id), d = bar ? 6.5 : 15, mat = hard ? plastic(o.c[0], { gloss: .5, coat: .35 }) : plated(o); put(mat, slab(face, d, { bevel: [0, hard ? 1.9 : 1.6], seg: 6 }), d); if (bar) put(mat, slab(rect(len, wid, p.r), 8.6, { bevel: 0 }), 8.6, -6.4);
  } else if (style === 'modern' || style === 'classic') {      // plastic with a fine grain, or a metal cap on a black housing; the Classic with a row of screws
    const o = opt(s, 'puSolid'), hard = HARD.test(o.id), t = hard && !bar ? 15 : 6.5, old = style === 'classic', x = len / 2 - 1.6, line = old ? stepLine(-x, x, -19.5, 8, 14.4).map(q => q.map(v => -out * v)) : stepLine(-x, x, 0, 0, bar ? 13.4 : 16.7);
    put(hard ? plastic(o.c[0], { gloss: .4 }) : plated(o), slab(bar ? face : rect(len, wid, 3.6), t, { bevel: [0, 1], inner: [0, .1], holes: [line, ...old ? poleX(L, p, out * ROW).map(x => circle(2.95, x, out * ROW)) : []], seg: 5 }), t); groove(hard ? o.c[0] : '#38342f', slab(bar ? notched(len - 2, wid - 2, 3, 4.4) : rect(len - 2, wid - 2, 3), .1, { bevel: 0 }), old ? -1 : -.6);
    if (t < 15) b.add(plastic(hard ? o.c[0] : '#131315', { gloss: .4 }), slab(rect(len - .3, wid - .3, 3.5), 8.6, { bevel: 0 }), at(M, 0, 0, -15));
  } else if (twin) {
    const o = opt(s, 'puMetal'); put(cover(o, old(o), p), slab(rect(len, wid, p.r), 15, { bevel: [0, 1.6], inner: [0, .22], holes: openings(L, p), seg: 6 }), 15);
    if (style === 'mesh') b.add(/gold/.test(o.id) ? weave() : shell('tortoise'), slab(rect(len - 4, wid - 4, 2), .4, { bevel: 0 }), at(M, 0, 0, -1.2));
  } else if (style === 'tele neck') b.add(!shut ? hw : fishman ? metal('chrome', 'polished') : plastic('#17171a', { gloss: .5, coat: .35 }), slab(face, 15, { bevel: [0, 1.8], seg: 7 }), at(M, 0, 0, -15));
  else if (deck) {                                             // flat bobbin over a coil wrapped in cord, held by three screws in the bridge plate
    put(shut ? plastic('#17171a', { gloss: .5, coat: .35 }) : vinyl(opt(s, 'puSingle'), .5), slab(face, 2.4, { bevel: [.3, .3], holes: slots.length ? slots : small || shut ? [] : [circle(1.7)], inner: [0, .15] }), 2.4); b.add(tape(), slab(rect(len - 5, wid - 5, 8), 12, { bevel: 0 }), at(M, 0, 0, -14.4)); b.add(cavity(), slab(rect(len + 2.4, wid + 2.4, 12), .25, { bevel: 0 }), place(p.x, p.Y, .05, { rz: p.angle }));      // the last one: the dark gap in the plate
    for (const [x, y] of [[0, 14.9], [-22.3, -14.9], [22.3, -14.9]]) oval(b, s, at(M, x, y, -4.2), 3, x);
  } else {
    const x = len / 2 - 5.4, o = opt(s, shut && !fishman && /h/.test(s.puLay) ? 'puSolid' : 'puSingle'), line = shut && fishman; put(shut ? plastic(o.c[0], { gloss: .5, coat: .35 }) : vinyl(o, .62), slab(face, 15, { bevel: [0, small ? .9 : 1.4], seg: 6, holes: line ? [stepLine(-x, x, gap, 0, 12)] : slots, inner: [0, .1] }), 15);
    if (line) groove(o.c[0], slab(rect(len - 3, wid - 3, 7.4), .1, { bevel: 0 }), -.6);
  }
  // poles: rows at c from the middle
  const rows = style === 'tele neck' || shut && !fishman || style === 'modern' ? [] : small ? rows2 : !twin ? [[0, 'rod']] : style === 'open-core-modern' ? [[ROW, 'rail'], [-ROW, 'rail']] : shut ? [[out * ROW, 'screw'], ...core ? [[-out * ROW, 'slug']] : []] : style === 'mesh' || s.poles === 'none' ? [] : s.poles === 'screws-and-slugs' ? [[out * ROW, 'screw'], ...style === 'covered' ? [] : [[-out * ROW, 'slug']]] : [1, -1].map(e => [e * ROW, { screws: 'screw', 'hex-bolts': 'bolt', rails: 'rail', 'double-rails': 'blades' }[s.poles]]);
  const pole = small || style === 'open-core-classic' ? metal('nickel', 'polished') : !twin ? metal('steel', 'satin') : style === 'classic' ? s.puSolid.startsWith('brushed') ? metal('nickel', 'polished') : plated(opt(s, 'puSolid')) : s.poleCol === 'burnt-chrome' ? burntPole() : metal(...PLATED[s.poleCol] || [s.poleCol, 'polished']);
  for (const [c, kind, which = () => true] of rows) {
    if (kind === 'blades') { for (const e of [-2.1, 2.1]) b.add(s.poleCol === 'nickel' ? metal('steel', 'polished') : pole, slab(rect(span + 4, 1, .4), 2.2, { bevel: [0, .3] }), at(M, 0, c + e, -1.4)); continue; }
    if (kind === 'rail') {
      if (small) b.add(metal('black', 'satin'), slab(slot(1.9, -span / 2 - 4.6, c, span / 2 + 4.6, c), 2, { bevel: 0 }), at(M, 0, 0, -2.3)); else if (core) b.add(pole, slab(slot(3.4, -span / 2, c, span / 2, c), 1.6, { bevel: [0, .12] }), at(M, 0, 0, -1.5));
      else b.add(s.poleCol === 'nickel' ? metal('steel', 'satin') : pole, slab(rect(span + 6, 2.6, .9), 2.2, { bevel: [0, .5] }), at(M, 0, c, -1.6)); continue;
    }
    poleX(L, p, c).forEach((x, i) => {
      if (!which(i)) return;
      if (small) { dark(2, x, c); return kind === 'bolt' ? b.screw(metal('black', 'satin'), at(M, x, c, .3, { rz: i * 2.4 }), 1.85, 'hex', 'set', 1.2) : poleScrew(b, pole, at(M, x, c, -.15, { rz: i * 2.4, s: [.76, .76, .76] })); }
      if (style === 'classic') return poleScrew(b, pole, at(M, x, c, -.75, { rz: i * 2.4 }));
      dark(kind === 'rod' || kind === 'slug' ? 2.62 : 2.75, x, c, top); const at0 = (z, rz = i * 2.4) => at(M, x, c, z, { rz });
      if (kind === 'screw') return poleScrew(b, pole, at0(top ? top + .5 : -.05)); if (kind === 'bolt') return b.screw(pole, at0(top + (top ? 1.6 : 1.1)), 2.5, 'hex', 'cap', 1.7);
      const h = twin ? .15 : deck || shut ? .06 : [.5, .7, 1, 1.05, .45, .6][(i + 12 - L.n) % 6], brushed = twin && s.poleCol === 'nickel'; b.add(brushed ? nickel : pole, remap(lathe([[2.4, -1], [2.4, h], [0, h + .04]], 32, .22), (u, v) => brushed ? [Math.atan2(v, u) * 2, hypot(u, v)] : [u, v]), at0(top, 0));
    });
  }
  if (hang === 'guard') for (const e of [-1, 1]) { const [q] = turn(p, [[e * (len / 2 + (twin ? 4.8 : 3.5)), 0]]); oval(b, s, seat(surf.top, ...q, 0, 1, GUARD), 2.4, e); }
  else if (hang === 'ring') {
    const h = p.role === 'neck' ? 4.5 : 6.5, w = len / 2 + 5, R = seat(surf.top, p.x, p.Y, p.angle), solid = s.mount === 'metal-rings', d = solid ? wid / 2 + .9 : wid / 2 - .5, g = slab(bezel(s, p), h, { bevel: [0, solid ? .7 : 1], holes: [rect(len + 1.6, wid + 1.6, p.r + .8)], seg: 4 });
    const low = (x, y) => { const t = min(1, max(0, (abs(x) + abs(y) - len / 2 - wid / 2 - 9.5) / 8)); return 1 - .62 * t * t * (3 - 2 * t); };      // the ears slope down to the body
    b.add(solid ? metal(s.hw, /black/.test(s.hw) ? 'satin' : 'polished') : plastic(opt(s, 'mount').c[0], { gloss: .6 }), solid ? warp(refine(g, (p, q) => hypot(p[0] - q[0], p[1] - q[1]) > 2.5 && low((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) < 1), (x, y, z) => [x, y, z * low(x, y)]) : g, R);
    for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0]]) if (y || twin) if (solid && !y) b.screw(metal('nickel', 'polished'), at(R, x * (len / 2 + 4.5), 0, h + .9, { rz: x }), 2, 'phillips', 'button', .9); else oval(b, s, at(R, x * (solid ? len / 2 + 6.3 : w), y * d, h), y ? solid ? 1.8 : 1.6 : 1.9, x + y);
  } else if (bar) for (const e of [-1, 1]) b.screw(hw, at(M, e * (len / 2 - 3.2), 0, -4.9, { rz: e }), 2.4, 'phillips');
  else if (hang === 'body') for (const e of [-1, 1]) {          // feet bent down from the base (single coils: a fibre plate), with the mounting screw and its spring
    const x = e * (len / 2 + 4.4), foot = twin && !shut ? nickel : twin && !core && HARD.test(s.puSolid) ? plastic(opt(s, 'puSolid').c[0], { gloss: .4 }) : black;
    b.add(foot, slab([[-2, -6.4], [5, -6.4, 1.5], [8, -4, 1.5], [8, 4, 1.5], [5, 6.4, 1.5], [-2, 6.4]].map(([x, y, r]) => [len / 2 + x, y, r]), .9, { bevel: .15 }), at(M, 0, 0, -20, { rz: e < 0 ? PI : 0 })); if (twin) b.add(foot, box(.9, 12.8, 6.2, .3), at(M, e * (len / 2 - .2), 0, -16.9));
    b.screw(hw, at(M, x, 0, -17.6, { rz: e }), 2.4, 'phillips'); b.add(metal('steel'), spring(2.9, .6, 7, 4, 10), at(M, x, 0, -27));
  }
}

// ---- controls ----
const domed = (r, t, up = .05) => remap(lathe([[r, t], [0, t + up]], 64), (x, y) => [x, y]);
// Digits as strokes [x, y, corner radius] in a box 6 wide and 10 high
const DIGITS = {
  0: [[[3, 10], [.2, 10, 2.9], [.2, 0, 2.9], [5.8, 0, 2.9], [5.8, 10, 2.9], [3, 10]]], 1: [[[1.4, 7.9], [3.4, 10], [3.4, 0]]], 2: [[[.4, 7.6], [.4, 10, 2.5], [5.6, 10, 2.6], [5.6, 5.6, 3], [.2, 0], [5.8, 0]]],
  3: [[[.4, 8.2], [.8, 10, 2.1], [5.5, 10, 2.3], [5.5, 5.4, 2.3], [2.6, 5.4]], [[2.6, 5.4], [5.8, 5.4, 2.7], [5.8, 0, 2.7], [.2, 0, 2.6], [.2, 2]]], 4: [[[4.4, 0], [4.4, 10], [.1, 2.9], [6, 2.9]]],
  5: [[[5.3, 10], [1, 10], [.6, 5.6], [2.2, 6.4, 1.6], [5.8, 6.4, 2.9], [5.8, 0, 2.9], [.2, 0, 2.7], [.2, 1.8]]], 6: [[[5.2, 9.4], [3.2, 10.4, 2], [.2, 8.2, 4], [.2, 0, 2.9], [5.8, 0, 2.9], [5.8, 6.1, 2.9], [.2, 6.1, 2.9], [.2, 3.6]]], 7: [[[.2, 10], [5.8, 10], [2.2, 0]]],
  8: [[[3, 5.5], [.6, 5.5, 2.2], [.6, 10, 2.2], [5.4, 10, 2.2], [5.4, 5.5, 2.2], [3, 5.5]], [[3, 5.5], [.2, 5.5, 2.7], [.2, 0, 2.7], [5.8, 0, 2.7], [5.8, 5.5, 2.7], [3, 5.5]]],
};
DIGITS[9] = DIGITS[6].map(q => q.map(([x, y, r]) => [6 - x, 10 - y, r]));
// The numbers 1 to 10 printed on a cone z(r), standing with their feet outwards. flip -1: for a guitar that is mirrored later
const numbers = (z, r0, high, flip) => once(`numbers${flip}`, () => {
  const pos = [], nor = [], idx = [], k = high / 10, w = .19;
  for (let i = 1; i <= 10; i++) for (const [j, d] of [...i + ''].entries()) for (const q of DIGITS[d]) {
    const a = (-60 + 33 * (i - 1)) * PI / 180, p = rounded(q.map(([x, y, r]) => [(x - 3 + (i > 9 ? j * 7 - 4.4 : 0)) * k, (y - 5) * k, (r || 0) * k]), .05, false);
    p.forEach((v, n) => { for (const e of [1, -1]) { const x = v.x + e * w * v.nx, r = r0 - v.y - e * w * v.ny, t = a + flip * x / r0, s = (z(r + .05) - z(r - .05)) * 10, l = hypot(1, s); pos.push(r * cos(t), r * sin(t), z(r) + .03); nor.push(-s / l * cos(t), -s / l * sin(t), 1 / l); } if (n) { const c = pos.length / 3 - 4; idx.push(...flip > 0 ? [c, c + 2, c + 3, c, c + 3, c + 1] : [c, c + 3, c + 2, c, c + 1, c + 3]); } });
  }
  return geo(pos, nor, pos.flatMap((v, i) => i % 3 < 2 ? [v] : []), idx);
});
// Strat knob: a skirt with numbers, a grip with fine ribs that narrows upwards
const SKIRT = { r: 13, z: r => 2.5 + 3.9 * max(0, (12.9 - r) / 4) ** 1.5 };
function numbered(b, s, m, z0) {
  const c = opt(s, 'knob').c[0], mat = plastic(c, { gloss: .72 }), { r, z } = SKIRT, lift = at(m, 0, 0, z0 - .8);
  b.add(mat, lathe([[3, .8], [r - .3, .8], [r, 1.2], [r, 2.1], [12.9, 2.5], ...[12.4, 11.8, 11, 10.2, 9.5, 8.9].map(r => [r, z(r)]), [8.9, 6.6]], 72, .2), lift);
  b.add(mat, warp(knurled(8.75, 9.6, { type: 'straight', pitch: .8, depth: .2, ends: .3 }), (x, y, h) => { const k = 1 - .1 * h / 9.6; return [x * k, y * k, h]; }), at(lift, 0, 0, 6.2)); b.add(mat, lathe([[7.7, 15.6], [7.75, 16.1], [7.1, 16.7], [6, 16.75], [0, 16.6]], 64, .35), lift);
  b.add(plastic({ 'numbered-white': '#4a4a4c', 'numbered-black': '#e9e6dc' }[s.knob] || '#8d7350', { gloss: .6 }), numbers(z, 10.75, 2.5, s.hand === 'left-handed' ? -1 : 1), lift);
}
const dome = (r, z0, z1, n = 2.4, k = 14) => Array.from({ length: k + 1 }, (_, i) => { const t = i / k * PI / 2; return [r * cos(t) ** (2 / n), z0 + (z1 - z0) * sin(t) ** (2 / n)]; });      // from the side at height z0 over a round shoulder to the top
// Metal knob, 19 mm wide, after Gotoh's VK1-19: diamond knurling two thirds up, a slotted screw in the side, a polished dome. flat: the barrel of a Tele, also the one with an inlay in its top
function metalKnob(b, s, m, z0, flat, inlay) {
  const r = 9.5, hw = bright(s), up = 1.7, grip = flat ? 13.4 : 12.2, S = at(m, 0, 0, z0 + 8, { rz: -PI / 2 }).multiply(place(r - .02, 0, 0, { ry: PI / 2 }));
  b.add(hw, lathe([[7.8, 1.2], [7.8, 0], [r - .7, 0], [r - .36, .35], [r - .36, .6]], 64, .1), at(m, 0, 0, z0)); b.add(hw, knurled(r, (grip - .3) / up, { pitch: 1.42, depth: .37, ends: .12 }), at(m, 0, 0, z0 + .3, { s: [1, 1, up] }));
  b.add(hw, lathe(!flat ? [[r - .4, grip - .5], [r - .3, grip - .2], ...dome(r, grip + .1, 18.4)] : inlay ? [[r - .4, grip - .5], [r, grip + .1], [r, 16.5], [r - .9, 17.3], [r - 1.5, 17.3], [r - 1.6, 16.9]] : [[r - .4, grip - .5], [r, grip + .1], [r, 16], [r - .5, 17], [r - 1.6, 17.55], [4, 17.95], [0, 18]], 72, inlay ? .2 : .5), at(m, 0, 0, z0));
  if (inlay) b.add(shell(inlay), domed(r - 1.55, z0 + 17.05, .25), m);
  b.add(hw, lathe([[2.2, -1], [2.2, -.05], [2.1, .06], [1.75, .06], [1.68, -.4]], 32, .06), S); b.add(cavity(), lathe([[1.7, -.3], [0, -.3]], 24), S); b.screw(metal('steel', 'satin'), at(S, 0, 0, -.08, { rz: .9 }), 1.55, 'slot', 'set', .5);
}
function knob(b, s, M, spin, flat) {
  const k = s.knob, r = 9.5, z0 = .8, h = 15.6, t = z0 + h, m = at(M, 0, 0, 0, { rz: spin }), mark = (mat, r0, z0, r1, z1) => { const d = .42 * (r1 - r0); b.add(mat, slab(slot(.65, 0, -d, 0, d), .2, { bevel: [0, .05] }), at(m, 0, (r0 + r1) / 2, (z0 + z1) / 2 - .14, { rx: Math.atan2(z1 - z0, r1 - r0) })); };      // indicator line, laid on the slope between two points of the top
  b.add(metal('steel'), lathe([[6.6, 0], [6.6, .5], [3, .6], [3, z0 + .4]], 40), m);
  if (/numbered/.test(k)) return numbered(b, s, m, z0);
  if (/metal/.test(k)) { const inlay = /abalone/.test(k) ? 'abalone' : /pearl/.test(k) && 'pearl'; return metalKnob(b, s, m, z0 - .2, flat || inlay, inlay); }
  if (k === 'black-ribbed') { const mat = plastic('#161618', { gloss: .3 }); b.add(mat, knurled(9.3, 13.4, { type: 'straight', pitch: 2.1, depth: .85, ends: .5 }), at(m, 0, 0, z0)); return b.add(mat, remap(lathe([[9.1, z0 + 12.7], [9.3, z0 + 13.3], [9.2, z0 + 14.6, 1], [7.6, z0 + 16.3, 2.2], [0, z0 + 16.5]], 72, .4), (x, y) => [x, y]), m); }
  if (k === 'black-no-line') return b.add(metal('black', 'satin'), lathe([[2, z0], [8.7, z0], [9.3, z0 + .6], [9.05, 14.6], [8.75, 15.5], [7.9, 16.1], [5, 16.35], [0, 16.45]], 80, .7), m);
  if (/plastic/.test(k)) {
    const m1 = plastic(opt(s, 'knob').c[0], { gloss: .78 });
    b.add(m1, lathe([[2, z0], [r - .2, z0], [r + .35, z0 + .5], [r + .35, z0 + 1.4], [r - .3, z0 + 2]], 64), m); b.add(m1, knurled(r, h - 4.2, { type: 'straight', pitch: 1.35, depth: .4, ends: .4 }), at(m, 0, 0, z0 + 1.6));
    b.add(m1, lathe([[r - .4, t - 2.9], [r - .1, t - 2.5], [r - .4, t - 1.3], [r - 1.6, t - .35], [r * .5, t + .1], [0, t + .25]], 64, .3), m); mark(plastic(k === 'black-plastic' ? '#eeece4' : '#17171a'), r * .5, t + .12, r - 1.6, t - .33);
  } else {
    const wood = woodMaterial(k === 'ebony' ? k : Object.keys(WOODS).find(w => /tamarind/.test(w)), { region: [-28, -28, 56, 56], finish: 'satin', ppm: 22 });
    b.add(wood, remap(lathe([[2, z0], [r - 1, z0], [r - .1, z0 + .9], [r + .1, z0 + 3], [r - .1, t - 3], [r - .7, t - 1.2], [r - 2.4, t - .1], [r * .4, t + .35], [0, t + .45]], 64, .5), (x, y, z, nx, ny) => [x + nx * (t - z), y + ny * (t - z)]), m); mark(plastic('#eeece4'), r * .4, t + .37, r - 2.4, t - .08);
  }
}
// Two knobs on one axis, a flat one with a slimmer one on top
function stacked(b, s, M, spin) {
  const k = s.knob, c = opt(s, 'knob').c?.[0], wood = /tamarind|ebony/.test(k), mat = wood ? woodMaterial(k === 'ebony' ? k : Object.keys(WOODS).find(w => /tamarind/.test(w)), { region: [-28, -28, 56, 56], finish: 'satin', ppm: 22 }) : k === 'black-no-line' ? metal('black', 'satin') : k === 'black-ribbed' ? plastic(c, { gloss: .3 }) : c ? plastic(c, { gloss: .78 }) : bright(s);
  b.add(metal('steel'), lathe([[6.6, 0], [6.6, .5], [3, .6], [3, 1.2]], 40), M);
  [[9.7, .8, 6.4], [6.4, 8, 9.4]].forEach(([r, z0, h], i) => {
    const m = at(M, 0, 0, z0, { rz: spin + i }), g = wood ? lathe([[2, 0], [r - .6, 0], [r, .6], [r, h - .6]], 64, .3) : knurled(r, h, c ? k === 'black-ribbed' ? { type: 'straight', pitch: 2.1, depth: .8, ends: .5 } : { type: 'straight', pitch: 1.1, depth: .3, ends: .4 } : { pitch: 1.15, depth: .33, ends: .5 });
    b.add(mat, g, m); b.add(mat, remap(lathe([[r - .1, h - .75], [r - .7, h - .1], [r - 1.4, h + .1], [0, h + .25]], 64, .3), (x, y) => [x, y]), m); if (i && !/no-line|ribbed/.test(k)) b.add(plastic(c && !/black/.test(k) || !c && !wood && !/black/.test(s.hw) ? '#17171a' : '#eeece4'), slab(slot(.65, 0, -1.6, 0, 1.6), .2, { bevel: [0, .05] }), at(m, 0, 3.2, h + .07));
  });
}
const arc = (x, y, r, a, b, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [x + r * cos(t), y + r * sin(t)]; });
// Thickness of what lies on the wood at a point: the metal plate of a Tele, the pickguard or nothing
const skin = (L, { x, Y }) => L.plate && within(plateShape(L.plate), x, Y) ? PLATE : L.guard && within(L.guard.outline, x, Y) ? GUARD : 0;
const blade = L => /blade/.test(L.switch.type), SCREWS = 20.65, LEAN = .52;      // half the distance between its screws; the lever stands in its last position
const bladeSlot = L => turn(L.switch, slot(2.2, -13.6, 0, 13.6, 0));
function addSwitch(b, s, L, M) {
  const hw = metal(s.hw, 'polished'), steel = metal('steel', 'polished'), tip = opt(s, 'tipCol').c[0] ? plastic(opt(s, 'tipCol').c[0], { gloss: .8 }) : bright(s);
  if (!blade(L)) {                                                    // toggle: washer, knurled nut, threaded bushing, bat lever with a cap that widens upwards
    const B = at(M, 0, 0, 3.4, { ry: .3 });
    b.add(hw, lathe([[9.6, 0], [9.6, .8], [5, .8]], 56, .3), M); b.add(hw, knurled(7.6, 2.8, { type: 'straight', pitch: .9, depth: .25, ends: .35 }), at(M, 0, 0, .8)); b.add(hw, lathe([[5.7, 3.4], [5.7, 4.2], [5.2, 4.7], [3.7, 4.7], [2.6, 3.2]], 40), M);
    b.add(hw, lathe([[2, -1], [1.6, 9]], 24), B); b.add(tip, lathe([[1.6, 6.4], [3.2, 6.4, .6], ...arc(1.1, 18.2, 3.65, -.14, PI / 2), [0, 21.95]], 40, .1), B); return;
  }
  const B = at(M, 0, 0, -18, { ry: LEAN }), on = skin(L, L.switch);
  if (on) {      // screws, and the frame of the switch, which shows in the slot. In bare wood it is held from behind
    for (const x of [-SCREWS, SCREWS]) oval(b, s, at(M, x), 2.7, x, on === PLATE && hw);
    b.add(metal('steel', 'satin'), slab(rect(47, 9, 1), 1, { bevel: .1, holes: [slot(1.3, -14.6, 0, 14.6, 0)] }), at(M, 0, 0, -on - 1.1));
  }
  b.add(steel, box(5, 1, 24, .2), at(B, 0, 0, 20));
  // the round top hat of a Tele, or the tapered tip of a Strat
  b.add(tip, s.shape === 'telecaster' ? lathe([[1.4, .4], [4.9, .4], [5.5, 1], [6.1, 8.6], [6.1, 10.2], [5.6, 10.8], [4.9, 10.8], [4.6, 11.3], [0, 11.5]], 48, .3) : lathe([[1.4, .6], ...arc(1.35, 3.05, 3.05, -PI / 2, .2), ...arc(0, 12.5, 2.5, .2, PI / 2)], 40, .1), at(B, 0, 0, 25.5));
}
function addMini(b, s, M, i) {
  const hw = metal(s.hw, 'polished');
  if (s.mini === 'kill') { b.add(hw, lathe([[8.4, 0], [8.4, 1.3], [7.7, 2.2], [6.7, 2.2], [6.5, 1.5]], 56, .3), M); b.add(led(), lathe([[6.55, 1.6], [5.25, 1.9]], 56), M); b.add(hw, lathe([[5.3, 1.2], [5.3, 2.9], [4.7, 3.3], [2.5, 3.05], [0, 2.95]], 56, .3), M); return; }
  b.add(hw, lathe([[5.6, 0], [5.6, .5], [3, .5]], 36), M); b.add(hw, nut(8, 2, 2.9), at(M, 0, 0, .5));
  b.add(hw, lathe([[2.95, .5], [2.95, 3.1], [2.65, 3.35], [2.95, 3.6], [2.65, 3.85], [2.95, 4.1], [2.6, 4.6], [1.7, 4.6], [1.5, 3.6]], 32, .06), M); b.add(hw, lathe([[1.15, -1], [1.3, 3], [1.9, 7.5], [1.75, 9.6], [0, 10.3]], 24, .5), at(M, 0, 0, 4, { ry: i % 2 ? -.24 : .24 }));
}

// ---- output jacks ----
// 1/4" jack from outside: washer, hex nut, threaded bushing, dark hole
function socket(b, mat, M, washer = true) {
  if (washer) b.add(mat, lathe([[7.9, -.4], [7.9, .7], [4.6, .7]], 48, .25), M); b.add(mat, nut(12.7, 2.4, 4.6), at(M, 0, 0, .7, { rz: .2 }));
  b.add(metal('steel', 'polished'), lathe([[4.6, .7], [4.6, 3.3], [4.3, 3.55], [4.6, 3.8], [4.3, 4.05], [4.6, 4.3], [4.2, 4.7], [3.4, 4.7], [3.2, 4.4], [3.2, .2]], 40, .06), M); b.add(cavity(), lathe([[3.25, .8], [0, .8]], 28), M);
}
// The round cup of a Tele, over the hole in the edge
function cup(b, mat, M) { b.add(mat, lathe([[12.4, -1.5], [12.4, .8], [11.6, 2.2], [10.2, 2.6], [9.4, 2.2], [8.9, 1.2], [8.6, .4], [4, .4]], 72, .6), M); socket(b, mat, at(M, 0, 0, -.2)); }
// Boat plate of a Strat, measured on a photo, x towards the tip. half, wide: its outline, a sine series through its half widths. The cup in it runs from x0 to x1, 2 w wide with corners of radius c; the wall that holds the jack leans back by tilt, from its foot the floor rises straight to the tip
const BOAT = { half: 41.5, wide: [16.31, 1.44, .59, .27], x0: -16.8, x1: 32.9, w: 11.6, c: 3, up: .487, tilt: .6, top: 1.2 };
// Height of the cup: a U across, square at the wall and round at the tip; above 0 outside
function cupDepth(x, y) {
  const { x0, x1, w, c, up, tilt } = BOAT, wall = (x - x0) / Math.tan(tilt), floor = (x1 - x) * up, k = 5; if (wall <= 0) return -wall; if (floor <= 0) return -floor;
  const t = max(0, (x + 3) / (x1 + 3)), half = t ? w * sqrt(1 - t * t) : w - c + sqrt(c * c - max(0, x0 + c - x) ** 2), d = min(wall, floor) - max(0, k - abs(wall - floor)) ** 2 / (4 * k); return d * (abs(y / half) ** (2 + 5 * (1 - t) ** 2) - 1);
}
// Outline of the plate, and for each of its points the one of the cup's rim in front of it
const boatLines = () => once('boat', () => {
  const { half, wide } = BOAT, P = Array.from({ length: 240 }, (_, i) => { const a = i / 240 * TAU; return [-half * cos(a), -wide.reduce((w, b, k) => w + b * sin((k + 1) * a), 0)]; }), cx = 4;
  return { P, Q: P.map(([x, y]) => { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; cupDepth(cx + (x - cx) * m, y * m) < 0 ? a = m : b = m; } return [cx + (x - cx) * a, y * a]; }) };
});
// The pressing: the cup, its rim rolled over by R into the flat, the edge of the plate
const boat = () => once('boat mesh', () => {
  const { P, Q } = boatLines(), { x0, x1, top } = BOAT, n = P.length, R = 2, e = .02, out = grow(P, 1), away = grow(Q, 1), six = [0, 1, 2, 3, 4, 5, 6];
  const rim = Q.map(([x, y], i) => { const u = away[i][0] - x, v = away[i][1] - y, a = Math.atan(-10 * cupDepth(x - .1 * u, y - .1 * v)); return { x, y, u, v, a, T: R * Math.tan(a / 2) }; }), roll = f => rim.map(({ x, y, u, v, a, T }) => { const w = a * f, d = T - R * sin(w); return [x + d * u, y + d * v, top - R + R * cos(w), -u * sin(w), -v * sin(w), cos(w)]; });
  const cup = (E => k => E.map(([ex, ey]) => { const m = min(x1 - 13, max(x0 + 9, ex)), x = m + (ex - m) * k, y = ey * k; return [x, y, top + cupDepth(x, y), cupDepth(x - e, y) - cupDepth(x + e, y), cupDepth(x, y - e) - cupDepth(x, y + e), 2 * e]; }))(roll(1));
  const rows = [...[0, .2, .38, .52, .64, .74, .82, .88, .93, .97].map(cup), ...six.map(i => roll(1 - i / 6)), P.map((p, i) => [(p[0] + Q[i][0]) / 2, (p[1] + Q[i][1]) / 2, top, 0, 0, 1]),
    ...six.map(i => i * PI / 12).map(a => P.map(([x, y], i) => { const u = out[i][0] - x, v = out[i][1] - y, d = sin(a) - 1; return [x + d * u, y + d * v, top - 1 + cos(a), u * sin(a), v * sin(a), cos(a)]; })), P.map(([x, y], i) => [x, y, -.3, out[i][0] - x, out[i][1] - y, 0])].flat();
  const idx = []; for (let a = n; a < rows.length; a++) { const b = a % n === n - 1 ? a - n + 1 : a + 1; idx.push(a - n, a, b, a - n, b, b - n); }
  return geo(rows.flatMap(v => v.slice(0, 3)), rows.flatMap(v => { const l = hypot(v[3], v[4], v[5]); return [v[3] / l, v[4] / l, v[5] / l]; }), rows.flatMap(v => [v[0], v[1]]), idx);
});
function addBoat(b, s, M) {
  const { x0, top, tilt } = BOAT, mat = metal(s.hw, 'polished'), d = 10.4; b.add(mat, boat(), M);
  socket(b, mat, at(at(M, x0 + d * sin(tilt), 0, top - d * cos(tilt), { ry: PI / 2 - tilt }), 0, 0, -.5, { rz: -.17 }), false); for (const x of [-35, 37.2]) oval(b, s, at(M, x, 0, top), 2.8, x);
}
// Pressed teardrop plate for the back: a straight leaning wall with the jack, and a trough that rises from there to the narrow end (+x), where the plug leaves
const JACK = { x0: -8.8, x1: 30, end: 5.5, taper: .119, tilt: .57, top: 1.2 };
// Height of the pressing at (x, y), 0 on the flat, and d: the distance inwards from the outline of the trough's mouth. The corners at the wall have a radius of 2 at every depth
function pressed(x, y) {
  const { x0, x1, end, taper, tilt } = JACK, { tan, exp, atan } = Math, t = x1 - end - x, v = abs(y), c = sqrt(1 - taper * taper), side = end - (t * c + v * taper > 0 ? v * c - t * taper : hypot(t, v)), wall = x - x0, a = .14, b = tan(tilt);      // a, b: how far side and wall come in per mm of depth
  const A = 2 - side, B = 2 - wall, p = max(0, A), q = max(0, B), l = hypot(p, q), d = max(2, min(side, wall)) - l, f = l ? l / (a * p + b * q) : 1 / (side < wall ? a : b), h = a * A + b * B, g = a * a + b * b;
  let D = max(0, min(side / a, wall / b)); if (d > 0 && A + a * D > 0 && B + b * D > 0) D = (sqrt(max(0, h * h - g * (A * A + B * B - 4))) - h) / g;
  const soft = (r, z) => r * (1 - exp(z / r)), roll = (d, r, m) => { const T = r * tan(atan(m) / 2); return d <= -T ? 0 : d < T / hypot(m, 1) ? sqrt(r * r - (d + T) ** 2) - r : -d * m; };      // from the flat over a radius r into a slope m
  const across = (z, r) => { r = soft(r, z); const l = hypot(a, 1), o = r * l - (z + r) * a; return side >= o ? z : side > o - r / l ? z + r - sqrt(r * r - (o - side) ** 2) : -max(0, side) / a; };      // down the side and round a corner of radius r to a floor at height z
  const blend = (a, b, r) => { const m = max(a, b), k = soft(r, m) + 1e-6; return m + max(0, k - abs(a - b)) ** 2 / (4 * k); }, rim = roll(d, 1.4, f), floor = roll(x1 - x, 8, b);      // blend: smooth maximum
  return { d, z: max(rim, blend(blend(across(floor, 5), -D, 4) + rim + f * max(0, d), floor, .6)) };
}
// Outline of the plate, 88 mm long (a sine series through the half widths of the real one), and for each of its points the one of the mouth in front of it, seen from inside the trough
const jackLines = () => once('jack plate', () => {
  const P = Array.from({ length: 200 }, (_, i) => { const a = i / 200 * TAU; return [-44 * cos(a), -[15.87, 2.03, .56, .33].reduce((w, b, k) => w + b * sin((k + 1) * a), 0)]; }), cx = 7;
  return { P, Q: P.map(([x, y]) => { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; pressed(cx + (x - cx) * m, y * m).d > 0 ? a = m : b = m; } return [cx + (x - cx) * a, y * a]; }) };
});
const jackPlate = () => once('jack plate mesh', () => {
  const { P, Q } = jackLines(), { x0, x1, end, top } = JACK, n = P.length, inner = grow(Q, -.4), out = grow(P, 1), rim = Array.from({ length: 7 }, (_, i) => i * PI / 12);
  const flat = q => q.map(([x, y]) => { const f = (x, y) => pressed(x, y).z, z = f(x, y), l = [z - f(x + .01, y), z - f(x, y + .01)]; return [x, y, top + z, l[0] * 100, l[1] * 100, 1]; });
  const rows = [...[1, .75, .57, .45, .37, .3, .24, .18, .12, .06].map(k => flat(inner.map(([x, y]) => [x + (min(x1 - end, max(x0 + 11, x)) - x) * k, y * (1 - k)]))), ...[-.4, -.17, 0, .15, .35, .6, .9, 1.25, 2.2].map(d => flat(grow(Q, d))), flat(P.map((p, i) => [(p[0] + Q[i][0]) / 2, (p[1] + Q[i][1]) / 2])),
    ...rim.map(a => grow(P, sin(a) - 1).map(([x, y], i) => [x, y, top - 1 + cos(a), (out[i][0] - P[i][0]) * sin(a), (out[i][1] - P[i][1]) * sin(a), cos(a)])), P.map(([x, y], i) => [x, y, -.3, out[i][0] - x, out[i][1] - y, 0])];
  const all = rows.flat(), idx = []; for (let j = 1; j < rows.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; idx.push(a - n, a, b, a - n, b, b - n); }
  return geo(all.flatMap(v => v.slice(0, 3)), all.flatMap(v => { const l = hypot(v[3], v[4], v[5]); return [v[3] / l, v[4] / l, v[5] / l]; }), all.flatMap(v => [v[0], v[1]]), idx);
});
function addJackPlate(b, s, M) {
  const { x0, top, tilt } = JACK, mat = metal(s.hw, 'polished'); b.add(mat, jackPlate(), M);
  socket(b, mat, at(at(M, x0 + 10.2 * sin(tilt), 0, top - 10.2 * cos(tilt), { ry: PI / 2 - tilt }), 0, 0, -.75, { rz: -.17 }), false); for (const x of [-36.5, 38.5]) oval(b, s, at(M, x, 0, top), 2.6, x);
}
function addJack(b, s, L, surf) {
  const J = L.jack; if (J.type === 'back') return addJackPlate(b, s, seat(surf.back, J.x, J.Y, J.angle, -1)); if (J.type === 'top') return addBoat(b, s, seat(surf.top, J.x, J.Y, J.angle));
  // in the edge, on the point of the outline nearest to the given one
  const o = L.outline, n = o.length, d = p => hypot(p[0] - J.x, p[1] - J.Y), i = o.reduce((a, p, j) => d(p) < d(o[a]) ? j : a, 0), a = o[(i - 5 + n) % n], c = o[(i + 5) % n], T = V(c[0] - a[0], c[1] - a[1], 0).normalize(), out = V(T.y, -T.x, 0), M = new THREE.Matrix4().makeBasis(T, out.clone().cross(T), out).setPosition(...o[i], -L.BODY_T / 2);
  if (J.type === 'side-cup') return cup(b, bright(s), M);
  if (/plate$/.test(J.type)) {                                 // bent to the edge of the body, a square one as high as its flat part allows
    const P = Array.from({ length: 121 }, (_, j) => { const p = o[(i + j - 60 + n) % n], x = p[0] - o[i][0], y = p[1] - o[i][1]; return [x * T.x + y * T.y, x * out.x + y * out.y]; }), bow = x => { const j = P.findIndex(p => p[0] >= x), [a, c] = [P[j - 1], P[j]]; return a[1] + (c[1] - a[1]) * (x - a[0]) / (c[0] - a[0]); };
    const [, up, , down] = edgeOf(s), y0 = (down - up) / 2, eye = J.type === 'oval-plate', h = min(36, L.BODY_T - up - down), plate = eye ? Array.from({ length: 96 }, (_, k) => { const a = k / 96 * TAU; return [23.5 * cos(a), y0 + 12.5 * Math.sign(sin(a)) * abs(sin(a)) ** 1.3]; }) : rect(36, h, 3.2, 0, y0), hw = metal(s.hw, /black/.test(s.hw) ? 'satin' : 'polished'), lie = (x, y) => seat((u, v) => bow(u), x, y, 0, 1, 1.5);
    b.add(hw, drape(slab(plate, 1.5, { bevel: [0, .5] }), bow, 3), M); for (const [x, y] of eye ? [[-18.5, 0], [18.5, 0]] : [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, y]) => [x * 14, y * (h / 2 - 4)])) oval(b, s, M.clone().multiply(lie(x, y0 + y)), 1.9, x + y, hw);
    return socket(b, metal('nickel', 'polished'), at(M, 0, y0, 1.5));
  }
  b.add(bright(s), lathe([[10, -1.5], [10, .7], [9.3, 1.3], [8.2, 1.3], [8, .2], [4, .2]], 64, .3), M); socket(b, metal(s.hw, 'polished'), at(M, 0, 0, -.6));
}

// ---- rear cover: let into the flat seat that surface.js keeps for it, the screws countersunk just below their surface ----
const GAP = .1;                                                // around a cover; the body rounds the rim of its holes by another .45
function addCover(b, s, L, surf, { outline, screws }) {
  const { x0, y0, w, h } = L.FRAME, own = s.cover === 'match-body', r = 2.3;
  const mat = own ? bodyMaterials(s, L).back : s.cover === 'black' ? plastic('#131315', { gloss: .42 }) : woodMaterial(s.cover, { region: [20, -130, 180, 260], finish: 'satin', ppm: 8 }), g = slab(outline, 2, { bevel: [.15, 0], holes: screws.map(([x, Y]) => circle(r + .1, x, Y, 32)) });
  b.add(mat, own ? remap(g, (x, y) => [(x - x0) / w, (y - y0) / h]) : g, place(0, 0, -L.BODY_T)); screws.forEach(([x, Y], i) => b.screw(metal(s.hw, 'satin'), seat(surf.back, x, Y, i, -1, -.12), r, 'phillips', 'csk', 1));
}

// ---- pickguard and control plate ----
// Plies from the bottom up: material and the height of its upper face. L.guard.outline is where the bevelled edge is RIM high: from there it runs SLOPE mm per mm of height out to the body and in to the top
const GUARD = 2.3, RIM = 1.3, SLOPE = 1.27, three = (c, line) => [[c, .75], [line, RIM], [c, GUARD]], PLIES = {
  'parchment-3-ply': three('#ece8dc', '#17171a'), 'white-3-ply': three('#f2f0ea', '#17171a'), 'mint-green-3-ply': three('#dfead2', '#17171a'), 'black-3-ply': three('#121214', '#f2f0ea'), 'black-satin': [['#1b1b1e', GUARD]], cream: [['#ead9ae', GUARD]],
  'white-pearloid': [['#f2f0ea', .75], ['#17171a', RIM], ['pearloid', GUARD]], 'red-tortoise': [['#f2f0ea', .45], ['#17171a', .85], ['#f2f0ea', RIM], ['tortoise', GUARD]], 'mirror-gold': [['gold', GUARD]],
};
const PLATE = 1.25, plateShape = ({ x, Y, half, long }, d = 0) => slot(2 * (half + d), x, Y + half - long, x, Y + long - half, 24);
const near = (q, x, y) => min(...q.map(([a, b], i) => { const [c, d] = q[(i + 1) % q.length], u = c - a, v = d - b, t = min(1, max(0, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1))); return hypot(x - a - t * u, y - b - t * v); }));
// Outline a [x, y, square] without the part inside outline c (both counter-clockwise, c crosses a twice). Third value: the edge from this point on is cut square
function bite(a, c) {
  const X = a.flatMap((p, i) => { const q = a[(i + 1) % a.length], ex = q[0] - p[0], ey = q[1] - p[1]; return c.flatMap((r, j) => { const s = c[(j + 1) % c.length], fx = s[0] - r[0], fy = s[1] - r[1], d = ex * fy - ey * fx, u = ((r[0] - p[0]) * fy - (r[1] - p[1]) * fx) / d, v = ((r[0] - p[0]) * ey - (r[1] - p[1]) * ex) / d; return u >= 0 && u < 1 && v >= 0 && v < 1 ? [{ i, j, u: i + u, p: [p[0] + ex * u, p[1] + ey * u] }] : []; }); }).sort((p, q) => p.u - q.u);
  if (X.length !== 2) return a;
  const [m, n] = X, next = m.i === n.i ? n.p : a[(m.i + 1) % a.length], [enter, leave] = within(c, (m.p[0] + next[0]) / 2, (m.p[1] + next[1]) / 2) ? [m, n] : [n, m], run = (q, i, j) => { const r = []; do { i = (i + 1) % q.length; r.push(q[i]); } while (i !== j); return r; };
  return [[...leave.p, a[leave.i][2]], ...run(a, leave.i, enter.i), ...[enter.p, ...run(c, leave.j, enter.j).reverse()].map(p => [...p, true])];
}
// Smooth curve through the points of a traced line; its corners stay
function curve(P) {
  const D = P.slice(1).map((p, i) => { const x = p[0] - P[i][0], y = p[1] - P[i][1], l = hypot(x, y); return [x / l, y / l, l]; }), tangent = (i, e) => { const a = D[i - 1], c = D[i]; if (!a || !c || a[0] * c[0] + a[1] * c[1] < .75) return D[e]; const x = a[0] * c[2] + c[0] * a[2], y = a[1] * c[2] + c[1] * a[2], l = hypot(x, y); return [x / l, y / l]; };
  return [...D.flatMap(([, , l], i) => { const a = tangent(i, i), c = tangent(i + 1, i), n = Math.ceil(l / 2); return Array.from({ length: n }, (_, j) => { const t = j / n, u = 1 - t; return [0, 1].map(k => P[i][k] * u * u * (1 + 2 * t) + P[i + 1][k] * t * t * (3 - 2 * t) + l * (a[k] * t * u * u - c[k] * t * t * u)); }); }), P.at(-1).slice(0, 2)];
}
// The outline in runs of { x, y, nx, ny }: bevelled along the contour, square at the neck, the bridge and the control plate. n says where the bevel moves a point, at the ends of a run along the square cut
function guardRuns(L) {
  const O = L.guard.outline.filter((p, i, o) => hypot(p[0] - o.at(i - 1)[0], p[1] - o.at(i - 1)[1]) > .05), m = O.length, up = i => { const [x, y] = O.at(i % m), [u, v] = O[(i + 1 + m) % m]; return abs(x - u) < .01 && abs(x) < 50 && y !== v; }, runs = [];
  let P = O.map(([x, y], i) => [x, y, up(i) || up(i - 1) && up(i + 1)]); if (L.plate) P = bite(P, plateShape(L.plate, .4));
  const k = P.findIndex((p, i) => p[2] !== P.at(i - 1)[2]); P = [...P.slice(k), ...P.slice(0, k)];
  for (const p of P) { if (runs.at(-1)?.square !== p[2]) { runs.at(-1)?.push(p); runs.push(Object.assign([], { square: p[2] })); } runs.at(-1).push(p); } runs.at(-1).push(P[0]);
  const out = runs.map(r => Object.assign(rounded(r.square ? r : curve(r), r.square ? 1.5 : 2.2, false), { square: r.square }));
  out.forEach((r, i) => { if (r.square) return; for (const [p, a, c] of [[r[0], ...out.at(i - 1).slice(-2)], [r.at(-1), ...out[(i + 1) % out.length].slice(0, 2)]]) { const x = c.x - a.x, y = c.y - a.y, d = x * p.nx + y * p.ny; if (abs(d) > .35 * hypot(x, y)) Object.assign(p, { nx: x / d, ny: y / d }); } });
  return out;
}
function addGuard(b, s, L, surf, pickups) {
  const runs = guardRuns(L), flat = s.edges !== 'sculpted', plies = PLIES[s.guard], hw = metal(s.hw, 'polished'), holes = [...pickups.filter(p => p.hang === 'guard').map(p => turn(p, opening(p, .4))), ...(blade(L) && skin(L, L.switch) === GUARD ? [bladeSlot(L)] : [])];
  const out = z => (RIM - z) * SLOPE, line = z => runs.flatMap(r => r.slice(0, -1).map(q => r.square ? [q.x, q.y] : [q.x + q.nx * out(z), q.y + q.ny * out(z)])), lay = (mat, g, z) => { g.translate(0, 0, z); b.add(mat, flat ? g : drape(g, surf.top)); };
  plies.forEach(([c, z1], j) => {
    const mat = c === 'gold' ? metal(c, 'polished') : c[0] === '#' ? plastic(c, { gloss: /satin/.test(s.guard) ? .4 : .8 }) : shell(c), z0 = j ? plies[j - 1][1] : 0;
    lay(mat, slab(line(z1), z1 - z0, { bevel: 0, corner: 0, holes }), z0);
    for (const r of runs) if (!r.square) {                     // the bevel
      const pos = [], nor = [], idx = []; r.forEach((q, i) => { for (const z of [z0, z1]) { pos.push(q.x + q.nx * out(z), q.y + q.ny * out(z), z - z0); const l = hypot(q.nx, q.ny) * hypot(1, SLOPE); nor.push(q.nx / l, q.ny / l, SLOPE / hypot(1, SLOPE)); } if (i) { const k = 2 * i; idx.push(k - 2, k, k + 1, k - 2, k + 1, k - 1); } }); lay(mat, geo(pos, nor, pos.flatMap((v, i) => i % 3 < 2 ? [v] : []), idx), z0);
    }
  });
  const shape = line(GUARD), [l, r] = L.bridge.half, busy = [...L.knobs.map(q => [q.x, q.Y, 16]), ...L.minis.map(q => [q.x, q.Y, 11.5]), ...(blade(L) ? turn(L.switch, [[-SCREWS, 0], [0, 0], [SCREWS, 0]]) : [[L.switch.x, L.switch.Y]]).map(q => [...q, 9]), ...pickups.flatMap(p => turn(p, [[-p.len / 2 - 4, 0], [p.len / 2 + 4, 0]]).map(q => [...q, 6]))];
  L.guard.screws.forEach(([x, y], i) => { if (within(shape, x, y) && near(shape, x, y) > 3 && busy.every(q => hypot(q[0] - x, q[1] - y) > q[2]) && holes.every(h => !within(h, x, y) && near(h, x, y) > 4) && !(L.plate && within(plateShape(L.plate, 4), x, y)) && !(x > -l - 5 && x < r + 5 && y < L.bridge.front + 5)) oval(b, s, seat(surf.top, x, y, i, 1, GUARD), 2.5, i); });
}
function addPlate(b, s, L, surf) {
  const hw = metal(s.hw, 'polished'), all = [...L.plate.screws, ...(blade(L) ? turn(L.switch, [[-SCREWS, 0], [SCREWS, 0]]) : [])], g = slab(plateShape(L.plate), PLATE, { bevel: [0, .4], holes: [...(blade(L) ? [bladeSlot(L)] : []), ...all.map(q => circle(2.7 + SINK, ...q, 40))], inner: [0, .12] });
  b.add(hw, s.edges === 'sculpted' ? drape(g, surf.top) : g); L.plate.screws.forEach(([x, y], i) => oval(b, s, seat(surf.top, x, y, 0, 1, PLATE), 2.7, i, hw));
}

export function build(s, L, surf) {
  const b = batch(), pickups = L.pickups.map(p => pickup(s, L, p)), on = (q, a) => seat(surf.top, q.x, q.Y, a, 1, skin(L, q));
  if (L.guard) addGuard(b, s, L, surf, pickups);
  if (L.plate) addPlate(b, s, L, surf);
  for (const p of pickups) addPickup(b, s, L, p, surf);
  L.knobs.forEach((k, i) => (s.controls === '2s' && i ? stacked : knob)(b, s, on(k, 0), /numbered/.test(s.knob) ? [0, .1, -.07, .05][i] : [-.7, .5, 2.2, -1.9][i], s.shape === 'telecaster'));
  if (L.switch.type !== 'none') addSwitch(b, s, L, on(L.switch, L.switch.angle));
  L.minis.forEach((m, i) => addMini(b, s, on(m, L.switch.angle), i));
  addJack(b, s, L, surf); for (const c of L.covers) addCover(b, s, L, surf, c); if (L.battery) addBattery(b, s, L.battery, surf);
  return b.into(new THREE.Group());
}
// Holes the body needs. bridges.js cuts the one for the bridge pickup of a Tele
export const rings = (s, L) => L.pickups.map(p => pickup(s, L, p)).filter(p => p.hang === 'ring').map(p => turn(p, bezel(s, p)));      // outlines of the pickup rings, for the test
export function routes(s, L) {
  const out = L.pickups.map(p => pickup(s, L, p)).filter(p => p.hang !== 'plate').map(p => ({ side: 'top', name: p.kind === 'p' && 'split pickup', outline: turn(p, well(p)), depth: 18 }));      // the halves of a split one share a cavity
  if (blade(L)) out.push({ side: 'top', outline: turn(L.switch, skin(L, L.switch) ? rect(49, 11, 2) : slot(1.5, -13.2, 0, 13.2, 0)), depth: 14 });
  if (L.jack.type === 'top') out.push({ side: 'top', outline: turn(L.jack, grow(boatLines().Q, 1.4)), depth: 18.5, painted: false });
  if (L.jack.type === 'back') out.push({ side: 'back', name: 'jack', outline: turn(L.jack, grow(jackLines().Q, .9)), depth: 18.5 });
  for (const c of L.covers) out.push({ side: 'back', outline: grow(c.outline, GAP), depth: 2 });
  if (L.battery) out.push({ side: 'back', name: 'battery', outline: rect(L.battery.w - 4, L.battery.h - 4, 2, L.battery.x, L.battery.Y), depth: 14 });
  return out;
}
