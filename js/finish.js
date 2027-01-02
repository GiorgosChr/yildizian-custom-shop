// Body finish as baked textures. Two passes per face: the bare wood (cached), then everything that is sprayed on it.
import * as THREE from 'three';
import { opt, cracked, bodyWoods } from './data.js';
import { BODY_T } from './layout.js';
import { bake, keep, lru, getBakeRenderer } from './bake.js';
import { WOOD_GLSL, woodUniforms, woodMaterial } from './woods.js';
import * as surface from './surface.js';
import { NOISE, WEAR, spotsOf } from './relic.js';

const MODES = ['natural', 'trans', 'burst', 'fade', 'denim', 'onyx', 'solid', 'metal', 'sparkle', 'shift', 'crackle', 'swirl', 'camo', 'acrylic', 'splat', 'carbon'];
const FLAKY = ['metal', 'sparkle', 'shift', 'acrylic', 'carbon'], TEXTURED = ['metal', 'sparkle', 'shift', 'crackle', 'acrylic', 'splat', 'carbon'], FACES = ['top', 'back', 'side'];
const CALI = ['none', 'california', 'reverse-california', 'summer-california', 'summer-reverse-california'], EDGE = ['none', 'black-burst', 'translucent-black-burst', 'reverse-translucent-black-burst', 'white-burst', 'honey-burst'];
const PPM = 7, BLACK = '#0d0d0f', WHITE = '#e6e8e8';
const lin = h => new THREE.Color(h), flat = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); flat.needsUpdate = true;

// { mode, c, ...flags } of the chosen finish
function lookOf(s) {
  if (s.finish === 'natural') return { mode: 'natural', c: [] };
  if (s.finish === 'custom') return { mode: { translucent: 'trans', solid: 'solid', metallic: 'metal' }[s.customKind], c: [s.customColor] };
  const o = opt(s, s.finish); return { ...o, mode: o.mode || s.finish };
}

// ---- body outline: rim texture (at equal steps along the edge. Row 0: x, Y, how far the facets lower the top there, width of the top edge. Row 1: depth of the top edge, width and depth of the back edge, how far the facets lift the back) and a field over L.FRAME: R signed distance to the edge, G the same without creases (bursts), B position along the rim ----
const FIELD = new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { line: { value: null }, frame: { value: null }, len: { value: 1 } }, vertexShader: 'out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  // G is an inverse-power mean over the whole edge: equal to the distance next to a straight edge, smooth everywhere else
  fragmentShader: `precision highp sampler2D; in vec2 vUv; out vec4 o; uniform sampler2D line; uniform vec4 frame; uniform float len;
    void main(){ vec2 p = frame.xy + vUv * frame.zw; int n = textureSize(line, 0).x; float d = 1e9, s = 0., u = 0., st = len / float(n); bool inside = false; vec2 a = texelFetch(line, ivec2(n - 1, 0), 0).xy;
      for (int i = 0; i < n; i++) { vec2 b = texelFetch(line, ivec2(i, 0), 0).xy, e = b - a, w = p - a; float t = clamp(dot(w, e) / dot(e, e), 0., 1.), q = dot(w - e * t, w - e * t); if (q < d) { d = q; u = (float(i) - 1. + t) * st; } vec2 m = p - (a + b) * .5; float k = dot(m, m) + .01; s += st / (k * k); if ((a.y > p.y) != (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside; a = b; }
      d = sqrt(d) * (inside ? 1. : -1.); o = vec4(d, mix(d, pow(s * .63662, -1. / 3.), smoothstep(2., 7., d)), u, 1.); }` });
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), FIELD), stage = new THREE.Scene().add(quad), eye = new THREE.Camera(), shapes = lru(3);
const shapeOf = (s, L) => { const surf = surface.bodySurface(s, L); return shapes(surf.key, () => {
  const { frame: F, rails: { top, back } } = surf, { x0, y0, w, h } = L.FRAME, frame = new THREE.Vector4(x0, y0, w, h), P = L.outline, at = [0]; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; at.push(at[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); });
  const len = at.at(-1), n = Math.round(len / 1.5), a = new Float32Array(n * 8);
  for (let i = 0, j = 0, k = 1; i < n; i++) {
    const t = i / n * len; while (at[j + 1] < t) j++; while (k < F.m && F.s[k] <= t) k++;
    const f = (t - at[j]) / (at[j + 1] - at[j]), p = P[j], q = P[(j + 1) % P.length], x = p[0] + (q[0] - p[0]) * f, y = p[1] + (q[1] - p[1]) * f, g = (t - F.s[k - 1]) / ((F.s[k] ?? F.len) - F.s[k - 1]), of = v => v[k - 1] + (v[k % F.m] - v[k - 1]) * g;
    a.set([x, y, -top.base(x, y), of(top.w)], i * 4); a.set([of(top.a), of(back.w), of(back.a), back.base(x, y) + BODY_T], (n + i) * 4);
  }
  const line = new THREE.DataTexture(a, n, 2, THREE.RGBAFormat, THREE.FloatType); line.needsUpdate = true;
  const rt = new THREE.WebGLRenderTarget(w * 1.5, h * 1.5, { type: THREE.HalfFloatType, depthBuffer: false }), r = getBakeRenderer(), old = r.getRenderTarget();
  FIELD.uniforms.line.value = line; FIELD.uniforms.frame.value = frame; FIELD.uniforms.len.value = len; r.setRenderTarget(rt); r.render(stage, eye); r.setRenderTarget(old);
  return { key: surf.key, len, region: [x0, y0, w, h], uniforms: { field: rt.texture, line, len, frame, dip: new THREE.Vector4(...surf.dip), arms: [0, 1].map(i => new THREE.Vector4(...surf.arms[i] || [])), edgeN: new THREE.Vector2(...{ beveled: [0, 2], sculpted: [2.35, 2.35] }[s.edges] || [2, 2]) }, dispose() { rt.dispose(); line.dispose(); } };
}); };

const COMMON = `
const vec3 LUM = vec3(.3, .6, .1);
uniform sampler2D field, line; uniform vec4 frame, dip, arms[2]; uniform vec2 edgeN; uniform int face; uniform float len, bindW, bindH;
vec4 rim(float u, int row){ int n = textureSize(line, 0).x; float x = fract(u) * float(n); int i = int(x) % n; return mix(texelFetch(line, ivec2(i, row), 0), texelFetch(line, ivec2((i + 1) % n, row), 0), fract(x)); }
vec3 edgeAt(vec2 q){ return texture(field, (q - frame.xy) / frame.zw).rgb; }
float along(vec2 q){ return texelFetch(field, ivec2((q - frame.xy) / frame.zw * vec2(textureSize(field, 0))), 0).b / len; }      // nearest place on the rim, 0..1
float cutOf(float t, float n){ return n == 0. ? t : 1. - pow(max(1. - pow(t, n), 0.), 1. / n); }                               // depth of an edge at t: 0 where it starts, 1 at the rim
vec2 asideOf(float u){ vec2 a = rim(u + 1.5 / len, 0).xy - rim(u - 1.5 / len, 0).xy; return normalize(vec2(a.y, -a.x)); }            // out of the body
// Top and back: their edges (w: width, depth) are unrolled in the textures, as in the uvs of body.js. Turns p into the real position and d into the distance to the rim. Returns how far out on the edge it lies: 0 where that starts, 1 at the rim
float reach(vec2 w){ return .5 * (3. * (w.x + w.y) - sqrt((3. * w.x + w.y) * (w.x + 3. * w.y))); }
float unroll(inout vec2 p, inout float d, vec2 w, vec2 aside){
  if (d >= w.x) return 0.; float s = d, t = sin(min((w.x - d) / reach(w), 1.5708)); d = w.x * (1. - t); p -= aside * (d - s); return t;
}
// Scoop behind a headless bridge: mm above its edge, and its depth. The same as in surface.js
float dipEdge(vec2 q){ float u = max(abs(q.x) - dip.w, 0.), k = q.x < 0. ? .0307 : .0217; return (q.y - dip.x - dip.y * q.x + k * pow(u, 1.7)) / sqrt(1. + 2.89 * k * k * pow(u, 1.4)); }
float dipAt(vec2 q){ return dip.z > 0. ? dip.z * sin(clamp(-dipEdge(q) / 28., 0., 1.) * 1.5708) : 0.; }
// How deep the forearm facets cut into the wood, on the bodies whose top doesn't bend over them
float armAt(vec2 q){ return q.y > 110. ? 0. : arms[0].w * max(dot(arms[0].xyz, vec3(q, 1.)), 0.) + arms[1].w * max(dot(arms[1].xyz, vec3(q, 1.)), 0.); }
// Place on the side at p: rim point and mm below the top. under: mm below the edge of the top, facets included
vec3 onSide(vec2 p, out float under){ vec4 r = rim(p.x / len, 0); under = ${BODY_T}. - p.y - r.z; return vec3(r.xy, ${BODY_T}. - p.y); }`;

// ---- pass 1: colour (alpha = roughness) and normal of the bare wood ----
const BARE = WOOD_GLSL + COMMON + `
// One wide sheet of a photographed burl. The photo covers half a body and would repeat as a mirror image, so this takes two cuts of it, one turned round, and lets clear wood (slot 2) run between the clusters
void oneSheet(vec2 q, float z, float k, out vec3 c, out vec3 n, out float r){
  vec3 c2, n2; float r2, side = smoothstep(-7., 7., q.x + 20. * wF(q / 48., 311)), g = wF(q / 62. + 3., 307) - .0021 * q.x - .0011 * (q.y - 30.) + .07;
  wood(1, vec3(q.x + 142., q.y + 24., z), k, c, n, r); wood(1, vec3(142. - q.x, 176. - q.y, z), k, c2, n2, r2); n2.xy *= -1.; c = mix(c, c2, side); n = mix(n, n2, side); r = mix(r, r2, side);
  wood(2, vec3(q.x + 40., q.y, z), 1., c2, n2, r2); vec3 w = wWave(q, 9., vec2(46., 16.), 313); c2 = wShade(c2 * vec3(.84, .68, .44), .07 * w.x * w.z * smoothstep(-.3, .5, wF(q / 70., 319)) + .1 * wF(q / 40., 317)); n2.y += .03 * w.y * w.z;
  float m = smoothstep(-.05, .09, g + .22 * (dot(c2, LUM) - dot(c, LUM))); c = mix(c2, c, m); n = normalize(mix(n2, n, m)); r = mix(r2, r, m);
}
uniform vec4 stripe[3]; uniform int lay, sheet, pieces, capped, ash, ashy; uniform float amt, neckHalf, capT;
void bake(vec2 p){
  vec2 q = p, aside = asideOf(face == 2 ? p.x / len : along(p)); float d = edgeAt(p).r, t = 1., z = 0., cut = 0., glue = 9., lean = 1., k = 1., black = -9., r; int slot = 0; vec3 P, c, n;
  if (face == 2) { vec3 o = onSide(p, cut); q = o.xy; z = o.z; cut += armAt(q); }
  else { float u = along(p); vec4 r = rim(u, 0), e = rim(u, 1); t = unroll(q, d, face == 0 ? vec2(r.w, e.x) : e.yz, aside); cut = (face == 0 ? e.x : e.z) * cutOf(t, face == 0 ? edgeN.x : edgeN.y); z = face == 0 ? cut + r.z * t : ${BODY_T}. - cut; if (face == 0) { float s = dipAt(q), m = armAt(q); cut += s + m; z += s + m * (1. - t); } }
  if (capped == 1 && face != 1 && cut < capT) {
    float x = abs(q.x); slot = 1; k = amt; P = vec3(lay == 1 ? vec2(q.x + 85., q.y) : lay == 2 ? vec2(x * .82 + q.y * .57, q.y * .82 - x * .57) : vec2(x, q.y), cut);
    if (lay != 1) { glue = x * 1.6; lean = q.x < 0. ? -1. : 1.; }
  } else if (face == 1 && abs(q.x) < neckHalf) {                  // neck-through: the neck blank runs down the back
    float f = abs(q.x) / neckHalf; slot = 1; P = vec3(q, 0.); glue = (1. - f) * neckHalf;
    for (int i = 0; i < 3; i++) if (stripe[i].y > 0.) { if (f >= stripe[i].x && f < stripe[i].y) { slot = i + 2; if (stripe[i].z > 0.) black = stripe[i].z - abs(f - (stripe[i].x > 0. ? .5 * (stripe[i].x + stripe[i].y) : 0.)) * neckHalf; } glue = min(glue, min(stripe[i].x > 0. ? abs(f - stripe[i].x) : 9., abs(f - stripe[i].y)) * neckHalf); }
  } else {
    float x = q.x; if (pieces == 1) x += 40.; else if (pieces == 2) { glue = abs(x); if (x > 0.) q.y += 260.; x += x < 0. ? 173. : 24.; } else { glue = abs(abs(x) - 50.); if (x > 50.) q.y += 260.; x += x < -50. ? 211. : x > 50. ? 331. : 0.; }
    if (pieces == 3 && abs(q.x) < 50.) slot = 6; else if (pieces > 1 && q.x > 0.) slot = 5; if (neckHalf > 0.) glue = abs(abs(q.x) - neckHalf); P = vec3(x, q.y, z);
  }
  if (capped == 1 && face != 1) glue = min(glue, abs(cut - capT));                    // glue line under the top
  if (sheet == 1 && slot == 1) oneSheet(q, cut, k, c, n, r); else wood(slot, P, k, c, n, r); n.xy *= lean;
  if (ash > 0 && (slot == 0 && (ashy & 1) > 0 || slot > 4 && (ashy >> (slot - 4) & 1) > 0)) { float l = dot(c, LUM), g = smoothstep(.6, .24, l); c = ash == 1 ? mix(vec3(.34, .29, .235) * (.7 + .5 * l), vec3(.075, .058, .046), g) : ash == 2 ? mix(vec3(.02, .021, .023), vec3(.004), g) : c * vec3(1.05, .9, .68); }
  c *= 1. - .24 * aside.y * aside.y * t * t; if (face == 2) n = normalize(vec3(dot(n.xy, vec2(-aside.y, aside.x)), n.x * .4, n.z));   // end grain is darker
  outColor = mix(c * (1. - .4 * smoothstep(.17, .05, glue)), vec3(.012), smoothstep(-.07, .07, black)); outAlpha = r; outNormal = n * .5 + .5;
}`;

// ---- pass 2: stain, California burst, flakes, edge burst, splatter, binding ----
const FINISH = COMMON + NOISE + `
#ifdef RELIC
${WEAR}
#endif
uniform sampler2D woodC, woodN; uniform vec3 C[4], splatC, flakeC, bindC, gapC, look, dipC; uniform int dipM, mode, nC, alt, cali, edge, bind, splat, flake, crack; uniform float caliW, edgeW, wet, metalAmt, gapM, pores, dyed;
// Crackle paint: mm to the nearest gap, negative inside it. Wide gaps part it into islands; finer ones branch off them and taper out
float crackle(vec3 q, vec3 up){
  vec3 g = q + 8. * (vec3(fbm(q * .06, 3.), fbm(q * .06 + 50., 3.), .5) - .5) + 1.9 * wobble(q * .5, 5.) + .7 * wobble(q * 1.9, 6.);
  vec2 a = net(g, vec3(1. / 30.), 6., up), b = net(g, vec3(1. / 12.), 7., up), c = net(g, vec3(1. / 5.), 9., up); float dense = smoothstep(.38, .7, N(q * .014, 8.)), w = .8 + .5 * N(q * .11, 4.);
  float e = a.x - mix(.6, 1.5, a.y) * w; e = min(e, b.x - max(b.y < .3 ? -1. : .75 * smoothstep(10., 0., a.x) - .16, mix(.3, .9, b.y) * w * dense * 1.3 - .3)); return min(e, c.x - (c.y < .5 ? -1. : .42 * smoothstep(3.6, 0., min(a.x, b.x)) - .12));
}
vec3 blend(vec3 a, vec3 b, float t){ return exp(mix(log(a + .003), log(b + .003), t)) - .003; }                     // mixes dye concentrations
vec3 tilted(vec2 h, float a){ float r = sqrt(-2. * log(max(h.x, .002))) * a, t = h.y * 6.2832; return normalize(vec3(r * cos(t), r * sin(t), 1.)); }
vec3 hue(float h){ return clamp(abs(fract(h + vec3(0., 2., 1.) / 3.) * 6. - 3.) - 1., 0., 1.); }
// Dye absorbs light on its way in and out of the wood; dark figure drinks more of it
float mean, near;                                                                                       // luminance of the whole board, and of the wood around this point
vec3 stain(vec3 w, vec3 c, float rel, float k){
  float r = min(rel, 1.15); vec3 s = c * pow(clamp(w / vec3(.8, .64, .4), .02, 1.3), vec3(.32)) * pow(clamp(mean / .66, .05, 1.), .35) * pow(vec3(max(r, .05)), vec3(.95, 1.3, 1.4)) * pow(clamp(c / .8, mix(.3, .004, smoothstep(.02, .06, max(c.r, max(c.g, c.b)))), .97), vec3(k * 1.5 * (1. - r))) * mix(1., smoothstep(.66, 1.05, dot(w, LUM) / near), k * .5);          // the last factor is the dark dye left in the figure after sanding back
  return mix(s, w * .9, .4 * smoothstep(.45, .75, dot(c, LUM)));                                                     // pale stains let the wood through
}
// Paint flung from a brush: long thin lines broken into dashes, and droplets
float fling(vec2 p, float s){
  float m = 0.;
  for (int j = 0; j < 34; j++) { float i = float(j); vec3 a = H(vec2(i, 1.), s), b = H(vec2(i, 2.), s); float t = (a.z < .68 ? .9 : -.75) + (b.x - .5) * .9; vec2 e = vec2(cos(t), sin(t)), r = p - vec2(a.x * 360. - 180., a.y * 440. - 110.);
    float x = dot(r, e), y = dot(r, vec2(-e.y, e.x)) + x * x * (b.y - .5) * .0024, l = 110. + 230. * b.z; if (abs(y) > 3. || abs(x) > l) continue; float w = (.2 + 1.5 * b.y * b.y * b.y) * (.25 + 1.3 * N(vec2(x * .16, i), s + 3.)) * smoothstep(l, l * .6, abs(x)) * smoothstep(.16, .3, N(vec2(x * .045, i + 9.), s + 4.)); if (w > .05) m = max(m, smoothstep(w + .1, w - .1, abs(y))); }
  vec4 a = cell(p / 8., s), b = cell(p / 2.8, s + 5.); float g = N(p * .02, s + 6.); if (a.z > .8) m = max(m, smoothstep(.02, -.02, a.x - .03 - .15 * a.w * a.w)); if (b.z > 1.12 - g * .42) m = max(m, smoothstep(.05, -.05, b.x - .08 - .2 * b.w * b.w)); return m;
}
void bake(vec2 p){
  if (face < 2 && edgeAt(p).r < -16.) return;                                                                         // outside the body
  ivec2 px = ivec2(gl_FragCoord.xy); bool blank = face == 3 && mode > 4; vec4 wc = blank ? vec4(.5) : texelFetch(woodC, px, 0); vec3 w = wc.rgb, up = vec3(0., 0., 1.), n = blank ? up : texelFetch(woodN, px, 0).xyz * 2. - 1., grain = n;
  vec2 q = p; float d = 0., db = 0., z = 0., rough = look.x, metal = look.y; outSpec = look.z;
  float rims = -99.; vec2 at = p, toRim = vec2(0., 400.); vec3 P = vec3(p, 0.), Up = up;                                                                                       // where this point is, and which way its surface faces. q: the surface laid flat
  if (face < 3) {
    float u = face == 2 ? p.x / len : along(p); vec4 r = rim(u, 0), e = rim(u, 1); vec2 aside = asideOf(u);
    if (face == 2) { vec3 o = onSide(p, z); vec2 w = vec2(r.w, e.x); q = o.xy + aside * (z - w.y + reach(w) * 1.5708 - w.x); P = vec3(o.xy, -o.z); Up = vec3(aside, 0.); at = o.xy; }
    else {
      vec3 f = edgeAt(p); d = f.r; db = max(f.g, 0.); float t = unroll(at, d, face == 0 ? vec2(r.w, e.x) : e.yz, aside), k = smoothstep(45., 0., d);
      if (dipM > 0 && face == 0) db = min(db, max(dipEdge(at), 0.));                                                 // the top ends at the scoop: bursts follow its edge too
      P = vec3(at, face == 0 ? -e.x * cutOf(t, edgeN.x) - r.z * k : e.z * cutOf(t, edgeN.y) + e.w * k - ${BODY_T}.); Up = normalize(vec3(aside * t, sqrt(1.001 - t * t)));
    }
    #ifdef RELIC
    {
      vec2 a = vec2(r.w, e.x), b = e.yz, c = vec2(reach(a), reach(b)) * .785; float side = ${BODY_T}. - r.z - e.w - e.x - e.z, x = face == 0 ? edgeAt(p).r + c.x * 2. - a.x : face == 1 ? edgeAt(p).r + c.y * 2. - b.x : z - e.x;      // mm along the surface to the rim; the edges wear most in the middle of their rounding, c from there
      toRim = face == 0 ? vec2(0., side + x) : face == 1 ? vec2(side + x, 0.) : vec2(x, side - x);
      vec2 off = face == 0 ? vec2(abs(x - c.x), 99.) : face == 1 ? vec2(99., abs(x - c.y)) : vec2(x + c.x, side - x + c.y), m = (rim(u + 14. / len, 0).xy + rim(u - 14. / len, 0).xy) * .5; float tip = smoothstep(1., 7., dot(r.xy - m, aside));
      for (int i = 0; i < 2; i++) { vec3 R = vec3(r.xy, float(i) * 60.); float s = mbm(R * .024, 80.), k = M(R * .11, 84.), j = M(R * .42, 86.); rims = max(rims, min(7., BY(9. * (s - .66) + 5. * (k - .6) - .8 + 2. * tip, 14. * (s - .52) + 6. * (k - .5) - .6 + 4. * tip, 20. * (s - .36) + 8. * (k - .45) + .8 + 7. * tip) + 2.4 * (j - .5)) - off[i]); }
    }
    #endif
  } else d = db = 400.;
  near = dot(textureLod(woodC, gl_FragCoord.xy / vec2(textureSize(woodC, 0)), 6.5).rgb, LUM); mean = mix(dot(textureLod(woodC, vec2(.5), 99.).rgb, LUM), near, .35); float rel = blank ? 1. : dot(w, LUM) / mean, k = dyed * (mode == 1 && alt == 1 ? 1.7 : 1.);
  vec3 base = gapC, bare = mix(w * 1.05 + .008, pow(w, vec3(1.1, 1.14, 1.2)) * vec3(.97, .94, .88), min(wet, 1.)) * mix(vec3(1.), vec3(.92, .84, .66), max(wet - 1., 0.)), col = bare, clear = mix(vec3(dot(bare, LUM)), bare, .74) * mix(1., smoothstep(.1, 1., rel), .5);
  float down = smoothstep(195., -5., q.y + q.x * .12);                                                               // fades: 0 at the neck, 1 at the tail
  if (mode == 1) col = stain(w, C[0], rel, k);
  else if (mode == 2) col = stain(w, db > 40. ? blend(C[1], C[0], smoothstep(40., 92., db)) : blend(C[2], C[1], smoothstep(2., 42., db)), rel, 1.);
  else if (mode == 3) col = blend(alt == 1 ? clear : stain(w, C[0], rel, 1.), stain(w, C[1], rel, 1.), down);
  else if (mode == 4) col = mix(mix(vec3(dot(bare, LUM)), bare, .5) * .92 + .01, C[0] * (.25 + .6 * min(rel, 1.)), smoothstep(1.18, .84, rel) * .95);
  else if (mode == 5) { col = mix(vec3(.007, .007, .008), nC > 1 ? mix(C[0], C[1], down) : C[0], smoothstep(.86, .45, rel)); }
  else if (mode == 6) col = C[0] * (.985 + .03 * fbm(q * .02, 1.));
  else if (mode == 7 || mode == 9) { vec3 h = H(q / .17, 21.); n = tilted(h.xy, .075); col = C[0] * (.86 + .28 * h.z); metal = metalAmt; rough = .36; }
  else if (mode == 8) { vec4 f = cell(q / .62, 22.); float h = fract(f.z * 37. + f.w * 11.); vec3 c = nC > 1 ? mix(C[0], C[1], smoothstep(.35, .65, fbm(q * .012, 2.))) : C[0]; n = tilted(f.zw, .27); col = mix(c, hue(h) * .8 + .08, alt == 1 ? .3 + .35 * f.z : 0.) * (alt == 1 ? .12 + 2. * f.w * f.w * f.w : .45 + 1.1 * f.w); col = mix(c * .35, col, smoothstep(.02, .16, f.y - f.x)); metal = .95; rough = .22; }
  else if (mode == 10) { float t = clamp((q.y + 90.) / 300., 0., 1.) * float(nC - 2); base = nC > 2 ? mix(C[1 + int(t)], C[min(nC - 1, 2 + int(t))], smoothstep(.3, .7, fract(t))) : C[1]; col = C[0]; }
  else if (mode == 11) {
    vec2 g = q * .0085; for (int i = 0; i < 3; i++) g += 1.05 * vec2(N(g * 1.6 + float(i) * 5.2, 9.) - .5, N(g * 1.6 + 31. + float(i) * 3.1, 9.) - .5); float v = (g.x * 1.1 + g.y * .8) * 2.6, f = fract(v), e = fwidth(v) * .8; vec3 l = C[nC - 1];
    #define band(a, b) (smoothstep(a - e, a + e, f) * (1. - smoothstep(b - e, b + e, f)))
    col = mix(C[0], l, band(.5, .555)); col = mix(col, C[1], band(.555, .76)); col = mix(col, l, band(.76, .8)); col = mix(col, C[1], band(.88, .905)); col = mix(col, l, band(.955, .975));
  } else if (mode == 12) { vec2 g = alt == 1 ? floor(q / 4.) * 4. : q; float a = fbm(g * .034, 10.), b = fbm(g * .04 + 40., 10.), e = fbm(g * .05 + 80., 10.); col = b > .56 ? C[2] : a > .5 ? C[1] : e > .62 ? C[3] : C[0]; }
  else if (mode == 13) { vec4 f = cell(q / 15., 11.), g = cell(q / 6. + 9., 12.); n = normalize(tilted(f.zw, .16) + tilted(g.zw, .07)); col = C[0] * (.6 + .5 * f.w + .2 * g.w); col = mix(col, vec3(.85), .3 * smoothstep(.05, 0., f.y - f.x)); metal = .55; rough = .16; }
  else if (mode == 14) { float a = fling(q, 37.); n = up; col = mix(C[0], C[1], a); rough = mix(.5, .3, a); if (nC > 2) col = mix(col, C[2], fling(q + 7., 47.)); }
  else if (mode == 15) { vec2 g = q / 2.1, f = fract(g) - .5; ivec2 i = ivec2(floor(g)); bool warp = ((i.x + i.y) & 3) < 2; float u = warp ? f.x : f.y, v = warp ? f.y : f.x, h = H(vec2(floor((warp ? q.x : q.y) * 7.), warp ? i.y : i.x), 13.).x; vec2 t = vec2(u * .8 + (h - .5) * .2, v * .22); n = normalize(vec3(warp ? t : t.yx, 1.)); col = mix(C[0], C[1], .2 + .5 * h) * (1. - 1.5 * u * u) * (warp ? 1. : .72); metal = .75; rough = .34; }
  if (mode == 6 || mode > 9 && mode < 13) n = normalize(vec3(grain.xy * pores, 1.));
  if (mode == 10 || crack > 0) {                                                                                      // islands of the colour on top of another one
    float e = crackle(P, Up), m = smoothstep(-.09, .09, e); vec3 h = H(q / .17, 23.); if (gapM > 0.) base *= .86 + .28 * h.z; base *= 1. - .35 * exp(e * 5.); col = mix(base, col, m); metal = mix(gapM, metal, m); outSpec = mix(gapM > 0. ? 1. : look.z, outSpec, m); rough = mix(gapM > 0. ? .36 : look.x, rough, m);
    n = normalize(vec3(mix(gapM > 0. ? tilted(h.xy, .075).xy : vec2(0.), n.xy, m) - vec2(dFdx(e), dFdy(e)) * exp(-e * e * 9.) * 1.6, 1.));
  }

  float dust = H(q * 6., 14.).x - .5, a = cali == 0 ? 1. : cali == 1 || cali == 3 ? smoothstep(caliW * 1.12, caliW * .16, db) : smoothstep(caliW * .1, caliW * 1.05, db);
  if (cali > 2) clear = bare * vec3(1.02, .7, .34);                                                                   // summer: amber instead of clear
  if (mode > 0 && mode < 5) col = blend(clear, col, a); else if (cali > 0) { a = clamp(a + dust * .5 * a * (1. - a), 0., 1.); col = mix(clear, col, a); n = normalize(mix(grain, n, a)); metal *= a; }

  if (flake > 0 && face == 0) {                                                                                       // voids in the wood filled with metal flake
    float v = fbm(q * vec2(.021, .012) + 11., 15.) + (N(q * .3, 16.) - .5) * .035 + (1. - rel) * .02, s = flake == 2 ? max(.049 - abs(v - .5), v - .665) : min(.016 - abs(v - .5), (N(q * .02, 17.) - .45) * .1), m = smoothstep(-.003, .003, s); vec4 f = cell(q / .95, 18.);
    col = mix(col * mix(1., .4, smoothstep(-.016, -.002, s)), flakeC * (.35 + 1.4 * f.w), m); n = normalize(mix(n, tilted(f.zw, .32), m)); metal = mix(metal, 1., m); rough = mix(rough, .2, m);
  }
  vec3 low = col; float t = 1. - exp(-4.5 * exp(-pow(db / (.52 * edgeW), 2.))); t = clamp(t + dust * .3 * t * (1. - t), 0., 1.);
  if (edge == 1 || edge == 4) { col = mix(col, edge == 1 ? vec3(.0045, .0045, .005) : vec3(.8, .81, .8), t); n = normalize(mix(n, up, t)); metal *= 1. - t; rough = mix(rough, .5, t); }
  else if (edge == 2) col *= exp(-3.4 * t); else if (edge == 3) col *= exp(-2.9 * smoothstep(edgeW * .4, edgeW * 2.1, db)); else if (edge == 5) col *= pow(vec3(.86, .4, .08), vec3(t));
  if (splat > 0) { float m = fling(q, 63.); col = mix(col, splatC, m); metal *= 1. - m; if (splat == 2) n = normalize(vec3(mix(n.xy, -vec2(dFdx(m), dFdy(m)) * 1.4, max(m, step(.001, fwidth(m)))), 1.)); else n = normalize(mix(n, up, m)); }
  if (dipM > 0 && face == 0) { float m = smoothstep(.1, .35, dipAt(at)); col = mix(col, dipM == 1 ? bare : dipC, m); n = normalize(mix(n, dipM == 1 ? grain : normalize(vec3(grain.xy * pores, 1.)), m)); metal *= 1. - m; rough = mix(rough, look.x, m); }      // the scoop goes with the sides
  float b = face == 0 ? d : z, bw = face == 0 ? bindW : bindH;
  if (bind > 0 && face != 1 && face != 3) {
    if (b < bw) { n = bind == 1 ? grain : up; metal = 0.; col = bind == 1 ? bare : bind == 2 ? bindC : bind == 3 ? vec3(mod(floor(b / bw * 5.), 2.) < 1. ? .012 : .78) : mix(hue(.36 + .5 * fbm(q * .16, 19.)), vec3(.62, .72, .68), .62) * (.45 + .7 * fbm(q * .5, 20.)); }
    col *= 1. - .6 * smoothstep(.2, .06, abs(b - bw));
  }
  float lac = 1.;
  #ifdef RELIC
  { bool plastic = bind > 1 && face != 1 && face != 3 && b < bw; vec2 f = wear(P, at, toRim, rims); lac = relic(P, Up, plastic ? vec2(-20.) : f, w, low, col, n, rough, metal, outSpec); }
  #endif
  outColor = col; outNormal = n * .5 + .5; outOrm = vec3(lac, rough, metal);
}`;

// ---- options -> uniforms ----
const COATS = { gloss: { clearcoat: 1, clearcoatRoughness: .03 }, satin: { clearcoat: .9, clearcoatRoughness: .37 }, raw: { clearcoat: 0, clearcoatRoughness: .5 }, oil: { clearcoat: .4, clearcoatRoughness: .32 } }, WET = { gloss: 1, satin: .85, raw: .15, oil: 2 };      // how far it darkens bare wood; above 1 it turns it golden as well
const coatOf = (s, top) => ({ 'clear-gloss': 'gloss', 'satin-matte': 'satin', 'ultra-thin-raw-tone-satin': 'raw', 'tung-oil': 'oil', 'gloss-top-raw-tone-body': top ? 'gloss' : 'raw', 'gloss-top-tung-oil-body': top ? 'gloss' : 'oil' })[s.coat];
const BIND = { 'natural-top-wood': [1, 3, 0], 'natural-top-wood-on-bevel': [1, 0, 0], 'deep-natural-top-wood': [1, 6, 7], 'multi-layer': [3, 3.4, 6.35], black: [2, 2.2, 6.35, '#121214'], white: [2, 2.2, 6.35, '#e9e8e3'], cream: [2, 2.2, 6.35, '#e4d2a2'], abalone: [4, 3, 0] };
const colours = F => { const c = F.c.slice(0, 4).map(lin); return { mode: MODES.indexOf(F.mode), C: [0, 1, 2, 3].map(i => c[i] || c[0] || lin('#808080')), nC: c.length, alt: +!!(F.deep || F.rainbow || F.clear || F.digital), metalAmt: /pearl|white/i.test(F.name) ? .5 : F.mode === 'shift' ? .92 : .85 }; };
// The finish of one face (0 top, 1 back, 2 sides), following the rear option
function plan(s, face) {
  let F = lookOf(s), edge = s.edge, cali = F.mode === 'natural' ? 'none' : s.cali; const r = s.rear;
  if (face && r !== 'match-top-with-bursts') {
    cali = edge = 'none'; const paint = h => ({ mode: 'solid', c: [h] });
    if (r === 'natural-clear') F = { mode: 'natural', c: [] }; else if (r === 'black-back-sides') F = paint(BLACK); else if (r === 'white-back-sides') F = paint(WHITE);
    else if (r === 'black-sides-w-black-burst-back') { if (face === 2) F = paint(BLACK); else { F = { mode: 'natural', c: [] }; edge = 'black-burst'; } }
  }
  return { F, cali, edge };
}
const regionOf = (face, g) => face === 2 ? [0, 0, g.len, BODY_T] : g.region;
const bareWoods = lru(5), painted = {}, mats = Object.fromEntries(FACES.map(n => [n, new THREE.MeshPhysicalMaterial({ name: 'finish ' + n })]));
function bareWood(s, L, g, face, F, bindW, bindH) {
  const onyx = F.mode === 'onyx', [body, treble, mid] = onyx ? Array(3).fill('swamp-ash') : bodyWoods(s), ashy = [body, treble, mid].reduce((a, w, i) => a | /ash$/.test(w) << i, 0), top = onyx ? 'swamp-ash' : s.top, neck = face === 1 && s.joint === 'neck-through' ? opt(s, 'neck') : null, stripes = neck?.stripes || [], capped = +(s.topType !== 'none' && face !== 1);
  const u = { face, bindW, bindH, capped, lay: ['bookmatched', 'single-piece', 'chevron'].indexOf(s.match), pieces: +s.pieces.match(/\d/)[0], edges: surface.edgesOf(s),
    capT: Math.max(s.topType === 'half' ? 6.35 : .6, /natural-top/.test(s.binding) ? Math.max(bindH, surface.topDrop(s)) + .1 : 0),      // a natural binding needs a top that deep
    amt: { standard: .75, '5a': 1.05, '7a': 1.35 }[s.grade], neckHalf: neck ? L.halfAt(0) : 0, ashy, ash: onyx || !ashy ? 0 : ['none', 'antique-ash', 'blacked-out-ash', 'summer-ash'].indexOf(s.ash) };
  const ids = neck ? [body, neck.wood, ...stripes.map(t => t[0])] : [body, top]; u.sheet = +(capped && u.lay === 1 && top === 'poplar-burl'); if (u.sheet) ids[2] = 'poplar'; ids[5] = treble; ids[6] = mid;
  return bareWoods(JSON.stringify([ids, u, stripes, face === 1 ? '' : g.key]), () => bake({ region: regionOf(face, g), ppm: PPM, maps: ['color', 'normal'], key: 'bare wood', frag: BARE, uniforms: { ...woodUniforms(ids), ...g.uniforms, ...u, stripe: [0, 1, 2].map(i => new THREE.Vector4(stripes[i]?.[1] || 0, stripes[i]?.[2] || 0, stripes[i]?.[3] || 0, 0)) } }));
}
const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'specularIntensityMap', 'clearcoatMap', 'clearcoatNormalMap'];
function set(m, props) { for (const k of MAPS) if (!m[k] !== !props[k]) m.needsUpdate = true; const { normalScale, sheenColor, ...rest } = props; m.normalScale.setScalar(normalScale ?? 1); m.clearcoatNormalScale.setScalar(.3); m.sheenColor.set(sheenColor || '#000').multiplyScalar(2); Object.assign(m, rest); }
// Roughness, metalness and specular intensity of a colour: wood and pigment lie in the lacquer, only the lacquer itself has a surface against air
const baseOf = (F, coat) => [F.mode === 'solid' ? .55 : coat === 'raw' ? .62 : .42, MODES.indexOf(F.mode) < 5 && coat !== 'raw' ? .17 : 0, coat === 'raw' || TEXTURED.includes(F.mode) && F.mode !== 'crackle' ? 1 : .22];
const surfaceOf = (F, coat, full, b, normalMap, { age = 0, only } = {}) => {
  const [roughness, metalness, specularIntensity] = full ? [1, 1, 1] : baseOf(F, coat), orm = full ? b.orm : null;
  return { map: b.color, normalMap: full ? b.normal : normalMap, roughnessMap: orm, metalnessMap: orm, specularIntensityMap: orm, clearcoatMap: age ? orm : null, clearcoatNormalMap: age && !FLAKY.includes(F.mode) ? b.normal : null, ...COATS[coat], ...(age && !only && coat === 'gloss' && { clearcoatRoughness: [0, .05, .09, .15][age] }), roughness, metalness, specularIntensity,
    sheen: F.mode === 'shift' ? 1 : 0, sheenRoughness: .55, sheenColor: F.mode === 'shift' ? F.c[1] : null };
};
// Crackle paint on this face, with the colour in its gaps
const cracks = (s, F, coat, rear) => { const on = /^(solid|metal)$/.test(F.mode) && cracked(s, rear), o = opt(s, 'under'); return { on, uniforms: { look: new THREE.Vector3(...baseOf(F, coat)), crack: +on, gapC: lin(on ? o.c[0] : '#fff'), gapM: on && o.type === 'metal' ? .85 : 0 } }; };

// State keys the body finish depends on
export const FINISH_KEYS = ['shape', 'joint', 'guard', 'jack', 'finish', 'trans', 'burst', 'solid', 'metal', 'sparkle', 'special', 'customColor', 'customKind', 'cali', 'caliW', 'edge', 'edgeW', 'splat', 'splatStyle', 'flake', 'flakeStyle', 'coat', 'rear', 'crack', 'under', 'relic', 'topType', 'top', 'body', 'grade', 'match', 'pieces', 'mid', 'treble', 'ash', 'edges', 'binding', 'joint', 'neck'];
let last;
// The three materials are persistent: calling this again after an option changed updates them in place, no geometry rebuild needed.
// top/back uv: planar 0..1 over L.FRAME (u = (x - x0) / w, v = (Y - y0) / h, same for the back), with the rounded edge unrolled outwards. side uv: u = distance along L.outline 0..1, v = 0 at the back face .. 1 at the top face
export function bodyMaterials(s, L) {
  const g = shapeOf(s, L), key = g.key + FINISH_KEYS.map(k => s[k]).join('|'); if (key === last) return mats; last = key;
  const [bind, w = 0, bindH = 0, bindHex] = BIND[s.binding] || [0], bindW = w || surface.edgeWidth(s);
  FACES.forEach((name, face) => {
    const { F, cali, edge } = plan(s, face), coat = coatOf(s, !face), wood = bareWood(s, L, g, face, F, bindW, bindH), plainRear = face && s.rear !== 'match-top-with-bursts', splat = plainRear || s.splat === 'none' ? 0 : s.splatStyle === 'textured' ? 2 : 1, flake = face || s.flake === 'none' ? 0 : s.flakeStyle === 'artistry' ? 2 : 1, crack = cracks(s, F, coat, face), wear = spotsOf(L, s.relic), { age } = wear, rim = plan(s, 2).F, dipM = face || !g.uniforms.dip.z || rim.mode === F.mode && rim.c[0] === F.c[0] ? 0 : rim.mode === 'natural' ? 1 : 2, full = TEXTURED.includes(F.mode) || flake > 0 || splat === 2 || crack.on || age > 0,
      woody = MODES.indexOf(F.mode) < 6, pores = woody ? 1 : !/ash$|mahogany/.test(face || s.topType === 'none' ? bodyWoods(s).join() : '') ? 0 : coat === 'gloss' ? .12 : .55;      // pores: how far the grain shows in the surface
    const old = painted[name], b = painted[name] = bake({ region: regionOf(face, g), ppm: PPM, maps: full ? ['color', 'normal', 'orm'] : ['color'], key: age ? 'relic' : 'finish', frag: age ? '#define RELIC\n' + FINISH : FINISH, into: old, uniforms: { ...g.uniforms, dipM, dipC: lin(rim.c[0] || '#fff'), ...colours(F), ...crack.uniforms, ...age && { ...wear, gloss: +(coat === 'gloss'), opaque: +!woody, soft: woody && /raw|oil/.test(coat) ? 9 : .09, grime: 1 }, pores, dyed: 1, face, woodC: wood.color, woodN: wood.normal, cali: CALI.indexOf(cali), edge: EDGE.indexOf(edge), caliW: +s.caliW, edgeW: +s.edgeW, wet: WET[coat], bind, bindW, bindH, bindC: lin(bindHex || '#fff'), splat, splatC: lin(splat ? opt(s, 'splat').c[0] : '#fff'), flake, flakeC: lin(flake ? opt(s, 'flake').c[0] : '#fff') } });
    if (old && old.rt !== b.rt) old.dispose();
    set(mats[name], { ...surfaceOf(F, coat, full, b, pores ? wood.normal : null, wear), normalScale: full ? 1 : pores });
  });
  return mats;
}

// Uniforms without a body: no edges, bursts, splatter or binding
const PLAIN = { pores: 0, dyed: 1, face: 3, frame: new THREE.Vector4(0, 0, 1, 1), dip: new THREE.Vector4(), arms: [new THREE.Vector4(), new THREE.Vector4()], dipM: 0, dipC: lin('#fff'), len: 1, edgeN: new THREE.Vector2(), woodC: flat, woodN: flat, field: flat, line: flat, cali: 0, edge: 0, caliW: 60, edgeW: 30, wet: 1, bind: 0, bindW: 0, bindH: 0, bindC: lin('#fff'), splat: 0, splatC: lin('#fff'), flake: 0, flakeC: lin('#fff') };
// Same finish for other painted wooden parts (neck, headstock); uv planar in mm, region: [x0, Y0, w, h]. Cached, never dispose it.
export function paintMaterial(s, { gloss = true, wood = 'maple', rear, ...cut } = {}) {
  const F = lookOf(s), finish = gloss ? 'gloss' : 'satin', crack = cracks(s, F, finish, rear), { region, ppm } = cut;
  if (F.mode === 'natural') return woodMaterial(wood, { ...cut, finish });
  const sheer = MODES.indexOf(F.mode) < 5;                                                                            // the wood shows through, with one colour of a burst or fade. On a neck it is tinted lacquer: no dye gathers in the grain (dyed)
  return keep('paint' + JSON.stringify([F, gloss, crack, region, sheer && [wood, cut, rear]]), () => {
    if (sheer) {
      const raw = woodMaterial(wood, { ...cut, finish: 'raw' }), one = F.mode === 'denim' ? F : { ...F, mode: 'trans', c: [F.c[F.mode === 'burst' ? 1 : 0]] };
      const b = bake({ ...cut, maps: ['color', 'normal'], key: 'finish', frag: FINISH, uniforms: { ...PLAIN, ...colours(one), ...crack.uniforms, woodC: raw.map, woodN: raw.normalMap, dyed: +!rear } }), m = new THREE.MeshPhysicalMaterial({ name: 'wood painted' });
      for (const t of [b.color, b.normal]) { t.repeat.set(1 / region[2], 1 / region[3]); t.offset.set(-region[0] / region[2], -region[1] / region[3]); }
      set(m, surfaceOf(one, finish, false, b, b.normal)); return m;
    }
    const full = TEXTURED.includes(F.mode) || crack.on, m = new THREE.MeshPhysicalMaterial({ name: 'paint' });
    const b = F.mode === 'solid' && !crack.on ? {} : bake({ region, ppm, maps: full ? ['color', 'normal', 'orm'] : ['color'], key: 'finish', frag: FINISH, uniforms: { ...PLAIN, ...colours(F), ...crack.uniforms } });
    for (const t of b.rt?.textures || []) { t.repeat.set(1 / region[2], 1 / region[3]); t.offset.set(-region[0] / region[2], -region[1] / region[3]); }
    set(m, { ...surfaceOf(F, finish, full, b, null), map: b.color || null }); if (!b.color) m.color.set(F.c[0]); return m;
  });
}
