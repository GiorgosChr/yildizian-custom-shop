// Wear of a relic: where paint has gone, what shows under it, and the fine cracks in old gloss lacquer. GLSL for finish.js and neck.js.
import * as THREE from 'three';
import { bake, keep } from './bake.js';
export const LEVELS = ['none', 'light', 'medium', 'heavy'], CRACKED = 'cracked-lacquer-only';      // the last one: gloss lacquer cracks as on a medium relic, nothing else ages
const ageOf = level => level === CRACKED ? 2 : LEVELS.indexOf(level);

export const NOISE = `
vec3 H(vec3 c, float s){ uvec3 v = uvec3(ivec3(floor(c)) + int(s) * ivec3(57, 131, 1)) * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return vec3(v) * 2.3283064e-10; }
vec3 H(vec2 c, float s){ return H(vec3(c, 0.), s); }
float N(vec2 p, float s){ vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(H(i, s).x, H(i + vec2(1., 0.), s).x, f.x), mix(H(i + vec2(0., 1.), s).x, H(i + 1., s).x, f.x), f.y); }
float N(vec3 p, float s){
  vec3 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); vec2 o = vec2(1., 0.);
  return mix(mix(mix(H(i, s).x, H(i + o.xyy, s).x, f.x), mix(H(i + o.yxy, s).x, H(i + o.xxy, s).x, f.x), f.y), mix(mix(H(i + o.yyx, s).x, H(i + o.xyx, s).x, f.x), mix(H(i + o.yxx, s).x, H(i + 1., s).x, f.x), f.y), f.z);
}
float fbm(vec2 p, float s){ return N(p, s) * .55 + N(p * 2.1 + 7., s + 1.) * .28 + N(p * 4.3 + 3., s + 2.) * .17; }
float fbm(vec3 p, float s){ return N(p, s) * .55 + N(p * 2.1 + 7., s + 1.) * .28 + N(p * 4.3 + 3., s + 2.) * .17; }
vec3 wobble(vec3 p, float s){ return vec3(N(p, s), N(p + 20., s), N(p + 40., s)) - .5; }
vec4 cell(vec2 p, float s){ vec2 i = floor(p); vec4 r = vec4(9., 9., 0., 0.); for (int a = -1; a < 2; a++) for (int b = -1; b < 2; b++) { vec2 c = i + vec2(a, b); vec3 h = H(c, s); float d = length(c + h.xy - p); if (d < r.x) r = vec4(d, r.x, h.z, fract(h.x * 57. + h.y * 91.)); else if (d < r.y) r.y = d; } return r; }
vec4 cell(vec3 p, float s){ vec3 i = floor(p); vec4 r = vec4(9., 9., 0., 0.); for (int k = 0; k < 27; k++) { vec3 c = i + vec3(k % 3, k / 3 % 3, k / 9) - 1., h = H(c, s); float d = length(c + h - p); if (d < r.x) r = vec4(d, r.x, fract(h.x * 57. + h.y * 91.), fract(h.z * 73. + h.x * 37.)); else if (d < r.y) r.y = d; } return r; }
// Borders between random cells, k of them per mm: x = mm to the nearest border along a surface with the normal up, y = a random number of that border
vec2 net(vec3 q, vec3 k, float s, vec3 up){
  vec3 p = q * k, i = floor(p), a = vec3(9.), b = a; float da = 99., db = 99., ha = 0., hb = 0.;
  for (int j = 0; j < 27; j++) { vec3 c = i + vec3(j % 3, j / 3 % 3, j / 9) - 1., h = H(c, s), r = c + h - p; float d = dot(r, r), g = fract(h.x * 57. + h.y * 91.); if (d < da) { db = da; b = a; hb = ha; da = d; a = r; ha = g; } else if (d < db) { db = d; b = r; hb = g; } }
  vec3 n = normalize(b - a), m = n * k; return vec2(dot((a + b) * .5, n) / length(m - up * dot(m, up)), fract((ha + hb) * 7.31));
}
`;

// Wear is measured in mm: x > 0 where the finish is gone, and how deep into the bare patch; x < 0 how far from it. y: the same without the small chips
export const WEAR = `
uniform int age, spots, opaque, only; uniform float gloss, soft, grime; uniform vec4 spotA[10], spotB[10];                                // spotA: centre, half axes; spotB: cos, sin, 1 on the back. soft: mm over which the finish thins out, small where it chips; grime: how dirty bare wood gets; only: 1 = nothing but cracks
#define BY(a, b, c) (age < 2 ? a : age < 3 ? b : c)
// N, fbm, wobble and cell again, faster: noise from a texture, and only the 8 closest cells
precision highp sampler3D; uniform sampler3D grit;
vec3 M3(vec3 p, float s){ p += s * vec3(7., 13., 29.); vec3 i = floor(p), f = p - i; return textureLod(grit, (i + f * f * (3. - 2. * f) + .5) / 64., 0.).rgb; }
float M(vec3 p, float s){ return M3(p, s).r; }
float mbm(vec3 p, float s){ return M(p, s) * .55 + M(p * 2.1 + 7., s + 1.) * .28 + M(p * 4.3 + 3., s + 2.) * .17; }
vec3 sway(vec3 p, float s){ return M3(p, s) - .5; }
vec4 lump(vec3 p, float s){ vec3 i = floor(p - .5); vec4 r = vec4(9., 9., 0., 0.); for (int k = 0; k < 8; k++) { vec3 c = i + vec3(k & 1, k >> 1 & 1, k >> 2), h = H(c, s); float d = length(c + .2 + .6 * h - p); if (d < r.x) r = vec4(d, r.x, fract(h.x * 57. + h.y * 91.), fract(h.z * 73. + h.x * 37.)); else if (d < r.y) r.y = d; } return r; }
vec2 wear(vec3 P, vec2 at, vec2 toRim, float rims){
  if (only == 1) return vec2(-60.);
  vec3 g = P * vec3(1.15, .5, 1.15) + 2.2 * sway(P * .3, 31.) + .9 * sway(P * 1.1, 34.);                             // paint flakes off along the grain
  float rag = 2.6 * (mbm(g * .045, 40.) - .5) + 2.4 * (mbm(g * .13, 43.) - .5) + .85 * (lump(g * .26, 46.).z - .5) + .5 * (lump(g * .62, 47.).z - .5), f = -60.; if (soft > 3.) rag *= .4;
  for (int i = 0; i < spots; i++) { vec4 a = spotA[i], b = spotB[i]; vec2 r = at - a.xy; r = vec2(dot(r, b.xy), dot(r, vec2(-b.y, b.x))) / a.zw; float m = min(a.z, a.w); f = max(f, (1. - length(r)) * m - (b.z < .5 ? toRim.x : toRim.y) * .8 + rag * min(15., .55 * m)); }
  float big = f = max(f, rims + rag * .8); if (soft > 1.) return vec2(f); float near = exp(min(f, 0.) / BY(4., 8., 17.)), p = BY(.004, .006, .015) + BY(.05, .16, .42) * near * smoothstep(.3, .6, M(P * .05, 48.));
  vec4 a = lump(g * .27, 50.), b = lump(g * .11, 52.);
  f = max(f, a.z < p ? ((a.y - a.x) * .5 - BY(.36, .31, .3) + .32 * a.w) / .27 : -9.); f = max(f, b.z < p * BY(0., .4, .5) ? ((b.y - b.x) * .5 - .32 + .3 * b.w) / .11 : -9.); return vec2(f, big);
}
// Slope of a distance in mm. Where it jumps, an edge as steep as any other
vec2 tilt(float d){ vec2 g = vec2(dFdx(d), dFdy(d)); return g * min(1., .2 / max(length(g), 1e-5)); }
float hair(float x, float w){ return smoothstep(w + .09, w - .04, x); }
// w: the bare wood, low: the colour without its burst. Returns how much lacquer is left
float relic(vec3 P, vec3 Up, vec2 worn, vec3 w, vec3 low, inout vec3 col, inout vec3 n, inout float rough, inout float metal, inout float spec){
  float f = worn.x, big = worn.y, lac = 1., lum = dot(col, vec3(.3, .6, .1)), blur = max(soft, .8 * length(dFdx(P))), edge = smoothstep(-blur, blur, f); vec2 slope = vec2(0.);
  if (only == 0) col *= mix(vec3(1.), vec3(1.02, .975, .87), BY(.3, .6, 1.));                                                          // old lacquer is yellow
  if (gloss > .5) {                                                                                                    // checking: long cracks across the grain, linked by finer nets round the worn spots
    float t = 1.3 * (M(P * .011, 90.) - .5), c = cos(t), s = sin(t); vec3 q = P + 3. * sway(P * .07, 91.); q.xy = mat2(c, -s, s, c) * q.xy;
    vec2 a = net(q, vec3(1. / 40., 1. / 9.5, 1. / 40.), 93., Up), b = net(P + 1.6 * sway(P * .22, 94.), vec3(1. / 7.5), 95., Up);
    float zone = clamp(smoothstep(.5, .72, mbm(P * .021, 96.)) + exp(min(big, 0.) / BY(6., 12., 20.)), 0., 1.), la = a.y < BY(.4, .62, .85) ? hair(a.x, BY(.05, .07, .1)) * (.55 + .45 * M(P * .3, 97.)) : 0., lb = b.y < zone * BY(.5, .75, .95) ? hair(b.x, BY(.03, .05, .075)) * .8 : 0., l = max(la, lb);
    col = mix(col, mix(col * 1.5 + vec3(.028, .031, .037), col * vec3(.5, .46, .4), smoothstep(.08, .26, lum)), l * BY(.45, .6, .75)); lac -= .85 * l;
    slope -= tilt(a.x) * exp(-a.x * a.x * 14.) * step(a.y, BY(.4, .62, .85)) + tilt(b.x) * exp(-b.x * b.x * 14.) * step(b.y, zone * BY(.5, .75, .95));
  }
  if (only == 1) { n = normalize(vec3(n.xy + slope, n.z)); return clamp(lac, 0., 1.); }
  vec4 ding = lump(P / 13., 100.); if (ding.z < BY(.1, .22, .4)) { float r = ding.x * 13. / (.7 + 1.6 * ding.w); slope += tilt(ding.x * 13.) * 2.2 * r * exp(-r * r * 1.6); }
  slope *= 1. - edge;
  // old wood: browner at the border, greyer the longer it has been bare; dirt lies along the grain
  float deep = smoothstep(0., BY(5., 12., 26.), big), grain = mbm(P * vec3(.5, .025, .5), 70.), dirt = smoothstep(.42, .7, .55 * grain + .45 * mbm(P * vec3(.07, .035, .07), 73.) + .12 * deep);
  vec3 old = w * mix(BY(vec3(.78, .68, .52), vec3(.68, .56, .4), vec3(.52, .4, .26)), BY(vec3(.7, .6, .48), vec3(.53, .44, .345), vec3(.35, .28, .21)), deep) * (.82 + .36 * grain); old = mix(mix(w, dot(w, vec3(.3, .6, .1)) * vec3(1.02, .86, .64), .7) * (.86 + .28 * grain), old, grime);
  old = mix(old, dot(old, vec3(.3, .6, .1)) * vec3(.68, .56, .45), dirt * grime * BY(.3, .5, .72));
  if (opaque == 1) {                                                                                                   // here and there a hazy band of primer, with spots of amber sealer near the wood
    float pale = smoothstep(.02, .3, lum), band = .25 + mix(.35, 1., pale) * BY(.5, 3., 11.) * smoothstep(.5, .78, mbm(P * .026, 60.)), h = smoothstep(-.2, .5, big + band + BY(.4, 1.2, 3.) * (mbm(P * .5, 61.) - .5)); h = max(h, smoothstep(-.4, -.1, f)) * step(soft, 1.);
    vec3 primer = mix(mix(vec3(.5, .42, .34), vec3(.76, .69, .61), pale), vec3(.5, .25, .08), smoothstep(.5, .66, mbm(P * .2, 63.)) * smoothstep(-band - 1., 0., big));
    col = mix(col, low, smoothstep(-.3, 1.2, big + band * 2.4)); h *= .62 + .38 * M(P * .9, 64.); col = mix(col, primer, h); metal *= 1. - h; n = normalize(mix(n, vec3(0., 0., 1.), h)); rough = mix(rough, .6, h); spec = mix(spec, .4, h); lac *= 1. - .75 * h;
  } else { float h = smoothstep(-BY(1., 3., 8.), 0., big) * smoothstep(.35, .65, mbm(P * .06, 60.)); col = mix(col, mix(low, w, .35), h * .8); lac *= 1. - .5 * h; }
  col = mix(col, old * (1. - .4 * exp(-max(f, 0.) * 4.)), edge); metal *= 1. - edge; rough = mix(rough, .78, edge); spec = mix(spec, .45, edge); lac *= 1. - edge;
  slope += tilt(f) * exp(-f * f * 7.) * (soft > 1. ? 0. : -1.5); n = normalize(vec3(n.xy + slope, n.z)); return clamp(lac, 0., 1.);
}`;

// ---- metal and plastic parts: added to three's shader for materials with these defines ----
// WORN: level 1 to 3; WEARS: 0 plated, 1 steel, 2 anodised or powder coated, 3 plastic. Edges are found by how fast the surface turns, dirt collects where it turns inwards
export const PARTS_GLSL = `{
  vec3 q = ((vec4(-vViewPosition, 1.) - viewMatrix[3]) * viewMatrix).xyz, ax = dFdx(vViewPosition), ay = dFdy(vViewPosition);
  float turn = -(dot(dFdx(nonPerturbedNormal), ax) + dot(dFdy(nonPerturbedNormal), ay)) / max(dot(ax, ax) + dot(ay, ay), 1e-6), age = float(WORN), haze = smoothstep(.36, .7, fbm(q * .11, 120.)), speck = fbm(q * .75, 123.);
  float worn = .74 - .13 * age, rub = smoothstep(.2, 1.1, turn) * smoothstep(worn, worn + .08, fbm(q * .35, 126.)), dirt = smoothstep(.12, .8, -turn); vec3 c = diffuseColor.rgb; float r = roughnessFactor, m = metalnessFactor;
#if WEARS == 0
  c = mix(c * mix(vec3(1.), vec3(.7, .63, .53), haze * vec3(.3, .6, .85)[WORN - 1]), vec3(.47, .44, .38), rub * vec3(.15, .5, .85)[WORN - 1]); r += .025 * age + haze * .042 * age;
  float rust = smoothstep(.6, .68, speck + .3 * (haze - .8) + .1 * dirt) * (1. - rub) * vec3(.2, .6, .95)[WORN - 1];
#elif WEARS == 1
  c *= mix(vec3(1.), vec3(.62, .53, .42), (.35 + .65 * haze) * vec3(.3, .65, .95)[WORN - 1]); r += .09 * age;
  float rust = smoothstep(.66 - .06 * age, .78 - .06 * age, speck + .12 * dirt) * vec3(.35, .7, .9)[WORN - 1];
#elif WEARS == 2
  float chip = .84 - .055 * age, bare = max(rub, smoothstep(chip, chip + .015, speck - .25 * (1. - haze))); c = mix(c * mix(1., .9, haze) + .004 * age * haze * step(c.r, .1), c * vec3(1., .93, .78), step(.3, c.r) * .3 * age); c = mix(c, vec3(.5, .49, .46) * (.75 + .4 * speck) * mix(.6, 1., rub), bare); m = mix(m, 1., bare); r = mix(r + .05 * age * haze, .42, bare);
  float rust = 0.;
#else
  c = mix(c, c * vec3(.95, .84, .58), smoothstep(.05, .5, c.g) * vec3(.25, .5, .8)[WORN - 1]) + .0025 * age * haze * step(c.g, .1); r += (.05 + .06 * haze) * age * (1. - rub);
  float rust = 0.; c *= 1. - .22 * age * dirt * speck;
#endif
  c = mix(c, vec3(.145, .074, .035) * (.6 + .8 * N(q * 3., 127.)), rust); m *= 1. - .8 * rust; r = mix(r, .8, rust); c *= 1. - .16 * age * dirt;
  diffuseColor.rgb = c; roughnessFactor = min(r, 1.); metalnessFactor = m;
}`;

let noise; const grit = () => noise ||= (() => {
  const d = new Uint8Array(4 * 64 ** 3); for (let i = 0, x = 1; i < d.length; i++) { x = Math.imul(x, 1664525) + 1013904223 | 0; d[i] = x >>> 24; }
  return Object.assign(new THREE.Data3DTexture(d, 64, 64, 64), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, needsUpdate: true });
})();
// Where a body wears first, from its outline: [x, Y, half axes, angle, 1 on the back]
export function spotsOf(L, level) {
  const o = L.outline, far = f => o.reduce((a, b) => f(b) > f(a) ? b : a), arm = far(p => -p[0]), hip = far(p => p[0] - Math.abs(p[1]) * .02), horn = far(p => p[1]), wing = far(p => p[0] * .6 + p[1]), waist = far(p => p[1] > 80 && p[1] < 190 && p[0] < 0 ? p[0] : -999), cut = far(p => p[1] > 60 && p[1] < 150 && p[0] > 0 ? -p[0] : -999);
  const [ax, ay] = arm, [hx, hy] = hip, [wx, wy] = waist, S = {
    light: [[ax + 1, ay + 12, 4, 13, .05, 0], [hx - 1, hy, 3, 7, 0, 0]],
    medium: [[ax + 4, ay + 16, 14, 52, .09, 0], [hx - 3, hy - 2, 9, 24, -.3, 0], [wx + 2, wy + 6, 7, 20, 0, 0], [wx + 42, wy - 14, 11, 40, -.35, 1], [ax + 2, ay - 14, 8, 34, 0, 1], [horn[0], horn[1] - 3, 8, 9, 0, 0], [wing[0], wing[1] - 2, 7, 8, 0, 0]],
    heavy: [[ax + 10, ay + 12, 56, 112, .14, 0], [hx - 6, hy - 6, 24, 46, -.35, 0], [wx + 6, wy + 14, 17, 44, .05, 0], [wx + 48, wy - 44, 56, 92, -.12, 1], [ax + 6, ay - 8, 22, 78, .05, 1], [hx - 4, hy, 14, 40, -.3, 1], [horn[0] + 2, horn[1] - 8, 15, 24, 0, 0], [wing[0] - 2, wing[1] - 6, 13, 17, 0, 0], [wing[0] - 2, wing[1] - 6, 11, 14, 0, 1], [52, 86, 13, 30, .3, 0]],
  }[level] || [];
  const v = f => Array.from({ length: 10 }, (_, i) => new THREE.Vector4(...S[i] ? f(S[i]) : [0, 0, 1, 1]));
  return { grit: grit(), age: ageOf(level), only: +(level === CRACKED), spots: S.length, spotA: v(q => q.slice(0, 4)), spotB: v(q => [Math.cos(q[4]), Math.sin(q[4]), q[5], 0]) };
}

// ---- necks, heads and fretboards: the worn version of a finished material ----
const PART = NOISE + WEAR + `
uniform sampler2D mapC, mapN, mapO, raw, hem; uniform vec4 tC, tN, tO, tR; uniform vec3 tint, look; uniform vec4 side; uniform float amber, low; uniform int kind, frets; uniform vec2 fret[25]; uniform vec4 string[9];
#define at(t) p * t.xy + t.zw
void bake(vec2 p){
  vec3 P = vec3(p, 0.), up = vec3(0., 0., 1.), col = tint * texture(mapC, at(tC)).rgb, n = texture(mapN, at(tN)).xyz * 2. - 1.; vec4 o = texture(mapO, at(tO)); float rough = look.x * o.g, metal = look.y * o.b, spec = look.z * o.a, lac = 1.;
  float lum = dot(col, vec3(.3, .6, .1)), pale = amber > .5 ? smoothstep(.2, .45, lum) : smoothstep(.06, .25, lum); if (amber > .5) col *= mix(vec3(1.), vec3(1., .82, .46), pale * BY(.2, .5, .95));
  if (kind == 1) {                                                                                                     // fretboard: fingers wear hollows behind the frets, through the lacquer of maple; dark woods get dry there
    float f = -9., near = 9., g = fbm(P * vec3(.6, .1, .6), 112.); int k = 0; for (int i = 0; i < frets; i++) { float y = fret[i].x + fret[i].y * p.x; near = min(near, abs(p.y - y)); if (p.y < y) k = i + 1; }
    if (k > 0 && k < frets) {
      float a = fret[k].x + fret[k].y * p.x, t = (p.y - a) / (fret[k - 1].x + fret[k - 1].y * p.x - a);
      for (int i = 0; i < 9; i++) {
        vec4 s = string[i]; if (s.w == 0.) break; vec3 r = H(vec2(float(k), float(i)), 110.), q = H(vec2(float(k), float(i)), 111.); if (q.z > BY(.3, .62, .93) * mix(1., .35, smoothstep(8., 21., float(k)))) continue;
        f = max(f, BY(1.2, 2.3, 4.) * (.6 + .8 * r.y) * sqrt(smoothstep(.04, .3, t)) * pow(max(0., 1. - t / mix(.55, .95, q.x)), .55) - abs(p.x - mix(s.x, s.z, (p.y - s.y) / (s.w - s.y)) - (r.x - .5) * 3.) - .3);
      }
    }
    f += 1.3 * (g - .5) + .5 * (N(P * vec3(2., .3, 2.), 114.) - .5); col *= 1. - BY(.12, .3, .55) * exp(-near / 1.7) * mix(.4, 1., pale);
    if (amber > .5) {
      f = max(f, BY(-1., .3, 1.3) + 2.4 * (fbm(P * .07, 113.) - .5) - mix(side.y, side.w, (p.y - side.x) / (side.z - side.x)) + abs(p.x)); float e = smoothstep(-.12, .12, f);
      col = mix(col, mix(mix(col, vec3(lum) * vec3(1.15, 1., .85), .4) * 1.05, lum * BY(vec3(.86, .72, .53), vec3(.7, .58, .41), vec3(.58, .465, .32)), pale) * (.78 + .44 * g) * (1. - .3 * exp(-max(f, 0.) * 3.)), e); lac = 1. - e; rough = mix(rough, .78, e); spec = mix(spec, .45, e); n = normalize(vec3(n.xy - vec2(dFdx(f), dFdy(f)) * exp(-f * f * 9.) * .9, n.z));
    } else { float e = smoothstep(-1.4, 1., f) * BY(.3, .55, .85); col = mix(col, mix(col * 1.75 + vec3(.016, .013, .0105), lum * vec3(.62, .54, .44), pale), e); rough = mix(rough, .7, e * .7); lac = 1. - .8 * e; }
  } else {
    int c = textureSize(hem, 0).x; float d = 1e6; if (p.y > low) for (int i = 1; i < c; i++) { vec2 a = texelFetch(hem, ivec2(i - 1, 0), 0).xy, e = texelFetch(hem, ivec2(i, 0), 0).xy - a, w = p - a - e * clamp(dot(p - a, e) / dot(e, e), 0., 1.); d = min(d, dot(w, w)); }
    float s = mbm(P * .05, 80.), k = M(P * .16, 84.); vec2 f = wear(P, p, vec2(0.), min(5., BY(8. * (s - .62) + 3. * (k - .5) - .6, 11. * (s - .5) + 4. * (k - .5) - .2, 13. * (s - .38) + 5. * (k - .5) + .6)) - sqrt(d));
    vec3 c0 = col; lac = relic(P, up, f, texture(raw, at(tR)).rgb, c0, col, n, rough, metal, spec);
  }
  outColor = col; outNormal = n * .5 + .5; outOrm = vec3(lac, rough, metal); outSpec = spec;
}`;
const pixel = (...c) => { const t = new THREE.DataTexture(new Uint8Array([...c, 255]), 1, 1); t.needsUpdate = true; return t; }, WHITE = pixel(255, 255, 255), LEVEL = pixel(128, 128, 255);
// m: the finished material, raw: the same piece of bare wood, both with uvs in mm. region and ppm: as in bake. o: { spots: [[x, Y, half axes, angle]], hem: outline [[x, Y]] whose edge wears, board: layout for a fretboard, soft, grime, amber: under clear lacquer, which goes amber }
export function wornPart(level, m, raw, { region, ppm }, { spots = [], hem = [[1e4, 1e4], [1e4, 2e4]], board, soft = .09, grime = 1, amber = false } = {}) {
  const age = ageOf(level), only = level === CRACKED; if (!age || only && (board || m.clearcoat < .9 || m.clearcoatRoughness > .1)) return m;
  return keep('worn' + JSON.stringify([level, m.userData.key || m.uuid, raw?.userData.key, region, spots, hem, soft, grime, amber, board && [board.outlineKey, board.frets, board.strings.map(t => t.nut)]]), () => {
    const line = new THREE.DataTexture(new Float32Array(hem.flatMap(q => [q[0], q[1], 0, 1])), hem.length, 1, THREE.RGBAFormat, THREE.FloatType); line.needsUpdate = true;
    const place = t => t ? new THREE.Vector4(t.repeat.x, t.repeat.y, t.offset.x, t.offset.y) : new THREE.Vector4(0, 0, .5, .5), four = f => Array.from({ length: 10 }, (_, i) => new THREE.Vector4(...spots[i] ? f(spots[i]) : [0, 0, 1, 1])), F = board ? Array.from({ length: board.frets + 1 }, (_, i) => new THREE.Vector2(board.fretAt(i, 0), board.fretAt(i, 1) - board.fretAt(i, 0))) : [];
    const b = bake({ region, ppm, key: 'worn part', frag: PART, uniforms: { age, only: +only, gloss: +(m.clearcoat > .9 && m.clearcoatRoughness < .1), soft, grime, amber: +amber, side: board ? new THREE.Vector4(board.nut.Y, board.halfAt(board.nut.Y), board.end, board.halfAt(board.end)) : new THREE.Vector4(), opaque: +!m.name.startsWith('wood'), spots: spots.length, spotA: four(q => q.slice(0, 4)), spotB: four(q => [Math.cos(q[4] || 0), Math.sin(q[4] || 0), 0, 0]), mapC: m.map || WHITE, tC: place(m.map), mapN: m.normalMap || LEVEL, tN: place(m.normalMap), mapO: m.roughnessMap || WHITE, tO: place(m.roughnessMap), raw: raw?.map || WHITE, tR: place(raw?.map), hem: line, low: Math.min(...hem.map(q => q[1])) - 14, grit: grit(), tint: m.color, look: new THREE.Vector3(m.roughness, m.metalness, m.specularIntensity), kind: +!!board, frets: F.length,
      fret: Array.from({ length: 25 }, (_, i) => F[i] || new THREE.Vector2()), string: Array.from({ length: 9 }, (_, i) => { const t = board?.strings[i]; return t ? new THREE.Vector4(t.nut[0], t.nut[1], t.saddle[0], t.saddle[1] || .01) : new THREE.Vector4(); }) } });
    line.dispose(); for (const t of [b.color, b.normal, b.orm]) { t.repeat.set(1 / region[2], 1 / region[3]); t.offset.set(-region[0] / region[2], -region[1] / region[3]); }
    const w = m.clone(); Object.assign(w, { name: 'worn ' + m.name, map: b.color, normalMap: b.normal, roughnessMap: b.orm, metalnessMap: b.orm, specularIntensityMap: b.orm, clearcoatMap: b.orm, roughness: 1, metalness: 1, specularIntensity: 1 }); w.color.set('#fff'); w.normalScale.setScalar(1);
    if (m.clearcoat > .9 && m.clearcoatRoughness < .1) w.clearcoatRoughness = only ? m.clearcoatRoughness : [0, .06, .1, .16][age]; return w;
  });
}
