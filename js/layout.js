// Every shared position, in mm. Seen from the front of a right-handed guitar:
// X bass (-) to treble (+), Y up towards the nut (0 = the saddles; they sit g.dy lower on a headless guitar), Z towards the viewer (0 = flat body top).
import { opt, geometry, pickupKinds, rearRouted, headless, isBass, fretless, normalise } from './data.js';
import { SHAPES, GUARDS } from './shapes.js';
import { headLayout, tipLayout, fillet, spline } from './head.js';
export const BODY_T = 44, BOARD_T = 6;                  // body thickness, fretboard thickness
export const INCH = 25.4;
const WIRE = { w: 2.62, h: 1.22 }, GAUGES = [46, 36, 26, 17, 13, 10], LOW = [62, 46, 36, 26, 17, 13], HEEL = 187.4;   // medium jumbo wire; string gauges, also of a baritone; where the heel of a Strat or Tele neck ends
const LOWER = [59, 74, 90];                               // gauges of the seventh to ninth string
const BASS = [130, 105, 85, 65, 45, 32];                  // of a bass: four strings are the second to fifth
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, sag = (x, r) => r - Math.sqrt(r * r - x * x);

// ---- positions measured on the real guitars. knobs: volume, tone, second tone. sw: middle of the selector and the angle of its slot from +X ----
// more: knobs when there are three or four, high: the selector beside four. cover: corners of the rear cover as [x, Y, radius], or points of a smooth curve as [x, Y], and its screws; up: the one with room for a selector, round: a second one behind the selector. back: middle and turn of an angled jack on the back. bolts: in ferrules, plate: middle of a square neck plate. Of the basses also bass: height of their pickups in each layout, of a P its half under the low strings, battery: middle of its box, heel: how far the fretboard reaches at most, ramp: a slanted end of the fretboard (Y and slope) and the step for the fingers after it
const SPOTS = {
  stratocaster: { knobs: [[55.5, 32], [95.5, 10], [129.5, -19]], sw: [98.8, 54.5, -.86], minis: [[118, 18], [74, 54]], pins: [[-101, 318, -.42], [0, -142.5, Math.PI]], side: [146, -86], bridgePu: [40.5, -.188], middle: 98, neck: { single: 158.7, humbucker: 152 } },
  telecaster: { knobs: [[93, -2.5], [93.5, -65.5]], sw: [92.5, 37.5, Math.PI / 2], minis: [[64, 26], [64, 4]], pins: [[-86, 263, -.32], [0, -150.3, Math.PI]], side: [146, -92], bridgePu: [40, -.29], middle: 98, neck: { single: 159, humbucker: 152 } },
  rg: { knobs: [[76.5, 30], [134, -20], [105, 3]], sw: [103.5, 60, -.81], minis: [[110, 27], [86, 2]], pins: [[-113, 337, -.46], [0, -153.5, Math.PI]], side: [140, -100], bridgePu: [40.5, -.188], middle: 95, neck: { single: 158, humbucker: 146 } },
  boden: { knobs: [[75, 4], [126, 9.5]], more: [[69, 3], [98, 6], [127, 9.5], [92, 34]], sw: [95, 56, 2.03], high: [95, 90, 2.03], minis: [[68, 62], [63, 80]], pins: [[-131, 282, 0, 1], [-76, -120, Math.PI - .1]], side: [127, -21], back: [-82, -36, .82], bridgePu: [45, 0], middle: 92, neck: { single: 148, diagonal: 141, humbucker: 136.5 },
    cover: { plate: [[90.7, 96, 14], [52, 96, 14], [52.5, -30, 4], [72, -48, 5], [139, 5.8, 13]], screws: [[57, 82], [123, 26], [57, -19], [81, -33]] } },
  salen: { knobs: [[65, 12], [115, 12]], more: [[65, 14], [92.5, 17], [120, 11], [89, 48]], sw: [85, 62, 2.07], high: [85, 90, 2.07], minis: [[64, 44], [59, 62]], pins: [[-106, 276, 0], [-87, -111, Math.PI - .1]], side: [120, -16], back: [-84, -36, .82], bridgePu: [45, 0], middle: 92, neck: { single: 148, diagonal: 141, humbucker: 135 },
    cover: { plate: [[86.6, 96.5, 14], [49, 96.5, 14], [49, -26, 4], [69, -45, 5], [133.6, 7.5, 12]], screws: [[53.5, 84], [117.5, 28], [53, -16], [77, -29]] } },
  kyber: { knobs: [[124, -14], [112, -62]], more: [[118, 6], [124, -20], [116, -46], [92, -58]], sw: [98, 17, -.86], high: [102, 32, -.86, 3], minis: [[90, 50], [76, 66]], pins: [[-120, 292, 0, 1], [95, -88, Math.PI + .12]], side: [150, -40], back: [-84, -44, .82], bridgePu: [38.5, 0], middle: 86, neck: { single: 146, diagonal: 140, humbucker: 130 },
    cover: { plate: [[81.9, 67.4], [67.6, 62], [59.7, 51.1], [57.9, 35], [58, 17.4], [58.4, -.4], [58.8, -18.3], [59.4, -36.2], [65.4, -50.1], [74.6, -59.8], [86.6, -66.6], [102, -64.3], [112.5, -55.6], [120.7, -44.8], [126.7, -32.4], [130.2, -17.8], [130.3, -.5], [126, 15.4], [119.6, 28.5], [112.7, 41.2], [105.4, 53.5], [96, 63.3]], screws: [[79.6, 63.1], [62.4, .5], [127.1, -2.6], [91.9, -63.1]] }, bolts: [[-17, 216], [14, 204], [-18, 172], [18, 172]] },
  y1: { knobs: [[96, -10], [115.5, -63]], more: [[86, 16], [97, -12], [108, -40], [119, -66]], sw: [113, 202.7, .95], minis: [[90, 38], [137, -45]], pins: [[-61, -126, -2.44], [-72, 178, 0, 1]], side: [160, -42], back: [-129, -136, .706], bridgePu: [45, 0], middle: 100, neck: { single: 160, diagonal: 156, humbucker: 150 }, plate: 209.3, bolts: [[-17, 234], [14, 226], [-18, 186], [18, 186]],
    cover: { plate: [[72, 59.3, 14], [72, -72, 8], [160, -72, 10], [135.5, -8, 25], [96.4, 59.3, 12]], screws: [[77.3, 41], [121, 11.3], [80, -62], [148, -62]] }, round: { at: [113, 202.7], r: 28.7, screws: [[107.7, 227], [138.3, 195.7], [96, 184.7]] } },
  y2: { knobs: [[90, 18.5], [112, -35.5]], more: [[84, 22], [101, -8], [118, -38], [103, -70]], sw: [93, 57, -1.2], minis: [[78, -20], [82, -58]], pins: [[.7, -160, -3.08], [-86, 247, -.17]], side: [155, -104.7], bridgePu: [40, 0], middle: 92, neck: { single: 152, diagonal: 144, humbucker: 140 },
    cover: { plate: [[73.5, 32, 15], [69.5, -116, 16], [131, -107, 10], [139.5, -40, 9], [107.5, 32, 9]], screws: [[79.7, 15.7], [122, -19], [84.7, -109.5]] }, up: { plate: [[72, 90, 14], [69.5, -116, 16], [131, -107, 10], [139.5, -40, 9], [100, 90, 13]], screws: [[77, 75], [122, -19], [84.7, -109.5]] }, bolts: [[-22, 226], [20.5, 225.5], [-23, 180], [20, 179.5]] },
  y3: { knobs: [[73, 24], [99, -8], [124, -40], [86, -60]], sw: [95.5, 42, -.79], minis: [[72, -16], [98, -42]], pins: [[0, -143.8, Math.PI], [-120.3, 271, 0, 1]], side: [151, -85.7], bridgePu: [43, 0], middle: 82, neck: { single: 146, diagonal: 138, humbucker: 119, hsh: 130 },
    cover: { plate: [[48.3, -23.3], [48.3, 20], [48.7, 56.7], [51.7, 71.7], [59, 78.3], [70, 80.7], [81.7, 77.7], [93.3, 68.3], [106.7, 53.3], [120, 33.3], [131.7, 13.3], [141, -8.3], [146, -30], [146.7, -46.7], [143.3, -66.7], [135, -83.3], [123.3, -96.7], [110, -104.3], [95, -107.7], [80, -106.7], [65, -99.3], [55, -90], [48.9, -74]], screws: [[55.7, 66.3], [127.7, 3.3], [58, -34.3], [87.3, -100.3]] }, bolts: [[-26, 225.5], [5, 213], [22.3, 183.3], [-28, 181.3]] },
  y4: { knobs: [[108, 75], [116, 25], [94, -23]], more: [[106, 82], [116, 47], [114, 11], [94, -23]], minis: [[84, 10], [80, 45]], pins: [[-105, 446.3, -.11], [-.3, -68.3, Math.PI]], side: [138.8, -18.9], bass: { pj: [149, 60], p: [149], jj: [152, 60], soap2: [130, 50], soap: [88] }, battery: [80, 140], heel: 259, plate: 302, bolts: [[-17, 327], [17, 327], [-17, 279], [17, 279]],
    cover: { plate: [[126, 93, 14], [92, 93, 14], [77, -36, 13], [104, -40, 13], [136, 20, 18]], screws: [[97, 83], [125, 17], [86, -29]] } },
  y5: { knobs: [[84, 73], [101, 47], [91, 17], [104, -8]], minis: [[70, 45], [68, -4]], pins: [[-100.7, 403.3, -.3], [-65, -64.4, Math.PI - .243]], side: [125.3, -29.7], bass: { pj: [124, 40], p: [124], jj: [126, 40], soap2: [115.5, 36.5], soap: [76] }, battery: [73, 148], ramp: { Y: 181, slope: .438, len: 20, drop: 3 }, bolts: [[-24, 258], [17, 223], [-24, 205], [22, 172], [-24, 155]],
    cover: { plate: [[72, 98, 9], [59, 87, 10], [68, -30, 9], [83, -43, 10], [128, -22, 13], [127, 32, 13], [90, 92, 13]], screws: [[64, 79], [110, 49], [81, -37]] } },
};
// Bass pickups after Seymour Duncan's drawings, by the number of strings. p: middle and length of the two halves, how many rods each has and from rod to rod. j: at the neck and at the bridge: length, middle of the ears and from pair to pair. soap: length and from screw to screw
const BASS_PU = {
  4: { p: [[-19.05, 57.1, 4, 9.8], [19.05, 57.1, 4, 9.8]], j: [[92.2, 18.9, 18.7], [94.7, 19.9, 19.7]], soap: [89.6, 82.6] },
  5: { p: [[-17.1, 71.4, 6, 8.5], [25.55, 56.6, 4, 8.5]], j: [[100.8, 23.4, 17.5], [103.6, 24.4, 17.5]], soap: [102.3, 95] }, 6: { soap: [114.8, 108] },
};
// How many strings the guitar had that an outline was traced from. Each one more moves the sides 4.5 mm apart
const TRACED = { y2: 7, y3: 7, y4: 4, y5: 5 };
// The tail notch of a Strandberg body is rebuilt between its two walls, both measured on real guitars: its edge follows the line where the tuners start, flat on a fixed scale and slanted on a multiscale.
// cut: control points it replaces, r: corner radii. With a headstock there is no notch: a gentle curve joins its two ends
const NOTCH = {
  boden: { cut: [234, 296], sweep: 302, bass: [[-53.2, -106.5], [-49.7, -95], [-42.9, -70]], treble: [[47.3, -54], [51.6, -65], [54.4, -69.2], [57.4, -71.5], [60.8, -72.1], [64.2, -71.2], [67.2, -69]], r: [13.5, 9] },
  salen: { cut: [199, 254], sweep: 266, bass: [[-59, -104.5], [-55.2, -95], [-48.4, -70]], treble: [[42.9, -50], [46.2, -59], [48, -62]], r: [17, 8] },
};
export function bodyOutline(shape, n, tail) {
  const N = NOTCH[shape], k = n - (TRACED[shape] || 6), wide = ([x, Y]) => [x * (1 + .012 * k) + Math.sign(x) * k * 5.25 * ss(0, 24, Math.abs(x)) * .85, Y]; let P = pairs(SHAPES[shape]); if (!k && !N) return spline(P.flat());
  P = P.map(wide); if (!N) return spline(P.flat());
  if (!tail) {                                                             // with a headstock: one sweep from the lowest point of the bass side into the curve below the treble horn
    let i = N.cut[0]; while (P[i - 1][1] < P[i][1]) i--;
    const a = P[i], b = P[N.sweep], c = P[N.sweep + 2], l = 45 / Math.hypot(c[0] - b[0], c[1] - b[1]), p = [a, [a[0] + 78, a[1] + 3], [b[0] - l * (c[0] - b[0]), b[1] - l * (c[1] - b[1])], b];
    return spline([...P.slice(0, i + 1), ...Array.from({ length: 11 }, (_, k) => { const t = (k + 1) / 12, w = [(1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3]; return [0, 1].map(m => w.reduce((v, x, q) => v + x * p[q][m], 0)); }), ...P.slice(N.sweep)].flat());
  }
  const bass = N.bass.map(wide), treble = N.treble.map(wide), corner = ([x0, y0], [x1, y1], r) => { const m = (x1 - x0) / (y1 - y0), x = (x0 + m * (tail.Y - y0)) / (1 - m * tail.slope); return [x, tail.Y + tail.slope * x, r]; };
  const line = [bass[1], corner(bass[1], bass[2], N.r[0]), corner(treble[0], treble[1], N.r[1]), treble[1]].map(q => q.length < 3 ? [...q, 0] : q);
  return spline([...P.slice(0, N.cut[0]), bass[0], ...fillet(line, 5), ...treble.slice(2), ...P.slice(N.cut[1])].flat());
}
// A Tele with its controls in the wood, measured on one of the owner's own: they sit further out than on the metal plate. With a selector the cover reaches further up
const REAR = { knobs: [[103, 2], [110, -65]], sw: [92.5, 36, Math.PI / 2], minis: [[86, -19], [90, -47]], cover: up => ({ outline: closed([[80, up ? 72 : 48.5, 14], [78.8, -107, 15], [141.8, -78.3, 12], [141.8, -19.1, 20], [105.7, up ? 72 : 48.5, 10]]), screws: [[86.5, up ? 64 : 30], [127.4, -3.7], [91.2, -92.8]] }) };
// Pickguard screws; they are left out where something else sits
const SCREWS = {
  stratocaster: [[-45.5, 210], [-50, 109], [-67, 58], [-50, 6.5], [35.7, 179], [111.5, 167], [118, 227], [105, 72.5], [128, 22], [139, -34.5], [50, 5]],
  telecaster: [[-35.5, 215], [-74, 144], [-74, 64], [60, 64], [114.5, 64], [117.5, 166.5], [122, 236], [37, 176]],
};
const hull = P => { P = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = Q => { const h = []; for (const p of Q) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(p); } return h.slice(0, -1); }; return [...half(P), ...half(P.reverse())]; };
const ring = ([x, Y], r, n = 36) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i * 2 * Math.PI / n), Y + r * Math.sin(i * 2 * Math.PI / n)]);
const pairs = a => Array.from({ length: a.length / 2 }, (_, i) => [a[2 * i], a[2 * i + 1]]);
const closed = (P, step = 4) => { const a = P[0], z = P.at(-1), m = [(a[0] + z[0]) / 2, (a[1] + z[1]) / 2, 0]; return fillet([m, ...P, m], step).slice(1); };      // closed polygon of [x, Y, radius]

export function layout(s) {
  const g = geometry(s), { n, dy } = g, bass = isBass(s), tele = s.shape === 'telecaster', rear = rearRouted(s), less = headless(s), spot = { bridgePu: [0, 0], neck: {}, ...SPOTS[s.shape], ...tele && rear ? REAR : {} };
  const BOARD_Z = 10 - (g.bridge.sunk || 0);                               // height of the fretboard: lower with a bridge in a recess
  const Yn = -g.nutY(), halfAt = Y => g.edge(-Y);                        // nut position (its middle on a multiscale); half width of the fretboard
  // Y of fret f at x: a straight line through the outer strings (0 is the nut)
  const fretAt = (f, x = 0) => { const a = g.fretY(f, 0), b = g.fretY(f, 1), xa = g.stringX(0, a), xb = g.stringX(1, b); return -(a + (b - a) * (x - xa) / (xb - xa)); };
  const endAt = (x = 0) => spot.ramp ? spot.ramp.Y + spot.ramp.slope * x : Math.min(fretAt(g.frets, x) - 5, spot.heel || HEEL), Ye = endAt(), end = Math.min(endAt(-halfAt(Ye)), endAt(halfAt(Ye)));      // where the fretboard ends, on a baritone with 22 frets well after the last one; the lowest point of that line
  // Radius of the fretboard at Y: a compound one grows evenly from the nut to the end, and on to the bridge. boardZ: height of the fretboard at (x, Y). A wide round one gets thicker, or too little of it would be left at the edges
  const rad = opt(s, 'radius'), radiusAt = Y => INCH * (rad.nut + (rad.end - rad.nut) * (Yn - Y) / (Yn - Ye)), crown = BOARD_Z + Math.max(0, sag(halfAt(Ye), radiusAt(Ye)) - 2.1), boardZ = (x, Y = end) => crown - sag(x, radiusAt(Y));
  const low = !bass && g.scale > 700, wire = fretless(s) ? 0 : WIRE.h, sizes = bass ? BASS.slice(n < 5 ? 1 : 0) : [...LOWER.slice(0, Math.max(0, n - 6)).reverse().map(v => v + 9 * low), ...low ? LOW : GAUGES];
  const strings = Array.from({ length: n }, (_, i) => {
    const u = i / (n - 1), yn = -g.nutY(u), ys = -g.saddleY(u), xn = g.stringX(u, -yn), xs = g.stringX(u, -ys), d = sizes[i] * .0254;
    const zn = boardZ(xn, yn) + wire + .3 + d / 2, zs = boardZ(xs, ys) + wire + 3.4 - u * .6 + d / 2;
    return { i, u, d, wound: bass || i < n - (low ? 2 : 3), nut: [xn, yn, zn], saddle: [xs, ys, zs], at: Y => { const t = (yn - Y) / (yn - ys); return [xn + (xs - xn) * t, Y, zn + (zs - zn) * t]; } };
  });
  const nut = { half: halfAt(Yn), bass: fretAt(0, -halfAt(Yn)), treble: fretAt(0, halfAt(Yn)), Y: Yn };
  const outline = bodyOutline(s.shape, n, g.tail), more = n - (TRACED[s.shape] || 6), e = more * 5.3, aside = ([x, ...q]) => [x + Math.sign(x) * e, ...q];      // aside: what belongs to a side moves out with it

  const G = GUARDS[s.shape];
  // pickups. angle: turn of the coil line from X, half: half the string spacing over the poles. style: see electronics.js
  const kinds = pickupKinds(s), br = g.bridge, guarded = s.guard !== 'none' && !!G, deep = k => k === 'humbucker' ? 19.5 : 11, ringed = guarded || s.mount === 'direct-mount' ? 0 : s.mount === 'metal-rings' ? 2 : 1, ears = k => k === 'humbucker' && ringed === 2 ? 6.5 : 0, wide = ringed === 1 ? 9 : ears(kinds[2]) * 2;      // how much further a ring reaches: towards the bridge with the corners of a metal one, and to the sides
  const turn = kinds[0] === 'single' && s.neckSlant === 'diagonal' ? .17 : 0;      // like on the owner's guitars: the bass end points at the bridge
  const fan = Math.atan2(fretAt(24, 30) - fretAt(24, -30), 60), reach = g.bridgeHalf + 8;      // turn of the 24th fret on a multiscale: the pickups follow it, the bridge one half as much
  const Yneck = Math.min(end - (kinds[0] === 'humbucker' ? [20.3, 22.6, 23.9][ringed] : 13) - 36 * Math.sin(turn) - (s.truss === 'wheel' ? 13 : 0), turn && spot.neck.diagonal || kinds[1] && spot.neck.hsh || spot.neck[kinds[0]] || 158);      // a wheel on the truss rod needs room
  const slant = kinds[2] === 'single' && (br.tele || s.shape !== 'rg') ? spot.bridgePu[1] : 0, Yb = br.tele ? spot.bridgePu[0] : Math.max(kinds[2] === 'single' || !!SPOTS[s.shape].cover || tele ? spot.bridgePu[0] - dy : 44, br.front - dy + deep(kinds[2]) + ears(kinds[2]) + 3.7 + (26 + wide) * Math.sin(Math.abs(slant)) + (reach + wide) * Math.max(0, g.slope - Math.tan(fan * .55)));
  const pickups = [['neck', Yneck, turn + fan * .7, 4.85], ['middle', Math.min(kinds[0] === 'single' ? Yneck - 21.6 - Math.sin(turn + fan * .08) * (34.2 + 7.5 * more) - (ringed === 1 ? 5 : 0) : 1e3, kinds[0] === 'single' && kinds[2] === 'single' ? spot.middle : (Yneck - deep(kinds[0]) - ears(kinds[0]) + Yb + deep(kinds[2]) + ears(kinds[2])) / 2), fan * .62, 5.05], ['bridge', Yb, slant + fan * .55, 5.2]]
    .map(([role, Y, angle, sp], i) => kinds[i] && { role, kind: kinds[i], x: 0, Y, angle, half: (n - 1) * sp, tele: tele && kinds[i] === 'single' && role !== 'middle' && (s.puLay === 'ss' || !/^(active|fishman)/.test(s.pu)) && (role === 'neck' || !!br.tele) }).filter(Boolean);
  if (bass) {
    const at = spot.bass[s.bpu], size = BASS_PU[n], one = (role, kind, Y, x) => ({ role, kind, x: 0, Y, angle: 0, ...x }), jazz = (role, Y) => { const [len, ear, sp] = size.j[+(role === 'bridge')]; return one(role, 'j', Y, { len, wid: 18.8, ear, half: (n - 1) * sp / 2 }); };
    if (s.bpu[0] === 's') pickups.push(...at.map((Y, i) => one(at[1] && !i ? 'neck' : 'bridge', 'soap', Y, { len: size.soap[0], wid: 38.4, screws: size.soap[1], half: g.bridgeHalf })));
    else { if (s.bpu[0] === 'p') pickups.push(...size.p.map(([x, len, rods, gap], i) => one('neck', 'p', at[0] - 29 * i, { x, len, wid: 27.7, rods, gap, half: g.bridgeHalf }))); if (s.bpu === 'jj') pickups.push(jazz('neck', at[0])); if (at[1]) pickups.push(jazz('bridge', at[1])); }
  }

  // controls
  const k = opt(s, 'controls').k, K = (s.shape === 'stratocaster' && (br.sunk || rear) ? [[61.5, 34], ...spot.knobs.slice(1)] : k > spot.knobs.length && spot.more || spot.knobs).map(aside), knobs = (k === 1 ? [K[0].map((v, i) => (v + K[1][i]) / 2)] : K.slice(0, k)).map(([x, Y]) => ({ x, Y })), [sx, sY, sa] = aside(spot.high && k >= (spot.high[3] || 4) ? spot.high : spot.sw || [0, 0, 0]), sw = { type: s.switch, x: sx, Y: sY, angle: sa };
  const minis = spot.minis.slice(0, opt(s, 'mini').k).map(aside).map(([x, Y]) => ({ x, Y }));
  // metal plate under the controls of a Tele
  const plate = tele && !rear ? { x: 93, Y: -8.5, half: 16.8, long: 80.5, screws: [[92.7, 67.5], [93.3, -83.7]] } : null;
  // spring cover on the back of a tremolo: middle and size. A headless one has its own, see less.js
  const tremCover = !br.arm || less ? null : br.lock || rear ? { x: 2, Y: 27, w: 74 + 10.5 * (n - 6), h: 126, r: 3 } : { x: 4, Y: 25, w: 94, h: 142, r: 7 };      // the narrow one leaves room for a control cover beside it
  // plate on the back of an EverTune, from the maker's drawing and photo
  const backPlate = br.id === 'evertune' ? { x: -1.5, Y: 19.4, w: 91.8 + 10.4 * (n - 6), h: 175.8, r: 6 } : null;
  // rear cover: measured ones, clear of those plates, on a Strat a hull round the controls
  const beside = d => ([x, Y, ...q]) => { const p = tremCover || backPlate; return aside([p && x > 0 ? Math.max(x, p.x + p.w / 2 + d - Math.sign(x) * e) : x, Y, ...q]); };
  const rg = s.shape === 'rg', C = s.switch !== 'none' && spot.up || spot.cover, W = rear && spot.round, cover = !rear ? null : tele ? REAR.cover(s.switch !== 'none') : C ? { outline: C.plate[0][2] ? closed(C.plate.map(beside(3))) : spline(C.plate.map(beside(3)).flat()), screws: C.screws.map(beside(9)) } : rg
    ? { outline: closed([[99, 91.5, 14], [53.5, 56.5, 5], [53.5, 17, 5], [134.5, -52, 8], [153, -40, 11], [151, 5, 70], [128, 55, 70]].map(aside)), screws: [[63, 61], [131, 28], [84, -1], [140, -46]].map(aside) }
    : { outline: hull([...K.map((p, i) => ring(p, i ? 19 : 14)), ring([87, 69], 14), ring([114, 40], 14)].flat()), screws: [[60, 21], [93, 74], [118, 45], [131, -29]] };
  // jack: the boat plate on the top of a Strat (angle of its long axis from +X), an angled cup on the bass side of the back (the plug leaves along its axis: up and towards the tail when the guitar is played), or on the edge nearest to this point
  const [jx, jY, ja] = aside(s.jack.startsWith('angled') ? spot.back : spot.side), jack = s.jack.startsWith('boat') ? { type: 'top', x: 94, Y: -58.5, angle: -.62, length: 86, width: 32 } : s.jack.startsWith('angled') ? { type: 'back', x: jx, Y: jY, angle: ja + Math.PI, length: 88, width: 31 } : { type: s.jack, x: jx, Y: jY };

  // pickguard, cut out round the neck pocket and the bridge
  const pocket = 28.4, heel = HEEL;                                        // half width of the neck pocket
  let guard = null;
  if (guarded) {
    const [a, b] = G.map(pairs), c = 1.6, [l, r] = [br.half[0] + c, br.half[1] + c], hum = pickups.find(p => p.role === 'bridge' && !p.tele), low = tele && !br.tele;
    const top = tele ? br.tele ? br.front + c : hum.Y + deep(hum.kind) + 3 : br.front + c, side = low ? 47 : null, edge = low ? 58.5 : a[0][1], open = low ? top > 58.5 : true;      // a Tele guard ends above a bridge without a plate
    const from = a.filter(p => !(p[1] < top && p[0] < (side ?? r) && p[1] < 60 && Math.abs(p[1] - edge) < 8)), to = b.filter(p => !(p[1] < top && p[0] > -(side ?? l) && Math.abs(p[1] - b.at(-1)[1]) < 8));
    const base = b.at(-1)[1], notch = open ? [[-(side ?? l), base], [-(side ?? l), top], [side ?? r, top], [side ?? r, tele ? 58.5 : a[0][1]]] : [];
    guard = { outline: [...from, [pocket, heel], [-pocket, heel], [-pocket, b[0][1]], ...to, ...notch], thickness: 2.3, screws: SCREWS[s.shape] };
  }
  const [x0, x1, y0, y1] = [Math.min(...outline.map(p => p[0])), Math.max(...outline.map(p => p[0])), Math.min(...outline.map(p => p[1])), Math.max(...outline.map(p => p[1]))];
  const FRAME = { x0: Math.min(-190, x0 - 15), y0: Math.min(-165, y0 - 15) }; FRAME.w = Math.max(190, x1 + 15) - FRAME.x0; FRAME.h = Math.max(355, y1 + 15) - FRAME.y0;      // region covered by the planar body textures
  const L = { s, n, g, INCH, BODY_T, BOARD_Z, BOARD_T, FRAME, outline, outlineKey: [s.shape, more, less && g.tail.Y.toFixed(2), g.slope.toFixed(4)].join(), halfAt, boardZ, fretAt, endAt, end, frets: g.frets, radiusAt, wire: WIRE, strings, nut, fan, less, more, pickups, knobs, switch: sw, minis, plate, covers: [cover, W && { outline: ring(aside(W.at), W.r, 72), screws: W.screws.map(aside) }].filter(Boolean), tremCover, backPlate, jack, guard, bridge: { ...br, saddles: strings.map(t => t.saddle), pitch: g.pitch }, ramp: s.truss !== 'wheel' && spot.ramp || null, battery: bass && s.bpu[0] === 's' ? (([x, Y]) => ({ x, Y, w: 42, h: 72 }))(aside(spot.battery)) : null };
  if (less) {                                                             // face: height of the wood the headpiece stands on. Its grooves are level, so it follows the lowest strings
    const xo = strings[0].nut[0], under = Math.min(1.2, sag(xo, radiusAt(Yn)) - sag(xo, 20 * INCH));
    L.head = tipLayout(s, n, nut); L.head.face = L.head.style === 'block' ? BOARD_Z - BOARD_T : Math.max(...strings.map(t => t.nut[2])) - (s.hpiece === 'hipshot-lowpro' ? 11.8 : 6.5) - under;
  } else { L.head = headLayout(s, n, nut); L.head.faceZ += BOARD_Z - 10; }
  L.heel = G ? heel : end + 2;                                             // the neck wood stops here inside the body, the fretboard may reach further
  L.flares = !!NOTCH[s.shape]; L.pocket = s.shape === 'y2' ? 16.5 : 19.9; L.round = s.shape === 'y3'; L.tongue = Math.max(...outline.filter(p => Math.abs(p[0]) < 26 && p[1] > end).map(p => p[1])); L.block = G || rg ? 262 : L.tongue + (L.flares ? 20 : 12);      // where the body ends under the neck, and where the block begins that the neck has in it. pocket: how far that block reaches below the fretboard. round: the neck has none, it keeps its shape to the end
  L.slotY = s.truss === 'slot' ? Math.min(209, fretAt(g.frets) - 7.4) : null;       // middle of the slot in the fretboard over the end of the truss rod
  L.wheelY = L.slotY ? L.slotY - 3.5 : endAt() - Math.abs(endAt(1) - endAt()) * 6.35 - 7.8;      // body end of the spoke wheel on the truss rod
  L.strapButtons = spot.pins.map(aside).map(([x, Y, angle, back]) => ({ x, Y, angle, back }));    // angle: turn from +Y, counter-clockwise. back: on the back of the horn
  // four neck bolts: under a square plate, or in ferrules or bare recesses placed like on the real guitars; none in a glued neck. recess: radius of these holes
  L.neckPlate = s.joint === 'neck-plate' ? { x: 0, Y: spot.plate || 218, w: 51.5, h: 64 } : null;
  const at = (u, Y) => [u * halfAt(Y), Y], by = clamp(end + 30, 172, 195); L.recess = s.joint === 'recessed-bolts' ? 5.6 : 7.2;
  L.bolts = !/plate|bolt/.test(s.joint) ? [] : L.neckPlate ? [1, -1].flatMap(v => [-19.3, 19.3].map(x => [x, L.neckPlate.Y + v * 25.5])) : NOTCH[s.shape] ? [at(.66, by), at(-.6, by), at(.36, 228), at(-.56, 229.5), ...n > 6 ? [at(-.58, (by + 229) / 2)] : [], ...n > 7 ? [at(.52, (by + 229) / 2)] : []] : (spot.bolts || (rg ? [[-17, 229], [15.5, 207], [-17, 171.5], [20.5, 171.5]] : [[-16, 243], [14, 228], [-17, 196], [18, 196]])).map(([x, Y]) => [x + Math.sign(x) * more * (more < 0 ? 4.5 : 2.6), Y]);
  L.top = nut.Y + L.head.length; L.bottom = y0;
  return L;
}

// Thumbnail of a body or headstock: its outline as seen when the guitar is played, neck to the right. outline: the options that show it
export function outlineSwatch({ outline, also }) {
  const L = layout(normalise({ ...also, ...outline })), head = !outline.shape, tip = outline.tip, c = Object.assign(document.createElement('canvas'), { width: 240, height: 160 }), g = c.getContext('2d');
  const pts = head || tip ? L.head.outline : L.outline, left = Math.min(...pts.map(p => p[0])), right = Math.max(...pts.map(p => p[0])), lo = Math.min(...pts.map(p => p[1])), hi = Math.max(...pts.map(p => p[1])), mid = (left + right) / 2, k = tip ? 1.9 : head ? .88 : Math.min(.43, 148 / (right - left));
  const from = head || tip ? L.nut.Y - (tip ? 30 : 26) : L.end, to = head || tip ? L.nut.Y : hi + 60, at = (x, Y) => [120 + (Y - (Math.min(lo, from) + Math.max(hi, head || tip ? to : hi + 20)) / 2) * k, 80 + (x - mid) * k];
  const shape = (P, fill) => { g.beginPath(); for (const p of P) g.lineTo(...at(...p)); g.closePath(); g.fillStyle = fill; g.fill(); };
  shape(pts, '#dcb67f'); g.lineWidth = 2; g.lineJoin = 'round'; g.strokeStyle = '#8a6a3f'; g.stroke();
  shape([[-L.halfAt(from), from], [-L.halfAt(to), to], [L.halfAt(to), to], [L.halfAt(from), from]], '#4b3326');
  if (head) for (const p of L.head.posts) { g.beginPath(); g.arc(...at(p.x, p.Y), 4.4, 0, 7); g.fillStyle = '#5a5c62'; g.fill(); }
  return c;
}
