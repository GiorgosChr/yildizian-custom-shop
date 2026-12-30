// Uses the page like a visitor: node .claude/skills/look/page-test.mjs [start drag touch export]   no names: all. LIVE=1: the published site instead of these files
import fs from 'node:fs'; import path from 'node:path'; import { open, still, finish, SITE, OUT } from './lib.mjs';
const cam = p => p.evaluate(() => { const { v, THREE } = T, c = v.camera, d = new THREE.Vector3(); c.getWorldDirection(d); return { pos: c.position.toArray(), az: Math.atan2(-d.x, -d.z) * 180 / Math.PI, el: Math.asin(-d.y) * 180 / Math.PI, level: v.zoomLevel }; });
const middle = async p => { const r = await p.locator('#canvas').boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
// guitar point under a place on the page, and where a guitar point is now
const under = (p, x, y) => p.evaluate(([x, y]) => { const { THREE, v, g } = T, r = v.renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster(); v.camera.updateMatrixWorld(); g.root.updateMatrixWorld(true); ray.setFromCamera(new THREE.Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), v.camera); return ray.intersectObject(g.root, true).find(h => !h.object.userData.noAO)?.point.toArray(); }, [x, y]);
const where = (p, q) => p.evaluate(q => { const { THREE, v } = T, r = v.renderer.domElement.getBoundingClientRect(), a = new THREE.Vector3(...q).project(v.camera); return [r.left + (a.x + 1) / 2 * r.width, r.top + (1 - a.y) / 2 * r.height]; }, q);
const look = async (p, c) => { await p.evaluate(c => T.v.setCamera(c), c); await still(p); };
const drag = async (p, [x, y], [dx, dy], { button = 'left', key } = {}) => { const q = await under(p, x, y); await p.mouse.move(x, y); if (key) await p.keyboard.down(key); await p.mouse.down({ button }); await p.mouse.move(x + dx, y + dy, { steps: 16 }); await p.waitForTimeout(120); await p.mouse.up({ button }); if (key) await p.keyboard.up(key); await still(p); if (!q) return [NaN, NaN]; const w = await where(p, q); return [w[0] - x, w[1] - y]; };
const VIEWS = { front: { az: 0, el: 0 }, back: { az: 180, el: 0 }, angled: { az: 28, el: 6 }, tilted: { az: -30, el: 40 } };

const TESTS = {
  // the starting build, links, undo, reset and theme
  async start(check) {
    const p = await open({ colorScheme: 'light' }), hash = () => p.evaluate(() => location.hash), dark = () => p.evaluate(() => document.documentElement.dataset.theme), set = async (c, id) => { await p.evaluate(([c, id]) => T.set(c, id), [c, id]); await p.waitForTimeout(600); };
    check(await hash() === '' && await p.evaluate(async () => { const D = await import(new URL('js/data.js', document.baseURI)); return JSON.stringify(D.decode('')) === JSON.stringify(T.S); }), 'opens with the starting build and a clean address');
    check(await dark() === 'dark', 'dark on a computer in light mode'); await p.click('#theme'); check(await dark() === 'light', 'the button switches to light');
    await set({ frets: '24' }, 'frets'); const eight = await hash(); check(/frets=24/.test(eight), 'a change is in the address'); await p.click('#undo'); await p.waitForTimeout(600); check(await hash() === '', 'undo'); await p.click('#redo'); await p.waitForTimeout(600); check(await hash() === eight, 'redo'); await p.click('#reset'); await p.waitForTimeout(600); check(await hash() === '', 'reset');
    const q = await open({}, '#top=quilted-maple'); check(await q.evaluate(() => T.S.body === 'alder' && T.S.top === 'quilted-maple' && location.hash === '#top=quilted-maple'), 'a link saved before the starting build changed still shows the same guitar');
    const o = await open({}, '#jack=nope&zzz=1&top=koa&board=rosewood'); check(await o.evaluate(() => T.S.top === 'flamed-maple' && T.S.board === 'rosewood' && !!T.g), 'a link with unknown options opens'); return [p, q, o];
  },
  // turning, moving along the guitar when zoomed in, wheel zoom towards the pointer
  async drag(check) {
    const p = await open(), c = await middle(p), f = m => m.map(Math.round).join(', ');
    await look(p, { ...VIEWS.front, dist: 2500, target: [0, 280, 0] }); const a = await cam(p); await drag(p, c, [200, 0]); check(Math.abs((await cam(p)).az - a.az) > 20, 'dragging sideways turns the guitar');
    for (const [name, at] of Object.entries(VIEWS)) for (const dist of [1000, 330]) { await look(p, { ...at, dist, target: [0, 90, 0] }); const m = await drag(p, c, [0, 180]); check(Math.abs(m[1] - 180) < 15 && Math.abs(m[0]) < 12, `${name} from ${dist} mm: dragging down 180 px moved the guitar ${f(m)}`); }
    for (const [name, at] of Object.entries(VIEWS)) for (const o of [{ button: 'right' }, { key: 'Shift' }]) { await look(p, { ...at, dist: 500, target: [0, 90, 0] }); const m = await drag(p, c, [-160, 120], o); check(Math.hypot(m[0] + 160, m[1] - 120) < 16, `${name}: ${o.button || o.key}-drag -160, 120 moved it ${f(m)}`); }
    for (const [name, at] of Object.entries(VIEWS)) { await look(p, { ...at, dist: 2400, target: [0, 300, -14] }); let s; for (let i = 0; i < 80 && !s; i++) { const x = c[0] - 60 + i % 9 * 15, y = c[1] + 60 + 15 * (i / 9 | 0); if (await under(p, x, y)) s = [x, y]; } const q = await under(p, ...s); await p.mouse.move(...s); for (let i = 0; i < 9; i++) { await p.mouse.wheel(0, -120); await p.waitForTimeout(30); } await still(p); const w = await where(p, q); check(Math.hypot(w[0] - s[0], w[1] - s[1]) < 14, `${name}: the wheel zooms towards the pointer`); }
    const at = () => p.evaluate(() => { const { v, THREE, L } = T, d = new THREE.Vector3(); v.camera.getWorldDirection(d); return [v.camera.position.y - d.y * v.camera.position.z / d.z, L.top]; });
    await look(p, { ...VIEWS.front, dist: 450, target: [80, 60, 0] }); for (let i = 0; i < 9; i++) await drag(p, [c[0], c[1] - 250], [0, 500]); let y = await at(); check(y[0] > y[1] - 40, 'dragging down reaches the head'); for (let i = 0; i < 9; i++) await drag(p, [c[0], c[1] + 250], [0, -500]); y = await at(); check(y[0] < -25, 'dragging up reaches the tail'); return [p];
  },
  async touch(check) {
    const p = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), [x, y] = await middle(p), cdp = await p.context().newCDPSession(p);
    const touch = async (from, to) => { const at = t => from.map(([x, y], id) => ({ x: x + (to[id][0] - x) * t, y: y + (to[id][1] - y) * t, id })), send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints }); await send('touchStart', at(0)); for (let i = 1; i <= 14; i++) { await send('touchMove', at(i / 14)); await p.waitForTimeout(16); } await p.waitForTimeout(120); await send('touchEnd', []); await still(p); return cam(p); };
    const z = await touch([[x - 60, y], [x + 60, y]], [[x - 150, y], [x + 150, y]]); check(z.level > .1, 'pinching zooms in'); const d = await touch([[x, y - 60]], [[x, y + 90]]); check(d.pos[1] > z.pos[1] + 20 && Math.abs(d.el - z.el) < 6, 'one finger down moves along the guitar'); const u = await touch([[x, y + 90]], [[x, y - 90]]); check(u.pos[1] < d.pos[1] - 20, 'and up again');
    const m = await touch([[x - 40, y], [x + 40, y]], [[x + 20, y + 60], [x + 100, y + 60]]); check(Math.abs(m.pos[0] - u.pos[0]) > 5, 'two fingers move it sideways'); check(await p.evaluate(() => scrollY === 0 && document.documentElement.scrollWidth <= innerWidth), 'the page itself stays put and fits a phone'); return [p];
  },
  // every file that arrives is opened and measured
  async export(check) {
    const p = await open(), read = f => p.evaluate(async url => { const b = await createImageBitmap(await (await fetch(url)).blob()), c = new OffscreenCanvas(200, 200), g = c.getContext('2d'); g.drawImage(b, 0, 0, 200, 200); const d = g.getImageData(0, 0, 200, 200).data; let lo = 255, hi = 0, a = 255; for (let i = 0; i < d.length; i += 4) { lo = Math.min(lo, d[i + 1]); hi = Math.max(hi, d[i + 1]); a = Math.min(a, d[i + 3]); } return { side: Math.max(b.width, b.height), spread: hi - lo, clear: a < 128 }; }, 'data:image/png;base64,' + fs.readFileSync(f).toString('base64'));
    const run = async (name, { views, as = 'one', back = '#e3e3e1', size = '2048', list = false }) => {
      await p.click('#png'); for (const i of await p.locator('#shots input').all()) await i.setChecked(views.includes(await i.getAttribute('value'))); for (const [n, v] of Object.entries({ as, back, size })) await p.locator(`#export input[name=${n}][value="${v}"]`).check({ force: true }); await p.locator('#export input[name=list]').setChecked(list);
      const got = [], on = d => got.push(d); p.on('download', on); await p.click('#make'); await p.waitForFunction(() => !document.querySelector('#export').open, null, { timeout: 60000 }); await p.waitForTimeout(500); p.off('download', on); const want = as === 'one' ? 1 : views.length + +list; let ok = got.length === want;
      for (const d of got) { const f = path.join(OUT, 'export-' + d.suggestedFilename()); await d.saveAs(f); const q = await read(f); ok &&= q.side === +size && q.spread > 40 && q.clear === (back === ''); fs.unlinkSync(f); } check(ok, `${name}: ${got.length} of ${want} files, right size and background`);
    };
    const every = await p.locator('#shots input').evaluateAll(a => a.map(i => i.value));
    await run('front and back in 4K', { views: ['front', 'back'], size: '4096' }); await run('all views on one picture', { views: every }); await run('all views and the sheet as files', { views: every, as: 'each', list: true, back: '#ffffff' }); await run('transparent', { views: ['front', 'body'], back: '' }); await run('build sheet only, black', { views: [], list: true, back: '#000000' }); return [p];
  },
};
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(TESTS), lines = {}; let bad = 0; console.log(SITE);
await Promise.all(names.map(async n => { const out = lines[n] = [], check = (ok, text) => { if (!ok) bad++; out.push(`  ${ok ? 'ok  ' : 'FAIL'} ${text}`); }; try { for (const p of await TESTS[n](check)) check(!p.errors.length, 'no page errors' + (p.errors.length ? ': ' + p.errors.join(' | ') : '')); } catch (e) { check(false, e.message); } }));
for (const n of names) console.log(n + '\n' + lines[n].join('\n')); console.log(bad ? bad + ' FAILED' : 'all ok'); await finish(); process.exitCode = +!!bad;
