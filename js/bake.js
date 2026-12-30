// Renders GLSL to textures. The fragment body defines `void bake(vec2 p)`; p is the position in mm inside `region` [x0, y0, w, h].
// It writes outColor (linear RGB), and optionally outNormal (xyz 0..1) and outOrm (r free, used for the lacquer; g roughness, b metalness; alpha = outSpec: specular intensity).
import * as THREE from 'three';
const TOUCH = matchMedia('(pointer: coarse)').matches;
let renderer; export const setBakeRenderer = r => { renderer = r; }; export const getBakeRenderer = () => renderer;
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), scene = new THREE.Scene().add(quad), cam = new THREE.Camera(), programs = new Map();
export function bake({ region, ppm = 6, frag, uniforms = {}, maps = ['color', 'normal', 'orm'], wrap = THREE.ClampToEdgeWrapping, key = frag, into }) {
  const [x0, y0, w, h] = region, max = Math.min(renderer.capabilities.maxTextureSize, 8192), k = Math.min(TOUCH && ppm * ppm * w * h > 1e6 ? ppm * .65 : ppm, max / w, max / h), W = Math.max(4, Math.round(w * k)), H = Math.max(4, Math.round(h * k));
  const same = into?.rt.width === W && into.rt.height === H && into.rt.textures.length === maps.length, rt = same ? into.rt : new THREE.WebGLRenderTarget(W, H, { count: maps.length, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: wrap, wrapT: wrap });
  rt.textures.forEach((t, i) => { t.name = maps[i]; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.colorSpace = maps[i] === 'color' ? THREE.SRGBColorSpace : THREE.NoColorSpace; });
  const id = key + maps; let m = programs.get(id);
  if (!m) {
    m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { region: { value: new THREE.Vector4() } }, vertexShader: 'out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `precision highp float; precision highp int; precision highp sampler2D; in vec2 vUv; uniform vec4 region;\n${maps.map((n, i) => `layout(location = ${i}) out vec4 o_${n};`).join('\n')}\nvec3 outColor = vec3(.5), outNormal = vec3(.5, .5, 1.), outOrm = vec3(1., .5, 0.); float outAlpha = 1., outSpec = 1.;\n${frag}\nvoid main(){ bake(region.xy + vUv * region.zw); ${maps.map(n => `o_${n} = vec4(clamp(${{ color: 'outColor', normal: 'outNormal', orm: 'outOrm' }[n]}, 0., 1.), ${{ color: 'outAlpha', orm: 'outSpec' }[n] || '1.'});`).join(' ')} }` });
    programs.set(id, m);
  }
  for (const [n, v] of Object.entries(uniforms)) if (m.uniforms[n]) m.uniforms[n].value = v; else m.uniforms[n] = { value: v };
  m.uniforms.region.value.set(x0, y0, w, h); m.uniformsNeedUpdate = true; quad.material = m;
  const old = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(old); renderer.autoClear = auto;
  return { rt, dispose: () => rt.dispose(), ...Object.fromEntries(maps.map((n, i) => [n, rt.textures[i]])) };
}
// Canvas with the colours of a bake, which is used up
export function toCanvas(b) {
  const w = b.rt.width, h = b.rt.height, d = new Uint8ClampedArray(w * h * 4), t = document.createElement('canvas'), c = document.createElement('canvas'); renderer.readRenderTargetPixels(b.rt, 0, 0, w, h, d); b.dispose();
  t.width = c.width = w; t.height = c.height = h; t.getContext('2d').putImageData(new ImageData(d, w, h), 0, 0); const g = c.getContext('2d'); g.scale(1, -1); g.drawImage(t, 0, -h); return c;
}
// Materials made from bakes, shared by key. After every change `trim` frees those that are no longer on the guitar, except the newest ones, which make a change back quick.
const kept = new Map(), SPARE = TOUCH ? 15e6 : 60e6;      // pixels
export function keep(key, make) { const m = kept.get(key) || make(); m.userData.key = key; kept.delete(key); kept.set(key, m); return m; }
export function trim(root) {
  const used = new Set(); let spare = 0; root.traverse(o => { for (const m of [].concat(o.material || [])) used.add(m.map?.renderTarget); });
  for (const [key, m] of [...kept].reverse()) {
    const rt = m.map?.renderTarget; if (rt && used.has(rt)) continue;
    if ((spare += rt ? rt.width * rt.height * rt.textures.length : 0) > SPARE) { rt?.dispose(); kept.delete(key); }
  }
}
// Small LRU cache: values must have dispose()
export function lru(max) { const m = new Map(); return (k, make) => { if (m.has(k)) { const v = m.get(k); m.delete(k); m.set(k, v); return v; } const v = make(); m.set(k, v); if (m.size > max) { const [k0, v0] = m.entries().next().value; m.delete(k0); v0.dispose(); } return v; }; }
