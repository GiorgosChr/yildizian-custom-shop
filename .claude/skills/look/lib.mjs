// Serves the repo on a free port and drives the installed Chrome with the graphics card on. Both end with the script.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = await import('playwright-core').catch(() => { console.error('Run once: npm install --prefix .claude/skills/look --no-package-lock'); process.exit(1); });
export const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../..'), OUT = path.join(HERE, 'out'); fs.mkdirSync(OUT, { recursive: true });
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)), f = p.endsWith(path.sep) ? p + 'index.html' : p; fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(d); }); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
export const LOCAL = `http://127.0.0.1:${server.address().port}/`, SITE = process.env.LIVE ? 'https://giorgoschr.github.io/yildizian-custom-shop/' : LOCAL;
export const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [...process.platform === 'darwin' ? ['--use-angle=metal'] : [], '--enable-gpu', '--ignore-gpu-blocklist'] });
export const finish = async () => { await browser.close(); server.close(); };

// The bare model without the page: window.shoot, viewer, guitar and data (harness.html)
export async function harness(tag = '') {
  const p = await browser.newPage(); p.errors = [];
  p.on('pageerror', e => p.errors.push(tag + e.message)); p.on('console', m => { if (/error|warn/.test(m.type()) && !/favicon|404|GPU stall|GL Driver/.test(m.text())) p.errors.push(tag + m.text().slice(0, 1500)); });
  await p.goto(LOCAL + '.claude/skills/look/harness.html'); await p.waitForFunction(() => /ready|failed/.test(document.title), null, { timeout: 60000 }); if (await p.title() === 'failed') throw Error('the model did not start:\n' + p.errors.join('\n')); return p;
}

// The real page, with a window T into app.js: T.v viewer, T.g guitar, T.L layout, T.S state, T.set(change, id)
export async function open(o = {}, hash = '') {
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, ...o }), p = await c.newPage(); p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message)); p.on('console', m => { const at = m.location().url; if (at && !at.startsWith(new URL(SITE).origin)) return; /* from the frames of Instagram and Google */ if (/error|warn/.test(m.type()) && !/deprecated|GPU stall|GL Driver|Permissions-Policy header/.test(m.text())) p.errors.push(m.text().slice(0, 400)); });
  await p.route('**/js/app.js', async r => { const res = await r.fetch(); await r.fulfill({ response: res, body: await res.text() + '\nimport * as THREE_ from "three"; window.T = { THREE: THREE_, get v(){ return viewer; }, get L(){ return L; }, get g(){ return guitar; }, get S(){ return S; }, set };' }); });
  await p.goto(SITE + hash); await p.waitForFunction(() => window.T?.g && !document.querySelector('#loading'), null, { timeout: 60000 }); await still(p); return p;
}
// Waits until the camera has stopped
export const still = p => p.evaluate(async () => { const key = () => T.v.camera.matrixWorld.elements.map(v => v.toFixed(3)).join(); let last = '', same = 0; const t = performance.now(); while (same < 14 && performance.now() - t < 9000) { await new Promise(r => setTimeout(r, 25)); const k = key(); same = k === last ? same + 1 : 0; last = k; } });
