// Retakes preview.jpg, the picture in the README: the page as it opens. With a link ('#shape=...', or '#'): a sharp picture of the page with that build in out/page.png
import path from 'node:path'; import { open, finish, ROOT, OUT } from './lib.mjs';
const link = process.argv[2], file = link ? path.join(OUT, 'page.png') : path.join(ROOT, 'preview.jpg'), p = await open(link ? { deviceScaleFactor: 2 } : {}, link); await p.waitForTimeout(2500);
await p.screenshot({ path: file, ...(link ? {} : { type: 'jpeg', quality: 88 }) }); console.log(p.errors.length ? p.errors.join('\n') : file + ' saved'); await finish();
