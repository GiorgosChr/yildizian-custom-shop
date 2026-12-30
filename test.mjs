// node test.mjs
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (name, context, next) => name === 'three' ? { url: new URL('vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : name.startsWith('three/addons/') ? { url: new URL('vendor/three/addons/' + name.slice(13), import.meta.url).href, shortCircuit: true } : next(name, context) });
globalThis.matchMedia = () => ({ matches: false });
const D = await import('./js/data.js'), { layout } = await import('./js/layout.js'), hardware = await import('./js/hardware.js'), { bodySurface } = await import('./js/surface.js'), electronics = await import('./js/electronics.js'), { rounded } = await import('./js/parts.js'), neck = await import('./js/neck.js'), { LEVELS, CRACKED } = await import('./js/relic.js'), { logo, setMirrored } = await import('./js/logos.js');

// ---- options and links ----
const d = D.defaults();
assert.deepEqual(D.normalise({}), d, 'defaults must be valid');
assert.equal(new Set(D.GROUPS.map(g => g.id)).size, D.GROUPS.length, 'group ids unique');
for (const g of D.GROUPS.filter(g => g.opts)) {
  assert.equal(new Set(g.opts.map(o => o.id)).size, g.opts.length, 'duplicate option in ' + g.id);
  for (const o of g.opts) {
    if (g.ui === 'swatch' && o.id !== 'none') assert(o.c?.length || o.wood, `${g.id}/${o.id} has no colour`);
    const s = D.normalise({ [g.id]: o.id }); assert.deepEqual(D.decode('#' + D.encode(s)), s, `round trip ${g.id}/${o.id}`);
    const L = layout(s); for (const t of L.strings) assert(t.saddle.concat(t.nut).every(Number.isFinite), `layout ${g.id}/${o.id}`);
  }
}
assert.deepEqual(D.decode('#body=nope&edgeW=999&customColor=red&zzz=1'), d, 'bad links fall back');
assert.equal(D.encode(D.decode('')), '', 'the starting build is a valid link, in the order encode writes');

assert(rounded([[0, 0], [9, 0], [9, 0], [9, 9], [0, 9], [0, 0]]).every(q => Number.isFinite(q.x + q.y + q.nx + q.ny)), 'outlines with a point given twice');

// ---- relic and cracked finish ----
assert.deepEqual(D.GROUPS.find(g => g.id === 'relic').opts.map(o => o.id).filter(id => id !== CRACKED), LEVELS, 'levels of data.js and relic.js');
assert.equal(D.normalise({ relic: CRACKED }).relic, CRACKED); assert.equal(D.normalise({ relic: CRACKED, coat: 'satin-matte' }).relic, 'none', 'only gloss lacquer cracks');
for (const [o, ...want] of [[{ finish: 'solid', crack: 'all' }, true, true], [{ finish: 'solid', crack: 'front' }, true, false], [{ finish: 'metal', crack: 'back' }, false, true], [{ finish: 'trans', crack: 'all' }, false, false], [{ finish: 'custom', customKind: 'translucent', crack: 'all' }, false, false]]) assert.deepEqual([false, true].map(rear => D.cracked(D.normalise(o), rear)), want, 'only opaque colours crack: ' + JSON.stringify(o));

// ---- every body brings a complete, valid guitar ----
const shapes = D.GROUPS.find(g => g.id === 'shape').opts, model = shape => ({ ...shapes.find(o => o.id === shape).also, shape });
for (const { id, also } of shapes) { const s = D.normalise(model(id)); for (const k in also) assert.equal(s[k], also[k], `${id}: ${k}=${also[k]} is not possible`); }

// ---- neck profiles differ, and the asymmetric ones run from the bass side at the nut to the treble side at the body ----
const cut = (id, k) => neck.profile(id, 25, 16, k).p, crest = (id, k) => cut(id, k).reduce((a, b) => b[1] > a[1] + 1e-9 ? b : a)[0], depth = (id, x) => { const p = cut(id, 0), i = p.findIndex(q => q[0] >= x), [a, b] = [p[i - 1], p[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); };
const profiles = D.GROUPS.find(g => g.id === 'profile').opts.map(o => o.id);
for (const id of profiles) id.startsWith('asym') ? assert(crest(id, 0) < -2 && crest(id, 1) > 2, id + ' does not follow the slope') : assert(Math.abs(depth(id, -12) - depth(id, 12)) < .3, id + ' is not the same on both sides');
profiles.forEach((a, i) => profiles.slice(i + 1).forEach(b => assert(Math.max(...[-20, -15, -10, 0, 10, 15, 20].map(x => Math.abs(depth(a, x) - depth(b, x)))) > .8, `${a} and ${b} look the same`)));

// ---- real scale lengths, 12th fret halfway, strings over the frets for every radius ----
const near = (a, b, e = 1e-6) => assert(Math.abs(a - b) < e, `${a} != ${b}`), ids = id => D.GROUPS.find(g => g.id === id).opts.map(o => o.id);
for (const scale of ids('scale')) { const L = layout(D.normalise({ scale })); for (const t of L.strings) near(t.nut[1] - t.saddle[1], scale * 25.4); near(L.fretAt(12), L.nut.Y / 2); }
for (const radius of ids('radius')) for (const frets of ids('frets')) { const L = layout(D.normalise({ radius, frets })); for (const t of L.strings) for (let f = 1; f <= L.frets; f++) { const [x, Y, z] = t.at(L.fretAt(f)), gap = z - t.d / 2 - L.boardZ(x, Y) - L.wire.h; assert(gap > .2 && gap < 4, `radius ${radius}: string ${t.i} is ${gap.toFixed(2)} mm above fret ${f}`); } }

// ---- a single knob sits midway between volume and tone ----
for (const shape of ids('shape')) { const at = controls => layout(D.normalise({ ...model(shape), controls })).knobs, [v, t] = at('2'), [k, more] = at('1'); assert(!more); near(k.x, (v.x + t.x) / 2); near(k.Y, (v.Y + t.Y) / 2); }

// ---- active and Fishman pickups come only in the sets their makers sell; another layout turns into the nearest one ----
for (const [pu, sold] of [['active-humbuckers', 'sss ss>sss hss hsh>hh hh hs>hss h'], ['fishman-style', 'sss ss>sss hss hsh hh hs h']]) for (const [puLay, to = puLay] of sold.split(' ').map(x => x.split('>'))) assert.equal(D.normalise({ pu, puLay }).puLay, to, pu + ' ' + puLay);
for (const pu of ['active-humbuckers', 'fishman-style']) assert.equal(D.normalise({ ...model('telecaster'), pu, puLay: 'sss' }).puLay, 'ss', pu + ': the set for a Tele');
const covers = (id, s) => D.optsFor(D.GROUPS.find(g => g.id === id), D.normalise(s)).map(o => o.id).join(' ');
assert.equal(covers('puSolid', { pu: 'active-humbuckers', puLay: 'hss' }), 'black white'); assert.equal(covers('puSolid', { pu: 'fishman-style', puLay: 'hh', fluence: 'classic' }), 'gold nickel black-nickel brushed-stainless'); assert.equal(covers('puSingle', { rods: 'rails' }), 'white parchment cream black');

// ---- nothing overlaps: everything that sits in or on the body keeps its distance from the rest and from the edge ----
const disc = (x, Y, r) => Array.from({ length: 24 }, (_, i) => [x + r * Math.cos(i * Math.PI / 12), Y + r * Math.sin(i * Math.PI / 12)]);
const dense = o => o.flatMap((p, i) => { const q = o[(i + 1) % o.length], k = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.5) || 1; return Array.from({ length: k }, (_, j) => [p[0] + (q[0] - p[0]) * j / k, p[1] + (q[1] - p[1]) * j / k]); });
const inside = (o, [x, Y]) => { let r = false; o.forEach((a, i) => { const b = o.at(i - 1); if (a[1] > Y !== b[1] > Y && x < (b[0] - a[0]) * (Y - a[1]) / (b[1] - a[1]) + a[0]) r = !r; }); return r; };
const away = (o, p) => Math.min(...o.map((a, i) => { const b = o[(i + 1) % o.length], u = b[0] - a[0], v = b[1] - a[1], t = Math.min(1, Math.max(0, ((p[0] - a[0]) * u + (p[1] - a[1]) * v) / (u * u + v * v || 1))); return Math.hypot(p[0] - a[0] - t * u, p[1] - a[1] - t * v); }));
const box = o => { const x = o.map(p => p[0]), y = o.map(p => p[1]); return [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)]; }, apart = (a, b, m) => a[0] > b[1] + m || b[0] > a[1] + m || a[2] > b[3] + m || b[2] > a[3] + m;
const gap = (a, b) => a.some(p => inside(b, p)) || b.some(p => inside(a, p)) ? -1 : Math.min(...a.map(p => away(b, p)));
const problems = new Map(), note = (what, s, v) => { const k = problems.get(what); if (!k || v < k.v) problems.set(what, { v, s }); };
let builds = 0; const edges = new Map(), once = (key, f) => { if (!edges.has(key)) edges.set(key, f()); return edges.get(key); };
export function overlaps(input) {
  const s = D.normalise(input), L = layout(s), cut = [...hardware.routes(s, L), ...electronics.routes(s, L)].map((h, i) => ({ ...h, name: h.name || `${h.side} hole ${i}`, o: dense(h.outline) })), body = L.outline; builds++;
  const B = L.bridge, plate = dense([[-B.half[0], -B.back], [B.half[1], -B.back], [B.half[1], B.front], [-B.half[0], B.front]]);
  const rings = electronics.rings(s, L).map((r, i) => ({ name: 'pickup ring ' + i, o: dense(r) })), rect = ({ x, Y, w, h }) => dense([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * w / 2, Y + b * h / 2]));
  const top = [...cut.filter(h => h.side === 'top' && !h.painted && !rings.some(r => inside(r.o, h.o[0]))), ...rings, ...L.knobs.map((k, i) => ({ name: 'knob ' + i, o: disc(k.x, k.Y, /numbered/.test(s.knob) ? 12.7 : 9.6) })), ...L.minis.map((k, i) => ({ name: 'mini switch ' + i, o: disc(k.x, k.Y, 5) })), { name: 'bridge', o: plate }];
  const back = [...cut.filter(h => h.side === 'back'), ...(L.neckPlate ? [{ name: 'neck plate', o: rect(L.neckPlate) }] : []), ...(L.backPlate ? [{ name: 'tremolo', o: rect(L.backPlate) }] : [])];
  for (const a of [...top, ...back]) a.b = box(a.o);
  for (const [side, list, margin] of [['top', top, 1], ['back', back, 1.5]]) list.forEach((a, i) => {
    const e = a.open ? 9 : once(L.outlineKey + a.o.length + a.o[0] + a.o.at(-7), () => a.o.every(p => inside(body, p)) ? Math.min(...a.o.map(p => away(body, p))) : -1); if (e < 1) note(`${side}: ${a.name} at the edge of the body`, s, e);
    for (const b of list.slice(i + 1)) if (a.name !== b.name && !apart(a.b, b.b, margin)) { const v = gap(a.o, b.o); if (v < margin) note(`${side}: ${a.name} and ${b.name}`, s, v); }
  });
}
overlaps(D.decode(''));
// tuners stand on the headstock, apart from each other
for (const head of ids('head')) for (const reverse of ids('reverse')) for (const scale of ids('scale')) {
  const L = layout(D.normalise({ head, reverse, scale })), H = L.head; assert.equal(H.posts.length, 6);
  H.posts.forEach((p, i) => { assert(inside(H.outline, [p.x, p.Y]) && away(H.outline, [p.x, p.Y]) > 7, `${head} ${reverse}: post ${i} at the edge`); if (i) assert(Math.hypot(p.x - H.posts[i - 1].x, p.Y - H.posts[i - 1].Y) > 21, `${head}: posts ${i - 1} and ${i} too close`); });
  if (!H.tilt) for (const t of L.strings) assert(H.posts[t.i].Y > L.nut.Y + 15, 'post before the nut');
}
// the logo lies on the headstock, clear of its edge, the tuners and the truss rod cover
const strips = '5-piece-maple-ebony-rosewood-pinstriped';
for (const wood of ['maple', strips]) for (const head of ids('head')) for (const reverse of ids('reverse')) for (const hand of ids('hand')) {
  setMirrored(hand === 'left-handed'); const s = D.normalise({ neck: wood, head, reverse, hand, bridge: 'floyd-rose-original' }), L = layout(s), H = L.head, cover = H.tilt && neck.trussCover(L), [w, x, y, slant] = neck.logoAt(s, H), a = Math.PI / 2 + slant, p = logo('yildizian', w).attributes.position;
  for (let i = 0; i < p.count; i++) { const q = [x + p.getX(i) * Math.cos(a) - p.getY(i) * Math.sin(a), L.nut.Y + y + p.getX(i) * Math.sin(a) + p.getY(i) * Math.cos(a)]; assert(inside(H.outline, q) && away(H.outline, q) > 2, `${head} ${reverse}: logo over the edge`); for (const t of H.posts) assert(Math.hypot(t.x - q[0], t.Y - q[1]) > 7.5, `${head} ${reverse}: logo under a tuner`); if (cover) assert(!inside(cover, q) && away(cover, q) > 2, `${head} ${reverse}: logo under the truss rod cover`); if (wood === strips) assert(Math.abs(q[0]) > 15.7, `${head} ${reverse}: logo on the dark strips`); }
}
// the deepest contours still leave wood between them
for (const shape of ids('shape')) for (const edges of ids('edges')) {
  const s = D.normalise({ ...model(shape), armCut: 20, bellyCut: 28, edges, edgeSize: 12 }), { frame: F, rails: R } = bodySurface(s, layout(s));
  for (let i = 0; i < F.m; i++) assert(R.top.base(F.x[i], F.y[i]) - R.back.base(F.x[i], F.y[i]) - R.top.a[i] - R.back.a[i] > 3, `${shape}, ${edges} edges: the contours meet`);
}
const bridges = [...ids('bridge').map(id => [id, 'elevated']), ['floyd-rose-original', 'routed']];
// the pickguard keeps clear of the bridge and lies on the body
for (const shape of ['stratocaster', 'telecaster']) for (const [bridge, floyd] of bridges) for (const puLay of ids('puLay')) for (const pu of ['single-coils', 'passive-humbuckers']) {
  const s = D.normalise({ ...model(shape), bridge, floyd, puLay, pu, guard: 'white-3-ply' }), L = layout(s), B = L.bridge, at = ': #' + D.encode(s); if (!L.guard) continue;
  for (const p of dense(L.guard.outline)) { assert(inside(L.outline, p), 'pickguard over the edge' + at); assert(!(p[0] > -B.half[0] && p[0] < B.half[1] && p[1] < B.front && p[1] > -B.back), 'pickguard under the bridge' + at); }
}
let turn = 0; const next = id => { const o = ids(id); return o[(turn = turn * 5 + 7 & 4095) % o.length]; };
for (const shape of ids('shape')) for (const [bridge, floyd] of bridges) for (const puLay of ids('puLay')) for (const pu of [puLay.match(/^s+$/) ? 'single-coils' : 'passive-humbuckers', 'fishman-style']) overlaps({ ...model(shape), bridge, floyd, puLay, pu, cavity: next('cavity'), poles: next('poles'), fluence: next('fluence'), rods: next('rods'), mount: next('mount'), guard: next('guard'), controls: next('controls'), knob: next('knob'), switch: next('switch'), mini: next('mini'), jack: next('jack'), truss: next('truss'), frets: next('frets'), scale: next('scale'), joint: next('joint'), tremCover: next('tremCover'), neckSlant: next('neckSlant') });
for (const [bridge, floyd] of bridges) for (const controls of ids('controls')) for (const guard of ['none', 'white-3-ply']) overlaps({ ...model('telecaster'), cavity: 'back', bridge, floyd, controls, guard, puLay: next('puLay'), pu: 'passive-humbuckers', mount: 'metal-rings', knob: next('knob'), switch: next('switch'), mini: next('mini'), scale: next('scale'), tremCover: next('tremCover') });
if (problems.size) { for (const [k, { v, s }] of problems) console.log(v < 0 ? 'overlap' : v.toFixed(1) + ' mm', k, '#' + D.encode(s)); assert.fail(problems.size + ' overlaps'); }
console.log(`ok, ${builds} builds checked for overlaps`);
