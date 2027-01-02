// Body surface: heights of the top and back at (x, Y), and the rails (outline frame + edge widths) the mesh is built on.
import { BODY_T } from './layout.js';
import { isBass } from './data.js';
// Edge treatments: [mm from the outline to where the top edge ends, depth at the outline, the same two for the back]. The real guitars': a Strat is rounded over by half an inch, a Tele by an eighth
const EDGES = { stratocaster: [12, 12, 12, 12], telecaster: [3.2, 3.2, 3.2, 3.2], rg: [4.5, 4.5, 5, 5], boden: [3, 3, 3, 3], salen: [3, 3, 3, 3], kyber: [3, 3, 4.5, 4.5], y1: [2, 2, 2, 2], y2: [3, 3, 3, 3], y3: [4, 4, 6, 6], y4: [7, 7, 7, 7], y5: [4, 4, 6, 6], beveled: [9, 4.8, 4, 4], rounded: [8, 8, 8, 8], sculpted: [18, 6.5, 13, 7.5] };
export const edgesOf = s => s.edges === 'original' ? s.shape : s.edges, edgeOf = s => EDGES[edgesOf(s)].map(v => s.edges === 'original' ? v : v * s.edgeSize / 8), edgeWidth = s => edgeOf(s)[0], topDrop = s => edgeOf(s)[1];
// Contours, from photos of the real guitars; how deep they get at the edge is an option. arm: forearm facet on the top beyond a line through (x, Y) with outward normal (u, v), arm2: another one. belly: on the back inside a circle (x, Y, radius), or two planes as in FACETS. Last: how softly they start (mm). high: the facet fades out between these heights. through: the facets cut through the top instead of bending it
const STRAT = { arm: [-88, -40, -.845, -.535, 16], belly: [-251, 95, 186, 9] };
const BODEN = { arm: [-104, 70, -.987, -.159, 2.5], high: [95, 150], belly: [-218, 115, 164, 2.5] };
const CARVE = { stratocaster: STRAT, telecaster: STRAT, rg: { arm: [-118, -69, -.812, -.583, 2.2], belly: [-245, 92, 165, 3] }, boden: BODEN, salen: { ...BODEN, belly: [-218, 115, 160, 2.5] }, kyber: { arm: [-114, -44, -.9, -.436, 5], belly: [-238, 88, 160, 9] },
  y1: { arm: [-92, -40, -.901, .434, 3], high: [20, 60], belly: [-210, 60, 167, 9] }, y2: { arm: STRAT.arm, belly: [-1.4, [-79.3, -2.5, -.89, .456, .34, 9], [-83, 145, -.913, -.407, .75, 9]] }, y3: { arm: [-140, -15, -.998, .05, 3.5], arm2: [136, -20, .999, .04, 3.5], high: [100, 120], through: true, belly: [-198.5, 108, 136.5, 9] },
  y4: { arm: STRAT.arm, belly: [-262, 165, 190, 9] }, y5: { arm: [-95, 40, -.9, -.435, 5], belly: [-222, 130, 155, 9] } };
// Fixed facets on the front and the back alike, measured from photos. How their planes meet (below 0 in a valley, above 0 in a ridge; -1: a round hollow), then the planes: a line through [x, Y] and the direction [u, v] in which it falls, or a circle [x, Y, radius] inside which it falls; slope, how softly it starts. y2: the scoop in the treble cutaway and the two faces of the bass shoulder
const FACETS = { y2: [[-1, [58, 130, .924, .383, .74, 2], [-96.2, 241, 191.8, .74, 3]], [8, [-90, 231.6, -.02, 1, .6, 1], [-90, 231.4, -.862, .507, .42, 1]]] };
const THIN = { rg: 7, kyber: 12 };                                                       // how much thinner the heel gets towards the neck
const TAPER = { y2: [0, 188, .555, .832, .36, 16] };                                  // a heel that thins in one slanted plane, as in FACETS
const GLUED = { 'set-neck': 21, 'neck-through': 30 };                                    // depth of the scoop at a glued neck joint

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * x * (x * (6 * x - 15) + 10); };      // C2 smooth step
const ramp = (u, k) => u <= -k ? 0 : u >= k ? u : (u + k) ** 3 * (3 * k - u) / (16 * k ** 3);      // max(u, 0) with its corner rounded over ±k (C2)
const cap = (v, m, k) => m - ramp(m - v, k);                                             // min(v, m), rounded

// Edge cross-section in mm, from the wall inwards: [distance, depth below the surface, normal towards the middle, normal outwards from the surface]
function profile(edges, w, a) {
  const P = [];
  if (edges === 'beveled') {                                                             // flat chamfer, corners softened with radii r (at the wall) and R (at the surface)
    const al = Math.atan2(a, w), r = .9, R = 2.4, k = r * Math.tan((Math.PI / 2 - al) / 2), K = R * Math.tan(al / 2);
    for (let i = 0; i <= 6; i++) { const t = i / 6 * (Math.PI / 2 - al); P.push([r - r * Math.cos(t), a + k - r * Math.sin(t), -Math.cos(t), Math.sin(t)]); }
    for (let i = 0; i <= 6; i++) { const t = al * (1 - i / 6); P.push([w + K - R * Math.sin(t), R - R * Math.cos(t), -Math.sin(t), Math.cos(t)]); }
    return P;
  }
  const n = edges === 'sculpted' ? 2.35 : 2, N = Math.max(8, Math.round(w * .9));        // quarter superellipse
  for (let i = 0; i <= N; i++) {
    const t = i / N * Math.PI / 2, c = Math.cos(t) ** (2 / n), q = Math.sin(t) ** (2 / n), gx = c ** (n - 1) / w, gz = q ** (n - 1) / a, l = Math.hypot(gx, gz);
    P.push([w * (1 - c), a * (1 - q), -gx / l, gz / l]);
  }
  return P;
}

// Resamples the outline (denser in tight curves) and finds, for every point, the largest circle that fits inside the body there
function frame(outline) {
  const m = outline.length, th = new Float64Array(m), st = [0], turn = new Float64Array(m), at = i => outline[(i + m) % m];
  for (let i = 0; i < m; i++) { const a = at(i - 2), b = at(i + 2); th[i] = Math.atan2(b[1] - a[1], b[0] - a[0]); st.push(st[i] + Math.hypot(at(i + 1)[0] - at(i)[0], at(i + 1)[1] - at(i)[1])); }
  for (let i = 1; i < m; i++) th[i] += Math.round((th[i - 1] - th[i]) / (2 * Math.PI)) * 2 * Math.PI;
  const len = st[m], total = 2 * Math.PI, ext = i => th[(i + m) % m] + total * Math.floor(i / m), h = len / m;
  for (let i = 0; i < m; i++) { let a = 0; for (let k = 1; k <= 4; k++) a += ext(i + k) - ext(i - k); turn[i] = Math.abs(a) / (20 * h); }     // curvature
  const dens = new Float64Array(m + 1); for (let i = 0; i < m; i++) { let g = 0; for (let k = -3; k <= 3; k++) g = Math.max(g, turn[(i + k + m) % m]); dens[i + 1] = dens[i] + (st[i + 1] - st[i]) * clamp(g / .06, 1 / 1.7, 1 / .3); }
  const M = Math.ceil(dens[m]), F = { m: M, len, x: [], y: [], nx: [], ny: [], s: [], rho: [] };
  for (let k = 0, i = 0; k < M; k++) {
    const v = k * dens[m] / M; while (dens[i + 1] <= v) i++;
    const f = (v - dens[i]) / (dens[i + 1] - dens[i]), a = at(i), b = at(i + 1), t = (ext(i - 1) + 2 * ext(i) + ext(i + 1)) / 4 * (1 - f) + (ext(i) + 2 * ext(i + 1) + ext(i + 2)) / 4 * f;
    F.x.push(a[0] + (b[0] - a[0]) * f); F.y.push(a[1] + (b[1] - a[1]) * f); F.nx.push(-Math.sin(t)); F.ny.push(Math.cos(t)); F.s.push(st[i] + (st[i + 1] - st[i]) * f);
  }
  for (let i = 0; i < M; i++) {
    let k = 0; for (let j = 0; j < M; j++) { const vx = F.x[j] - F.x[i], vy = F.y[j] - F.y[i], q = vx * vx + vy * vy; if (q > .5) k = Math.max(k, (vx * F.nx[i] + vy * F.ny[i]) / q); }
    F.rho.push(1 / Math.max(2 * k, 1e-3));
  }
  return F;
}
// Lower envelope along the outline, then smoothed over about `r` mm, so edge widths change gradually
function ease(F, a, r) {
  const near = (i, f) => { for (const d of [-1, 1]) for (let k = d > 0 ? 1 : 0; k < F.m; k++) { const j = ((i + d * k) % F.m + F.m) % F.m, g = Math.abs(F.s[j] - F.s[i]), q = Math.min(g, F.len - g); if (q > 2.4 * r) break; f(j, q); } };
  const low = a.map((_, i) => { let v = a[i]; near(i, (j, q) => { if (q < r) v = Math.min(v, a[j]); }); return v; });
  return low.map((_, i) => { let v = 0, w = 0; near(i, (j, q) => { const k = Math.exp(-2 * q * q / (r * r)) * (Math.abs(F.s[(j + 1) % F.m] - F.s[j]) % (F.len / 2)); v += k * low[j]; w += k; }); return v / w; });
}

// The Strandberg heel, measured on the real guitars. Bolted: a flat facet, tilted 1 in 9 towards the neck and the treble side, with soft walls at both cutaways and a wide roll-over round the tongue.
// Glued: a scoop from high on the bass side to low on the treble side. lift: how far the back rises, roll: width of the rounding round the tongue, lines: where the mesh needs extra points, room: how much of the thickness the rounding may take
function heelOf(s, L) {
  const long = s.joint === 'neck-through', half = L.halfAt(230), g = half - 26.7, across = (x, Y) => .492 * x + .873 * Y - 204.5;
  const roll = (x, Y) => Y < 150 ? 0 : x > -8 ? (1 - ss(36 + g, 48 + g, x)) * (6 + 3 * ss(168, 210, Y) + 4 * ss(240, 260, Y)) : (1 - ss(40 + g, 56 + g, -x)) * (4.8 + 3 * ss(234, 250, Y) + 5.2 * ss(246, 261, Y));
  if (GLUED[s.joint]) {
    const from = Math.max(long ? -108 : -90, 1 + Math.max(...L.covers[0].outline.map(p => across(...p)))), to = Math.max(-5, from + 60);     // the control cover needs a flat seat
    return { roll, lines: [], room: long ? .64 : .2, lift: (x, Y) => GLUED[s.joint] * (1 - ss(half - 14, half + 95, Math.abs(x)) * (long ? .55 : .4)) * ss(from, to, across(x, Y)) };
  }
  const corner = (a, b, r) => a > r && b > r ? Math.min(a, b) : r - Math.hypot(Math.max(r - a, 0), Math.max(r - b, 0)), falls = (x, Y) => .573 * x + .819 * (Y - 145);
  const walls = (x, Y) => Math.min(corner(falls(x, Y), x + 58.5 + g, 12), corner(Y - 143.5, .669 * (Y - 148) - .743 * (x - 38 - g), 12));
  // along the rounded corner of two lines, each given as u x + v Y = c
  const bend = ([u, v, c], [U, V, C], wall) => Array.from({ length: 19 }, (_, i) => { const q = Math.cos(i * Math.PI / 36), r = Math.sin(i * Math.PI / 36), a = c + 12 - 12 * q, b = C + 12 - 12 * r, d = u * V - v * U, x = q * u + r * U, y = q * v + r * V, l = Math.hypot(x, y); return [(a * V - b * v) / d, (u * b - U * a) / d, x / l, y / l, 2.7, wall]; });
  return { roll, room: .4, lift: (x, Y) => { const a = .11 * ramp(falls(x, Y), 3); return Math.max(0, a - ramp(a - .5 * ramp(walls(x, Y), 3), 1.2)); }, lines: [
    ...Array.from({ length: 20 + g / 3.3 }, (_, i) => [18 - 3.3 * i, 132.4 + 2.31 * i, .573, .819, 2.7]), ...bend([.573, .819, 118.76], [1, 0, -58.5 - g], 5), ...Array.from({ length: 44 }, (_, i) => { const y = 201 + .7 * g + (i >> 1) * 2; return i % 2 ? [.206 * (y - 145) - 66.9 - 1.144 * g, y, .98, -.2, 2.7] : [-58.5 - g, y, 1, 0, 2.7]; }),      // top and foot of the wall
    ...Array.from({ length: 13 + g / 2 }, (_, i) => [-6 + 2 * i, 143.5, 0, 1, 2.7, 6]), ...bend([0, 1, 143.5], [-.743, .669, 70.78 - .743 * g], 8), ...Array.from({ length: 10 }, (_, i) => [38 + g + 1.5 * i, 148 + 1.67 * i, -.743, .669, 2.7, 11])] };
}
// Behind a headless bridge the top of the Kyber is scooped out, so that one can reach the tuners. dip: [Y of its edge in the middle, slant, depth, where the edge starts to bend down to the corners of the tail]. dipAt: depth at (x, Y), the same as in finish.js
const DIP = 28, dipEdge = ([Y0, slope, , half], x, Y) => { const u = Math.max(Math.abs(x) - half, 0), k = x < 0 ? .0307 : .0217; return (Y - Y0 - slope * x + k * u ** 1.7) / Math.sqrt(1 + 2.89 * k * k * u ** 1.4); };
const dipAt = (dip, x, Y) => dip[2] * Math.sin(clamp(ramp(-dipEdge(dip, x, Y), .5) / DIP, 0, 1) * Math.PI / 2);

let last = {};
export function bodySurface(s, L) {
  const J = L.jack.type === 'back' && L.jack, key = [L.outlineKey, s.edges, s.edges !== 'original' && s.edgeSize, s.armCut, s.bellyCut, s.joint, L.covers.map(c => c.outline), J && [J.x, J.Y], L.bolts].join(); if (last.key === key) return last.surf;
  const e = L.more * 4.4625, { arm, arm2, belly: hollow, high, through } = CARVE[s.shape], line = p => p.length > 4 && p[2] < 2, out = ([x, Y, r, ...q]) => [x + Math.sign(r < 2 ? x : x + r) * e, Y, r, ...q], arms = [arm, arm2].filter(Boolean).map(out), facets = (FACETS[s.shape] || []).map(([q, ...P]) => [q, ...P.map(out)]), folded = !!hollow[1].length, belly = folded ? [hollow[0], ...hollow.slice(1).map(out)] : out(hollow), thin = THIN[s.shape], taper = TAPER[s.shape], fender = /caster$/.test(s.shape), F = frame(L.outline), edges = edgesOf(s), sculpted = edges === 'sculpted', heel = /boden|salen/.test(s.shape) && heelOf(s, L);
  const dip = [(L.g.tail?.Y || 0) + 1, L.g.slope, s.shape === 'kyber' && L.less ? 17 : 0, 30 + e], dipped = dip[2] > 0;
  // how far beyond a line or inside a circle; planes that start there and meet
  const beyond = ([a, b, u, v]) => (x, Y) => (x - a) * u + (Y - b) * v, within = ([a, b, r]) => (x, Y) => r - Math.hypot(x - a, Y - b), side = p => (line(p) ? beyond : within)(p), soften = (at, soft) => (x, Y) => ramp(at(x, Y), soft);
  const meet = ([q, ...P]) => { const f = P.map(p => { const g = soften(side(p), p.at(-1)); return (x, Y) => p.at(-2) * g(x, Y); }); return (x, Y) => f.reduce((v, g) => v + g(x, Y) ** q, 0) ** (1 / q); };
  // a contour: `depth` deep where the body reaches farthest beyond its line
  const cut = (f, depth) => { if (!+depth) return () => 0; const k = depth / Math.max(...L.outline.filter(p => !high || p[1] < high[1]).map(p => f(...p))); return (x, Y) => k * f(x, Y); };
  const armCuts = arms.map(a => cut(soften(beyond(a), a[4]), s.armCut)), armAt = (x, Y) => armCuts.reduce((v, f) => v + f(x, Y), 0);
  const planes = facets.map(F => { const f = meet(F), sg = Math.sign(F[1][0]); return (x, Y) => x * sg > 0 ? f(x, Y) : 0; }), facetAt = planes.length ? (x, Y) => ss(31 + e, 38 + e, Math.abs(x)) * planes.reduce((v, f) => v + f(x, Y), 0) : () => 0;      // the tongue under the neck stays flat
  const waist = cut(folded ? meet(belly) : soften(within(belly), belly[3]), s.bellyCut), slant = taper && meet([1, taper]), taperAt = (x, Y) => slant(x, Y) * (1 - ss(36 + e, 72 + e, x));
  const top0 = (x, Y) => { const u = sculpted ? Math.max(0, Math.abs(x) - 55) : 0; return -(u * u * u / (u + 40) / 2800) - armAt(x, Y) * (high ? 1 - ss(...high, Y) : 1) - (dipped ? dipAt(dip, x, Y) : 0) - facetAt(x, Y); };
  const bellyAt = heel || /^y/.test(s.shape) ? (x, Y) => { const v = waist(x, Y); return v - ramp(v - (BODY_T - 9 + top0(x, Y)), 2); } : waist;      // on a slim waist the belly cut gives way where both contours are deep: 9 mm of wood stay
  const rise = heel ? heel.lift : thin ? (x, Y) => thin * ss(172, 262, Y) * (1 - ss(45, 75, Math.abs(x))) : taper ? (x, Y) => Math.cbrt(facetAt(x, Y) ** 3 + taperAt(x, Y) ** 3) : facetAt, back0 = (x, Y) => -BODY_T + Math.cbrt(bellyAt(x, Y) ** 3 + rise(x, Y) ** 3);
  // lines along the contours, where the mesh needs extra points: [x, Y, direction across, half the width of the soft edge, how far a wall goes on beyond it]
  const arc = ([x, Y, r, k]) => Array.from({ length: Math.round(r * 1.26) }, (_, i) => { const t = i / r / 1.26 * 2 * Math.PI, c = Math.cos(t), q = Math.sin(t); return [x + r * c, Y + r * q, c, q, k]; });
  const creases = { top: s.armCut ? arms.flatMap(a => Array.from({ length: 70 }, (_, i) => { const t = i * 5 - 150; return [a[0] - a[3] * t, a[1] + a[2] * t, a[2], a[3], a[4]]; })) : [], back: [...+s.bellyCut && !folded ? arc(belly) : [], ...heel ? heel.lines : []] };
  // where planes start, and where they meet
  const seams = ([q, ...P], ...lists) => {
    const f = P.map(p => { const g = side(p); return (x, Y) => p.at(-2) * g(x, Y); }), seen = (p, ...but) => f.every((g, k) => but.includes(k) || (q < 0 ? g(...p) > -.6 : g(...p) < .6)), sg = Math.sign(P[0][0]), add = (...p) => p[0] * sg >= 0 && lists.forEach(l => l.push(p));      // each on its own side of the body
    P.forEach((p, i) => {
      const [x, Y, u, v] = p, soft = p.at(-1); if (line(p)) for (let t = -200; t < 200; t += 2.5) { const at = [x - v * t, Y + u * t]; if (seen(at, i)) add(...at, u, v, soft); } else for (const [X, Z, c, w] of arc(p)) if (seen([X, Z], i)) add(X, Z, c, w, soft);
      for (let j = i + 1; j < P.length && q !== -1; j++) {
        const [X, Z, U, V] = P[j], a = p.at(-2), b = P[j].at(-2), d = u * V - v * U, m = x * u + Y * v, n = X * U + Z * V, ox = (m * V - n * v) / d, oy = (u * n - U * m) / d; let gx = a * u - b * U, gy = a * v - b * V; const l = Math.hypot(gx, gy); gx /= l; gy /= l;      // where both are 0, and the direction across the line on which they meet
        const way = Math.sign(-gy * u + gx * v); for (let t = 2; t < 140; t += 2.5) { const at = [ox - gy * t * way, oy + gx * t * way], h = f[i](...at); if (f.every((g, k) => k === i || k === j || (q < 0 ? g(...at) > h : g(...at) < h))) add(...at, gx, gy, q < 0 ? Math.max(1, t * .22) : 1.2); }
      }
    });
  };
  for (const F of facets) seams(F, creases.top, creases.back);
  if (folded && +s.bellyCut) seams(belly, creases.back); if (taper) seams([1, taper], creases.back);
  if (dipped) for (let x = -150 - e; x < 130 + e; x += 2) { let Y = dip[0]; for (let k = 0; k < 9; k++) Y -= dipEdge(dip, x, Y); const u = dipEdge(dip, x + .1, Y) * 10, l = Math.hypot(u, 1); creases.top.push([x, Y, u / l, 1 / l, 1.4, 5]); }
  // Distance from the flat seats that the edge treatment must not reach: covers and neck plate on the back; round the neck pocket the body is square
  const away = P => (x, Y) => { let q = Infinity; P.forEach((a, i) => { const b = P[(i + 1) % P.length], u = b[0] - a[0], v = b[1] - a[1], t = clamp(((x - a[0]) * u + (Y - a[1]) * v) / (u * u + v * v || 1), 0, 1); q = Math.min(q, Math.hypot(x - a[0] - u * t, Y - a[1] - v * t)); }); return q - 1; };
  const N = L.neckPlate, box = q => q && [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [(q.x || 0) + x * q.w / 2, q.Y + y * q.h / 2]), seats = [...L.covers.map(c => c.outline), box(N), box(L.battery)].filter(Boolean).map(away);
  if (!N && !heel && L.bolts.length) { const f = away(L.bolts); seats.push((x, Y) => f(x, Y) - L.recess); }
  if (heel) seats.push((x, Y) => Math.min(...L.bolts.map(b => Math.hypot(x - b[0], Y - b[1]) - 2.5)));
  if (J) { const c = Math.cos(J.angle), q = Math.sin(J.angle), r = J.width / 2, m = J.length / 2 - r; seats.push((x, Y) => { const a = (x - J.x) * c + (Y - J.Y) * q, b = (Y - J.Y) * c - (x - J.x) * q; return Math.hypot(a - clamp(a, -m, m), b) - r - 4; }); }
  const bass = isBass(s), lap = bass ? L.halfAt(L.tongue) + 1.5 : 29.5 + (L.n - 6) * 5.3, pocket = (x, Y) => heel ? (L.less && Math.abs(x) < 5.25 * L.n + 8.75 && Y < -20 ? 2 : Infinity) : Math.abs(x) < lap && Y > (fender ? 198 : L.round || bass ? L.end : 196) ? .8 : Infinity;      // on a Strandberg a headless bridge sits at the edge of the tail
  const tongue = heel ? heel.roll : (x, Y) => thin ? 8 * ss(176, 214, Y) * (1 - ss(40, 56, Math.abs(x))) : 0, least = heel ? 1.5 : .8, share = heel ? heel.room : .4;
  const brow = L.round ? (x, Y) => Y < 150 ? 0 : 11 * (1 - ss(6, 32, Math.abs(x) - L.halfAt(Y))) : () => 0;      // the top falls off beside the neck
  const plateEdge = (x, Y) => fender && Y > 184 ? (N ? 1.6 : 3) + .8 * Math.max(0, Math.abs(x) - 32) : Infinity;      // the edge is tight round the heel of a Strat or Tele and widens away from it
  const rail = (w0, a0, base, seat, extra = () => 0) => {
    const more = F.x.map((x, i) => extra(x, F.y[i])), w = ease(F, F.rho.map((r, i) => Math.min(Math.max(w0, more[i]), (more[i] > w0 ? .95 : .82) * r, Math.max(least, seat(F.x[i], F.y[i])))), 6).map((v, i) => Math.min(v, .95 * F.rho[i]));
    const room = F.x.map((x, i) => (more[i] > w0 ? share : .3) * (top0(x, F.y[i]) - back0(x, F.y[i])));
    return { w, a: w.map((v, i) => cap(a0 * (v / w0) ** (sculpted ? .5 : 1), room[i], .4)), w0, a0, base, P: profile(edges === 'beveled' && base === back0 ? 'rounded' : edges, w0, a0) };
  };
  const [tw, ta, bw, ba] = edgeOf(s), up = rail(tw, ta, top0, pocket, brow), down = rail(bw, ba, back0, (x, Y) => Math.min(plateEdge(x, Y), ...seats.map(f => f(x, Y))), tongue);
  // Nearest point of the outline: signed distance (positive inside) and position along the rails
  const nearest = (x, Y) => {
    let b = Infinity, i = 0, f = 0;
    for (let k = 0; k < F.m; k++) { const l = (k + 1) % F.m, ex = F.x[l] - F.x[k], ey = F.y[l] - F.y[k], t = clamp(((x - F.x[k]) * ex + (Y - F.y[k]) * ey) / (ex * ex + ey * ey), 0, 1), dx = x - F.x[k] - ex * t, dy = Y - F.y[k] - ey * t, q = dx * dx + dy * dy; if (q < b) { b = q; i = k; f = t; } }
    const l = (i + 1) % F.m, px = F.x[i] + (F.x[l] - F.x[i]) * f, py = F.y[i] + (F.y[l] - F.y[i]) * f;
    return { i, d: Math.sqrt(b) * Math.sign((x - px) * F.nx[i] + (Y - py) * F.ny[i]), at: a => a[i] + (a[l] - a[i]) * f };
  };
  const drop = (r, x, Y) => {
    const q = nearest(x, Y), d = Math.max(0, q.d) / q.at(r.w) * r.w0, P = r.P; if (d >= P.at(-1)[0]) return 0;
    let j = 1; while (P[j][0] < d) j++; const t = (d - P[j - 1][0]) / (P[j][0] - P[j - 1][0]); return (P[j - 1][1] + (P[j][1] - P[j - 1][1]) * t) / r.a0 * q.at(r.a);
  };
  const surf = { top: (x, Y) => top0(x, Y) - drop(up, x, Y), back: (x, Y) => back0(x, Y) + drop(down, x, Y), facet: back0, dist: (x, Y) => nearest(x, Y).d, near: nearest, key, creases, dip, arms: through && +s.armCut ? arms.map(a => [a[2], a[3], -a[0] * a[2] - a[1] * a[3], s.armCut / ramp(Math.max(...L.outline.map(p => beyond(a)(...p))), a[4])]) : [], armAt, frame: F, rails: { top: up, back: down } };
  last = { key, surf }; return surf;
}
