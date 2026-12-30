// Assembles the parts and rebuilds only the ones whose options changed.
import * as THREE from 'three';
import { layout } from './layout.js';
import { bodySurface } from './surface.js';
import * as body from './body.js';
import * as neck from './neck.js';
import * as hardware from './hardware.js';
import * as electronics from './electronics.js';
import { setAge } from './materials.js';
import { setMirrored } from './logos.js';
import { trim } from './bake.js';
import { mend } from './parts.js';
const PARTS = { body, neck, hardware, electronics };
export function createGuitar() {
  const root = new THREE.Group(), keys = {}, groups = {};
  return {
    root, groups,
    update(s) {
      const L = layout(s), surf = bodySurface(s, L); setMirrored(s.hand === 'left-handed');
      for (const [name, part] of Object.entries(PARTS)) {
        const key = [name !== 'body' && s.hand, name !== 'neck' && surf.key, ...part.deps.map(k => s[k])].join('|'); if (keys[name] === key) continue;
        setAge(/hardware|electronics/.test(name) ? s.relic : 'none'); const g = part.build(s, L, surf); g.traverse(o => o.isMesh && mend(o.geometry)); if (groups[name]) { root.remove(groups[name]); groups[name].traverse(o => o.geometry?.dispose()); }
        g.name = name; root.add(groups[name] = g); keys[name] = key;
      }
      trim(root); root.scale.x = s.hand === 'left-handed' ? -1 : 1; root.userData.L = L; return L;
    },
  };
}
