// Pictures of the guitar on one sheet: node .claude/skills/look/shot.mjs '[{"view":"head"},{"s":"+overlay=board","view":"head"}]'  -> out/sheet.jpg
import path from 'node:path'; import fs from 'node:fs'; import { harness, finish, OUT } from './lib.mjs';
const a = process.argv[2] || '[{"view":"front"},{"view":"back"}]', shots = JSON.parse(a.trim()[0] === '[' ? a : fs.readFileSync(a, 'utf8')), p = await harness(), out = path.join(OUT, (process.env.NAME || 'sheet') + '.jpg');
const r = await p.evaluate(async ([shots, cols]) => {
  const done = [], rows = []; for (const o of shots) { done.push({ ...window.shoot(o), o }); await new Promise(r => setTimeout(r)); }
  for (let i = 0; i < done.length; i += cols) { const q = done.slice(i, i + cols); rows.push({ q, w: q.reduce((t, { c }) => t + c.width + 6, -6), h: Math.max(...q.map(({ c }) => c.height)) + 22 }); }
  const sheet = Object.assign(document.createElement('canvas'), { width: Math.max(...rows.map(r => r.w)), height: rows.reduce((t, r) => t + r.h, 0) }), g = sheet.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, sheet.width, sheet.height); g.font = '14px system-ui'; let y = 0, n = 0;
  for (const { q, h } of rows) { let x = 0; for (const { c, o } of q) { g.fillStyle = '#b00'; g.fillText(`${n++}  ${o.s || 'starting build'}`, x + 4, y + 16, c.width - 8); g.drawImage(c, x, y + 22); x += c.width + 6; } y += h; }
  return { url: sheet.toDataURL('image/jpeg', .9), size: [sheet.width, sheet.height], list: done.map(({ ms, changed, o }) => ({ s: o.s || '', at: o.view || o.cam || 'front', ms, changed })) };
}, [shots, +process.env.COLS || Math.min(4, shots.length)]);
fs.writeFileSync(out, Buffer.from(r.url.split(',')[1], 'base64')); r.list.forEach((q, i) => console.log(i, JSON.stringify(q.at), q.s, `${q.ms} ms`, q.changed ? `differs from the one before in ${q.changed} of the picture` : '')); console.log(p.errors.length ? 'ERRORS ' + p.errors.join('\n') : 'no errors', '\n' + out, r.size.join('x')); await finish(); process.exitCode = +!!p.errors.length;
