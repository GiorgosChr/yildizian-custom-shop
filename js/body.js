// Body: a carved solid with lacquered top, back and sides, routed cavities and an f-hole.
import * as THREE from 'three';
import { BODY_T } from './layout.js';
import { bodyMaterials, FINISH_KEYS } from './finish.js';
import { cavity } from './materials.js';
import { routes as hardware, deps as hardwareDeps } from './hardware.js';
import { routes as electronics, deps as electronicsDeps } from './electronics.js';
import { FHOLE } from './shapes.js';

const LIP = .45, DEEP = 6, SHELL = 4.5;      // radius of the softened rim around holes; deeper holes show raw wood; thickness of the top at the f-hole
export const deps = [...new Set([...FINISH_KEYS, 'fhole', 'jack', ...hardwareDeps, ...electronicsDeps])];

// Vertices and triangles of one material
const sink = () => {
  const p = [], n = [], i = [];
  return { p, n, i, v: (x, y, z, a, b, c) => { const l = Math.hypot(a, b, c) || 1; p.push(x, y, z); n.push(a / l, b / l, c / l); return p.length / 3 - 1; },
    tri: (a, b, c, flip) => flip ? i.push(a, c, b) : i.push(a, b, c), quad(a, b, c, d, flip) { this.tri(a, b, c, flip); this.tri(a, c, d, flip); } };
};
const geometry = (S, FRAME, uv = []) => {
  if (!uv.length) for (let k = 0; k < S.p.length; k += 3) { const [a, b] = S.out?.[k / 3] || [0, 0]; uv.push((S.p[k] + a - FRAME.x0) / FRAME.w, (S.p[k + 1] + b - FRAME.y0) / FRAME.h); }
  const g = new THREE.BufferGeometry().setIndex(S.i); for (const [name, a, n] of [['position', S.p, 3], ['normal', S.n, 3], ['uv', uv, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, n)); return g;
};
const within = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > y !== P[j][1] > y && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };

// Constrained Delaunay triangulation. Half-edges: T = start vertex, H = opposite half-edge, K = lock bits of constrained edges
function delaunay() {
  const X = [-1e4, 1e4, 0], Y = [-1e4, -1e4, 2e4], T = [0, 1, 2], H = [-1, -1, -1], K = [0, 0, 0], at = [0, 1, 2]; let hint = 0;
  const nx = e => e % 3 === 2 ? e - 2 : e + 1, pv = e => e % 3 ? e - 1 : e + 2, link = (a, b) => { H[a] = b; if (b >= 0) H[b] = a; };
  const turn = (a, b, c) => (X[b] - X[a]) * (Y[c] - Y[a]) - (Y[b] - Y[a]) * (X[c] - X[a]);
  const inCircle = (a, b, c, p) => {
    const ax = X[a] - X[p], ay = Y[a] - Y[p], bx = X[b] - X[p], by = Y[b] - Y[p], cx = X[c] - X[p], cy = Y[c] - Y[p], A = ax * ax + ay * ay, B = bx * bx + by * by, C = cx * cx + cy * cy;
    return ax * (by * C - B * cy) - ay * (bx * C - B * cx) + A * (bx * cy - by * cx) > 1e-10;
  };
  const flip = a => {                          // swaps the edge for the other diagonal of its two triangles
    const b = H[a], al = nx(a), ar = pv(a), bl = pv(b), br = nx(b), p0 = T[ar], p1 = T[bl];
    at[T[a]] = br; at[T[b]] = al; T[a] = p1; T[b] = p0; K[a] = K[bl]; K[b] = K[ar]; K[ar] = K[bl] = 0; link(a, H[bl]); link(b, H[ar]); link(ar, bl);
  };
  const add = (x, y) => {
    const p = X.length; X.push(x); Y.push(y); let t = hint;
    for (let n = 0, go = true; go && n < 1e5; n++) { go = false; for (let k = 0; k < 3; k++) { const e = t + (k + n) % 3; if (H[e] >= 0 && turn(T[e], T[nx(e)], p) < -1e-9) { t = H[e] - H[e] % 3; go = true; break; } } }
    hint = t; const [a, b, c] = [T[t], T[t + 1], T[t + 2]];
    for (const v of [a, b, c]) if (Math.hypot(X[v] - x, Y[v] - y) < 1e-4) { X.pop(); Y.pop(); return v; }
    const m = T.length, q = m + 3, hb = H[t + 1], hc = H[t + 2];
    T[t + 2] = p; T.push(b, c, p, c, a, p); H.push(-1, -1, -1, -1, -1, -1); K.push(K[t + 1], 0, 0, K[t + 2], 0, 0); K[t + 1] = K[t + 2] = 0;
    link(m, hb); link(q, hc); link(t + 1, m + 2); link(m + 1, q + 2); link(q + 1, t + 2); at[a] = t; at[b] = m; at[c] = q; at[p] = t + 2;
    const stack = [t, m, q]; while (stack.length) { const f = stack.pop(), g = H[f]; if (g >= 0 && !K[f] && inCircle(T[g], T[nx(g)], T[pv(g)], p)) { flip(f); stack.push(f, nx(g)); } }
    return p;
  };
  const edge = (u, v) => { let e = at[u]; const s = e; do { if (T[nx(e)] === v) return e; e = H[pv(e)]; } while (e >= 0 && e !== s); return -1; };
  const lock = (u, v, k) => { const e = edge(u, v); if (e >= 0) { K[e] |= k; K[H[e]] |= k; } return e >= 0; };
  const constrain = (a, b, k) => {
    for (let guard = 0; a !== b && guard < 60; guard++) {
      if (lock(a, b, k)) return;
      const eps = 1e-6 * Math.hypot(X[b] - X[a], Y[b] - Y[a]), Q = [], first = at[a]; let f = -1, via = -1, e = first;
      do {
        const p = T[nx(e)], c = turn(a, b, p); if (Math.abs(c) <= eps && (X[p] - X[a]) * (X[b] - X[a]) + (Y[p] - Y[a]) * (Y[b] - Y[a]) > 0) { via = p; break; }
        if (c < 0 && turn(a, b, T[pv(e)]) > 0) f = nx(e); e = H[pv(e)];
      } while (e !== first);
      if (via < 0 && f < 0) return;
      while (via < 0) {                        // walk over the edges in the way
        const p = T[f], q = T[nx(f)], g = H[f], w = T[pv(g)];
        if (K[f]) {                            // another constraint: both meet in a new point
          const u = turn(a, b, p), t = u / (u - turn(a, b, q)), old = K[f]; K[f] = K[g] = 0; hint = f - f % 3; via = add(X[p] + (X[q] - X[p]) * t, Y[p] + (Y[q] - Y[p]) * t);
          if (via === p || via === q) lock(p, q, old); else { constrain(p, via, old); constrain(via, q, old); } break;
        }
        Q.push([p, q]); if (w === b) break; const c = turn(a, b, w); if (Math.abs(c) <= eps) via = w; else f = c > 0 ? nx(g) : pv(g);
      }
      if (via >= 0) { if (via !== a) { constrain(a, via, k); a = via; } continue; }
      for (let n = 0; Q.length && n < 1e4; n++) {
        const [p, q] = Q.shift(), f = edge(p, q), c = T[pv(f)], d = T[pv(H[f])]; if (!(turn(c, d, p) * turn(c, d, q) < -1e-18)) { Q.push([p, q]); continue; }
        flip(f); if (c !== a && c !== b && d !== a && d !== b && turn(a, b, c) * turn(a, b, d) < 0) Q.push(turn(a, b, c) < 0 ? [c, d] : [d, c]);
      }
    }
  };
  const tidy = () => { for (let n = 0, go = true; go && n < 8; n++) { go = false; for (let e = 0; e < T.length; e++) { const g = H[e]; if (g > e && !K[e] && inCircle(T[e], T[nx(e)], T[pv(e)], T[pv(g)]) && turn(T[pv(e)], T[pv(g)], T[e]) * turn(T[pv(e)], T[pv(g)], T[g]) < -1e-12) { flip(e); go = true; } } } };
  return { X, Y, T, H, K, at, nx, add, constrain, tidy };
}

// Top (sign 1) or back (sign -1): carved edge as strips along the outline, the middle and everything around holes triangulated
function face(F, R, full, sign, cuts, near, grid) {
  const { base, w, a, w0, a0, P } = R, M = F.m, J = P.length - 1, S = sink(), flip = sign < 0, id = (i, j) => i % M * (J + 1) + j, reach = q => q.at(w) * P[J][0] / w0;
  const slope = (f, x, y) => [(f(x + .2, y) - f(x - .2, y)) / .4, (f(x, y + .2) - f(x, y - .2)) / .4];
  for (let i = 0; i < M; i++) {
    const h = (i + M - 1) % M, k = (i + 1) % M, ds = (F.s[k] - F.s[h] + F.len) % F.len, dw = (w[k] - w[h]) / ds, da = (a[k] - a[h]) / ds, nx = F.nx[i], ny = F.ny[i], sd = w[i] / w0, sz = a[i] / a0;
    for (const [d0, q, pd, pz] of P) {
      const d = d0 * sd, x = F.x[i] + nx * d, y = F.y[i] + ny * d, [gx, gy] = slope(base, x, y), c = pd / sd, e = pz / sz, t = e * da * q / a0 - c * d * dw / w[i];
      S.v(x, y, base(x, y) - sign * q * sz, c * nx + t * ny - sign * e * gx, c * ny - t * nx - sign * e * gy, sign * e);
    }
  }
  const open = new Uint8Array(M);              // stretches of the edge that a hole reaches are triangulated with the middle
  for (const c of cuts) {
    c.poly.forEach((p, k) => { const q = c.poly[(k + 1) % c.poly.length], m = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.5); for (let j = 0; j < m; j++) { const h = near(p[0] + (q[0] - p[0]) * j / m, p[1] + (q[1] - p[1]) * j / m); if (h.d < reach(h) + 1.5) { c.touch = true; for (let v = -3; v <= 3; v++) open[(h.i + v + M) % M] = 1; } } });
    if (c.touch) for (let i = 0; i < M; i++) if (within(c.poly, F.x[i], F.y[i])) open[i] = open[(i + M - 1) % M] = 1;
  }
  for (let i = 0; i < M; i++) if (!open[i]) for (let j = 0; j < J; j++) S.quad(id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1), flip);

  const D = delaunay(), { X, Y, T, H, K } = D, known = new Map(), loop = [], put = v => { const q = D.add(S.p[3 * v], S.p[3 * v + 1]); known.set(q, v); return q; };
  for (let i = 0; i < M; i++) {
    const before = open[(i + M - 1) % M], after = open[i];
    if (before && after) { loop.push(put(id(i, 0))); for (let j = 1; j <= J; j++) put(id(i, j)); }
    else if (after) for (let j = J; j >= 0; j--) loop.push(put(id(i, j)));
    else if (before) for (let j = 0; j <= J; j++) loop.push(put(id(i, j)));
    else loop.push(put(id(i, J)));
  }
  for (const g of grid) if (g.q.d > reach(g.q) + 1.2) D.add(g.x, g.y);
  const rings = cuts.map(c => c.poly.map(p => D.add(...p)));
  loop.forEach((v, i) => D.constrain(v, loop[(i + 1) % loop.length], 1)); for (const r of rings) r.forEach((v, i) => D.constrain(v, r[(i + 1) % r.length], 2)); D.tidy();

  const n = T.length / 3, away = new Uint8Array(n), todo = [D.at[0] / 3 | 0], lev = new Int16Array(n).fill(-1); away[todo[0]] = 1;
  while (todo.length) { const t = todo.pop(); for (let e = 3 * t; e < 3 * t + 3; e++) { const u = H[e] / 3 | 0; if (H[e] >= 0 && !(K[e] & 1) && !away[u]) { away[u] = 1; todo.push(u); } } }
  const deep = t => lev[t] < 0 ? -1 : cuts[lev[t]].depth;
  for (let t = 0; t < n; t++) if (!away[t] && cuts.length) { const [x, y] = [X, Y].map(A => (A[T[3 * t]] + A[T[3 * t + 1]] + A[T[3 * t + 2]]) / 3); cuts.forEach((c, k) => { if (c.depth > deep(t) && within(c.poly, x, y)) lev[t] = k; }); }
  const at = q => {                            // surface vertex above a point of the triangulation
    if (!known.has(q)) { const x = X[q], y = Y[q], h = open.includes(1) && near(x, y), f = h && h.d < reach(h) ? full : base, [gx, gy] = slope(f, x, y); known.set(q, h && h.d < .05 ? S.v(x, y, f(x, y), -F.nx[h.i], -F.ny[h.i], 0) : S.v(x, y, f(x, y), -sign * gx, -sign * gy, sign)); }
    return known.get(q);
  };
  const height = (c, q) => { const z = S.p[3 * at(q) + 2]; return !c ? z : sign > 0 ? Math.min(z, -c.depth) : Math.max(z, c.depth - BODY_T); };
  for (let t = 0; t < n; t++) if (!away[t]) {
    const c = cuts[lev[t]], v = [T[3 * t], T[3 * t + 1], T[3 * t + 2]], k = c?.skin || S;
    if (!c) S.tri(...v.map(at), flip); else if (!c.through) k.tri(...v.map(q => k.v(X[q], Y[q], height(c, q), 0, 0, sign)), flip);
  }
  const walls = [], bend = new Map();
  for (let e = 0; e < T.length; e++) {
    const t = e / 3 | 0, u = H[e] / 3 | 0; if (H[e] < 0 || away[t] || away[u] || deep(t) >= deep(u)) continue;
    const p = T[e], q = T[D.nx(e)], l = Math.hypot(X[q] - X[p], Y[q] - Y[p]), m = [(Y[q] - Y[p]) / l, (X[p] - X[q]) / l]; walls.push([p, q, m, cuts[lev[t]], cuts[lev[u]]]); for (const v of [p, q]) bend.set(v, [...(bend.get(v) || []), m]);
  }
  for (const [p, q, m, hi, lo] of walls) {
    const k = lo.skin || S, ends = [p, q].map(v => {
      const N = bend.get(v), b = N.reduce((a, c) => [a[0] + c[0], a[1] + c[1]]), l = Math.hypot(...b) || 1, g = Math.min(N.length / (l * l), 2.2 / l), z0 = height(hi, v), z1 = lo.through ? z0 - sign * SHELL : height(lo, v);
      if (lo.touch && N.length < 2) { const { i } = near(X[v], Y[v]), k = F.nx[i] * m[1] - F.ny[i] * m[0]; b[0] = -F.ny[i] / k; b[1] = F.nx[i] / k; }      // a wall that ends in the side of the body
      return { x: X[v], y: Y[v], b: [b[0] * g, b[1] * g], n: (b[0] * m[0] + b[1] * m[1]) / l > .8 ? [b[0] / l, b[1] / l] : m, r: hi ? 0 : Math.min(LIP, .8 * Math.abs(z0 - z1)), z0, z1 };
    });
    const ring = (k, t) => ends.map(o => k.v(o.x + o.b[0] * o.r * Math.sin(t), o.y + o.b[1] * o.r * Math.sin(t), o.z0 - sign * o.r * (1 - Math.cos(t)), o.n[0] * Math.sin(t), o.n[1] * Math.sin(t), sign * Math.cos(t)));
    if (!hi) { let u = ring(S, 0); for (const t of [.52, 1.05, Math.PI / 2]) { const d = ring(S, t); S.quad(d[0], d[1], u[1], u[0], flip); u = d; } }
    const u = ring(k, Math.PI / 2), d = ends.map(o => k.v(o.x + o.b[0] * o.r, o.y + o.b[1] * o.r, o.z1, ...o.n, 0)); k.quad(d[0], d[1], u[1], u[0], flip);
  }
  // The edge is unrolled in the textures (see `unroll` in finish.js), or they would smear where it turns vertical: how far its uvs lie outside its position
  const unroll = (i, d) => { if (d >= w[i]) return; const k = (3 * (w[i] + a[i]) - Math.sqrt((3 * w[i] + a[i]) * (w[i] + 3 * a[i]))) / 2, o = d - w[i] + k * Math.asin(Math.min(1, 1 - d / w[i])); return [-F.nx[i] * o, -F.ny[i] * o]; };
  S.out = Array.from({ length: S.p.length / 3 }, (_, v) => { const i = v / (J + 1) | 0; if (i < M) return unroll(i, P[v % (J + 1)][0] * w[i] / w0); if (!open.includes(1)) return; const h = near(S.p[3 * v], S.p[3 * v + 1]); return unroll(h.i, Math.max(0, h.d)); });
  return S;
}

// F-hole outline: smooth curve through FHOLE with its sharp corners kept
const fhole = shift => FHOLE.flatMap((b, i) => {
  const n = FHOLE.length, a = FHOLE.at(i - 1), c = FHOLE[(i + 1) % n], d = FHOLE[(i + 2) % n];
  return [0, .25, .5, .75].map(t => [0, 1].map(k => { const m0 = b[2] ? c[k] - b[k] : (c[k] - a[k]) / 2, m1 = c[2] ? c[k] - b[k] : (d[k] - b[k]) / 2; return b[k] + t * m0 + t * t * (3 * (c[k] - b[k]) - 2 * m0 - m1) + t ** 3 * (2 * (b[k] - c[k]) + m0 + m1) - (k ? 0 : shift); }));
});
const grow = (o, r) => o.map((p, i) => {      // offset outwards
  const dir = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [(v[1] - u[1]) / l, (u[0] - v[0]) / l]; }, m = dir(o.at(i - 1), p), n = dir(p, o[(i + 1) % o.length]), q = Math.max(.35, 1 + m[0] * n[0] + m[1] * n[1]); return [p[0] + r * (m[0] + n[0]) / q, p[1] + r * (m[1] + n[1]) / q];
});

export function bodyMesh(s, L, surf, holes) {
  const { frame: F, rails, near } = surf, raw = sink(), wood = sink(), side = sink(), suv = [], shift = L.more * 4.4625, hollow = /telecaster|salen/.test(s.shape) && s.fhole !== 'none', grid = [], { x0, y0, w, h } = L.FRAME;
  const cuts = [...holes, ...hollow ? [{ side: 'top', outline: fhole(shift), depth: SHELL, through: true }] : []].map(c => {
    const o = c.outline.map(p => [p[0], p[1]]); if (o.reduce((v, p, i) => v + o.at(i - 1)[0] * p[1] - p[0] * o.at(i - 1)[1], 0) < 0) o.reverse(); return { ...c, core: o, poly: grow(o, LIP), skin: c.through ? wood : c.depth > DEEP && !c.painted ? raw : null };
  });
  for (let r = 0, y = L.bottom; y < y0 + h; y += 4.4, r++) for (let x = x0 - 10 + r % 2 * 2.5; x < x0 + w + 10; x += 5) { const q = near(x, y); if (q.d > 3) grid.push({ x, y, q }); }
  const fine = side => {                         // rows of points along the facet edges take the place of the grid there, and those of a crisp edge the place of softer ones
    const rows = ([x, y, u, v, k, wall = 0]) => { const n = Math.max(2, Math.ceil(k / 2.5)); return [...Array.from({ length: 2 * n + 1 }, (_, i) => (i / n - 1) * k * 1.1), ...Array.from({ length: Math.ceil(wall / 1.6) }, (_, i) => k * 1.1 + 1.6 * (i + 1))].map(d => ({ x: x + u * d, y: y + v * d, q: near(x + u * d, y + v * d) })); }, taken = new Set(), cell = (p, i = 0, j = 0) => `${Math.floor(p.x / 2.2) + i},${Math.floor(p.y / 2.2) + j}`, free = P => P.filter(p => p.q.d > 3 && !taken.has(cell(p)));
    const p = [...new Set(surf.creases[side].map(c => c[4]))].sort((a, b) => a - b).flatMap(k => { const P = free(surf.creases[side].filter(c => c[4] === k).flatMap(rows)); for (const a of P) for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) taken.add(cell(a, i, j)); return P; });
    return [...p, ...free(grid)];
  };
  const top = face(F, rails.top, surf.top, 1, cuts.filter(c => c.side !== 'back'), near, fine('top')), back = face(F, rails.back, surf.back, -1, cuts.filter(c => c.side === 'back'), near, fine('back'));
  // sides, lowered where a hole runs out of the body
  const rim = (S, R) => i => S.p[3 * i * R.P.length + 2], zt = rim(top, rails.top), zb = rim(back, rails.back);
  for (let i = 0; i < F.m; i++) {
    const k = (i + 1) % F.m, mix = (a, b, t) => a + (b - a) * t, ex = F.x[k] - F.x[i], ey = F.y[k] - F.y[i], ts = [0, 1], touching = cuts.filter(c => c.touch);
    for (const c of touching) c.core.forEach((p, j) => { const q = c.core[(j + 1) % c.core.length], fx = q[0] - p[0], fy = q[1] - p[1], det = ex * fy - ey * fx, ax = p[0] - F.x[i], ay = p[1] - F.y[i], t = (ax * fy - ay * fx) / det, u = (ax * ey - ay * ex) / det; if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.push(t); });
    ts.sort((a, b) => a - b);
    for (let j = 1; j < ts.length; j++) {
      const tm = (ts[j] + ts[j - 1]) / 2, depth = b => Math.max(0, ...touching.filter(c => c.side === 'back' === b && within(c.core, F.x[i] + ex * tm, F.y[i] + ey * tm)).map(c => c.depth)), ct = depth(false), cb = depth(true);
      const v = [ts[j - 1], ts[j]].flatMap(t => {
        const lo = Math.max(mix(zb(i), zb(k), t), cb ? cb - BODY_T : -BODY_T), hi = Math.max(lo, Math.min(mix(zt(i), zt(k), t), ct ? -ct : 0)), u = mix(F.s[i], k ? F.s[k] : F.len, t) / F.len;
        return [lo, hi].map(z => { suv.push(u, z / BODY_T + 1); return side.v(F.x[i] + ex * t, F.y[i] + ey * t, z, -mix(F.nx[i], F.nx[k], t), -mix(F.ny[i], F.ny[k], t), 0); });
      });
      side.quad(v[0], v[2], v[3], v[1]);
    }
  }
  if (hollow) {                                // chamber behind the f-hole
    const [ax, ay, bx, by] = [-75 - shift, 78, -113 - shift, -24], dir = Math.atan2(by - ay, bx - ax), n = 40, ring = Array.from({ length: n }, (_, i) => { const t = dir + ((i < n / 2 ? i : i - 1) / (n / 2 - 1) - .5) * Math.PI; return [(i < n / 2 ? bx : ax) + 34 * Math.cos(t), (i < n / 2 ? by : ay) + 34 * Math.sin(t), t]; });
    const floor = ring.map(p => wood.v(p[0], p[1], -25, 0, 0, 1)), lo = ring.map(([x, y, t]) => wood.v(x, y, -25, -Math.cos(t), -Math.sin(t), 0)), hi = ring.map(([x, y, t]) => wood.v(x, y, surf.top(x, y) - .5, -Math.cos(t), -Math.sin(t), 0));
    ring.forEach((_, i) => { const k = (i + 1) % n; if (i > 1) wood.tri(floor[0], floor[i - 1], floor[i]); wood.quad(lo[k], lo[i], hi[i], hi[k]); });
  }
  return { top: geometry(top, L.FRAME), back: geometry(back, L.FRAME), side: geometry(side, L.FRAME, suv), raw: geometry(raw, L.FRAME), wood: geometry(wood, L.FRAME) };
}

let last = {};                                 // the mesh survives changes of colour
export function build(s, L, surf) {
  const holes = [...hardware(s, L), ...electronics(s, L)], key = surf.key + s.fhole + JSON.stringify(holes); if (last.key !== key) last = { key, ...bodyMesh(s, L, surf, holes) };
  const group = new THREE.Group(), m = { ...bodyMaterials(s, L), raw: cavity(), wood: new THREE.MeshPhysicalMaterial({ color: '#2e2016', roughness: .95, envMapIntensity: .3 }) };
  for (const k of ['top', 'back', 'side', 'raw', 'wood']) if (last[k].index.count) { const o = new THREE.Mesh(last[k], m[k]); o.castShadow = o.receiveShadow = true; group.add(o); }
  return group;
}
