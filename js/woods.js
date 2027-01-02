// Wood: GLSL library, photo textures, and materials for wooden parts.
import * as THREE from 'three';
import { WOODS, TINTS } from './data.js';
import { PHOTOS } from './wood-photos.js';
import { bake, keep, toCanvas, getBakeRenderer } from './bake.js';

const FIGS = ['none', 'quilt', 'birdseye', 'burl', 'spalt'];
const CUTS = { flat: [48, 130, .055, 2], side: [160, 130, .055, 2], rift: [-70, 95, .05, 2], quarter: [-420, 40, .02, 2] };   // pith x, pith depth, taper, wobble (mm)
const ROWS = 12, SLOTS = 7, blank = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); blank.needsUpdate = true;
const photos = {};

export async function loadWoods() {
  const aniso = getBakeRenderer()?.capabilities.getMaxAnisotropy() || 1;
  await Promise.all(Object.entries(PHOTOS).map(async ([id, p]) => {
    try {
      const t = await new THREE.TextureLoader().loadAsync(new URL('../' + p.src, import.meta.url).href); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
      t.wrapS = t.wrapT = p.wrap === 'repeat' ? THREE.RepeatWrapping : THREE.MirroredRepeatWrapping; photos[id] = t;
    } catch { console.warn('wood photo missing, using the procedural version:', p.src); }
  }));
}

// GLSL for up to 7 woods per shader, photographed ones among the first 4. p in mm: x across the grain (0 = centre line), y along the grain (up the neck), z depth below the surface.
// amount: figure strength (1 = normal). albedo: linear reflectance of bare sanded wood. normal: tangent-space unit vector (pores + fibre tilt, which gives the shimmer). rough: bare wood roughness.
export const WOOD_GLSL = `
uniform vec4 woodP[${SLOTS * ROWS}];
uniform sampler2D woodTex0, woodTex1, woodTex2, woodTex3;
vec3 wR(ivec2 c, int s){ uvec3 v = uvec3(uint(c.x), uint(c.y), uint(s)) * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return vec3(v) * 2.3283064e-10; }
vec3 wN(vec2 p, int s){ vec2 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6. - 15.) + 10.); ivec2 c = ivec2(i); return mix(mix(wR(c, s), wR(c + ivec2(1, 0), s), f.x), mix(wR(c + ivec2(0, 1), s), wR(c + ivec2(1, 1), s), f.x), f.y) * 2. - 1.; }   // three value noises, -1..1
vec3 wL(float x, int s){ float i = floor(x), f = x - i; ivec2 c = ivec2(int(i), 91); return mix(wR(c, s), wR(c + ivec2(1, 0), s), f * f * (3. - 2. * f)) * 2. - 1.; }   // the same along a line
float wG(vec2 p, int s){ vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.); ivec2 c = ivec2(i);                                                                            // gradient noise, about -1..1
  #define g(o) dot(wR(c + ivec2(o), s).xy * 2. - 1., f - vec2(o))
  return 1.5 * mix(mix(g(vec2(0)), g(vec2(1, 0)), u.x), mix(g(vec2(0, 1)), g(vec2(1)), u.x), u.y);
  #undef g
}
float wF(vec2 p, int s){ return wG(p, s) * .58 + wG(p * 2.07 + 13.1, s + 1) * .29 + wG(p * 4.21 + 5.7, s + 2) * .15; }
// Open pores: short dashes along the grain. x = coverage, y = side slope
vec2 wPores(vec2 u, float w, float len, float dens, float px, int s){
  float cw = w * 2.3, ix = floor(u.x / cw); vec2 r = vec2(0.);
  for (int i = -1; i <= 1; i++) {
    float cx = ix + float(i), v = u.y / len + wR(ivec2(int(cx), 977), s).x * 17., iy = floor(v); ivec2 c = ivec2(int(cx), int(iy)); vec3 h = wR(c, s + 1), g = wR(c, s + 2);
    if (h.x > dens) continue;
    float hl = .2 + .29 * g.x, sy = (v - iy - .5 - (g.y - .5) * (1. - 2. * hl)) / hl; if (abs(sy) > 1.) continue;
    float ww = w * (.3 + .4 * h.y) * sqrt(1. - sy * sy), dx = u.x - (cx + .5 + (h.z - .5) * .5 + sy * (g.z - .5) * .3) * cw, e = max(px, w * .6), m = (1. - smoothstep(ww - e * .5, ww + e * .5, abs(dx))) * min(1., ww * 2. / px) * (.45 + .55 * g.z);
    if (m > r.x) r = vec2(m, clamp(dx / max(ww, .02), -1., 1.) * m);
  }
  return r;
}
// Irregular waves along the grain, coherent over "cell" mm. xy = unit phase vector, z = strength (0 where bands fork or fade)
vec3 wWave(vec2 p, float wl, vec2 cell, int s){
  vec3 a = wN(p / cell, s), b = wN(p / cell * 1.83 + 31.7, s + 1), k = wN(p / cell * .27 + 7.3, s + 2); vec2 n = a.xy + b.xy * .5;
  float ph = 6.28318 * (p.y + p.x * (.05 + .14 * k.x) + k.y * wl * 2.) / wl, c = cos(ph), d = sin(ph), m = length(n);
  return vec3(vec2(n.x * c + n.y * d, n.y * c - n.x * d) / max(m, .02), smoothstep(0., .55, m));
}
// Buds: nearest eye of a jittered grid. xy = offset from its centre in eye radii, z = random, w = distance (9 = none near)
vec4 wEye(vec2 p, float cell, float dens, vec2 size, int s){
  p /= cell; vec2 i = floor(p); vec4 r = vec4(9., 9., 0., 9.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { ivec2 c = ivec2(i) + ivec2(x, y); vec3 h = wR(c, s), g = wR(c, s + 1); if (g.x > dens) continue; vec2 d = (p - vec2(c) - .1 - .8 * h.xy) * cell / mix(size.x, size.y, h.z * h.z); float l = length(d); if (l < r.w) r = vec4(d, g.y, l); }
  return r;
}
// Quilt: cushions lapping over each other like roof tiles. x = height on the one on top (-1 at its lower edge .. 1), y = mm inside its edge, z = mm to the edge of the nearest one lying over it, w = its dome
vec4 wQuilt(vec2 p, int s){
  vec2 cell = vec2(22., 9.), i = floor(p / cell); vec4 r = vec4(.4, 9., 9., 0.); float top = -1e5;
  for (int k = 0; k < 50; k++) {
    int n = k % 25; ivec2 c = ivec2(i) + ivec2(n % 5 - 2, n / 5 - 2); vec3 h = wR(c, s), g = wR(c, s + 1); vec2 o = (vec2(c) + .15 + .7 * h.xy) * cell, a = vec2(mix(15., 42., g.x * g.x), mix(8., 14., g.y)), d = (p - o) / a;
    d.y += d.x * d.x * .22 + d.x * (h.z - .5) * .9; float l = pow(pow(abs(d.x), 2.4) + pow(abs(d.y), 2.4), .4167), order = o.y + g.z * 9.;
    if (k < 25) { if (l < 1. && order > top) { top = order; r = vec4(d.y, (1. - l) * a.y, 9., 1. - l * l); } } else if (l >= 1. && order > top) r.z = min(r.z, (l - 1.) * a.y);
  }
  return r;
}
vec3 wPhoto(int slot, vec2 uv, vec2 dx, vec2 dy){ return slot == 0 ? textureGrad(woodTex0, uv, dx, dy).rgb : slot == 1 ? textureGrad(woodTex1, uv, dx, dy).rgb : slot == 2 ? textureGrad(woodTex2, uv, dx, dy).rgb : textureGrad(woodTex3, uv, dx, dy).rgb; }

// Lighter (k > 0, levelling off below white) or darker (k < 0): shaded fibres look warmer, never greyer
vec3 wShade(vec3 c, float k){ c = max(c, .001); float m = max(c.r, max(c.g, c.b)), g = exp(k); return c * g / (1. + m * max(g - 1., 0.) / .97) * pow(c / m, vec3(k > 0. ? -.5 * k : -k)); }
// Colour under a clear finish: deeper and slightly warmer
vec3 woodWet(vec3 c){ return pow(c, vec3(1.12, 1.17, 1.25)) * vec3(.97, .94, .9); }
void wood(int slot, vec3 p, float amount, out vec3 albedo, out vec3 normal, out float rough){
  int o = slot * ${ROWS}; vec4 A = woodP[o], B = woodP[o + 1], C = woodP[o + 2], D = woodP[o + 3], cut = woodP[o + 4], K = woodP[o + 5], P = woodP[o + 6], F = woodP[o + 7], T = woodP[o + 8], M = woodP[o + 9], N = woodP[o + 10], J = woodP[o + 11];
  int s = int(A.w) * 64; vec2 ddx = dFdx(p.xy), ddy = dFdy(p.xy); float px = clamp(max(length(ddx), length(ddy)), .04, 1.2);
  rough = T.w; vec2 tilt = vec2(0.);
  if (M.x > 0.) {                                               // photographed board: relief and roughness from its own luminance
    vec2 q = vec2(p.x + p.z * .7, p.y) - M.zw, st = 1. / M.xy, e = vec2(max(px, .12), 0.); ddx *= st; ddy *= st;
    albedo = wPhoto(slot, q * st, ddx, ddy);
    #define wL(v) dot(wPhoto(slot, (q + v) * st, ddx, ddy), vec3(.3, .6, .1))
    float l = dot(albedo, vec3(.3, .6, .1)), m = dot(A.rgb, vec3(.3, .6, .1)); tilt = vec2(wL(e.xy) - wL(-e.xy), wL(e.yx) - wL(-e.yx)) / m * .22;
    #undef wL
    float k = pow(max(l / m, .02), (amount - 1.) * .6); albedo *= k; rough += clamp((m - l) / m, -.3, 1.) * .12;
    normal = normalize(vec3(-clamp(tilt, -.35, .35), 1.)); return;
  }
  int fig = int(F.x); float fa = F.y * amount, fs = F.z, fl = J.x * amount;
  float f = p.x + p.z * .83, y = p.y, dr = 0.;                   // fold depth into the across-grain coordinate for everything but the rings
  vec3 w0 = wN(vec2(f / 95., y / 260.), s), w1 = wN(vec2(f / 26., y / 95.), s + 1); f += w0.x * 5. + w1.x * 1.1;
  vec4 eye = vec4(9.);
  if (fig == 2) { float q = smoothstep(-.35, .5, wG(vec2(f, y) / 34., s + 30)); eye = wEye(vec2(f, y * .85) / fs, 5.4, .1 + .8 * q, vec2(.7, 1.9), s + 31); float k = exp(-eye.w * eye.w * .55); dr -= k * 1.6; f += eye.x * k * .35; }
  vec3 h0 = wN(vec2(f * 2.3, y * .045), s + 2), h1 = wN(vec2(f * 5.1, y * .11), s + 3), h2 = wN(vec2(f * .62, y * .014), s + 4);   // fibres
  float fib = h0.x * .5 + h1.x * .34 + h2.x * .3; vec4 quilt;
  if (fig == 1) { vec2 q = vec2(f, y + fib * .15) / fs; quilt = wQuilt(q + vec2(wG(q / 31., s + 30) * 13., wG(q / 24., s + 31) * 9. + wG(q / vec2(11., 5.), s + 32) * 1.6), s + 33); dr += quilt.w * 2.6 * fa; }
  // growth rings: a fluted, bumpy trunk around a wandering pith. Where the face runs almost parallel to a ring, its bumps draw the cathedral arches
  float u = p.x + p.z * .5, yj = y + (h0.y + h2.y) * K.z * 14., ax = p.x - cut.x - J.z * y + w0.y * cut.w * 2.;
  float dz = cut.y - p.z + cut.z * yj + cut.w * (wG(vec2(u / 74., y / 300.), s + 5) * 3.6 + wG(vec2(u / 25., yj / 115.), s + 6) * 1.1 + wG(vec2(p.x / 8., yj / 38.), s + 7) * .3), r = sqrt(ax * ax + dz * dz) + dr;
  float t = r / B.w; t += wL(t * .17, s + 8).x * 1.15 + wL(t * .61, s + 9).x * .2 + fib * K.z * .5;                         // good and bad years
  float id = floor(t), ph = t - id, e = clamp(length(vec2(dFdx(t), dFdy(t))), .01, .5), swell = wG(vec2(id * 3.7, yj / 80.), s + 10); vec3 rr = wR(ivec2(int(id), 5), s + 8);
  float ring = K.x > 0. ? pow(ph, K.x) * (1. - smoothstep(1. - e, 1., ph)) : pow(1. - ph, -K.x) * smoothstep(0., e, ph);
  ring *= mix(1., .2 + 1.1 * rr.x + .5 * swell, K.y) * C.w * (1. + fib * (K.x > 0. ? .8 : 1.7)); ring += C.w * .16 * wL(t * 5.3, s + 9).y * ph;
  if (N.x > 0.) {                                                // dark line at each ring boundary: abrupt outside, soft inside, swelling and thinning along its length
    float lw = max(N.y * mix(1., .2 + 1.5 * rr.z * rr.z + .9 * swell, K.y), px * .6), d = (ph < .5 ? ph / .5 : 1. - ph) * B.w / lw * (1. + fib * .5); ring = max(ring, N.x * min(1., N.y / lw * 1.6) * (.45 + .75 * rr.y) * exp(-d * d * d) * (1. + fib * .4));
  }
  vec3 col = mix(A.rgb, B.rgb, clamp(ring, 0., 1.));
  if (K.w > 0.) {                                                // pigment streaks following the rings; woods without pores have a second pigment
    float q = r + w1.z * T.z * .25, v = wG(vec2(q / T.z, yj / (T.z * 22.)), s + 25) + wG(vec2(q / T.z * 2.9, yj / (T.z * 40.)), s + 26) * .5 + wG(vec2(q / T.z * 7.7, yj / (T.z * 40.)), s + 27) * .22 + fib * .16;
    col = mix(col, D.w > 0. ? C.rgb : mix(C.rgb, D.rgb, smoothstep(-.3, .3, w0.z)), smoothstep(.1, .5, v) * K.w);
  }
  if (N.w > 0.) {                                                // spider web: inky contour lines of a bumpier trunk. They crowd, close into loops, and bleed out on one side
    float v = y + (h0.y + h2.y) * .7, q = (r + wG(vec2(u / 17., v / 95.), s + 22) * 8. + wG(vec2(u / 6., v / 40.), s + 23) * 1.4) / J.w; q += wL(q * .43, s + 24).x * .8;
    float i = floor(q + .5), g = clamp(length(vec2(dFdx(q), dFdy(q))) / px, .06 / J.w, 9.), d = (q - i) / g + h1.z * .07; vec3 k = wR(ivec2(int(i), 78), s + 24); float w = J.w * (.04 + .36 * k.x * k.x) * smoothstep(-.7, .5, wG(vec2(i * 3.7, v / 55.), s + 29));
    float a = abs(d) / (w + .01); col = mix(col, C.rgb, N.w * smoothstep(0., px, w * 2.) * max(exp(-a * a * a), d > 0. ? .75 * k.y * k.y * exp(-d / (w * 6. + .01)) : 0.));
  }
  col = wShade(col, T.y * (w0.y * .6 + w1.y * .5) + fib * P.w);
  if (T.x > 0.) col *= 1. - T.x * wPores(vec2(f, y), .11, 1.5, .55, px, s + 28).x;                                  // ray flecks: tiny short dashes
  // interlocked grain: bands along the grain leaning up or down
  if (F.w > 0.) { float q = f + w0.z * 13. + w1.z * 3., v = wG(vec2(q / 12., y / 190.), s + 11) + wG(vec2(q / 4.3, y / 80.), s + 12) * .55; v = clamp(v * 1.6, -1., 1.); col = wShade(col, v * F.w * .22); tilt.y += v * F.w * .22; }
  if (fl > 0.) {                                                 // flame: fibres waving in and out of the surface. Long, gently wandering lines of uneven spacing, crisp on one side
    float k = J.y; vec2 q = vec2(f, y + (h0.y + h1.y) * .09 + wG(vec2(f / 80., y / 60.) / k, s + 21) * 7. * k + wG(vec2(f / 26., y / 21.) / k, s + 22) * 1.5 * k); vec3 a = wWave(q, 5.7 * k, vec2(80., 16.) * k, s + 13), b = wWave(q + 57., 2.9 * k, vec2(38., 7.) * k, s + 16);
    float m = a.z * (.35 + .8 * smoothstep(-.45, .4, wG(vec2(f / 75., y / 48.), s + 19))), v = (a.x + .7 * a.x * a.y) * m * .8 + (b.x + .7 * b.x * b.y) * b.z * .42; v = (v + .6 * v * v - .3) / sqrt(.55 + .45 * v * v);          // thin light lines on a wider dark ground
    col = wShade(col, fl * v * .17); tilt.y += fl * (a.y * m + b.y * b.z * .5) * .16;
  }
  if (fig == 1) {                                                // quilt: every cushion turns from light to deep amber towards its lower edge, a thin light line parts it from the next
    float low = smoothstep(.5, -.7, quilt.x) * (1. - smoothstep(.8, 7.5, quilt.y)) * smoothstep(-.5, 1.3, quilt.y), k = .8 + .5 * wG(vec2(f / 34., y / 17.), s + 34), v = .3 - 1.25 * low + (.42 * exp(-quilt.z * quilt.z * 1.6) + .25 * exp(-quilt.y * quilt.y * 5.)) * (1. - low);
    vec3 a = wWave(vec2(f, y) / fs, 5.2, vec2(24., 8.), s + 36); v += a.x * a.z * .13 + wG(vec2(f, y) / fs / vec2(18., 6.), s + 35) * .3; v *= k;
    col = mix(wShade(col, fa * v * .2), C.rgb, fa * clamp(-v * .6, 0., .75)); tilt.y += fa * v * .13;
  } else if (fig == 2) {                                         // birdseye: small buds, pointed below, with a brown lower lip
    float d = eye.w / (1. + .45 * exp(-7. * eye.x * eye.x) * step(eye.y, 0.)), on = fa * (.5 + .7 * fract(eye.z * 13.)), lip = exp(-(d - .8) * (d - .8) * 14.) * (.55 - .45 * eye.y / max(eye.w, .2)), pip = exp(-d * d * 10.);
    col = mix(wShade(col, on * exp(-(d - 1.7) * (d - 1.7) * 3.) * .08), B.rgb * .62, clamp(on * (lip * .55 + pip * .7), 0., 1.)); tilt += fa * eye.xy * exp(-d * d * 1.4) * .07;
  } else if (fig == 3) {                                         // burl: clusters of buds in swirling grain
    vec2 q = vec2(f, y) / fs, w = vec2(wF(q / 31., s + 30), wF(q / 31. + 7.7, s + 33)) * 19., g = q + w + vec2(wG(q / 7.5, s + 36), wG(q / 7.5 + 3.3, s + 37)) * 3.2; float clump = smoothstep(-.12, .3, wF(q / 31. + 1.7, s + 38)); q += w * .25;
    vec4 e = wEye(q, 7.6, .05 + .85 * clump, vec2(.5, 3.4), s + 41), e2 = wEye(q + 2.6, 3.1, .02 + .7 * clump, vec2(.3, 1.1), s + 43); if (e2.w < e.w) e = e2;
    float d = e.w * (1. + .3 * wG(e.xy * 1.4 + e.z * 40., s + 45)), on = .4 + .6 * fract(e.z * 13.), cloud = wF(g / 27. + 5., s + 50) * 1.2 + .5 * wF(g / 7., s + 53), L = wF(g / 13., s + 46) * 7. + exp(-d * d * .6) * 1.5, sw = .5 + .5 * sin(6.2832 * L), hair = wN(vec2(L * 8., (g.x + g.y) / 9.), s + 49).x;
    col = mix(A.rgb, B.rgb, clamp(fa * (.04 + .75 * smoothstep(-.3, .6, cloud) + .3 * sw * sw * (.4 + .6 * clump)), 0., .95)); col = wShade(col, hair * .13);
    col = wShade(col, .14 * exp(-(d - 1.6) * (d - 1.6) * 4.)); col = mix(col, B.rgb * .8, .6 * on * exp(-(d - .9) * (d - .9) * 9.)); col = mix(col, D.rgb, (1. - smoothstep(.15, .5, d)) * .9 * on);
    float bark = smoothstep(.5, .6, wF(q / 17. + 20., s + 59) + hair * .04); col = mix(col, D.rgb * (.8 + .4 * sw), bark * .9); rough += bark * .15; tilt += (vec2(wG(g / 6.5, s + 61), wG(g / 6.5 + 5., s + 62)) * .3 + e.xy * exp(-d * d) * .35) * fa;
  } else if (fig == 4) {                                         // spalting: bleached pockets and brown stain fenced by thin black zone lines
    vec2 q = vec2(f, y * .34 + fib * .35) / fs; q += vec2(wF(q / 14., s + 30), wF(q / 14. + 4.4, s + 33)) * vec2(7., 5.);
    float n = wG(q / 3.4, s + 44) * .035, u = wF(q / 27. + 8., s + 36) - .06 + n, v = wF(q / 36. + 31., s + 39) + .04 - n, lw = .2 + .22 * wG(q / 5., s + 42);
    #define wLine(u) (1. - smoothstep(lw, lw + px, abs(u) / max(length(vec2(dFdx(u), dFdy(u))), 1e-5) * px))
    float line = max(wLine(u), wLine(v) * smoothstep(-.35, .1, wG(q / 16., s + 43)));
    #undef wLine
    col = mix(col, C.rgb, fa * (u < 0. ? .12 + .6 * exp(u * 6.) + .25 * w1.x : .03)); col = wShade(col, fa * (.08 - .16 * smoothstep(-.02, .02, v))); col = mix(col, D.rgb, fa * line * .93);
  }
  // open pores
  if (D.w > 0.) { float d = D.w * mix(1., .1 + 1.5 * smoothstep(0., e, ph) * (1. - smoothstep(.2, .5, ph)), P.z); vec2 a = wPores(vec2(f, y), P.y, P.x, d, px, s + 20), b = wPores(vec2(f + 3.7, y * 1.13), P.y * .6, P.x * .6, d, px, s + 24); if (b.x * .8 > a.x) a = b * .8; col = mix(col, D.rgb, a.x * N.z); tilt.x += a.y * .3; rough += a.x * .15; }
  albedo = clamp(col, .004, .95); normal = normalize(vec3(-tilt, 1.));
}`;

const lin = h => new THREE.Color(h), vec = {};
function params(id) {
  return vec[id] ||= (() => {
    const w = WOODS[id], v = new Float32Array(ROWS * 4), set = (r, ...a) => v.set(a.flat(), r * 4), col = h => lin(h).toArray(), seed = [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7);
    const { ring = [3, .5, 2, .5], line = [0, .2], cut = 'flat', jitter = .12, pore = [0, 5, .2, 0, .7], streak = [0, 9], fig = ['none', 0, 1], flame = [0, 1], web = [0, 3], ribbon = 0, fleck = 0, tone = .1, fibre = .07, rough = .5 } = w;
    // line: [strength, mm]; web: [strength, spacing mm]; fig: [name, strength, scale]; streak: [strength, mm]; pore: [density, length, width, only in the early wood, strength]
    set(0, col(w.a), seed); set(1, col(w.b), ring[0]); set(2, col(w.c || w.b), ring[1]); set(3, col(w.p || w.b), pore[0]); set(4, Array.isArray(cut) ? cut : CUTS[cut]); set(5, ring[2], ring[3], jitter, streak[0]); set(6, pore[1], pore[2], pore[3], fibre);
    set(7, FIGS.indexOf(fig[0]), fig[1], fig[2] ?? 1, ribbon); set(8, fleck, tone, streak[1], rough); if (photos[id]) { const p = PHOTOS[id]; set(9, p.mm, p.anchor || [0, 0]); } set(10, line, pore[4] ?? .7, web[0]); set(11, flame, (seed % 9 - 4) * .012, web[1]);
    return v;
  })();
}
export function woodUniforms(ids) {
  const woodP = new Float32Array(ROWS * SLOTS * 4), u = { woodP };
  for (let i = 0; i < SLOTS; i++) { const id = ids[i] ?? ids[0]; woodP.set(params(id), i * ROWS * 4); if (i < 4) u['woodTex' + i] = photos[id] || blank; }
  return u;
}

// A finished wooden part: laminations, glue lines, stain, fretboard treatment, then the look of the finish
const PART_GLSL = WOOD_GLSL + `
uniform vec4 lam[3]; uniform float halfW, shift, coat, lit, polish; uniform vec4 dye; uniform int mode;
void bake(vec2 p){
  float f = abs(p.x) / halfW, glue = 9., edges = 0., black = -9.; int slot = 0;
  for (int i = 0; i < 3; i++) if (lam[i].z > 0.) { if (f >= lam[i].x && f < lam[i].y) { slot = i + 1; if (lam[i].w > 0.) black = lam[i].w - abs(f - (lam[i].x > 0. ? .5 * (lam[i].x + lam[i].y) : 0.)) * halfW; } for (int j = 0; j < 2; j++) { float g = lam[i][j]; if (g > 0.) { glue = min(glue, abs(f - g) * halfW); edges += step(g, f); } } }
  vec3 c, n; float r, piece = lam[0].z > 0. && (edges > 0. || lam[0].x > 0.) ? edges * 2. + (edges > 0. ? step(0., p.x) : 0.) + 1. : 0.;
  wood(slot, vec3(p.x + shift + piece * 83., p.y + piece * 211., 0.), 1., c, n, r);
  c *= 1. - .45 * smoothstep(.16, .04, glue); c = mix(c, vec3(.012), smoothstep(-.07, .07, black));
  if (f < polish) { r = .13; n = normalize(vec3(n.xy * .3, 1.)); }
  float l = dot(c, vec3(.3, .6, .1));
  float rel = l / dot(woodP[slot * ${ROWS}].rgb, vec3(.3, .6, .1));                                             // stain sinks in: grain and figure come out stronger
  if (dye.w > 0.) c = mix(c, dye.rgb * mix(.3, .95, smoothstep(0., .5, l / max(rel, .01))) * pow(rel, 1.7), dye.w);
  if (mode == 1) c = vec3(l * .045) + c * .012 + .004;                                                       // black
  else if (mode == 2) c = pow(c, vec3(1.12, 1.25, 1.35)) * vec3(.6, .47, .36);                                // baked
  else if (mode == 3) c = mix(vec3(.012, .013, .016), vec3(.15, .16, .18), smoothstep(.5, 1.3, rel));   // black denim
  else if (mode == 4) { c = vec3(.83, .82, .77) * (.97 + .03 * n.x); n = normalize(vec3(n.xy * .25, 1.)); r = .3; }   // painted white
  outColor = (mode == 4 ? c : mix(c, woodWet(c), coat)) * (1. + lit * dot(n.xy, vec2(-.6, .9))); outNormal = n * .5 + .5; outOrm = vec3(1., mix(r, r * .72, coat), 0.);
}`;
const MODES = { black: 1, baked: 2, 'black-denim': 3, 'painted-white': 4 };
const COATS = { raw: [0, {}], oil: [.7, { clearcoat: .15, clearcoatRoughness: .5 }], satin: [.8, { clearcoat: .5, clearcoatRoughness: .36, specularIntensity: .5 }], gloss: [1, { clearcoat: 1, clearcoatRoughness: .04, specularIntensity: .22 }] };

// Material for wooden parts. spec: a WOODS id, or a NECKS option ({ wood, stripes }).
// o: { region: [x0, Y0, w, h] in mm, finish: 'raw' | 'oil' | 'satin' | 'gloss', treat?: fretboard treatment id, half?: half width the stripes refer to, ppm?, shift?: mm across the board: 62 cathedral grain, 200 straight grain }
// The geometry's uv must be the planar position in mm (u = x, v = Y). Cached: never dispose it.
export function woodMaterial(spec, { region = [-60, -330, 120, 1300], finish = 'satin', treat = 'none', half = 34, ppm = 6, shift = 62 } = {}) {
  const { wood: id, stripes = [], polish = 0 } = typeof spec === 'string' ? { wood: spec } : spec;
  return keep('wood' + JSON.stringify([id, stripes, polish, region, finish, treat, half, ppm, shift]), () => {
    const dyed = MODES[treat] ? null : TINTS.find(t => t.id === treat)?.c[0], [coat, look] = COATS[finish];
    const b = bake({ region, ppm, key: 'wood part', frag: PART_GLSL, uniforms: { ...woodUniforms([id, ...stripes.map(s => s[0])]), halfW: half, polish, shift: photos[id] ? 0 : shift, lit: 0, coat, mode: MODES[treat] || 0, dye: dyed ? new THREE.Vector4(...lin(dyed).toArray(), .93) : new THREE.Vector4(0, 0, 0, 0), lam: [0, 1, 2].map(i => stripes[i] ? new THREE.Vector4(stripes[i][1], stripes[i][2], 1, stripes[i][3] || 0) : new THREE.Vector4()) } });
    for (const t of [b.color, b.normal, b.orm]) { t.repeat.set(1 / region[2], 1 / region[3]); t.offset.set(-region[0] / region[2], -region[1] / region[3]); }
    return new THREE.MeshPhysicalMaterial({ name: 'wood ' + id, map: b.color, normalMap: b.normal, roughnessMap: b.orm, ...look });
  });
}

// Canvas thumbnail for an option ({ wood | id, stripes? })
export function woodSwatch(o) {
  const id = o.wood || o.id, stripes = o.stripes || [];
  return toCanvas(bake({ region: stripes.length || photos[id] && id.includes('stripe') ? [-33, 420, 66, 44] : [6, -70, 78, 52], ppm: 168 / 78, key: 'wood part', frag: PART_GLSL, uniforms: { ...woodUniforms([id, ...stripes.map(s => s[0])]), halfW: 26, polish: 0, shift: 0, lit: 1, coat: .6, mode: 0, dye: new THREE.Vector4(0, 0, 0, 0), lam: [0, 1, 2].map(i => stripes[i] ? new THREE.Vector4(stripes[i][1], stripes[i][2], 1, stripes[i][3] || 0) : new THREE.Vector4()) } }));
}
