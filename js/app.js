// Page: option panel, camera buttons, history, front/back stills, picture export and the build sheet.
import { LOGOS } from './logos.js';
import { SECTIONS, GROUPS, PRESETS, WOODS, visible, normalise, after, wayTo, encode, decode, specs, inMm, opt, slug } from './data.js';
import { createViewer } from './scene.js';
import { createGuitar } from './guitar.js';
import { loadWoods, woodSwatch } from './woods.js';
import { filmSwatch } from './electronics.js';
import { sectionSwatch } from './neck.js';
import { outlineSwatch } from './layout.js';

const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
GROUPS.find(g => g.id === 'hw').hint ||= 'Applies to the bridge, tuners, knobs, jack, screws and strap buttons.';
$('#logo path').setAttribute('d', LOGOS.yildizian[2]);
let S = decode(location.hash), viewer, guitar, L;

// ---- messages ----
let gone;
function say(text, action) { clearTimeout(gone); $('#status').replaceChildren(el('span', { textContent: text }), ...(action ? [el('button', { type: 'button', textContent: action[0], onclick: () => { action[1](); $('#status').replaceChildren(); } })] : [])); gone = setTimeout(() => $('#status').replaceChildren(), action ? 9000 : 4000); }

// ---- history: every change is one browser history entry, so undo is simply "back" ----
let index = history.state?.i ?? 0, last = index, saved = encode(S), timer;
const url = () => location.pathname + location.search + (encode(S) && '#' + encode(S));
function commit() { clearTimeout(timer); if (encode(S) === saved) return; saved = encode(S); history.pushState({ i: last = ++index }, '', url()); arrows(); }
function arrows() { $('#undo').disabled = !index; $('#redo').disabled = index >= last; }
history.replaceState({ i: index }, '', url());
addEventListener('popstate', e => { if (e.state) index = e.state.i; else history.replaceState({ i: last = ++index }, ''); S = decode(location.hash); saved = encode(S); arrows(); sync(); draw(); });
$('#undo').onclick = () => { commit(); history.back(); };
$('#redo').onclick = () => history.forward();
$('#reset').onclick = () => { commit(); S = decode(''); sync(); draw(); if (encode(S) !== saved) { commit(); say('Build reset', ['Undo', () => history.back()]); } };

function set(change, id) { S = normalise({ ...S, ...change }); sync(); draw(id); clearTimeout(timer); timer = setTimeout(commit, 350); }

// ---- option panel: built once, then only updated ----
// options named in each section header; of alternatives (a|b) the first that applies
const HEADS = { Model: ['shape', 'scale|multi'], Body: ['body', 'top'], Finish: ['trans|burst|solid|metal|sparkle|special|customColor|finish', 'edge'], Neck: ['neck'], Fretboard: ['board'], 'Pickups & electronics': ['pu|bpu', 'puLay'], Hardware: ['hw', 'bridge'] };
const TYPE = { trans: 'trans', burst: 'burst', metal: 'metal', hw: 'metal', puMetal: 'metal', puSolid: 'metal', sparkle: 'sparkle', flake: 'sparkle' };
const swatchType = (g, o) => o.id === 'none' ? 'no' : o.rainbow ? 'rainbow' : o.type ? o.type : /fade|shift|denim|onyx|acrylic/.test(o.mode) ? o.mode : o.mode ? 'multi' : TYPE[g.id] || 'plain';
const swatch = o => { const i = el('i'); o.c.forEach((c, k) => i.style.setProperty('--c' + (k || ''), c)); return i; };
const nameOf = g => g.ui === 'range' ? inMm(S[g.id]) : g.ui === 'color' ? S[g.id] : opt(S, g.id).name;

let words = [];
const hit = text => words.every(w => text.toLowerCase().includes(w));
const says = way => `Also sets ${way.map(([g, o]) => `${g.label.toLowerCase()} to ${o.label || o.name}`).join(', ')}.`;

const flat = o => { const c = el('canvas', { width: 3, height: 2 }), g = c.getContext('2d'); g.fillStyle = o.tex ? o.c[0] : WOODS[o.wood || o.id].a; g.fillRect(0, 0, 3, 2); return c; };   // without WebGL
const thumbs = new Map(), lazy = new IntersectionObserver(es => es.forEach(async ({ isIntersecting, target: c }) => {
  if (!isIntersecting) return; lazy.unobserve(c);
  const o = c.option, k = JSON.stringify([o.wood || o.id, o.stripes]); if (!thumbs.has(k)) thumbs.set(k, (async () => (o.tex ? filmSwatch : o.section ? sectionSwatch : o.outline ? outlineSwatch : woodSwatch)(o))().catch(() => flat(o)));
  const src = await thumbs.get(k); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0);
}), { rootMargin: '300px' });
let thumbsReady; const woodsLoaded = new Promise(r => { thumbsReady = r; });

const like = [], likeWoods = () => { for (const [c, id] of like) { const o = opt(S, id === 'top' && S.topType === 'none' ? 'body' : id); if (c.option !== o) { c.option = o; woodsLoaded.then(() => { lazy.unobserve(c); lazy.observe(c); }); } } };      // swatches that show the wood chosen in another group
const groups = SECTIONS.flatMap(([title, gs]) => gs.map(g => {
  const id = 'o-' + g.id, now = el('b'), peek = el('em'), note = el('small', { hidden: true }), rows = [];
  let input, body;
  if (g.opts && g.ui !== 'select') {
    const named = g.ui === 'swatch' && g.opts.length < 8;
    body = el('div', { className: `opts ${g.ui} ${named ? 'named' : ''}` }, ...g.opts.map(o => {
      const i = el('input', { type: 'radio', name: g.id, value: o.id, onchange: () => pick(g, o) }), l = el('label', {}, i);
      if (g.ui === 'swatch' && !o.wood && !o.tex) { l.className = swatchType(g, o); l.append(swatch(o)); if (named) l.append(el('span', { textContent: o.name })); else i.ariaLabel = o.name; }
      else if (g.ui === 'chips') { if (o.c?.length) l.append(swatch(o)); l.append(o.name); }
      else {
        const c = el('canvas', { width: 3, height: 2, option: o }); if (o.id === 'none') c.className = 'none'; else if (o.from) like.push([c, o.from]); else woodsLoaded.then(() => lazy.observe(c)); l.append(c);
        if (g.ui === 'swatch') { l.className = 'veneer'; i.ariaLabel = o.name; } else if (o.label) i.ariaLabel = o.label; else l.append(el('span', { textContent: o.name }));
      }
      rows.push({ o, i, l }); return l;
    }));
    if (g.ui === 'swatch') {
      const show = e => { const r = rows.find(r => r.l.contains(e.target)); peek.textContent = r && !r.i.checked ? r.o.name : ''; };
      body.onpointerover = body.onfocusin = show; body.onpointerleave = () => { peek.textContent = ''; };
    }
  } else {
    if (g.ui === 'select') input = el('select', { onchange: () => pick(g, { id: input.value }) }, ...g.opts.map(o => el('option', { value: o.id, textContent: o.name })));
    else input = el('input', { type: g.ui, ...(g.ui === 'range' ? { min: g.min, max: g.max } : {}), oninput: () => pick(g, { id: g.ui === 'range' ? +input.value : input.value }) });
    input.id = id; body = input;
  }
  const label = input ? el('label', { htmlFor: id, textContent: g.label }) : el('span', { textContent: g.label });
  const head = el(input ? 'div' : 'legend', { className: 'name' }, label, ...(g.ui === 'chips' || g.ui === 'select' ? [] : [now, peek]));
  const box = el(input ? 'div' : 'fieldset', { className: 'group' }, head, body, note);
  return { g, title, box, sync() {
    const shown = visible(g, S), whole = hit(`${title} ${g.label}`); let any = whole && shown, need;      // need: what all the options found have to change
    for (const { o, i, l } of rows) { const way = !(whole || hit(`${g.label} ${o.name}`)) ? null : words.length ? wayTo(g, o, S) : shown && (!o.when || o.when(S)) ? [] : null; i.checked = shown && S[g.id] === o.id; l.hidden = !way; any ||= !!way; if (way) need = need ? need.filter(([x, y]) => way.some(([u, v]) => u === x && v === y)) : way; }
    if (g.ui === 'select') any ||= g.opts.some(o => hit(`${g.label} ${o.name}`));
    if (input) input.value = S[g.id];
    now.textContent = nameOf(g); if (peek.textContent === now.textContent) peek.textContent = ''; note.textContent = need?.length ? says(need) : (g.hint?.call ? g.hint(S) : g.hint) || ''; note.hidden = !note.textContent; box.hidden = !any;
  } };
}));
const pick = (g, o) => set(after(S, [...wayTo(g, o, S) || [], [g, o]]), g.id);

// whole guitars to start from; they keep the choice of left or right-handed
const presets = PRESETS.map(p => ({ p, b: el('button', { type: 'button', ariaLabel: p.name, onclick: () => { commit(); S = normalise({ ...p.build, hand: S.hand }); sync(); draw(); commit(); } }, el('img', { src: `presets/${p.id}.jpg`, alt: '', width: 480, height: 1080 })) }));
const shelf = el('div', { className: 'group' }, el('div', { className: 'name' }, el('span', { textContent: 'Presets' })), el('div', { id: 'presets', role: 'group', ariaLabel: 'Presets' }, ...presets.map(({ b }) => b)));
function syncPresets() { for (const { p, b } of presets) { b.hidden = !hit('Model Presets ' + p.name); b.ariaPressed = encode({ ...p.build, hand: S.hand }) === encode(S); } shelf.hidden = presets.every(({ b }) => b.hidden); }

const panes = SECTIONS.map(([title]) => {
  const sum = el('span'), d = el('details', { id: 's-' + slug(title), open: title === 'Model' }, el('summary', {}, el('h2', { textContent: title }), sum), ...title === 'Model' ? [shelf] : [], ...groups.filter(p => p.title === title).map(p => p.box));
  const tab = el('button', { type: 'button', textContent: title.split(' & ')[0], onclick: () => { d.open = true; d.scrollIntoView(); d.firstChild.focus({ preventScroll: true }); } });
  $('#sections').append(d); $('#nav div').append(tab);
  return { d, tab, sync() { d.hidden = !groups.some(p => p.title === title && !p.box.hidden) && (title !== 'Model' || shelf.hidden); tab.disabled = d.hidden; sum.textContent = HEADS[title].map(ids => ids.split('|').map(id => GROUPS.find(g => g.id === id)).find(g => visible(g, S))).filter(g => g && S[g.id] !== 'none').map(g => nameOf(g).replace(/ \(.*/, '')).join(', '); } };
});
function spy() {
  const y = $('#nav').getBoundingClientRect().bottom + 16, on = panes.findLast(p => !p.d.hidden && p.d.getBoundingClientRect().top <= y) || panes[0];
  for (const p of panes) if ((p === on) !== p.tab.hasAttribute('aria-current')) if (p === on) { p.tab.setAttribute('aria-current', 'true'); $('#nav div').scrollLeft = p.tab.offsetLeft - 60; } else p.tab.removeAttribute('aria-current');
}
addEventListener('scroll', spy, { passive: true });

let opened;                                                         // sections open before a search
$('#find').oninput = e => {
  words = e.target.value.toLowerCase().split(/\s+/).filter(Boolean); opened ||= panes.filter(p => p.d.open); sync();
  for (const p of panes) p.d.open = words.length ? !p.d.hidden : opened.includes(p);
  if (words.length) $('#panel').scrollIntoView({ behavior: 'instant' }); else opened = null;
  $('#none').hidden = panes.some(p => !p.d.hidden);
};
$('#panel').onsubmit = e => e.preventDefault();

function sync() {
  syncPresets();
  likeWoods(); groups.forEach(p => p.sync()); panes.forEach(p => p.sync()); spy();
  $('#specs').replaceChildren(...specs(S).map(([t, rows]) => el('section', {}, el('h3', { textContent: t }), el('dl', {}, ...rows.map(([a, b]) => el('div', {}, el('dt', { textContent: a }), el('dd', { textContent: b })))))));
}

// ---- 3D view ----
const VIEWS = [['front', 'Front'], ['back', 'Back'], ['hero', 'Angled'], ['bass', 'Bass side'], ['treble', 'Treble side'], ['body', 'Body'], ['bridge', 'Bridge'], ['head', 'Head'], ['heel', 'Neck joint'], ['jack', 'Jack']];
const go = id => viewer?.view(id);
$('#views').append(...VIEWS.map(([id, name]) => el('button', { type: 'button', textContent: name, onclick: () => go(id) })));
for (const b of $$('#stills button')) b.onclick = () => go(b.dataset.view);

const press = key => $('#canvas').dispatchEvent(new KeyboardEvent('keydown', { key })), level = $('#level');
$('#closer').onclick = () => press('+'); $('#further').onclick = () => press('-'); $('#fit').onclick = () => viewer?.view('hero', { keep: true });
level.oninput = () => viewer.setZoom(level.value / 100);

let queued = 0;
function draw(id) {
  if (!guitar) return; cancelAnimationFrame(queued);
  queued = requestAnimationFrame(() => { try { L = guitar.update(S); viewer.setGuitar(guitar.root, L); look(id); stills(); } catch (e) { console.error(e); say("Couldn't draw that combination. Undo it or pick another option."); } });
}

// Moves the camera only when the changed part is out of frame, faces away or is too small to judge, and never while the user is steering.
// Option groups, the view that shows them, points that must be in view: x, y, z and the way they face (nz 1 front, -1 back, 0 either; nx -1 bass side), and how near the camera must be (mm)
const on = (nz, x = 90, y = 60) => [[-x, y, nz < 0 ? -44 : 0, nz], [x, y, nz < 0 ? -44 : 0, nz]], onBack = test => test.test(S.rear) ? 0 : 1, ends = nz => [[0, L.top, 0, nz], [0, L.bottom, 0, nz]], fret = (f, nz = 1, nx = 0) => [[nx * L.nut.half, L.fretAt(f, 0), 8, nz, nx]];
const LOOK = [
  ['inst shape build hand', 'hero', () => ends(0)], ['strings scaleType scale multi frets', 'front', () => ends(1)],
  ['joint', 'heel', () => [[0, L.end + 40, -30, -1]], 1300], ['body pieces mid treble ash', 'back', () => on(S.topType === 'none' ? 0 : -1)], ['relic', 'front', () => on(0)],
  ['topType top grade match splat splatStyle flake flakeStyle guard', 'front', () => on(1)], ['edges edgeSize binding fhole', 'body', () => on(1), 1500], ['armCut', 'arm', () => [[-125, -60, -6, 1, -1]], 1500], ['bellyCut', 'belly', () => [[-112, 100, -40, -1, -1]], 1500],
  ['finish trans burst solid metal sparkle special customColor customKind', 'front', () => on(onBack(/^match-top/))], ['crack under', () => S.crack === 'back' ? 'back' : 'front', () => on(S.crack === 'back' ? -1 : 1)], ['coat', () => /body/.test(S.coat) ? 'back' : 'front', () => on(/body/.test(S.coat) ? -1 : onBack(/^match-top/))], ['cali caliW edge edgeW', 'front', () => on(onBack(/with-bursts/))],
  ['rear cover', 'back', () => on(-1)], ['tremCover', 'back', () => [[0, 36, -44, -1]]],
  ['profile', 'neck', () => [[0, L.fretAt(6, 0), -20, -1]], 1100], ['neck neckFin', 'back', () => [[0, L.end + 200, -20, -1]]], ['head reverse tip overlay headFin nut tuners hpiece', 'head', () => [[0, L.nut.Y + 12, 2, 1], [0, L.top - Math.min(30, L.head.length / 3), -4, 1]], 900],
  ['radius', 'radius', () => [[0, L.end, 9, 1]], 320], ['board treat', 'front', () => fret(12)], ['inlay inlayMat boardBind scallop fretless', 'board', () => fret(12), 1300], ['side', 'dots', () => fret(12, 0, -1), 800],
  ['pu puLay neckSlant puCover mount', 'body', () => on(1, 40, 70), 1500], ['bpu bpole fluence puMetal bobOut bobIn puCore poles poleCol puSolid puSingle rods aged', 'pickups', () => L.pickups.map(p => [0, p.Y, 0, 1]), 700], ['cavity', () => S.cavity === 'back' ? 'back' : 'controls', () => on(S.cavity === 'back' ? -1 : 1, 95, 0)], ['controls knob switch tipCol mini', 'controls', () => [...L.knobs, L.switch].map(({ x, Y }) => [x, Y, 5, 1]), 900],
  ['jack', 'jack', () => [L.jack.type === 'top' ? [L.jack.x, L.jack.Y, 5, 1] : L.jack.type === 'back' ? [L.jack.x, L.jack.Y, -44, -1] : [L.jack.x - 12, L.jack.Y, -21, 0, 1]], 900], ['truss', 'truss', () => L.slotY ? [[0, L.slotY, 8, 1]] : S.truss === 'wheel' ? [[0, L.end - 6, 5, 1]] : L.less ? [[0, L.top, -1, 0]] : [[0, L.nut.Y + 16, 4, 1]], 260],
  ['hw', 'bridge', () => [[0, -30, 8, 0]]], ['bridge floyd', 'bridge', () => [[0, -30, 8, 1]], 900],
];
let steering = false;
function look(id) {
  const rule = LOOK.find(([ids]) => ids.split(' ').includes(id)); if (!rule || steering) return;
  const [, view, at, near = 1e9] = rule, { camera } = viewer, m = guitar.root.matrixWorld, p = camera.position.clone(), c = camera.position;
  const lost = ([x, y, z, nz, nx = 0]) => { p.set(x, y, z).applyMatrix4(m); const away = (c.z - p.z) * nz + (c.x - p.x) * nx * m.elements[0] < 0, far = p.distanceTo(c) > near; p.project(camera); return away || far || Math.max(Math.abs(p.x), Math.abs(p.y)) > 1; };
  if (at().some(lost)) go(view.call ? view() : view);
}

// Front and back stills: refreshed once changes settle
let settle; const shots = {};
function stills() {
  clearTimeout(settle); settle = setTimeout(async () => {
    if (steering) return stills();
    for (const side of ['front', 'back']) {
      await new Promise(r => setTimeout(r, 40));
      const c = viewer.capture({ view: side }), blob = await new Promise(r => c.toBlob(r)), old = shots[side]; shots[side] = URL.createObjectURL(blob);
      for (const i of $$(`img[data-side=${side}]`)) { i.src = shots[side]; } if (old) setTimeout(() => URL.revokeObjectURL(old), 1000);
    }
  }, 400);
}

async function boot() {
  const off = text => { $('#loading').className = 'off'; $('#loading').textContent = text; $('#hint').hidden = true; thumbsReady(); for (const b of $$('#views button, #stills button, #zoom button, #png')) b.disabled = true; };
  if (!document.createElement('canvas').getContext('webgl2')) return off("The 3D view needs WebGL 2, which this browser doesn't offer. You can still choose options and save the build sheet.");
  const canvas = $('#canvas'), step = () => { $('#progress').value++; };
  try {
    viewer = await createViewer(canvas); step(); theme(); await loadWoods(); step(); thumbsReady();
    guitar = createGuitar(); L = guitar.update(S); viewer.setGuitar(guitar.root, L); step(); stills();
  } catch (e) { console.error(e); return off("The 3D view couldn't start. Reload to try again. You can still choose options and save the build sheet."); }
  $('#loading').remove();
  for (const [on, off_] of [['pointerdown', 'pointerup'], ['pointerdown', 'pointercancel']]) { canvas.addEventListener(on, () => { steering = true; }); addEventListener(off_, () => { steering = false; }); }
  let near; level.hidden = false; level.value = viewer.zoomLevel * 100; viewer.onzoom = z => { if (!level.matches(':active')) level.value = z * 100; if (z > .15 && !near) { near = true; setTimeout(hint, 900, 1); } };
  viewer.onError = () => say('The 3D view stopped.', ['Reload', () => location.reload()]);
}

// ---- buttons ----
// kept for the About page and the way back from it; a browser that blocks storage opens with the defaults
const visit = (key, value) => { try { return value === undefined ? sessionStorage[key] : sessionStorage[key] = value; } catch { } };
addEventListener('pagehide', () => visit('build', encode(S)));
// the logo: back to the opening guitar, seen as at the start, without loading the page again
$('#home').onclick = e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); $('#find').value = ''; $('#find').dispatchEvent(new Event('input')); $('#reset').click(); viewer?.view('hero'); scrollTo(0, 0); };
let dark = visit('theme') !== 'light';
function theme() { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; $('#theme').textContent = dark ? 'Light' : 'Dark'; viewer?.setBackground(dark ? 'dark' : 'light'); }
$('#theme').onclick = () => { dark = !dark; visit('theme', dark ? 'dark' : 'light'); theme(); };
$('#link').onclick = () => { commit(); navigator.clipboard.writeText(location.href).then(() => say('Link copied'), () => say('Copy the address from the address bar to share this build')); };
$('#toSheet').onclick = () => $('#sheet').scrollIntoView();
$('#print').onclick = () => print();
const save = (blob, name) => { const a = el('a', { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
const file = what => `yildizian-${S.shape}-${what}`;
$('#txt').onclick = () => { commit(); save(new Blob([specs(S).map(([t, r]) => `${t}\n${r.map(([a, b]) => `  ${a}: ${b}`).join('\n')}`).join('\n\n') + `\n\n${location.href}\n`], { type: 'text/plain' }), file('build-sheet.txt')); };

// ---- export: any views, on one picture or as separate files ----
const dialog = $('#export'), form = $('#export form'), SHOTS = Object.fromEntries([...VIEWS, ['now', 'View on screen now'], ['list', 'Build sheet']]), GAP = .03;
$('#shots').append(...Object.entries(SHOTS).slice(0, -1).map(([id, name]) => el('label', {}, el('input', { type: 'checkbox', name: 'view', value: id, checked: id === 'front' || id === 'back' }), name)));
if (matchMedia('(pointer: coarse)').matches) form.elements.size.value = 2048;
$('#png').onclick = () => dialog.showModal();
$('#cancel').onclick = () => dialog.close();
form.oninput = () => { const d = new FormData(form); $('#make').disabled = !d.has('view') && !d.has('list'); };

// Boxes on one picture, in units of its height: whole guitars side by side at one scale, close-ups in rows next to them, the build sheet last
function arrange(ids, sheet) {
  const a = id => viewer.aspect(id), sum = q => q.reduce((t, id) => t + a(id), 0), whole = ids.filter(id => a(id) < .6), close = ids.filter(id => a(id) >= .6), n = close.length, boxes = []; let x = GAP;
  for (const id of whole) { boxes.push({ id, x, y: GAP, w: a(id), h: 1 }); x += a(id); }
  if (n) {
    const rows = whole.length || sheet ? [1, 2, 3, 2, 3, 3][n - 1] : Math.ceil(n / 3), h = (1 + GAP) / rows - GAP, W = sum(close) / rows * h + (n / rows - 1) * GAP; if (whole.length) x += GAP;
    for (let r = 0, i = 0; r < rows; r++) { const row = close.slice(i, i += Math.floor((n + r) / rows)), k = (W - (row.length - 1) * GAP) / sum(row); let left = x; for (const id of row) { boxes.push({ id, x: left, y: GAP + r * (h + GAP), w: a(id) * k, h }); left += a(id) * k + GAP; } }
    x += W;
  }
  if (sheet) { if (ids.length) x += GAP * 1.5; boxes.push({ id: 'list', x, y: GAP, w: .95, h: 1 }); x += .95; }
  return { name: ids.length > 3 ? 'views' : boxes.map(b => slug(SHOTS[b.id])).join('-'), w: x + GAP, h: 1 + 2 * GAP, boxes };
}
// The build sheet in two columns, as large as the box allows
function list(g, x, y, w, h, ink) {
  const rows = specs(S), size = ([, r]) => r.length + 2.4, tall = q => q.reduce((t, s) => t + size(s), 0), cols = [[], []], gap = w * .07, col = (w - gap) / 2; for (const s of rows) cols[+(tall(cols.flat()) + size(s) / 2 > tall(rows) / 2)].push(s);
  const line = h / (Math.max(...cols.map(tall)) + 1.4), write = (text, x, y, max, k = .52, weight = 400, alpha = 1) => { g.font = `${weight} ${line * k}px "Avenir Next", "Segoe UI", system-ui, sans-serif`; g.globalAlpha = alpha; g.fillText(text, x, y, max); g.globalAlpha = 1; };
  g.fillStyle = ink; write('Build sheet', x, y + line * .9, w, 1.05, 600);
  cols.forEach((q, i) => { const X = x + i * (col + gap); let Y = y + line * 3; for (const [t, r] of q) { write(t, X, Y, col, .66, 600); g.fillRect(X, Y + line * .3, col, Math.max(1, line * .035)); Y += line * 1.2; for (const [a, b] of r) { write(a, X, Y, col * .42, .52, 400, .68); write(b, X + col * .45, Y, col * .55); Y += line; } Y += line * 1.2; } });
}
let job = 0; dialog.onclose = () => { job++; };                                   // closing the dialog cancels what it was making
form.onsubmit = async e => {
  e.preventDefault(); const d = new FormData(form), ids = d.getAll('view'), sheet = d.has('list'), back = d.get('back'), me = ++job;
  const pages = d.get('as') === 'one' ? [arrange(ids, sheet)] : [...ids.map(id => ({ name: slug(SHOTS[id]), w: viewer.aspect(id), h: 1, boxes: [{ id, x: 0, y: 0, w: viewer.aspect(id), h: 1 }] })), ...(sheet ? [arrange([], true)] : [])], total = pages.flatMap(p => p.boxes).length;
  let done = 0; const tell = id => { $('#made').value = done / total; $('#making').textContent = SHOTS[id] + (total > 1 ? `, ${done + 1} of ${total}` : ''); };
  $('#choices').disabled = $('#make').disabled = true; $('#making').hidden = $('#made').hidden = false; $('#cancel').focus();
  try {
    for (const page of pages) {
      const k = d.get('size') / Math.max(page.w, page.h), c = el('canvas', { width: Math.round(page.w * k), height: Math.round(page.h * k) }), g = c.getContext('2d'); if (back) { g.fillStyle = back; g.fillRect(0, 0, c.width, c.height); }
      for (const b of page.boxes) {
        const [x, y, width, height] = [b.x, b.y, b.w, b.h].map(v => Math.round(v * k)); tell(b.id); await new Promise(r => setTimeout(r, 40)); if (back && page.boxes.length > 1 && b.id !== 'list' && b.w > b.h * .6) { g.fillStyle = back === '#000000' ? '#1b1c1e' : '#f1f1ef'; g.fillRect(x, y, width, height); }   // close-ups are cut by their frame, so they get a tile
        if (b.id === 'list') list(g, x, y, width, height, back === '#000000' ? '#ececea' : '#1a1b1d'); else g.drawImage(viewer.capture({ view: b.id, width, height }), x, y);
        if (me !== job) return; done++;
      }
      const blob = await new Promise(r => c.toBlob(r)); if (me !== job) return; save(blob, file(page.name + '.png'));
    }
    dialog.close(); say(pages.length > 1 ? `${pages.length} pictures saved` : 'Picture saved');
  } catch (e) { console.error(e); dialog.close(); say("Couldn't save the pictures. A smaller size may work."); } finally { $('#choices').disabled = $('#make').disabled = false; $('#making').hidden = $('#made').hidden = true; }
};

// Hint over the 3D view: 0 at the start, 1 the first time it is zoomed in
const HINTS = matchMedia('(pointer: coarse)').matches ? ['Drag to turn, pinch to zoom', 'Drag up or down to move along the guitar, or use two fingers to move it anywhere'] : ['Drag to turn, scroll to zoom', 'Drag up or down to move along the guitar, right-drag to move it anywhere, Alt-drag to tilt it'];
function hint(i) { const h = $('#hint'), off = () => { if (h.className === 'h' + i) h.className += ' done'; }; h.textContent = HINTS[i]; h.className = 'h' + i; if (i) setTimeout(off, 9000); for (const e of i ? ['pointerdown'] : ['pointerdown', 'wheel', 'keydown']) $('#canvas').addEventListener(e, off, { once: true, passive: true }); }

theme(); arrows(); sync();
hint(0); boot();
