// Studio: renderer, lighting, camera, mouse spin and stills.
// const viewer = await createViewer(canvas)   throws a readable Error when WebGL2 is missing
//   setGuitar(root, L)                  show a model (again after every rebuild) and keep it framed
//   view(name, { animate = true })      hero | front | back | bass | treble | body | arm | belly | bridge | head | heel | neck | jack | controls | board | dots | pickups | truss
//   aspect(name)                        width / height of what that view frames
//   zoomLevel, setZoom(level)           0 = whole guitar, 1 = closest (a few cm of it), even steps
//   zoomBy(factor)                      1.3 = closer, 1 / 1.3 = further, towards the middle of the canvas
//   onzoom = level => {}                the level changed, whoever changed it
//   setCamera({ az, el, dist, target }) jump: degrees (az 90 = treble side, 180 = back), mm
//   capture({ view | az, el, width, height, background, ortho, samples })   canvas with a finished still; view 'now' = the one on screen; background: css colour or null for transparent
//   setBackground('light' | 'dark')     backdrop behind the guitar
//   invalidate()                        something changed: draw again (stops by itself once the picture has settled)
//   render()                            draw a finished frame now (blocking; tests)
//   resize()                            runs by itself when the canvas changes size
//   onError = message => {}             the graphics context was lost
//   dispose()
// Mouse: drag sideways turns; up and down tilts the whole guitar, or moves along it once zoomed in (Alt: always tilts). Right, middle or Shift drag moves it any way, the wheel zooms towards the pointer, double click resets.
// Touch: one finger as above, two fingers move and zoom. Keys: arrows (Shift: move any way), + -, 0.
import * as THREE from 'three';
import { setBakeRenderer } from './bake.js';
import { NOISE, PARTS_GLSL } from './relic.js';

const RAD = Math.PI / 180, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const EXPOSURE = 1.78, AMBIENT = .45, ROOM = 1600;   // ROOM: distance of the softboxes from the guitar, mm

// ---- Lighting ----
// Softboxes: az/el in degrees seen from the guitar (the camera is at az 0), w/h in mm, L radiance (1 = lit white paper), key: share of the direct, shadow-casting light.
const BOXES = [
  { az: -38, el: 27, w: 1200, h: 1450, L: 5.5, key: 1.75 },
  { az: -33, el: -13, w: 620, h: 1250, L: 2.2 },                            // a white panel: from the front it shows only in the forearm facet of a gloss body
  { az: -90, el: -20, w: 1100, h: 1500, L: 1.9 },                          // the same for the angle the site opens with. Large and dim, so satin tops show the facet too and gloss ones don't glare
  { az: 64, el: 6, w: 420, h: 1900, L: 3.6, key: .35 },
  { az: -112, el: 8, w: 260, h: 1900, L: 6 },
  { az: 128, el: 12, w: 300, h: 1900, L: 6 },
  { az: 0, el: 86, w: 1800, h: 700, L: 1.5 },                               // weak: with light from the sides the strings gleam and the frets stay dark, as in product photos
];
const dirOf = (az, el, out = new THREE.Vector3()) => out.set(Math.sin(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD), Math.cos(az * RAD) * Math.cos(el * RAD));
// metal: what bright metal parts reflect instead. White cards behind the camera and where the default view is mirrored to, as photographers use them, or flat chrome shows only the dark room
function studioEnvironment(renderer, side, metal) {
  const s = new THREE.Scene(), glsl = (fragmentShader, uniforms = {}, faces = THREE.DoubleSide) => new THREE.ShaderMaterial({ side: faces, uniforms, vertexShader: `varying vec2 vUv; varying vec3 vDir; void main(){ vUv = uv; vDir = position * vec3(${side}., 1., 1.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: 'varying vec2 vUv; varying vec3 vDir;' + fragmentShader });
  // room: pale floor, dark ceiling, a dim wide glow behind the camera so gloss black still shows its surface
  s.add(new THREE.Mesh(new THREE.SphereGeometry(4000, 64, 32), glsl('void main(){ vec3 d = normalize(vDir); float floorLight = smoothstep(.05, -.7, d.y); float front = smoothstep(.2, 1., d.z); float v = mix(.03, .1, floorLight) + front * mix(.02, .15, smoothstep(-.3, .3, d.y)) * smoothstep(.95, .3, d.y); ' + (metal ? 'v += smoothstep(-.1, .66, d.z) * mix(.44, 1.14, smoothstep(-.6, .3, d.y + .15 * d.x)) + smoothstep(.86, .985, dot(vec3(abs(d.x), d.yz), vec3(.824, -.105, .556))) * mix(.15, .35, smoothstep(-.35, .15, d.y));' : '') + 'gl_FragColor = vec4(vec3(v), 1.); }', {}, THREE.BackSide)));
  for (const b of BOXES) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), glsl('uniform float L; void main(){ vec2 p = abs(vUv - .5) * 2.; float edge = smoothstep(1., .45, p.x) * smoothstep(1., .75, p.y); gl_FragColor = vec4(vec3(L * edge * mix(.55, 1.15, exp(-dot(p, p) * 1.1))), 1.); }', { L: { value: b.L * (metal ? .4 : 1) } })); Object.assign(m.material, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });   // adds to the room, so its soft edge fades into it
    m.position.copy(dirOf(b.az * side, b.el)).multiplyScalar(ROOM); m.lookAt(0, 0, 0); s.add(m);
  }
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0, 10, 9000, { size: 512 }); s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); return t;
}

// ---- Shading model (global tweaks to three's chunks) ----
// The softboxes light the guitar twice: as an image in the environment map (reflections) and as shadow-casting lights (diffuse).
function patchChunks(centre) {
  const C = THREE.ShaderChunk, swap = (n, a, b) => { if (!C[n].includes(a)) throw new Error(`three.js changed its ${n} chunk`); C[n] = C[n].replace(a, b); };
  if (C.studio) return; C.studio = '1';
  // the lights hang above the headstock end: measured on product photos, a body gets almost twice as much light at the horn as at the tail
  const fall = 'mix( .64, 1.13, smoothstep( - 200., 300., ( ( vec4( - vViewPosition, 1. ) - viewMatrix[ 3 ] ) * viewMatrix ).y ) )';
  // the part of the environment's diffuse light that the direct lights already provide is removed here
  swap('envmap_physical_pars_fragment', 'return PI * envMapColor.rgb * envMapIntensity;', `return ${(Math.PI * AMBIENT).toFixed(4)} * envMapColor.rgb * envMapIntensity * ${fall};`);
  // reflections of a room at a finite distance: highlights slide and stretch over flat gloss surfaces instead of switching on everywhere at once
  swap('envmap_physical_pars_fragment', 'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );', `reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec3 roomPos = ( ( vec4( - vViewPosition, 1. ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz - vec3( 0., ${centre.toFixed(1)}, 0. );
			float roomB = dot( roomPos, reflectVec ); reflectVec = normalize( roomPos + reflectVec * ( sqrt( max( roomB * roomB - dot( roomPos, roomPos ) + ${(ROOM * ROOM).toFixed(1)}, 0. ) ) - roomB ) );`);
  // the softboxes stand close to the guitar, so their light falls off across it
  swap('lights_pars_begin', 'light.direction = directionalLight.direction;', `vec3 boxDir = directionalLight.direction * ${ROOM.toFixed(1)} + ( viewMatrix * vec4( 0., ${centre.toFixed(1)}, 0., 1. ) ).xyz + vViewPosition; light.direction = normalize( boxDir ); light.color *= ${(ROOM * ROOM).toFixed(1)} / dot( boxDir, boxDir ) * ${fall};`);
  C.normalmap_pars_fragment += `\n#ifdef WORN\n${NOISE}\n#endif`; C.normal_fragment_maps += `\n#ifdef WORN\n${PARTS_GLSL}\n#endif`;      // hardware of a relic
  // a point-like highlight would sit on top of each softbox reflection
  swap('lights_physical_pars_fragment', 'clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );', '');
  swap('lights_physical_pars_fragment', 'reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;', '');
  // tone map every sample before it is averaged, so bright metal edges stay smooth. Curve of Khronos PBR Neutral (keeps base colours, only compresses highlights), started later so that white paint stays white
C.tonemapping_fragment = `{ vec3 c = gl_FragColor.rgb * ${EXPOSURE.toFixed(4)}; float x = min( c.r, min( c.g, c.b ) ); c -= x < .024 ? x - 20.8333 * x * x : .012; float p = max( c.r, max( c.g, c.b ) );
	if ( p > .84 ) { float n = 1. - .0256 / ( p - .68 ); c = mix( c * n / p, vec3( n ), 1. - 1. / ( .15 * ( p - n ) + 1. ) ); } gl_FragColor.rgb = c; }`;
}
const ao = { map: { value: null }, centre: { value: 0 } };
// Ambient occlusion only dims ambient light and reflections. The depth test keeps it from leaking across edges.
function receiveAO(shader) {
  shader.uniforms.studioAO = ao.map; shader.uniforms.studioCentre = ao.centre;
  shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_pars_fragment>', `#include <aomap_pars_fragment>
uniform sampler2D studioAO; uniform float studioCentre;
float screenOcclusion(){ ivec2 p = ivec2( gl_FragCoord.xy ), m = textureSize( studioAO, 0 ) - 1; float z = vViewPosition.z - studioCentre, s = 0., w = 0.;
  for ( int i = 0; i < 5; i ++ ) { ivec2 o = i == 0 ? ivec2( 0 ) : i == 1 ? ivec2( 1, 0 ) : i == 2 ? ivec2( - 1, 0 ) : i == 3 ? ivec2( 0, 1 ) : ivec2( 0, - 1 ); vec2 t = texelFetch( studioAO, clamp( p + o, ivec2( 0 ), m ), 0 ).rg; float k = exp( - abs( t.g - z ) * .8 ) * ( i == 0 ? 2. : 1. ); s += t.r * k; w += k; }
  return w > .02 ? s / w : 1.; }`)
    .replace('#include <aomap_fragment>', `float ambientOcclusion = screenOcclusion();
#ifdef USE_AOMAP
	ambientOcclusion *= ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
#endif
	reflectedLight.indirectDiffuse *= computeMultiBounceOcclusion( ambientOcclusion, material.diffuseContribution );
	float studioNV = saturate( dot( geometryNormal, geometryViewDir ) );
	reflectedLight.indirectSpecular *= computeMultiBounceOcclusion( computeSpecularOcclusion( studioNV, ambientOcclusion, material.roughness ), material.specularColorBlended );
#ifdef USE_CLEARCOAT
	clearcoatSpecularIndirect *= computeSpecularOcclusion( saturate( dot( geometryClearcoatNormal, geometryViewDir ) ), ambientOcclusion, material.clearcoatRoughness );
#endif`);
}

// ---- Drawing: geometry pass -> occlusion -> beauty -> running average -> screen ----
const geoMaterial = () => new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: `#include <common>
varying vec3 vN; void main(){
#include <beginnormal_vertex>
#include <defaultnormal_vertex>
#include <begin_vertex>
#include <project_vertex>
vN = transformedNormal; }`, fragmentShader: 'varying vec3 vN; void main(){ gl_FragColor = vec4(vN / max(length(vN), 1e-6) * (gl_FrontFacing ? 1. : -1.), 1.); }' });
// Ground-truth ambient occlusion (horizon search in screen space, distances in mm)
const AO_GLSL = `uniform sampler2D tDepth, tNormal; uniform mat4 invProj; uniform vec4 proj; uniform vec2 size; uniform float centre, seed; uniform int slices, steps; varying vec2 vUv;
const float R = 55.;
vec3 posAt(vec2 uv){ vec4 p = invProj * vec4(vec3(uv, texture2D(tDepth, uv).r) * 2. - 1., 1.); return p.xyz / p.w; }
void main(){
  float d0 = texture2D(tDepth, vUv).r; if (d0 >= 1.) { gl_FragColor = vec4(1., 1e4, 0., 1.); return; }
  vec3 P = posAt(vUv), N = normalize(texture2D(tNormal, vUv).xyz), V = proj.w > .5 ? vec3(0., 0., 1.) : normalize(-P);
  vec2 q = gl_FragCoord.xy + seed * 5.588238; float n1 = fract(52.9829189 * fract(dot(q, vec2(.06711056, .00583715)))), n2 = fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453);
  float pr = clamp(R * proj.x / (proj.w > .5 ? 1. : -P.z), 2., size.y * .35), vis = 0.;   // search radius in pixels
  P += N * .04;
  for (int s = 0; s < slices; s++) {
    float a = 3.14159265 * (float(s) + n1) / float(slices); vec3 D = vec3(cos(a), sin(a), 0.), O = D - dot(D, V) * V, X = normalize(cross(D, V)), pn = N - X * dot(N, X);
    float pl = length(pn), cn = clamp(dot(pn, V) / max(pl, 1e-4), -1., 1.), n = sign(dot(O, pn)) * acos(cn); vec2 h;
    for (int e = 0; e < 2; e++) {
      float sg = e == 0 ? -1. : 1., low = cos(n + sg * 1.5707963), c = low;
      for (int k = 0; k < steps; k++) {
        float t = (float(k) + n2) / float(steps); t = t * t * pr + 1.; vec2 uv = vUv + sg * D.xy * t / size; if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) break;
        vec3 w = posAt(uv) - P; float l = length(w); c = max(c, mix(low, dot(w, V) / l, clamp(1.6 - 1.6 * l / R, 0., 1.)));
      }
      h[e] = n + clamp(sg * acos(clamp(c, -1., 1.)) - n, -1.5707963, 1.5707963);
    }
    vis += pl * .25 * (2. * cn + 2. * (h.x + h.y) * sin(n) - cos(2. * h.x - n) - cos(2. * h.y - n));
  }
  gl_FragColor = vec4(clamp(vis / float(slices), 0., 1.), -P.z - centre, 0., 1.);
}`;
const BLUR_GLSL = `uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ ivec2 p = ivec2(gl_FragCoord.xy), m = textureSize(tDiffuse, 0) - 1; vec2 c = texelFetch(tDiffuse, p, 0).rg; float s = 0., w = 0.;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 t = texelFetch(tDiffuse, clamp(p + ivec2(i, j), ivec2(0), m), 0).rg; float k = exp(-abs(t.g - c.g) * 1.2); s += t.r * k; w += k; } gl_FragColor = vec4(s / w, c.g, 0., 1.); }`;
// To the screen: optional backdrop, sRGB, and a little noise so the dark gradients don't band. Output is premultiplied, or straight alpha for stills.
const OUT_GLSL = `uniform sampler2D tDiffuse; uniform vec4 inner, outer; uniform vec2 size; uniform float straight; varying vec2 vUv;
vec3 encode(vec3 l){ return mix(l * 12.92, 1.055 * pow(max(l, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, l)); }
void main(){ vec4 c = texture2D(tDiffuse, vUv); c.a = clamp(c.a, 0., 1.); vec3 l = encode(clamp(c.a > 0. ? c.rgb / c.a : vec3(0.), 0., 1.));
  vec4 b = mix(inner, outer, smoothstep(.1, 1.05, length((vUv - vec2(.5, .54)) * vec2(size.x / size.y, 1.) * 1.35)));
  float a = c.a + b.a * (1. - c.a), n = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
  vec3 p = l * c.a + b.rgb * b.a * (1. - c.a) + n * a; gl_FragColor = vec4(straight > .5 && a > 0. ? p / a : p, a); }`;
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

export async function createViewer(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('This browser cannot show the 3D guitar: WebGL 2 is not available. Try an up-to-date browser, or turn on hardware acceleration.');
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true }); renderer.autoClear = true; renderer.setClearColor(0, 0); setBakeRenderer(renderer);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, 100, 10000), orthoCamera = new THREE.OrthographicCamera(), CENTRE = 270;
  let studio;      // a left-handed guitar stands in the mirrored studio, so it looks just like the right-handed one
  const furnish = side => { if (studio?.side === side) return; studio?.maps.forEach(t => t.dispose()); studio = { side, maps: [false, true].map(metal => studioEnvironment(renderer, side, metal)) }; scene.environment = studio.maps[0].texture; };
  furnish(1); patchChunks(CENTRE);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const lights = BOXES.filter(b => b.key).map(b => {
    const l = new THREE.DirectionalLight('#fff', b.key), c = l.shadow.camera; l.castShadow = true; l.shadow.mapSize.set(2048, 4096); l.shadow.bias = -.0001; c.near = ROOM - 750; c.far = ROOM + 750; scene.add(l, l.target); return { l, c, b, d: new THREE.Vector3(), x: new THREE.Vector3(), y: new THREE.Vector3() };
  });
  // The studio turns with the camera's azimuth, as if the guitar stood on a turntable. The shadow maps cover what is in view, so close-ups get finer shadows.
  const light = (az, x, y, z, w, h) => {
    scene.environmentRotation.y = az * RAD;
    for (const o of lights) { dirOf(o.b.az * side + az, o.b.el, o.d); o.x.set(0, 1, 0).cross(o.d).normalize(); o.y.crossVectors(o.d, o.x); o.l.target.position.set(x, y, z); Object.assign(o.c, { left: -w, right: w, top: h, bottom: -h }); o.c.updateProjectionMatrix(); o.texel = Math.max(w / 1024, h / 2048); o.l.shadow.normalBias = 1.2 * o.texel; }
  };
  const jitter = (o, x, y) => o.l.position.copy(o.d).multiplyScalar(ROOM).addScaledVector(o.x, x * o.b.w).addScaledVector(o.y, y * o.b.h).add(o.l.target.position);

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.Scene().add(quad), flatCam = new THREE.Camera(); quad.frustumCulled = false;
  const pass = (fragmentShader, uniforms = {}, extra = {}) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader, uniforms: { tDiffuse: { value: null }, ...uniforms }, ...extra });
  const geo = geoMaterial(), aoPass = pass(AO_GLSL, { tDepth: { value: null }, tNormal: { value: null }, invProj: { value: new THREE.Matrix4() }, proj: { value: new THREE.Vector4() }, size: { value: new THREE.Vector2() }, centre: ao.centre, seed: { value: 0 }, slices: { value: 2 }, steps: { value: 6 } }), blurPass = pass(BLUR_GLSL), outPass = pass(OUT_GLSL, { inner: { value: new THREE.Vector4() }, outer: { value: new THREE.Vector4() }, size: { value: new THREE.Vector2() }, straight: { value: 0 } });
  const mixPass = pass('uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tDiffuse, vUv); }', {}, { blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendSrcAlpha: THREE.ConstantAlphaFactor, blendDstAlpha: THREE.OneMinusConstantAlphaFactor });
  const draw = (m, src, target) => { quad.material = m; if (src) m.uniforms.tDiffuse.value = src.texture; renderer.setRenderTarget(target); renderer.render(flat, flatCam); };
  const targets = (w, h, msaa = 4) => {
    const rt = o => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, ...o });
    const t = { w, h, colour: rt({ depthBuffer: true, samples: msaa }), geo: rt({ depthBuffer: true, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }), ao: rt(), ao2: rt(), sum: rt({ minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }) };
    t.dispose = () => { for (const k of ['colour', 'geo', 'ao', 'ao2', 'sum']) t[k].dispose(); t.geo.depthTexture.dispose(); }; return t;
  };
  // Sample i of a picture. Every sample moves the pixel grid, the light over its softbox and the occlusion noise a little; their average is an antialiased picture with true soft shadows.
  function sample(t, cam, i, live) {
    const jx = i ? halton(i, 2) - .5 : 0, jy = i ? halton(i, 3) - .5 : 0;
    cam.setViewOffset(t.w, t.h, jx * 1.3, jy * 1.3, t.w, t.h);
    lights.forEach((o, k) => { jitter(o, i ? halton(i + 11 * k, 5) - .5 : 0, i ? halton(i + 11 * k, 7) - .5 : 0); o.l.shadow.radius = live ? clamp(2 / o.texel, 1, 12) : 1.5; });
    const hidden = []; scene.traverse(o => { if (o.isMesh && o.visible && o.userData.noAO) { o.visible = false; hidden.push(o); } });
    scene.overrideMaterial = geo; renderer.setRenderTarget(t.geo); renderer.render(scene, cam); scene.overrideMaterial = null; const { triangles, calls } = renderer.info.render; stats = { triangles, calls }; hidden.forEach(o => { o.visible = true; });
    const u = aoPass.uniforms; u.tDepth.value = t.geo.depthTexture; u.tNormal.value = t.geo.texture; u.invProj.value.copy(cam.projectionMatrixInverse); u.size.value.set(t.w, t.h); u.seed.value = i % 64; u.slices.value = live ? 3 : 2; u.steps.value = live ? 6 : 8;
    u.proj.value.set(cam.projectionMatrix.elements[5] * t.h / 2, 0, 0, cam.isOrthographicCamera ? 1 : 0);
    draw(aoPass, null, t.ao); if (live) draw(blurPass, t.ao, t.ao2); ao.map.value = (live ? t.ao2 : t.ao).texture;
    renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(t.colour); renderer.render(scene, cam);
    renderer.setClearAlpha(0); mixPass.blendAlpha = 1 / (i + 1); renderer.autoClear = false; draw(mixPass, t.colour, t.sum); renderer.autoClear = true; cam.clearViewOffset();
  }
  let stats = {};
  const present = (t, target, { inner = [0, 0, 0, 0], outer = inner, straight = 0 } = {}) => { const u = outPass.uniforms; u.inner.value.fromArray(inner); u.outer.value.fromArray(outer); u.straight.value = straight; u.size.value.set(t.w, t.h); draw(outPass, t.sum, target); Object.assign(renderer.info.render, stats); };
  const prepare = () => scene.traverse(o => { if (!o.userData.noAO) for (const m of [].concat(o.material || [])) if (m.isMeshStandardMaterial) { if (m.metalness === 1 && !/^(black|finish|paint|worn)/.test(m.name)) Object.assign(m, { envMap: studio.maps[1].texture, envMapRotation: scene.environmentRotation }); if (m.onBeforeCompile !== receiveAO) { m.onBeforeCompile = receiveAO; m.needsUpdate = true; } } });

  // ---- Camera. `goal` is where it should be; `now` follows like a weight on a spring: that alone gives inertia, smooth zoom and animated views. ----
  // az/el in degrees, x y z = the point looked at (the pivot), far = log of its distance, so equal steps look equal
  const slope = Math.tan(camera.fov / 2 * RAD), smooth = THREE.MathUtils.smoothstep, calm = matchMedia('(prefers-reduced-motion: reduce)'), NEAREST = Math.log(120), CLEAR = 45;
  let L = { top: 835, bottom: -145, end: 177 }, side = 1, hull = [], wide = 385;   // stand-ins until setGuitar
  const whole = w => [0, (L.top + L.bottom) / 2 - 2, -14, (L.top - L.bottom + 24) * 1.07, w];
  // Between 8 and 26 degrees a gloss top mirrors the white panel and looks washed out; only `arm` wants that, to show where the facet starts
  const VIEWS = {   // az, el, pivot x y z, height and width to fit
    hero: () => [28, 6, ...whole(wide)], front: () => [0, 0, ...whole(wide)], back: () => [180, 0, ...whole(wide)], bass: () => [-90, 0, ...whole(130)], treble: () => [90, 0, ...whole(130)],
    body: () => { const ys = hull.map(p => p[1]), a = Math.min(...ys), z = Math.max(...ys); return [31, 8, 0, (a + z) / 2, -12, z - a + 45, wide]; }, heel: () => [214, -8, -8, L.end + 40, -20, 280, 300], neck: () => [164, 46, 0, L.fretAt(6, 0), -10, 250, 110],
    arm: () => [-34, -4, -60, 20, -10, 420, 330], belly: () => [-146, 4, -70, 90, -30, 420, 300],
    bridge: () => { const { front, back } = L.bridge, knobs = L.less ? 18 : 0; return [26, 26, 0, (front - back - knobs) / 2 - L.g.dy, 6, front + back + 75, 90 + L.n * L.g.pitch * .95]; },
    head: () => { const { length } = L.head, Y = L.nut.Y + length / 2 - 8; return L.less ? [-18, 10, 0, Y, 2, length + 85, L.n * 7.2 + 60] : [-18, 8, 0, Y, -4, length + 60, 170]; },
    jack: () => L.jack.type === 'top' ? [14, 24, L.jack.x, L.jack.Y, 2, 135, 135] : L.jack.type === 'back' ? [138, 14, L.jack.x - 6, L.jack.Y, -40, 125, 125] : [74, -26, L.jack.x - 8, L.jack.Y, -21, 135, 135],
    controls: () => { const q = [...L.knobs, L.switch], mid = k => q.reduce((t, p) => t + p[k], 0) / q.length; return [31, 12, mid('x'), mid('Y'), 0, 190, 170]; },
    board: () => [-14, 14, 0, L.fretAt(12, 0), 8, 260, 180], dots: () => [-66, 6, -L.nut.half, L.fretAt(12, 0), 4, 180, 100],
    pickups: () => { const [a, z] = [L.pickups[0].Y, L.pickups.at(-1).Y]; return [-14, 14, 0, (a + z) / 2, 2, a - z + 75, L.n * L.g.pitch + 73]; },
    radius: () => [-14, -62, 0, L.end + 4, 6, 75, 105],
    truss: () => L.slotY ? [-22, -24, 0, L.slotY, 6, 80, 95] : L.s.truss === 'wheel' ? [-22, -30, 0, L.end - 6, 2, 80, 95] : L.less ? [-26, 60, 0, L.nut.Y + L.head.length - 8, -2, 85, 95] : [-16, 24, 0, L.nut.Y + 16, 4, 95, 105],
    now: () => { const h = 2 * seen * slope; return [now.az * side, now.el, now.x * side, now.y, now.z, h, h * camera.aspect]; },   // the picture on screen
  };
  const pose = (name, aspect) => { const [az, el, x, y, z, h, w] = (VIEWS[name] || VIEWS.hero)(); return { az: az * side, el, x: x * side, y, z, far: Math.log(Math.max(h, w / aspect) / 2 / slope) }; };
  const now = pose('hero', 1), goal = { ...now }, speed = { az: 0, el: 0, x: 0, y: 0, z: 0, far: 0 }; let named = 'hero', ease = .25, push = 0, seen = 1;   // push: least distance from reach(), seen: distance of the picture on screen
  const jump = () => { Object.assign(now, goal); for (const i in speed) speed[i] = 0; push = 0; };
  const move = (t = .22) => { named = null; ease = calm.matches ? .001 : t; wake(); };
  // How far away the camera must stay when it looks at c: it meets a simple solid (body outline and a box for the neck) from outside and stops short of it, so it never flies through the guitar.
  const gap = (x, y, z, thin = 1) => {
    let inside = false, m = 1e9; for (let i = 0, j = hull.length - 1; i < hull.length; j = i++) { const [ax, ay] = hull[j], [bx, by] = hull[i], ex = bx - ax, ey = by - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey), 0, 1); m = Math.min(m, Math.hypot(x - ax - ex * t, y - ay - ey * t)); if (ay > y !== by > y && x < ex * (y - ay) / ey + ax) inside = !inside; }
    return Math.min(Math.hypot(inside ? 0 : m, Math.max(z - 18, -46 - z, 0)), Math.hypot(Math.max(Math.abs(x) - 45 * thin, 0), Math.max(y - L.top, L.end - y, 0), Math.max(z - 14, -30 * thin - z, 0)));
  };
  const reach = c => { const d = dirOf(c.az, c.el); let t = 1500; for (let i = 0; i < 40 && t > 0; i++) { const g = gap((c.x + d.x * t) * side, c.y + d.y * t, c.z + d.z * t) - CLEAR; if (g < .5) break; t -= g; } return t; };
  const place = (cam, c, least = 0) => {
    const dist = Math.max(Math.exp(c.far), least); dirOf(c.az, c.el, cam.position).multiplyScalar(dist); cam.position.x += c.x; cam.position.y += c.y; cam.position.z += c.z; cam.lookAt(c.x, c.y, c.z);
    cam.near = Math.max(10, dist - 1200); cam.far = dist + 1400; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); ao.centre.value = dist;
    const part = dist * slope * Math.max(1, cam.aspect || 1) * 1.3 + 120, [, y,, h] = whole(); if (part < h / 2) light(c.az, c.x, c.y, c.z, Math.min(part, 260), part); else light(c.az, 0, y, -14, 260, h / 2 + 30); return dist;
  };
  // Keeps the pivot on the guitar and the guitar in the picture. Beyond the tip of a horn the limit slides over to the neck; close up, empty space next to the neck pulls back to the nearest part.
  const hold = () => {
    const half = Math.exp(goal.far) * slope, x = goal.x * side, low = hull.reduce((m, p) => Math.abs(p[0] - x) < half ? Math.min(m, p[1]) : m, L.less ? L.g.tail.Y - 18 : 0); goal.y = clamp(goal.y, low + half * .5, L.top - half * .5); goal.z = clamp(goal.z, -46, 18);
    const w = hull.reduce((m, p) => p[0] * x > 0 ? Math.max(m, Math.abs(p[0]) - 4 * Math.max(0, Math.abs(p[1] - goal.y) - 8)) : m, 40); goal.x = clamp(goal.x, -w, w);
    for (let n = 0; n < 3; n++) { const { x, y, z } = goal, f = (x, y, z) => gap(x * side, y, z, .65), g = f(x, y, z), far = (g - half * .6 * Math.min(1, camera.aspect)) * 10; if (far <= 0) break; goal.x -= (f(x + .1, y, z) - g) * far; goal.y -= (f(x, y + .1, z) - g) * far; goal.z -= (f(x, y, z + .1) - g) * far; }
  };
  // Moves the camera over the guitar, by mm across the screen, in the plane of the top (or of the side, seen from there): the size stays the same.
  const slide = (right, up) => {
    const a = goal.az * RAD, e = goal.el * RAD, s = Math.sin(a), c = Math.cos(a), flat = Math.abs(c) > .35, x = flat ? right / c : 0, z = flat ? 0 : -right / s;
    goal.x += x; goal.z += z; goal.y += (up + Math.sin(e) * (s * x + c * z)) / Math.cos(e); hold();
  };
  const level = () => { const full = pose('hero', camera.aspect).far; return clamp((full - goal.far) / (full - NEAREST), 0, 1); }, free = () => smooth(level(), 0, .15);   // free: 0 = the whole guitar is in view, 1 = zoomed in
  // Zoom towards a point of the canvas (-1..1, default the middle): the spot of the guitar under it stays put. Over the background it zooms on the middle.
  let zoomed = 0, spot;
  const zoom = (far, px = 0, py = 0) => {
    const t = performance.now(), full = pose('hero', camera.aspect), old = goal.far;
    if (t - zoomed > 250) { spot = pointAt(px, py); const d = dirOf(now.az, now.el), k = seen - Math.exp(now.far); for (const c of [now, goal]) for (const i of 'xyz') c[i] += d[i] * k; push = 0; }   // new gesture. If the guitar held the camera back, the pivot moves up to match
    zoomed = t; goal.far = clamp(far(old), NEAREST, full.far); const k = Math.exp(goal.far - old), s = k > 1 ? smooth(1 - level(), .55, 1) : 0;
    for (const i of 'xyz') goal[i] = lerp(spot ? spot[i] + (goal[i] - spot[i]) * k : goal[i], full[i], s);      // drifts back to the middle on the way out
    hold(); move();
  };

  // ---- Loop: runs only while something moves or the picture is still refining ----
  const FINISHED = 72; let T, slow, shown, count = 0, last = 0, pending = 0, dirty = true, scale = 1, lag = 16, told = -1, backdrop = {}, lost = false;
  const wake = () => { const z = level(); if (Math.abs(z - told) > 1e-4) v.onzoom(told = z); if (!pending && !lost) { last = performance.now(); pending = requestAnimationFrame(tick); } };
  function tick(t) {
    pending = 0; const dt = clamp(t - last, 1, 50) / 1000; last = t; if (!T) return;
    let moving = false; const w = 2 / ease, x = w * dt, decay = 1 / (1 + x + .48 * x * x + .235 * x * x * x);   // critically damped spring
    for (const i in now) { const d = now[i] - goal[i], q = (speed[i] + w * d) * dt, e = i === 'far' ? 2e-4 : i.length > 1 ? .02 : 3.5e-5 * Math.exp(now.far); speed[i] = (speed[i] - w * q) * decay; now[i] = goal[i] + (d + q) * decay; if (Math.abs(d) > e || Math.abs(speed[i]) > e * 10) moving = true; else { now[i] = goal[i]; speed[i] = 0; } }
    const safe = reach(now), was = push; push = safe > push ? safe : lerp(push, safe, 1 - Math.exp(-dt * 6)); if (Math.abs(push - was) > .2 && push > Math.exp(now.far)) moving = true;
    if (dirty) { prepare(); dirty = false; count = 0; }
    if (moving || !count) {
      // too slow to follow the hand: draw smaller while moving, the full picture returns at rest
      lag = lerp(lag, dt * 1000, .15); if (moving && lag > 30 && scale > .5) { scale -= .25; lag = 16; slow?.dispose(); slow = targets(Math.round(T.w * scale), Math.round(T.h * scale)); }
      shown = moving && slow || T; seen = place(camera, now, push); sample(shown, camera, 0, true); present(shown, null, backdrop); count = shown === T ? 1 : 0;
    } else { for (let i = 0, n = dt < .022 ? 4 : 1; i < n && count < FINISHED; i++) sample(T, camera, count++, false); shown = T; if (count > 12) present(T, null, backdrop); }
    if (moving || count < FINISHED) pending = requestAnimationFrame(tick);
  }
  // The guitar's surface at a point of the canvas, from the last geometry pass: its depth (0 = nothing there) and position
  const pixel = new Uint16Array(4);
  const depthAt = (px, py) => { if (!shown) return 0; renderer.readRenderTargetPixels(shown.ao, clamp((px * .5 + .5) * shown.w | 0, 0, shown.w - 1), clamp((py * .5 + .5) * shown.h | 0, 0, shown.h - 1), 1, 1, pixel); const z = THREE.DataUtils.fromHalfFloat(pixel[1]); return z < 5000 ? z + seen : 0; };
  const pointAt = (px, py) => { const z = depthAt(px, py); return z ? new THREE.Vector3(px * camera.aspect * slope, py * slope, -1).multiplyScalar(z).applyMatrix4(camera.matrixWorld) : null; };

  // ---- Mouse, touch, keyboard ----
  canvas.tabIndex = 0; canvas.style.touchAction = 'none'; canvas.style.cursor = 'grab';
  const held = new Map(), DEG = .36, tilt = d => { goal.el = clamp(goal.el + d, -50, 65); }; let grip = 0, vx = 0, vy = 0, stamp = 0;
  const at = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2]; }, zoomAt = (f, e) => zoom(far => far + Math.log(f), ...at(e));
  const mm = () => 2 * Math.exp(goal.far + grip) * slope / canvas.clientHeight;      // per pixel, at the depth of the spot that was grabbed: it follows the finger exactly
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); held.set(e.pointerId, e); Object.assign(goal, now); zoomed = vx = vy = 0; grip = Math.log(depthAt(...at(e)) || seen) - goal.far; canvas.style.cursor = 'grabbing'; });
  canvas.addEventListener('pointermove', e => {
    const p = held.get(e.pointerId); if (!p) return; const dx = e.clientX - p.clientX, dy = e.clientY - p.clientY, t = Math.max(4, e.timeStamp - stamp); held.set(e.pointerId, e); stamp = e.timeStamp;
    if (held.size > 1) { const q = [...held.values()].find(o => o.pointerId !== e.pointerId), apart = a => Math.hypot(a.clientX - q.clientX, a.clientY - q.clientY); slide(-dx * mm() / 2, dy * mm() / 2); zoomAt(clamp(apart(p) / Math.max(20, apart(e)), .7, 1.4), { clientX: (e.clientX + q.clientX) / 2, clientY: (e.clientY + q.clientY) / 2 }); vx = vy = 0; }
    else if (e.buttons & 6 || e.shiftKey || e.ctrlKey) { slide(-dx * mm(), dy * mm()); move(.07); vx = vy = 0; }
    else { const k = e.altKey ? 0 : free(); goal.az -= dx * DEG; tilt(dy * DEG * .7 * (1 - k)); slide(0, dy * mm() * k); vx = lerp(vx, dx / t, .5); vy = lerp(vy, dy * k / t, .5); move(.07); }
  });
  const release = e => { if (!held.delete(e.pointerId) || held.size) return; canvas.style.cursor = 'grab'; if (e.timeStamp - stamp < 60 && Math.hypot(vx, vy) > .05 && !calm.matches) { goal.az -= clamp(vx * 380 * DEG, -90, 90); slide(0, vy * 300 * mm()); move(.6); } };
  canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoomAt(Math.exp(clamp(e.deltaY * (e.deltaMode ? 30 : 1), -140, 140) * (e.ctrlKey ? .008 : .0018)), e); }, { passive: false });
  canvas.addEventListener('dblclick', () => v.view('hero'));
  const arrow = (x, y) => e => { const step = Math.exp(goal.far) * slope * .4, k = free(); if (e.shiftKey) slide(x * step, y * step); else { goal.az -= x * 15; tilt(y * 8 * (1 - k)); slide(0, y * step * k); } move(); };
  const KEYS = { ArrowLeft: arrow(-1, 0), ArrowRight: arrow(1, 0), ArrowUp: arrow(0, 1), ArrowDown: arrow(0, -1), '+': () => v.zoomBy(1.3), '=': () => v.zoomBy(1.3), '-': () => v.zoomBy(1 / 1.3), 0: () => v.view('hero'), Home: () => v.view('hero') };
  canvas.addEventListener('keydown', e => { if (KEYS[e.key] && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); KEYS[e.key](e); } });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; cancelAnimationFrame(pending); v.onError('The graphics card stopped drawing this page. Reload to carry on: your build is saved in the address.'); });

  let model; const still = camera.clone();
  // The spare camera, set to a view of o.width x o.height
  const aim = ({ view, az, el = 0, width, height, ortho }) => {
    const c = pose(az === undefined ? view : 'front', width / height); if (az !== undefined) Object.assign(c, { az, el }); let cam = still; cam.aspect = width / height;
    if (ortho) { const h = Math.exp(c.far) * slope; cam = orthoCamera; Object.assign(cam, { left: -h * width / height, right: h * width / height, top: h, bottom: -h }); } place(cam, c); return cam;
  };
  // A finished picture on its own canvas
  const develop = (t, { width, height, background }) => {
    const out = new THREE.WebGLRenderTarget(width, height, { depthBuffer: false }), im = new ImageData(width, height); present(t, out, { straight: 1 }); renderer.readRenderTargetPixels(out, 0, 0, width, height, im.data); renderer.setRenderTarget(null); out.dispose();
    const canvases = [0, 1].map(() => Object.assign(document.createElement('canvas'), { width, height })), [a, b] = canvases.map(x => x.getContext('2d')); a.putImageData(im, 0, 0);
    if (background) { b.fillStyle = background; b.fillRect(0, 0, width, height); } b.setTransform(1, 0, 0, -1, 0, height); b.drawImage(canvases[0], 0, 0); return canvases[1];
  };
  const v = {
    renderer, scene, camera, onError: console.error, onzoom() {},
    setGuitar(root, layout) {
      const fit = named || level() < .01 && 'hero'; if (model !== root) { if (model) scene.remove(model); scene.add(model = root); }
      L = layout; side = root.scale.x < 0 ? -1 : 1; furnish(side); hull = L.outline.filter((_, i) => i % 6 === 0); wide = 2 * Math.max(...hull.map(p => Math.abs(p[0]))) + 40; if (fit) v.view(fit, { keep: true }); else hold(); v.invalidate();
    },
    view(name, { animate = true, keep = false } = {}) { const p = pose(name, camera.aspect); if (keep) { p.az = goal.az; p.el = goal.el; } p.az += 360 * Math.round((now.az - p.az) / 360); Object.assign(goal, p); if (!animate || calm.matches) jump(); named = name; ease = .4; count = 0; wake(); },
    aspect: name => { const [h, w] = VIEWS[name]().slice(5); return w / h; },
    get zoomLevel() { return level(); },
    setZoom(z) { zoom(() => lerp(pose('hero', camera.aspect).far, NEAREST, clamp(z, 0, 1))); },
    zoomBy(f) { zoom(far => far - Math.log(f)); },
    setCamera({ az = 0, el = 0, dist, target }) { Object.assign(goal, pose('front', camera.aspect), { az, el }, dist && { far: Math.log(dist) }, target && { x: target[0], y: target[1], z: target[2] }); jump(); named = null; count = 0; wake(); },
    setBackground(mode) { backdrop = mode === 'dark' ? { inner: [.235, .243, .259, 1], outer: [.075, .078, .086, 1] } : { inner: [.937, .933, .922, 1], outer: [.768, .761, .745, 1] }; count = 0; wake(); },
    invalidate() { dirty = true; wake(); },
    resize() { const k = Math.min(devicePixelRatio, 2), w = Math.round(canvas.clientWidth * k), h = Math.round(canvas.clientHeight * k), fit = named || level() < .01 && 'hero'; if (!w || !h || T?.w === w && T?.h === h) return; renderer.setSize(w, h, false); T?.dispose(); slow?.dispose(); slow = null; scale = 1; T = targets(w, h); camera.aspect = w / h; if (fit) { v.view(fit, { keep: true }); jump(); } count = 0; wake(); },
    render(samples = FINISHED) { prepare(); dirty = false; seen = place(camera, now); shown = T; for (count = 0; count < samples; count++) sample(T, camera, count, false); present(T, null, backdrop); },
    capture(o) {
      o = { view: 'front', width: 700, height: 1600, samples: 24, ...o }; prepare();
      const cam = aim(o), t = targets(o.width, o.height, 0); for (let i = 0; i < o.samples; i++) sample(t, cam, i, false); const c = develop(t, o); t.dispose(); count = 0; wake(); return c;
    },
    dispose() { cancelAnimationFrame(pending); lost = true; watch.disconnect(); T?.dispose(); slow?.dispose(); renderer.dispose(); },
  };
  const watch = new ResizeObserver(() => v.resize()); watch.observe(canvas); v.resize(); v.view('hero', { animate: false }); return v;
}
