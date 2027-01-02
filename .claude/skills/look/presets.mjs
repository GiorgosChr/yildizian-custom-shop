// Takes the pictures of the presets, presets/<id>.jpg, for the page and the README: node .claude/skills/look/presets.mjs [ids]   no ids: all
import fs from 'node:fs'; import path from 'node:path'; import { harness, finish, ROOT } from './lib.mjs';
const ids = process.argv.slice(2), p = await harness(), dir = path.join(ROOT, 'presets'); fs.mkdirSync(dir, { recursive: true });
for (const id of await p.evaluate(() => data.PRESETS.map(p => p.id))) if (!ids.length || ids.includes(id)) fs.writeFileSync(path.join(dir, id + '.jpg'), Buffer.from((await p.evaluate(id => window.shoot({ s: data.encode(data.PRESETS.find(p => p.id === id).build), view: 'front', w: 480, h: 1080, back: '#808288' }).c.toDataURL('image/jpeg', .86), id)).split(',')[1], 'base64'));
console.log(p.errors.length ? 'ERRORS ' + p.errors.join('\n') : 'saved in ' + dir); await finish(); process.exitCode = +!!p.errors.length;
