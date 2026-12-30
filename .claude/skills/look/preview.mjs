// Retakes preview.jpg, the picture in the README: the page as it opens
import path from 'node:path'; import { open, finish, ROOT } from './lib.mjs';
const p = await open(); await p.waitForTimeout(2500); await p.screenshot({ path: path.join(ROOT, 'preview.jpg'), type: 'jpeg', quality: 88 }); console.log(p.errors.length ? p.errors.join('\n') : 'preview.jpg saved'); await finish();
