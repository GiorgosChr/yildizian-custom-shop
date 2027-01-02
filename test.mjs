// node test.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
const THREADS = 4, others = isMainThread && Array.from({ length: THREADS - 1 }, (_, i) => new Promise((done, fail) => new Worker(new URL(import.meta.url), { workerData: i + 1 }).on('message', done).on('error', fail)));
let jobs = 0; const job = f => { if (jobs++ % THREADS === (workerData ?? 0)) f(); };      // the slow checks are shared between the threads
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
const group = id => D.GROUPS.find(g => g.id === id), ids = id => group(id).opts.map(o => o.id), can = (id, s) => D.optsFor(group(id), D.normalise(s)).map(o => o.id), shapes = group('shape').opts, model = shape => ({ ...shapes.find(o => o.id === shape).also, shape });
const bases = shapes.flatMap(({ id }) => ids('build').filter(build => D.normalise({ ...model(id), build }).build === build).map(build => ({ ...model(id), build }))), basses = bases.filter(s => s.inst === 'bass'), guitars = bases.filter(s => s.inst !== 'bass'), less = guitars.filter(s => s.build === 'headless');      // every body, with a headstock and headless
for (const { id, also } of shapes) { const s = D.normalise(model(id)); for (const k in also) assert.equal(s[k], also[k], `${id}: ${k}=${also[k]} is not possible`); }
// browsers keep an old stylesheet for a while unless its address changes with it
const css = 'style.css?v=' + createHash('sha256').update(readFileSync(new URL('style.css', import.meta.url))).digest('hex').slice(0, 8);
for (const page of ['index.html', 'about.html']) assert(readFileSync(new URL(page, import.meta.url), 'utf8').includes(`href="${css}"`), `${page} should link ${css}`);
// the pieces of the body: their own woods where they have one, otherwise the body wood
for (const [s, want] of [[{}, 'alder alder alder'], [{ mid: 'ash', treble: 'poplar' }, 'alder poplar alder'], [{ pieces: '3-piece', mid: 'ash' }, 'alder alder ash'], [{ pieces: '1-piece', mid: 'ash', treble: 'poplar' }, 'alder alder alder']]) assert.equal(D.bodyWoods(D.normalise(s)).join(' '), want);
// every preset is possible as it is written, opens from its link and has a picture
for (const { id, own, build } of D.PRESETS) { for (const k in own) assert.equal(String(build[k]), own[k], `preset ${id}: ${k}=${own[k]} is not possible`); assert.deepEqual(D.decode('#' + D.encode(build)), build, 'preset ' + id); assert(existsSync(new URL(`presets/${id}.jpg`, import.meta.url)), 'no picture of preset ' + id); }
// the search finds a way to every option from every body (the bass has only one headstock, so nothing to choose there)
for (const base of bases) job(() => { const s = D.normalise(base); for (const g of D.GROUPS) for (const o of g.opts || []) if (o.id !== 'yildizian-bass') { const way = D.wayTo(g, o, s), t = way && D.after(s, [...way, [g, o]]); assert(t?.[g.id] === o.id && D.visible(g, t), `no way to ${g.id}=${o.id} from ${base.shape}, ${base.build}`); } });

// ---- neck profiles differ, and the asymmetric ones run from the bass side at the nut to the treble side at the body ----
const cut = (id, k) => neck.profile(id, 25, 16, k).p, crest = (id, k) => cut(id, k).reduce((a, b) => b[1] > a[1] + 1e-9 ? b : a)[0], depth = (id, x) => { const p = cut(id, 0), i = p.findIndex(q => q[0] >= x), [a, b] = [p[i - 1], p[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); };
const profiles = D.GROUPS.find(g => g.id === 'profile').opts.map(o => o.id);
for (const id of profiles) /^(asym|endur)/.test(id) ? assert(crest(id, 0) < -2 && crest(id, 1) > 2, id + ' does not follow the slope') : assert(Math.abs(depth(id, -12) - depth(id, 12)) < .3, id + ' is not the same on both sides');
profiles.forEach((a, i) => profiles.slice(i + 1).forEach(b => assert(Math.max(...[-20, -15, -10, 0, 10, 15, 20].map(x => Math.abs(depth(a, x) - depth(b, x)))) > .8, `${a} and ${b} look the same`)));

// ---- real scale lengths, 12th fret halfway, strings over the frets for every radius ----
const near = (a, b, e = 1e-6) => assert(Math.abs(a - b) < e, `${a} != ${b}`), scales = [...ids('scale').map(scale => ({ scaleType: 'fixed', scale })), ...ids('multi').map(multi => ({ scaleType: 'multiscale', multi }))];
for (const base of bases) for (const scale of can('scale', base)) { const L = layout(D.normalise({ ...base, scale })); for (const t of L.strings) { near(t.nut[1] - t.saddle[1], scale * 25.4); near(L.fretAt(12), (t.nut[1] + t.saddle[1]) / 2); } }
for (const base of less) for (const multi of ids('multi')) {
  const L = layout(D.normalise({ ...base, scaleType: 'multiscale', multi })), [b, t] = multi.split('-'), length = q => q.nut[1] - q.saddle[1], [low, high] = [L.strings[0], L.strings.at(-1)];
  near(length(low), b * 25.4); near(length(high), t * 25.4); near(L.fretAt(9, -20), L.fretAt(9, 20)); near(L.fretAt(12, low.at(low.nut[1] - b * 12.7)[0]), low.nut[1] - b * 12.7);
}
for (const base of [model('stratocaster'), ...basses]) for (const strings of can('strings', base)) for (const radius of can('radius', base)) for (const frets of can('frets', base)) for (const fretless of can('fretless', base)) { const L = layout(D.normalise({ ...base, strings, radius, frets, fretless })); for (const t of L.strings) for (let f = 1; f <= L.frets; f++) { const [x, Y, z] = t.at(L.fretAt(f)), gap = z - t.d / 2 - L.boardZ(x, Y) - (fretless === 'with-frets' ? L.wire.h : 0); assert(gap > .2 && gap < 4, `${base.shape}, radius ${radius}, ${fretless}: string ${t.i} is ${gap.toFixed(2)} mm above fret ${f}`); } }

// ---- a single knob sits midway between volume and tone ----
for (const base of bases) { const at = controls => layout(D.normalise({ ...base, controls })).knobs, [v, t] = at('2'), [k, more] = at('1'); assert(!more); near(k.x, (v.x + t.x) / 2); near(k.Y, (v.Y + t.Y) / 2); }

// ---- active and Fishman pickups come only in the sets their makers sell; another layout turns into the nearest one ----
for (const [pu, sold] of [['active-humbuckers', 'sss ss>sss hss hsh>hh hh hs>hss h'], ['fishman-style', 'sss ss>sss hss hsh hh hs h']]) for (const [puLay, to = puLay] of sold.split(' ').map(x => x.split('>'))) assert.equal(D.normalise({ pu, puLay }).puLay, to, pu + ' ' + puLay);
for (const pu of ['active-humbuckers', 'fishman-style']) { assert.equal(D.normalise({ ...model('telecaster'), pu, puLay: 'sss' }).puLay, 'ss', pu + ': the set for a Tele'); for (const strings of ['7', '8', '9']) for (const puLay of ids('puLay')) assert.equal(D.normalise({ ...less[0], strings, pu, puLay }).puLay, puLay === 'h' ? 'h' : 'hh', `${strings} strings ${pu} ${puLay}`); }
const covers = (id, s) => can(id, s).join(' ');
assert.equal(covers('puSolid', { pu: 'active-humbuckers', puLay: 'hss' }), 'black white'); assert.equal(covers('puSolid', { pu: 'fishman-style', puLay: 'hh', fluence: 'classic' }), 'gold nickel black-nickel brushed-stainless'); assert.equal(covers('puSingle', { rods: 'rails' }), 'white parchment cream black');
for (const [id, s, want] of [['puSolid', { strings: '7', pu: 'active-humbuckers' }, 'black'], ['puSolid', { strings: '8', pu: 'fishman-style' }, 'black white red brushed-stainless'], ['puSolid', { strings: '9', pu: 'fishman-style' }, 'black white'], ['rods', { strings: '7', pu: 'single-coils' }, 'magnet-rods'], ['mount', { strings: '8', pu: 'fishman-style' }, 'direct-mount']]) assert.equal(covers(id, { ...less[0], puLay: 'hh', ...s }), want, id + ' ' + JSON.stringify(s));

// ---- nothing overlaps: everything that sits in or on the body keeps its distance from the rest and from the edge ----
const disc = (x, Y, r) => Array.from({ length: 24 }, (_, i) => [x + r * Math.cos(i * Math.PI / 12), Y + r * Math.sin(i * Math.PI / 12)]);
const dense = o => o.flatMap((p, i) => { const q = o[(i + 1) % o.length], k = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.5) || 1; return Array.from({ length: k }, (_, j) => [p[0] + (q[0] - p[0]) * j / k, p[1] + (q[1] - p[1]) * j / k]); });
const inside = (o, [x, Y]) => { let r = false; for (let i = 0, j = o.length - 1; i < o.length; j = i++) { const a = o[i], b = o[j]; if (a[1] > Y !== b[1] > Y && x < (b[0] - a[0]) * (Y - a[1]) / (b[1] - a[1]) + a[0]) r = !r; } return r; };
const away = (o, [x, Y]) => { let m = Infinity; for (let i = 0, j = o.length - 1; i < o.length; j = i++) { const a = o[j], u = o[i][0] - a[0], v = o[i][1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * u + (Y - a[1]) * v) / (u * u + v * v || 1))), p = x - a[0] - t * u, q = Y - a[1] - t * v; m = Math.min(m, p * p + q * q); } return Math.sqrt(m); };
const box = o => { const x = o.map(p => p[0]), y = o.map(p => p[1]); return [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)]; }, apart = (a, b, m) => a[0] > b[1] + m || b[0] > a[1] + m || a[2] > b[3] + m || b[2] > a[3] + m;
const gap = (a, b) => a.some(p => inside(b, p)) || b.some(p => inside(a, p)) ? -1 : Math.min(...a.map(p => away(b, p)));
const problems = new Map(), note = (what, s, v) => { const k = problems.get(what); if (!k || v < k.v) problems.set(what, { v, s }); };
let builds = 0; const edges = new Map(), once = (key, f) => { if (!edges.has(key)) edges.set(key, f()); return edges.get(key); };
export function overlaps(input) {
  const s = D.normalise(input), L = layout(s), cut = [...hardware.routes(s, L), ...electronics.routes(s, L)].map((h, i) => ({ ...h, name: h.name || `${h.side} hole ${i}`, o: dense(h.outline) })), body = L.outline; builds++;
  const B = L.bridge, rear = L.less ? 3 - B.back : -B.back, plate = dense([[-B.half[0], rear], [B.half[1], rear], [B.half[1], B.front], [-B.half[0], B.front]].map(([x, y]) => [x, y - L.g.dy + L.g.slope * x]));
  const rings = electronics.rings(s, L).map((r, i) => ({ name: 'pickup ring ' + i, o: dense(r) })), rect = ({ x, Y, w, h }) => dense([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * w / 2, Y + b * h / 2]));
  const top = [...cut.filter(h => h.side === 'top' && !h.painted && !rings.some(r => inside(r.o, h.o[0]))), ...rings, ...L.knobs.map((k, i) => ({ name: 'knob ' + i, o: disc(k.x, k.Y, /numbered/.test(s.knob) ? 12.7 : 9.6) })), ...L.minis.map((k, i) => ({ name: 'mini switch ' + i, o: disc(k.x, k.Y, 5) })), ...(L.less && B.arm ? [] : [{ name: 'bridge', o: plate }])];
  const back = [...cut.filter(h => h.side === 'back'), ...(L.neckPlate ? [{ name: 'neck plate', o: rect(L.neckPlate) }] : []), ...(L.backPlate ? [{ name: 'tremolo', o: rect(L.backPlate) }] : []), ...L.strapButtons.filter(q => q.back).map(q => ({ name: 'strap button', o: disc(q.x, q.Y, 7.2) }))];
  for (const a of [...top, ...back]) a.b = box(a.o);      // margin: wood left between two holes. A ring only lies on the wood
  for (const [side, list, margin] of [['top', top, 1], ['back', back, 1.5]]) list.forEach((a, i) => {
    const e = a.open ? 9 : once(L.outlineKey + a.o.length + a.o[0] + a.o.at(-7), () => a.o.every(p => inside(body, p)) ? Math.min(...a.o.map(p => away(body, p))) : -1); if (e < (a.name === 'neck bolt' ? 1.5 : 1)) note(`${side}: ${a.name} at the edge of the body`, s, e);
    for (const b of list.slice(i + 1)) if (a.name !== b.name && !apart(a.b, b.b, margin)) { const v = gap(a.o, b.o); if (v < (/ring/.test(a.name + b.name) ? .4 : margin)) note(`${side}: ${a.name} and ${b.name}`, s, v); }
  });
}
overlaps(D.decode(''));
// tuners stand on the headstock, apart from each other
const headed = guitars.findLast(s => s.build === 'headed'), bass = basses.find(s => s.build === 'headed'), heads = [...can('head', headed).map(head => ({ ...headed, head })), bass];
for (const base of heads) for (const reverse of ids('reverse')) for (const strings of can('strings', base)) for (const scale of can('scale', base)) {
  const L = layout(D.normalise({ ...base, reverse, scale, strings })), H = L.head, { head } = base, [rim, space] = base === bass ? [11, 38] : [7, 21]; assert.equal(H.posts.length, +strings); assert.equal(L.s.head, head);
  H.posts.forEach((p, i) => { assert(inside(H.outline, [p.x, p.Y]) && away(H.outline, [p.x, p.Y]) > rim, `${head} ${reverse}: post ${i} at the edge`); if (i) assert(Math.hypot(p.x - H.posts[i - 1].x, p.Y - H.posts[i - 1].Y) > space, `${head}: posts ${i - 1} and ${i} too close`); });
  if (!H.tilt) for (const t of L.strings) assert(H.posts[t.i].Y > L.nut.Y + 15, 'post before the nut');
}
// the logo lies on the headstock, clear of its edge, the tuners and the truss rod cover
const strips = '5-piece-maple-ebony-rosewood-pinstriped';
for (const wood of ['maple', strips]) for (const base of heads) for (const reverse of ids('reverse')) for (const hand of ids('hand')) for (const strings of can('strings', base)) {
  const { head } = base; setMirrored(hand === 'left-handed'); const s = D.normalise({ ...base, overlay: 'neck', neck: wood, reverse, hand, strings, bridge: 'floyd-rose-original' }), L = layout(s), H = L.head, cover = neck.trussRoom(L), { name, w, x, y, turn: a } = neck.logoAt(s, L), p = logo(name, w).attributes.position;
  for (let i = 0; i < p.count; i++) { const q = [x + p.getX(i) * Math.cos(a) - p.getY(i) * Math.sin(a), L.nut.Y + y + p.getX(i) * Math.sin(a) + p.getY(i) * Math.cos(a)]; assert(inside(H.outline, q) && away(H.outline, q) > 2, `${head} ${reverse}: logo over the edge`); for (const t of H.posts) assert(Math.hypot(t.x - q[0], t.Y - q[1]) > (base === bass ? 12 : 7.5), `${head} ${reverse} ${strings}: logo under a tuner`); if (cover) assert(!inside(cover, q) && away(cover, q) > 2, `${head} ${reverse}: logo under the truss rod cover`); if (wood === strips) assert(Math.abs(q[0]) > 15.7, `${head} ${reverse}: logo on the dark strips`); }
}
const ends = bases.filter(s => s.build === 'headless');
for (const base of ends) for (const tip of can('tip', base)) for (const strings of can('strings', base)) for (const sc of scales) {      // and on the end of a headless neck, clear of the headpiece
  setMirrored(false); const s = D.normalise({ ...base, tip, strings, ...sc }), L = layout(s), H = L.head, { name, w, x, y, tall = 1 } = neck.logoAt(s, L) || {}; if (!name) continue; const p = logo(name, w).attributes.position;
  for (let i = 0; i < p.count; i++) { const X = x + p.getX(i), Y = L.nut.Y + y + p.getY(i) * tall; assert(inside(H.outline, [X, Y]) && away(H.outline, [X, Y]) > 1.8, `${tip}, ${strings} strings: logo over the edge`); if (H.style === 'kyber') assert(Y > H.base + H.lock + 1, `${tip}: logo under the headpiece`); }
}
// the headpiece stands on wood to its last corner
for (const base of ends) for (const tip of can('tip', base)) for (const strings of can('strings', base)) for (const hpiece of ids('hpiece')) for (const nut of ['bone', 'zero-fret']) for (const sc of scales) {
  const s = D.normalise({ ...base, tip, strings, hpiece, nut, ...sc }), { head: H, nut: n, strings: t } = layout(s), half = base.inst ? t.at(-1).nut[0] + 4.35 : n.half;
  for (const x of [.3 - half, 0, half - .3]) for (const y of [8, H.lock - .2]) assert(inside(H.slab || H.outline, [x, H.base + H.k * x + y]), 'headpiece over the edge: #' + D.encode(s));
}
// headless tuners hang free: behind the wood, or over the scoop in it
for (const base of less) for (const strings of ids('strings')) for (const sc of scales) for (const bridge of can('bridge', base)) job(() => {
  const s = D.normalise({ ...base, strings, ...sc, bridge }), L = layout(s), surf = bodySurface(s, L); if (L.bridge.arm) return;      // a tremolo has a recess of its own
  for (const t of L.strings) for (const [y, r] of [[.5, 3.9], [2, 4.3], [4, 4.95], [12, 4.95], [21, 4.95]]) for (const x of [-r, -r / 2, 0, r / 2, r]) { const p = [t.saddle[0] + x, t.saddle[1] - L.bridge.back - y]; assert(!inside(L.outline, p) || surf.top(...p) < 2.55 - Math.sqrt(r * r - x * x) + .1, 'a tuner touches the body: #' + D.encode(s)); }
});
// the body covers the end of the neck, whose back lies at z = -16 there
for (const base of bases.filter(s => /^(boden|salen|kyber)$/.test(s.shape))) for (const strings of can('strings', base)) for (const joint of can('joint', base)) if (joint !== 'neck-through') {
  const s = D.normalise({ ...base, strings, joint }), L = layout(s), { back } = bodySurface(s, L), half = L.halfAt(230) - 3;
  for (const [x, Y] of L.outline) if (Math.abs(x) < half && Y > L.end + 2) assert(back(x, Y) < -16, 'the neck pokes through the rim of the body: #' + D.encode(s));
}
// the deepest contours still leave wood between them
for (const base of bases) for (const edges of ids('edges')) job(() => {
  const shape = base.shape, s = D.normalise({ ...base, armCut: 20, bellyCut: 28, edges, edgeSize: 12 }), { frame: F, rails: R } = bodySurface(s, layout(s));
  for (let i = 0; i < F.m; i++) assert(R.top.base(F.x[i], F.y[i]) - R.back.base(F.x[i], F.y[i]) - R.top.a[i] - R.back.a[i] > 3, `${shape}, ${edges} edges: the contours meet`);
});
const bridgesOf = s => can('bridge', s).flatMap(bridge => bridge.startsWith('floyd') ? [[bridge, 'elevated'], [bridge, 'routed']] : [[bridge, 'elevated']]), bridges = bridgesOf(model('stratocaster'));
// the tuners of a headless bass stand over the ledge in its tail, clear of the strap button
for (const base of basses.filter(s => s.build === 'headless')) for (const strings of can('strings', base)) {
  const s = D.normalise({ ...base, strings }), L = layout(s), ledge = hardware.routes(s, L).find(h => h.name === 'tail').outline;
  for (const t of L.strings) for (const p of dense([[-6.8, 0], [6.8, 0], [6.8, -23], [-6.8, -23]])) { const q = [t.saddle[0] + p[0], t.saddle[1] - L.bridge.back + p[1]]; assert(!inside(L.outline, q) || inside(ledge, q), 'a bass tuner in the wood: ' + strings); for (const b of L.strapButtons) assert(Math.hypot(b.x - q[0], b.Y - q[1]) > 9, 'a bass tuner at the strap button: ' + strings); }
}
// the pickguard keeps clear of the bridge and lies on the body
for (const shape of ['stratocaster', 'telecaster']) for (const [bridge, floyd] of bridges) for (const puLay of ids('puLay')) for (const pu of ['single-coils', 'passive-humbuckers']) job(() => {
  const s = D.normalise({ ...model(shape), bridge, floyd, puLay, pu, guard: 'white-3-ply' }), L = layout(s), B = L.bridge, at = ': #' + D.encode(s); if (!L.guard) return;
  for (const p of dense(L.guard.outline)) { assert(inside(L.outline, p), 'pickguard over the edge' + at); assert(!(p[0] > -B.half[0] && p[0] < B.half[1] && p[1] < B.front && p[1] > -B.back), 'pickguard under the bridge' + at); }
});
let turn = 0; const next = id => { const o = ids(id); return o[(turn = turn * 5 + 7 & 4095) % o.length]; };
for (const base of guitars) for (const strings of can('strings', base)) for (const [bridge, floyd] of bridgesOf({ ...base, strings })) for (const puLay of strings > 6 ? [next('puLay'), 'hh'] : ids('puLay')) for (const pu of [puLay.match(/^s+$/) ? 'single-coils' : 'passive-humbuckers', 'fishman-style']) { const s = { ...base, strings, bridge, floyd, puLay, pu, cavity: next('cavity'), poles: next('poles'), fluence: next('fluence'), rods: next('rods'), mount: next('mount'), guard: next('guard'), controls: next('controls'), knob: next('knob'), switch: next('switch'), mini: next('mini'), jack: next('jack'), truss: next('truss'), frets: next('frets'), scale: next('scale'), joint: next('joint'), tremCover: next('tremCover'), neckSlant: next('neckSlant'), scaleType: next('scaleType'), multi: next('multi') }; job(() => overlaps(s)); }
for (const base of basses) for (const strings of can('strings', base)) for (const bridge of can('bridge', { ...base, strings })) for (const bpu of can('bpu', { ...base, strings })) for (const controls of ids('controls')) for (const truss of can('truss', base)) { const s = { ...base, strings, bridge, bpu, controls, truss, knob: next('knob'), mini: next('mini'), jack: next('jack'), frets: next('frets'), scale: next('scale'), joint: next('joint'), bpole: next('bpole') }; job(() => overlaps(s)); }
for (const [bridge, floyd] of bridges) for (const controls of ids('controls')) for (const guard of ['none', 'white-3-ply']) { const s = { ...model('telecaster'), cavity: 'back', bridge, floyd, controls, guard, puLay: next('puLay'), pu: 'passive-humbuckers', mount: 'metal-rings', knob: next('knob'), switch: next('switch'), mini: next('mini'), scale: next('scale'), tremCover: next('tremCover') }; job(() => overlaps(s)); }
if (problems.size) { for (const [k, { v, s }] of problems) console.log(v < 0 ? 'overlap' : v.toFixed(1) + ' mm', k, '#' + D.encode(s)); assert.fail(problems.size + ' overlaps'); }
if (isMainThread) console.log(`ok, ${(await Promise.all(others)).reduce((a, b) => a + b, builds)} builds checked for overlaps`); else parentPort.postMessage(builds);
