// Geometry helpers shared by the hardware and the electronics. All sizes and uvs in mm.
import * as THREE from 'three';
import { cavity } from './materials.js';
const { PI, sin, cos, tan, hypot, abs, min, max, ceil, round } = Math, TAU = PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
const geometry = (pos, nor, uv, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; };

// Polyline [[x, y, radius?]...] with its corners turned into arcs: [{ x, y, nx, ny }], n pointing to the right of the direction of travel
export function rounded(p, r = .2, closed = true) {
  p = p.filter((q, i) => { const o = p[(i || p.length) - 1]; return !closed && !i || hypot(q[0] - o[0], q[1] - o[1]) > 1e-6; });      // a point given twice has no direction
  const n = p.length, out = [], dir = i => { const a = p[(i + n) % n], b = p[(i + 1 + n) % n], x = b[0] - a[0], y = b[1] - a[1], l = hypot(x, y) || 1; return [x / l, y / l, l]; };
  for (let i = 0; i < n; i++) {
    const end = !closed && (i === 0 || i === n - 1), [ax, ay, al] = dir(end && !i ? 0 : i - 1), [bx, by, bl] = end ? [ax, ay, al] : dir(i), c = ax * bx + ay * by, [x, y] = p[i];
    const rc = max(r, p[i][2] || 0); if (c > .85) { const m = hypot(ax + bx, ay + by); out.push({ x, y, nx: (ay + by) / m, ny: -(ax + bx) / m }); continue; }
    const turn = Math.atan2(ax * by - ay * bx, c), t = min(rc * abs(tan(turn / 2)), al * .49, bl * .49), R = t / abs(tan(turn / 2)), s = Math.sign(turn), px = x - ax * t, py = y - ay * t, k = max(2, ceil(abs(turn) / (R > .8 ? .2 : .5)));
    for (let j = 0; j <= k; j++) { const a = turn * j / k, nx = ay * cos(a) + ax * sin(a), ny = -ax * cos(a) + ay * sin(a); out.push({ x: px - s * R * (ay - nx), y: py - s * R * (-ax - ny), nx, ny }); }
  }
  return out;
}
const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;

// Extruded outline(s) from z = 0 to depth with rounded edges. bevel: [bottom, top] or one number; holes: outlines cut through, inner: their bevel; corner: radius for sharp outline corners
export function slab(outline, depth, { bevel = .3, holes = [], inner = bevel, corner = .3, seg = 3 } = {}) {
  const edge = i => [i ? inner : bevel].flatMap(b => Array.isArray(b) ? b : [b, b]), pos = [], nor = [], uv = [], idx = [], loops = [outline, ...holes].map((o, i) => rounded(area(o) > 0 === !i ? o : [...o].reverse(), max(corner, ...edge(i).map(b => b * 1.05))));
  for (const [n, l] of loops.entries()) {
    const rows = [], [b0, b1] = edge(n); for (const [b, top] of [[b0, 0], [b1, 1]]) for (let j = 0, k = b ? seg : 0; j <= k; j++) { const a = b ? (top ? j : j - k) / k * PI / 2 : 0; rows.push([b * (1 - cos(a)), top ? depth - b + b * sin(a) : b + b * sin(a), cos(a), sin(a)]); }
    let u = 0; const m = l.length + 1, base = pos.length / 3;
    for (let i = 0; i < m; i++) { const q = l[i % l.length], o = l[(i || 1) - 1]; if (i) u += hypot(q.x - o.x, q.y - o.y); for (const [off, z, c, s] of rows) { pos.push(q.x - q.nx * off, q.y - q.ny * off, z); nor.push(q.nx * c, q.ny * c, s); uv.push(u, z); } }
    for (let i = 0; i < m - 1; i++) for (let j = 0; j < rows.length - 1; j++) { const a = base + i * rows.length + j, b = a + rows.length; idx.push(a, b, b + 1, a, b + 1, a + 1); }
  }
  for (const [z, s] of [[0, -1], [depth, 1]]) {
    const pts = loops.map((l, i) => { const b = edge(i)[+(s > 0)]; return l.map(q => new THREE.Vector2(q.x - q.nx * b, q.y - q.ny * b)); }), base = pos.length / 3;
    for (const q of pts.flat()) { pos.push(q.x, q.y, z); nor.push(0, 0, s); uv.push(q.x, q.y); }
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts[0], pts.slice(1))) idx.push(base + i, base + (s > 0 ? j : k), base + (s > 0 ? k : j));
  }
  return geometry(pos, nor, uv, idx);
}
// Same, spanning -bevel .. depth + bevel
export const plate = (outline, depth, bevel = .3, holes = []) => slab(outline, depth + 2 * bevel, { bevel, holes }).translate(0, 0, -bevel);

export const rect = (w, h, r = 0, x = 0, y = 0) => { const q = []; r = min(r, w / 2, h / 2); for (const [sx, sy, a] of [[1, -1, -PI / 2], [1, 1, 0], [-1, 1, PI / 2], [-1, -1, PI]]) for (let i = 0, k = r ? ceil(3 + r * 1.4) : 0; i <= k; i++) { const t = a + (k ? i / k * PI / 2 : 0); q.push([x + sx * (w / 2 - r) + (r ? r * cos(t) : 0), y + sy * (h / 2 - r) + (r ? r * sin(t) : 0)]); } return q.filter((p, i) => { const o = q[(i || q.length) - 1]; return hypot(p[0] - o[0], p[1] - o[1]) > 1e-4; }); };
export const circle = (r, x = 0, y = 0, seg = 32) => Array.from({ length: seg }, (_, i) => [x + r * cos(i / seg * TAU), y + r * sin(i / seg * TAU)]);
// Slot (stadium) of width w from (x0, y0) to (x1, y1)
export function slot(w, x0, y0, x1, y1, seg = 8) { const a = Math.atan2(y1 - y0, x1 - x0), q = []; for (const [x, y, s] of [[x1, y1, -1], [x0, y0, 1]]) for (let i = 0; i <= seg; i++) { const t = a + s * PI / 2 + i / seg * PI; q.push([x + w / 2 * cos(t), y + w / 2 * sin(t)]); } return q; }

// Splits triangles until long(p, q) holds for no edge any more. Triangles on both sides of an edge split it alike, so no gaps open.
export function refine(g, long) {
  const a = ['position', 'normal', 'uv'].map(k => [g.attributes[k].itemSize, [...g.attributes[k].array]]), p = a[0][1], at = i => [p[3 * i], p[3 * i + 1], p[3 * i + 2]]; let idx = [...g.index.array];
  for (let from = 0; from !== p.length / 3;) {
    from = p.length / 3; const mid = new Map(), out = [], half = (i, j) => {
      if (!long(at(i), at(j))) return [];
      const k = min(i, j) * 1e6 + max(i, j); if (!mid.has(k)) { mid.set(k, p.length / 3); for (const [c, v] of a) for (let q = 0; q < c; q++) v.push((v[i * c + q] + v[j * c + q]) / 2); } return [mid.get(k)];
    };
    for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = idx.slice(i, i + 3), q = [a, ...half(a, b), b, ...half(b, c), c, ...half(c, a)], s = q.findIndex(v => v >= from), m = q.length; if (s < 0) out.push(a, b, c); else for (let k = 1; k < m - 1; k++) out.push(q[s], q[(s + k) % m], q[(s + k + 1) % m]); }
    idx = out;
  }
  return geometry(...a.map(v => v[1]), idx);
}
// Cuts a hole into a finely split surface: rim(x, y, z) gives the nearest point of its rim for points inside the hole
export function drill(g, rim) {
  const p = g.attributes.position, hit = [], idx = g.index.array, out = []; for (let i = 0; i < p.count; i++) { const q = rim(p.getX(i), p.getY(i), p.getZ(i)); if (q) p.setXYZ(i, ...q); hit.push(!!q); }
  for (let i = 0; i < idx.length; i += 3) if (!(hit[idx[i]] && hit[idx[i + 1]] && hit[idx[i + 2]])) out.push(idx[i], idx[i + 1], idx[i + 2]); return g.setIndex(out);
}

// The same surface seen from the other side
export function inside(g) { const n = g.attributes.normal.array, q = g.index.array; for (let i = 0; i < n.length; i++) n[i] *= -1; for (let i = 0; i < q.length; i += 3) [q[i], q[i + 1]] = [q[i + 1], q[i]]; return g; }

// Moves the vertices of a geometry: f(x, y, z) returns the new [x, y, z]
export function warp(g, f) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i), p.getY(i), p.getZ(i))); g.computeVertexNormals(); return g; }

// Box centred on the origin
export const box = (w, h, d, r = .4, seg = 3) => { r = min(r, w / 2.01, h / 2.01, d / 2.01); return slab(rect(w, h), d, { bevel: r, corner: r, seg }).translate(0, 0, -d / 2); };

// Turned part: profile [[radius, z]...] from bottom to top, axis along +Z. Sharp corners get a small radius.
export function lathe(profile, seg = 48, bevel = .12) {
  const q = rounded(profile, bevel, false), R = max(...profile.map(p => p[0])), pos = [], nor = [], uv = [], idx = []; let v = 0; const m = q.length;
  for (let j = 0; j < m; j++) { if (j) v += hypot(q[j].x - q[j - 1].x, q[j].y - q[j - 1].y); for (let i = 0; i <= seg; i++) { const a = i / seg * TAU; pos.push(q[j].x * cos(a), q[j].x * sin(a), q[j].y); nor.push(q[j].nx * cos(a), q[j].nx * sin(a), q[j].ny); uv.push(a * R, v); } }
  for (let j = 0; j < m - 1; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; if (q[j].x > 1e-6) idx.push(a, a + 1, b + 1); if (q[j + 1].x > 1e-6) idx.push(a, b + 1, b); }
  return geometry(pos, nor, uv, idx);
}

// Knurled barrel along +Z from 0 to len. Diamond knurls are real pyramids, straight ones real flutes.
export function knurled(r, len, { type = 'diamond', pitch = 1, depth = .28, ends = .7 } = {}) {
  const N = round(TAU * r / pitch) * 2, z0 = ends, z1 = len - ends, ri = r - depth, pos = [], nor = [], uv = [], idx = [];
  const caps = lathe([[0, 0], [ri - ends * .5, 0], [ri, z0], [ri, z0 + .02]], 48).toNonIndexed(), top = lathe([[ri, z1 - .02], [ri, z1], [ri - ends * .5, len], [0, len]], 48).toNonIndexed();
  const tri = (...v) => { const [a, b, c] = v, n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(); for (const p of v) { idx.push(pos.length / 3); pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(p.x + p.y, p.z); } };
  if (type === 'diamond') {
    const M = max(2, round((z1 - z0) / (pitch * .75)) * 2), at = (i, j, R) => { const a = i / N * TAU; return V(R * cos(a), R * sin(a), z0 + (z1 - z0) * min(M, max(0, j)) / M); };
    for (let j = 0; j <= M; j++) for (let i = j % 2; i < N; i += 2) { const c = at(i, j, r), e = [at(i + 1, j, ri), at(i, j + 1, ri), at(i - 1, j, ri), at(i, j - 1, ri)]; if (j === 0 || j === M) c.copy(at(i, j, ri)); for (let k = 0; k < 4; k++) if (!(j === M && k < 2) && !(j === 0 && k > 1)) tri(c, e[k], e[(k + 1) % 4]); }
  } else for (let i = 0; i < N; i += 2) {
    const p = (k, R, z) => V(R * cos((i + k) / N * TAU), R * sin((i + k) / N * TAU), z), prof = [[-1, ri], [-.45, r], [.45, r], [1, ri]];
    for (let k = 0; k < 3; k++) { const [a, ra] = prof[k], [b, rb] = prof[k + 1]; tri(p(a, ra, z0), p(b, rb, z0), p(b, rb, z1)); tri(p(a, ra, z0), p(b, rb, z1), p(a, ra, z1)); }
    tri(p(-1, ri, z0), p(1, ri, z0), p(.45, r, z0)); tri(p(-1, ri, z0), p(.45, r, z0), p(-.45, r, z0)); tri(p(1, ri, z1), p(-1, ri, z1), p(-.45, r, z1)); tri(p(1, ri, z1), p(-.45, r, z1), p(.45, r, z1));
  }
  for (const g of [caps, top]) for (let i = 0; i < g.attributes.position.count; i++) { idx.push(pos.length / 3); for (const [arr, k, w] of [[pos, 'position', 3], [nor, 'normal', 3], [uv, 'uv', 2]]) for (let c = 0; c < w; c++) arr.push(g.attributes[k].array[i * w + c]); }
  return geometry(pos, nor, uv, idx);
}

// Skin through cross-sections along +Y: section(y) gives [[x, z, nx, nz]...], the same number of points for every y, normals to the right of the direction of travel. A crease is two points with different normals.
export function loft(ys, section) {
  const S = ys.map(section), m = S[0].length, n = ys.length, pos = [], nor = [], uv = [], idx = [];
  S.forEach((q, i) => { const i0 = max(0, i - 1), i1 = min(n - 1, i + 1), dy = ys[i1] - ys[i0]; let v = 0; q.forEach(([x, z, nx, nz], j) => { if (j) v += hypot(x - q[j - 1][0], z - q[j - 1][1]); const ny = -(S[i1][j][0] - S[i0][j][0]) * nx - (S[i1][j][1] - S[i0][j][1]) * nz, l = hypot(nx * dy, ny, nz * dy) || 1; pos.push(x, ys[i], z); nor.push(nx * dy / l, ny / l, nz * dy / l); uv.push(ys[i], v); }); });
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, c = a + m; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  const c = pos.length / 3; pos.push(0, ys[0], max(...S[0].map(q => q[1])) * .45); nor.push(0, -1, 0); uv.push(0, 0);
  for (const q of S[0]) { pos.push(q[0], ys[0], q[1]); nor.push(0, -1, 0); uv.push(q[0], q[1]); }
  for (let j = 1; j < m; j++) idx.push(c, c + j, c + j + 1);
  return geometry(pos, nor, uv, idx);
}
// Round bar through points [[x, y, z]...], bends already sampled. taper(t 0..1) scales the radius.
export function tube(points, r, seg = 10, { taper = () => 1, caps = true } = {}) {
  const P = points.map(p => V(...p)), n = P.length, pos = [], nor = [], uv = [], idx = [], T = P.map((p, i) => P[min(n - 1, i + 1)].clone().sub(P[max(0, i - 1)]).normalize()), L = [0];
  for (let i = 1; i < n; i++) L.push(L[i - 1] + P[i].distanceTo(P[i - 1]));
  let N = V(abs(T[0].x) > .8 ? 0 : 1, abs(T[0].x) > .8 ? 1 : 0, 0); const q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    if (i) N.applyQuaternion(q.setFromUnitVectors(T[i - 1], T[i])); N.addScaledVector(T[i], -N.dot(T[i])).normalize(); const B = T[i].clone().cross(N), R = r * taper(L[i] / L[n - 1]);
    for (let k = 0; k <= seg; k++) { const a = k / seg * TAU, c = cos(a), s = sin(a), x = N.x * c + B.x * s, y = N.y * c + B.y * s, z = N.z * c + B.z * s; pos.push(P[i].x + x * R, P[i].y + y * R, P[i].z + z * R); nor.push(x, y, z); uv.push(a * r, L[i]); }
    if (i) for (let k = 0; k < seg; k++) { const a = (i - 1) * (seg + 1) + k, b = a + seg + 1; idx.push(a, a + 1, b + 1, a, b + 1, b); }
  }
  if (caps) for (const [i, s] of [[0, -1], [n - 1, 1]]) { const c = pos.length / 3; pos.push(P[i].x, P[i].y, P[i].z); nor.push(T[i].x * s, T[i].y * s, T[i].z * s); uv.push(0, 0); for (let k = 0; k <= seg; k++) { const j = i * (seg + 1) + k; pos.push(pos[j * 3], pos[j * 3 + 1], pos[j * 3 + 2]); nor.push(T[i].x * s, T[i].y * s, T[i].z * s); uv.push(0, 0); if (k) idx.push(c, s > 0 ? c + k : c + k + 1, s > 0 ? c + k + 1 : c + k); } }
  return geometry(pos, nor, uv, idx);
}
// Polyline with every inner corner replaced by an arc of radius r (or the point's own 4th value), for tube()
export function bend(points, r = 2, seg = 6) {
  const P = points.map(p => V(...p)), out = [points[0]];
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i - 1].clone().sub(P[i]), b = P[i + 1].clone().sub(P[i]), la = a.length(), lb = b.length(); a.normalize(); b.normalize(); const half = Math.acos(min(1, max(-1, a.dot(b)))) / 2, t = min((points[i][3] || r) / tan(half), la * .49, lb * .49), A = P[i].clone().addScaledVector(a, t), B = P[i].clone().addScaledVector(b, t);
    for (let j = 0; j <= seg; j++) { const u = j / seg, w = 1 - u, c = sin(half), k = w * w + 2 * u * w * c + u * u; out.push([0, 1, 2].map(d => (w * w * A.getComponent(d) + 2 * u * w * c * P[i].getComponent(d) + u * u * B.getComponent(d)) / k)); }
  }
  out.push(points.at(-1)); return out;
}
// Compression spring along +Z with closed ends
export const spring = (r, wire, len, turns, seg = 14) => tube(Array.from({ length: round(turns * seg) + 1 }, (_, i) => { const t = i / round(turns * seg), a = t * turns * TAU; return [r * cos(a), r * sin(a), wire / 2 + (len - wire) * (t < 1 / turns ? t * t * turns / 2 : t > 1 - 1 / turns ? 1 - (1 - t) ** 2 * turns / 2 : (t * turns - .5) / (turns - 1) * (1 - 1 / turns) + .5 / turns)]; }), wire / 2, 6);

// Driver recess: radius at angle a for a recess of radius 1 (corners fall on multiples of 7.5 degrees)
const RECESS = {
  hex: a => { const k = PI / 3; return cos(k / 2) / cos(((a % k) + k) % k - k / 2); },
  torx: a => .87 + .13 * cos(6 * a),
  phillips: a => { const k = PI / 2, t = abs(((a + k / 2) % k + k) % k - k / 2); return min(1 / cos(t), .268 / max(sin(t), 1e-6)); },
  slot: a => min(1 / max(abs(cos(a)), 1e-6), .1317 / max(abs(sin(a)), 1e-6)),
};
// Screw head with its top at z = 0. style: cap (cylinder) | button (dome) | csk (countersunk) | set (threaded, no head). proud: how far it stands above the surface it is set in, which limits the recess. Returns { head, recess } geometries.
export function screwGeometry(r = 2, type = 'hex', style = type === 'phillips' ? 'button' : 'cap', proud = Infinity) {
  const dome = { cap: 0, button: r * .42, csk: .02, set: 0 }[style], h = { cap: r * 1.1, button: r * .62, csk: r * .75, set: r * 1.6 }[style], q = r * { hex: .54, torx: .62, phillips: .66, slot: .8 }[type] * (style === 'set' && type !== 'slot' ? 1.15 : 1), deep = min(type === 'slot' ? r * .35 : r * .75, proud - .04), N = 48;
  const pos = [], nor = [], uv = [], idx = [], edge = r - (style === 'cap' ? r * .12 : style === 'set' ? r * .16 : 0), rows = 5, z = x => -dome * (x / r) ** 2;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= N; i++) { const a = i / N * TAU, x = q * RECESS[type](a), R = x + (edge - x) * j / rows, s = 2 * dome * R / (r * r), l = hypot(1, s); pos.push(R * cos(a), R * sin(a), z(R)); nor.push(s / l * cos(a), s / l * sin(a), 1 / l); uv.push(R * cos(a), R * sin(a)); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, b, b + 1, a, b + 1, a + 1); }
  const skirt = lathe({ cap: [[r, -h], [r, -r * .12], [edge, 0]], button: [[r, -h], [r, z(r)]], csk: [[r * .5, -h], [r, z(r)]], set: [[r, -h], [r, -r * .16], [edge, 0]] }[style], N, .04), w = [], wn = [], wu = [], wi = [];
  for (let i = 0; i <= N; i++) { const a = i / N * TAU, x = q * RECESS[type](a), t = type === 'phillips' ? .35 : 1; w.push(x * cos(a), x * sin(a), z(x), x * t * cos(a), x * t * sin(a), -deep); for (let k = 0; k < 2; k++) { wn.push(-cos(a), -sin(a), 0); wu.push(a * q, k * deep); } if (i) { const k = i * 2; wi.push(k - 2, k + 1, k - 1, k - 2, k, k + 1); } }
  const c = w.length / 3; w.push(0, 0, -deep); wn.push(0, 0, 1); wu.push(0, 0); for (let i = 0; i < N; i++) wi.push(c, i * 2 + 1, i * 2 + 3);
  return { head: join([geometry(pos, nor, uv, idx), skirt]), recess: geometry(w, wn, wu, wi) };
}
const heads = new Map();
export const screwGeo = (...a) => { const k = a.join(); if (!heads.has(k)) heads.set(k, screwGeometry(...a)); return heads.get(k); };
// Screw head as a group, top at z = 0. type: hex | phillips | torx | slot
export function screw(mat, r = 2, type = 'hex', style) { const s = screwGeo(r, type, style); return new THREE.Group().add(mesh(s.head.clone(), mat), mesh(s.recess.clone(), cavity())); }

// Merges geometries (with position, normal, uv, index), each with an optional Matrix4
export function join(list) {
  const items = list.map(i => i.isBufferGeometry ? [i, null] : i); let v = 0, t = 0; for (const [g] of items) { v += g.attributes.position.count; t += g.index.count; }
  const pos = new Float32Array(v * 3), nor = new Float32Array(v * 3), uv = new Float32Array(v * 2), idx = new Uint32Array(t); let o = 0, q = 0;
  for (const [g, m] of items) {
    const p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.position.count, ix = g.index.array; uv.set(g.attributes.uv.array, o * 2);
    if (!m) { pos.set(p, o * 3); nor.set(n, o * 3); } else {
      const e = m.elements, w = new THREE.Matrix3().getNormalMatrix(m).elements;
      for (let i = 0; i < c * 3; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2], a = n[i], b = n[i + 1], d = n[i + 2], k = o * 3 + i; pos[k] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; const nx = w[0] * a + w[3] * b + w[6] * d, ny = w[1] * a + w[4] * b + w[7] * d, nz = w[2] * a + w[5] * b + w[8] * d, l = hypot(nx, ny, nz) || 1; nor[k] = nx / l; nor[k + 1] = ny / l; nor[k + 2] = nz / l; }
    }
    const flip = m && m.determinant() < 0; for (let i = 0; i < ix.length; i += 3) { idx[q + i] = ix[i] + o; idx[q + i + 1] = ix[i + (flip ? 2 : 1)] + o; idx[q + i + 2] = ix[i + (flip ? 1 : 2)] + o; } q += ix.length; o += c;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}
// Placement matrix: position, then rotation about Z, X and Y (radians), then scale
export const place = (x = 0, y = 0, z = 0, { rz = 0, rx = 0, ry = 0, s = 1 } = {}) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'ZXY')), typeof s === 'number' ? V(s, s, s) : V(...s));
// Collects parts and merges them into one mesh per material
export function batch() {
  const sets = new Map(), add = (mat, geo, m = null) => { if (!sets.has(mat)) sets.set(mat, []); sets.get(mat).push([geo, m]); };
  return { add, screw(mat, m, ...a) { const s = screwGeo(...a); add(mat, s.head, m); add(cavity(), s.recess, m); }, into(group) { for (const [mat, l] of sets) group.add(mesh(join(l), mat)); return group; } };
}
// Headstock frame (untilted x, Y, z with the face at z = faceZ) to guitar space
export const headMatrix = L => new THREE.Matrix4().makeTranslation(0, L.nut.Y, L.head.faceZ).multiply(new THREE.Matrix4().makeRotationX(-L.head.tilt)).multiply(new THREE.Matrix4().makeTranslation(0, -L.nut.Y, -L.head.faceZ));
// Points that belong only to triangles without an area have no normal. Shading would turn them into invalid pixels, which spread into black dots, so they get the normal of their neighbours
export function mend(g) {
  const { position: p, normal: n } = g.attributes, ix = g.index, at = i => ix ? ix.getX(i) : i, lost = new Map(), a = V(), b = V(), c = V();
  for (let i = 0; i < n.count; i++) if (!(n.getX(i) ** 2 + n.getY(i) ** 2 + n.getZ(i) ** 2 > .2)) lost.set(i, V());
  if (lost.size) for (let t = 0; t < (ix || p).count; t += 3) {
    const k = [at(t), at(t + 1), at(t + 2)]; if (!k.some(i => lost.has(i))) continue; a.fromBufferAttribute(p, k[0]); b.fromBufferAttribute(p, k[1]).sub(a).cross(c.fromBufferAttribute(p, k[2]).sub(a));
    for (const i of k) if (lost.has(i)) { lost.get(i).addScaledVector(b, 1e3); for (const j of k) if (!lost.has(j)) lost.get(i).addScaledVector(c.fromBufferAttribute(n, j), 1e-3); }
  }
  for (const [i, v] of lost) { if (!(v.lengthSq() > 0)) v.z = 1; n.setXYZ(i, ...v.normalize()); }
}
export const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
// New uv from position and normal: f(x, y, z, nx, ny) => [u, v]
export const remap = (g, f) => { const { position: p, normal: n, uv } = g.attributes; for (let i = 0; i < p.count; i++) uv.setXY(i, ...f(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i))); return g; };
