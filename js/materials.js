// Shared metals and plastics. Cached: never dispose these from a part. Uvs are expected in mm (parts.js does that).
import * as THREE from 'three';
import { bake } from './bake.js';
import { LEVELS } from './relic.js';
const cache = new Map(), once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
let age = 0; export const setAge = level => { age = Math.max(0, LEVELS.indexOf(level)); };                   // for the parts built next: how worn their metal and plastic is
const P = (o, wears) => { const m = new THREE.MeshPhysicalMaterial(o); if (age && wears !== undefined) Object.assign(m.defines, { WORN: age, WEARS: wears }); return m; }, lin = (r, g, b) => new THREE.Color().setRGB(r, g, b, THREE.LinearSRGBColorSpace);

// Tiling surface texture, 10 mm square: normal map plus roughness variation around 1
const TILE = 10, SURFACES = {
  blasted: ['vn(p * 15., 15.) * .55 + vn(p * 33. + 3.7, 33.) * .45', .0032, '.93 + .07 * vn(p * 15., 15.)'],
  brushed: ['vn(vec2(p.x * .5, p.y * 18.), vec2(.5, 18.)) * .6 + vn(vec2(p.x * 1.5, p.y * 33.) + 5.3, vec2(1.5, 33.)) * .4', .004, '.8 + .2 * vn(vec2(p.x * .5, p.y * 18.), vec2(.5, 18.))'],
  peel: ['vn(p * 1.5, 1.5) * .65 + vn(p * 3.5 + 1.3, 3.5) * .35', .012, '1.'],
  moulded: ['vn(p * 7., 7.) * .5 + vn(p * 17. + 8.1, 17.) * .5', .005, '.9 + .1 * vn(p * 5., 5.)'],
};
const surface = name => once('s' + name, () => {
  const [height, amp, rough] = SURFACES[name];
  const b = bake({ region: [0, 0, TILE, TILE], ppm: 100, maps: ['normal', 'orm'], wrap: THREE.RepeatWrapping, uniforms: { amp: amp }, frag: `
    uniform float amp;
    float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float vn(vec2 p, vec2 f){ vec2 n = f * ${TILE}., i = floor(p), u = p - i; u = u * u * (3. - 2. * u);
      return mix(mix(hash(mod(i, n)), hash(mod(i + vec2(1, 0), n)), u.x), mix(hash(mod(i + vec2(0, 1), n)), hash(mod(i + 1., n)), u.x), u.y); }
    float vn(vec2 p, float f){ return vn(p, vec2(f)); }
    float height(vec2 p){ return ${height}; }
    void bake(vec2 p){ const float e = .01; float h = height(p); outNormal = normalize(vec3((h - height(p + vec2(e, 0.))) * amp / e, (h - height(p + vec2(0., e))) * amp / e, 1.)) * .5 + .5; outOrm = vec3(1., ${rough}, 1.); }` });
  for (const t of [b.normal, b.orm]) t.repeat.set(1 / TILE, 1 / TILE);
  return { normalMap: b.normal, roughnessMap: b.orm };
});

// Reflectance at normal incidence, linear. Black is dyed anodising (an oxide film, not a bare metal; as dark as in product photos) unless polished, where it is black chrome.
export const F0 = { chrome: [.5, .51, .52], gold: [.86, .55, .2], nickel: [.6, .54, .45], blacknickel: [.17, .15, .13], steel: [.46, .45, .43], brass: [.74, .53, .24], copper: [.95, .64, .54] };
// id: hardware colour id from data.js (black, chrome, gold, nickel, white) or steel | brass | copper; variant: polished | satin | brushed (brushed along u)
export const metal = (id, variant = 'satin') => once(`m${id}${variant}${age}`, () => {
  const name = `${id} ${variant}`, kind = id === 'white' ? 'peel' : { satin: 'blasted', brushed: 'brushed' }[variant], tex = kind && surface(kind);      // polished: no texture, a pattern would show on the flat covers
  if (id === 'white') return P({ name, ...tex, color: '#e9e7e1', roughness: variant === 'polished' ? .28 : .42, clearcoat: .35, clearcoatRoughness: .22 }, 2);
  if (id === 'black' && variant !== 'polished') return P({ name, ...tex, color: lin(.0075, .0075, .008), metalness: 0, ior: 1.58, roughness: .42 }, 2);
  const color = id === 'black' ? lin(.052, .052, .054) : F0[id] ? lin(...F0[id]) : id;
  return P({ name, ...tex, color, metalness: 1, roughness: { polished: .08, satin: .32, brushed: .3 }[variant], ...(variant === 'brushed' && { anisotropy: .5, anisotropyRotation: Math.PI / 2 }) }, id === 'steel' ? 1 : id === 'black' ? 2 : 0);
});
export const plastic = (color, { gloss = .5, coat = 0 } = {}) => once(`p${color}${gloss}${coat}${age}`, () => P({ name: `plastic ${color}`, ...(gloss < .6 && surface('moulded')), color, roughness: 1 - gloss, clearcoat: coat, clearcoatRoughness: [.05, .1, .2, .3][age] }, 3));
// Lettering on metal: a pale laser mark on black, a dark engraving on the bright colours
export const engraved = id => once(`engraved${id === 'black'}`, () => P({ name: 'engraved', color: id === 'black' ? '#a9aaac' : '#2a2a2c', roughness: .6 }));
export const cavity = () => once('cavity', () => P({ name: 'cavity', color: '#0b0b0c', roughness: .95 }));
