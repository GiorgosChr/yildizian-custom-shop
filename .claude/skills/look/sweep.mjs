// Builds every option on every body that has it and reports errors, broken geometry and options nobody can reach.
// node .claude/skills/look/sweep.mjs [group ids, e.g. top finish neck]   no ids: everything. random: 400 random combinations. WITH='relic=heavy' in front: every build with these changes, WITH='shape=boden&build=headless': only this body. N=3 in front: gentler, on a busy computer
import { harness, finish } from './lib.mjs';
const only = process.argv.slice(2), WITH = Object.fromEntries(new URLSearchParams(process.env.WITH || '')), N = +process.env.N || 6, t0 = Date.now(), seed = t0 % 1e6 + 1;
const all = await Promise.all(Array.from({ length: N }, async (_, w) => {
  const p = await harness(); let now = ''; await p.exposeFunction('mark', s => { now = s; }); const errors = []; p.on('pageerror', e => errors.push(now + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(now + ': ' + m.text().slice(0, 300)); });
  const r = await p.evaluate(async ([w, N, only, WITH, seed]) => {
    const { GROUPS, normalise, visible, optsFor, defaults, encode } = data, out = { n: 0, bad: [], slow: [] }, all = GROUPS.filter(g => g.opts), bodies = GROUPS.find(g => g.id === 'shape').opts.filter(o => !WITH.shape || o.id === WITH.shape), choices = all.flatMap(g => g.opts.map(o => ({ [g.id]: o.id }))), chips = all.filter(g => g.ui === 'chips').flatMap(g => g.opts.map(o => ({ [g.id]: o.id }))), worked = [{}, ...['open-core-classic', 'open-core-modern'].map(fluence => ({ pu: 'fishman-style', puLay: 'hh', fluence }))];      // the second and third: three options deep, too far for the search below
    const random = only[0] === 'random', unknown = only.filter(id => !random && !GROUPS.some(g => g.id === id)); if (unknown.length) throw Error('no such group: ' + unknown);
    // a state in which the option can be chosen, changing one or two other options if it has to
    const reach = (g, o, body, far) => {
      const at = more => { const s = normalise({ ...defaults(), ...body.also, shape: body.id, ...WITH, ...more, [g.id]: o.id }); return s[g.id] === o.id && (g.id === 'shape' || s.shape === body.id) && visible(g, s) && optsFor(g, s).includes(o) && s; };
      for (const more of worked) { const s = at(more); if (s) return s; }
      for (const a of choices) { const s = at(a); if (s) { worked.push(a); return s; } }
      if (far) for (const a of chips) for (const b of chips) { const s = at({ ...a, ...b }); if (s) { worked.push({ ...a, ...b }); return s; } }
    };
    // three more options change from one random build to the next
    const walk = n => { const S = {}, pick = a => a[(seed = seed * 48271 % 2147483647) % a.length]; return Array.from({ length: n }, () => { for (let k = 0; k < 3; k++) { const g = pick(all); S[g.id] = pick(g.opts).id; } const s = normalise({ ...S, ...WITH }); return ['#' + encode(s), s]; }); };
    // each option on every body where it can be chosen, a wood or colour only on one of them; sorted by body, so that little has to be built again
    const plan = () => {
      const on = (g, o, k, far) => { const r = []; for (let i = 0; i < bodies.length; i++) { const b = bodies[(k + i) % bodies.length], s = reach(g, o, b, far); if (s) r.push([`${g.id}=${o.id} (${b.id})`, s]); if (s && /wood|swatch/.test(g.ui)) break; } return r; };
      return all.filter(g => !only.length || only.includes(g.id)).flatMap(g => g.opts.map((o, k) => [g, o, k])).filter((_, k) => k % N === w).flatMap(([g, o, k]) => { let r = on(g, o, k); if (!r.length) r = on(g, o, k, true); if (!r.length && !WITH.shape && !bodies.some(b => b.also[g.id] === o.id)) out.bad.push(`${g.id}=${o.id} cannot be reached`); return r; }).sort(([, a], [, b]) => a.shape.localeCompare(b.shape) || a.build.localeCompare(b.build));
    };
    for (const [name, s] of random ? walk(400).filter((_, k) => k % N === w) : plan()) {
      await mark(name); const t = performance.now();
      try { viewer.setGuitar(guitar.root, guitar.update(s)); viewer.render(1); guitar.root.traverse(m => { const a = m.geometry?.attributes.position.array; if (a) for (let i = 0; i < a.length; i += 31) if (!Number.isFinite(a[i])) { out.bad.push(`${name} broken geometry in ${m.material.name}`); break; } const n = m.geometry?.attributes.normal?.array; if (n) for (let i = 0; i < n.length; i += 3) if (!(n[i] ** 2 + n[i + 1] ** 2 + n[i + 2] ** 2 > .2)) { out.bad.push(`${name} a point without a normal in ${m.material.name}`); break; } }); } catch (e) { out.bad.push(`${name} ${e.message}`); }
      const ms = performance.now() - t; if (ms > 1500) out.slow.push(`${name} ${Math.round(ms)} ms`); if (++out.n % 8 === 0) await new Promise(r => setTimeout(r));
    }
    return out;
  }, [w, N, only, WITH, seed]);
  return { ...r, errors };
}));
await finish(); const list = k => [...new Set(all.flatMap(r => r[k]))], bad = [...list('bad'), ...list('errors')];
console.log(all.reduce((t, r) => t + r.n, 0), 'builds in', Math.round((Date.now() - t0) / 1000), 's'); if (list('slow').length) console.log('slow:', list('slow').slice(0, 10).join('; ')); console.log(bad.length ? 'PROBLEMS\n' + bad.slice(0, 40).join('\n') : 'all ok'); process.exitCode = +!!bad.length;
