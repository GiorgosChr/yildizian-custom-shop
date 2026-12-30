// Every shared position, in mm. Seen from the front of a right-handed guitar:
// X bass (-) to treble (+), Y up towards the nut (0 = the saddles), Z towards the viewer (0 = flat body top).
import { opt, geometry, pickupKinds, rearRouted } from './data.js';
import { SHAPES, GUARDS } from './shapes.js';
import { headLayout, fillet, spline } from './head.js';
export const BODY_T = 44, BOARD_T = 6;                  // body thickness, fretboard thickness
export const FRAME = { x0: -190, y0: -165, w: 380, h: 520 };          // region covered by the planar body textures
export const INCH = 25.4;
const WIRE = { w: 2.62, h: 1.22 }, GAUGES = [46, 36, 26, 17, 13, 10], LOW = [62, 46, 36, 26, 17, 13], HEEL = 187.4;   // medium jumbo wire; string gauges, also of a baritone; where the heel of a Strat or Tele neck ends

// ---- positions measured on the real guitars. knobs: volume, tone, second tone. sw: middle of the selector and the angle of its slot from +X ----
const SPOTS = {
  stratocaster: { knobs: [[55.5, 32], [95.5, 10], [129.5, -19]], sw: [98.8, 54.5, -.86], minis: [[118, 18], [74, 54]], pins: [[-101, 318, -.42], [0, -142.5, Math.PI]], side: [146, -86], bridgePu: [40.5, -.188], middle: 98, neck: { single: 158.7, humbucker: 152 } },
  telecaster: { knobs: [[93, -2.5], [93.5, -65.5]], sw: [92.5, 37.5, Math.PI / 2], minis: [[64, 26], [64, 4]], pins: [[-86, 263, -.32], [0, -150.3, Math.PI]], side: [146, -92], bridgePu: [40, -.29], middle: 98, neck: { single: 159, humbucker: 152 } },
  rg: { knobs: [[76.5, 30], [134, -20], [105, 3]], sw: [103.5, 60, -.81], minis: [[110, 27], [86, 2]], pins: [[-113, 337, -.46], [0, -153.5, Math.PI]], side: [140, -100], bridgePu: [40.5, -.188], middle: 95, neck: { single: 158, humbucker: 146 } },
};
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
  const g = geometry(s), { n } = g, tele = s.shape === 'telecaster', rear = rearRouted(s), spot = { ...SPOTS[s.shape], ...tele && rear ? REAR : {} };
  const BOARD_Z = 10 - (g.bridge.sunk || 0);                               // height of the fretboard: lower with a bridge in a recess
  const Yn = g.scale, halfAt = Y => g.edge(-Y);                          // nut position; half width of the fretboard
  const fretAt = f => -g.fretY(f), endAt = () => Math.min(fretAt(g.frets) - 5, HEEL), end = endAt();      // fretAt(f): Y of a fret (0 is the nut); end: where the fretboard ends, on a baritone with 22 frets well after the last one
  // Radius of the fretboard at Y: a compound one grows evenly from the nut to the end, and on to the bridge. boardZ: height of the fretboard at (x, Y)
  const rad = opt(s, 'radius'), radiusAt = Y => INCH * (rad.nut + (rad.end - rad.nut) * (Yn - Y) / (Yn - end)), boardZ = (x, Y = end) => { const r = radiusAt(Y); return BOARD_Z - (r - Math.sqrt(r * r - x * x)); };
  const low = g.scale > 700;
  const strings = Array.from({ length: n }, (_, i) => {
    const u = i / (n - 1), xn = g.stringX(u, -Yn), xs = g.stringX(u, 0), d = (low ? LOW : GAUGES)[i] * .0254;
    const zn = boardZ(xn, Yn) + WIRE.h + .3 + d / 2, zs = boardZ(xs, 0) + WIRE.h + 3.4 - u * .6 + d / 2;
    return { i, u, d, wound: i < n - (low ? 2 : 3), nut: [xn, Yn, zn], saddle: [xs, 0, zs], at: Y => { const t = (Yn - Y) / Yn; return [xn + (xs - xn) * t, Y, zn + (zs - zn) * t]; } };
  });
  const nut = { half: halfAt(Yn), bass: Yn, treble: Yn, Y: Yn };
  const outline = spline(SHAPES[s.shape]);

  // pickups. angle: turn of the coil line from X, half: half the string spacing over the poles. style: see electronics.js
  const kinds = pickupKinds(s), br = g.bridge, guarded = s.guard !== 'none' && s.shape !== 'rg', deep = k => k === 'humbucker' ? 19.5 : 11, ringed = guarded || s.mount === 'direct-mount' ? 0 : s.mount === 'metal-rings' ? 2 : 1, ears = k => k === 'humbucker' && ringed === 2 ? 6.5 : 0;      // ears: how much further the corners of a metal ring reach
  const turn = kinds[0] === 'single' && s.neckSlant === 'diagonal' ? .17 : 0;      // like on the owner's guitars: the bass end points at the bridge
  const Yneck = Math.min(end - (kinds[0] === 'humbucker' ? [20.3, 22.6, 23.9][ringed] : 13) - 36 * Math.sin(turn) - (s.truss === 'wheel' ? 13 : 0), spot.neck[kinds[0]] ?? 158);      // a wheel on the truss rod needs room
  const slant = kinds[2] === 'single' && (br.tele || s.shape !== 'rg') ? spot.bridgePu[1] : 0, Yb = br.tele ? spot.bridgePu[0] : Math.max(kinds[2] === 'single' || tele ? spot.bridgePu[0] : 44, br.front + deep(kinds[2]) + ears(kinds[2]) + 3.7 + 26 * Math.sin(Math.abs(slant)));
  const pickups = [['neck', Yneck, turn, 4.85], ['middle', kinds[0] === 'single' && kinds[2] === 'single' ? spot.middle : (Yneck - deep(kinds[0]) - ears(kinds[0]) + Yb + deep(kinds[2]) + ears(kinds[2])) / 2, 0, 5.05], ['bridge', Yb, slant, 5.2]]
    .map(([role, Y, angle, sp], i) => kinds[i] && { role, kind: kinds[i], x: 0, Y, angle, half: (n - 1) * sp, tele: tele && kinds[i] === 'single' && role !== 'middle' && (s.puLay === 'ss' || !/^(active|fishman)/.test(s.pu)) && (role === 'neck' || !!br.tele) }).filter(Boolean);

  // controls
  const k = opt(s, 'controls').k, K = s.shape === 'stratocaster' && (br.sunk || rear) ? [[61.5, 34], ...spot.knobs.slice(1)] : spot.knobs, knobs = (k === 1 ? [K[0].map((v, i) => (v + K[1][i]) / 2)] : K.slice(0, k)).map(([x, Y]) => ({ x, Y })), sw = { type: s.switch, x: spot.sw[0], Y: spot.sw[1], angle: spot.sw[2] };
  const minis = spot.minis.slice(0, opt(s, 'mini').k).map(([x, Y]) => ({ x, Y }));
  // metal plate under the controls of a Tele
  const plate = tele && !rear ? { x: 93, Y: -8.5, half: 16.8, long: 80.5, screws: [[92.7, 67.5], [93.3, -83.7]] } : null;
  // rear cover: the RG's and the Tele's measured ones, on a Strat a hull round the controls
  const rg = s.shape === 'rg', cover = !rear ? null : tele ? REAR.cover(s.switch !== 'none') : rg
    ? { outline: closed([[99, 91.5, 14], [53.5, 56.5, 5], [53.5, 17, 5], [134.5, -52, 8], [153, -40, 11], [151, 5, 70], [128, 55, 70]]), screws: [[63, 61], [131, 28], [84, -1], [140, -46]] }
    : { outline: hull([...K.map((p, i) => ring(p, i ? 19 : 14)), ring([87, 69], 14), ring([114, 40], 14)].flat()), screws: [[60, 21], [93, 74], [118, 45], [131, -29]] };
  // jack: the boat plate on the top of a Strat (angle of its long axis from +X), or on the edge nearest to this point
  const jack = s.jack.startsWith('boat') ? { type: 'top', x: 94, Y: -58.5, angle: -.62, length: 86, width: 32 } : { type: s.jack, x: spot.side[0], Y: spot.side[1] };

  // pickguard, cut out round the neck pocket and the bridge
  const G = GUARDS[s.shape], pocket = 28.4, heel = HEEL;                   // half width of the neck pocket
  let guard = null;
  if (guarded) {
    const [a, b] = G.map(pairs), c = 1.6, [l, r] = [br.half[0] + c, br.half[1] + c], hum = pickups.find(p => p.role === 'bridge' && !p.tele), low = tele && !br.tele;
    const top = tele ? br.tele ? br.front + c : hum.Y + deep(hum.kind) + 3 : br.front + c, side = low ? 47 : null, edge = low ? 58.5 : a[0][1], open = low ? top > 58.5 : true;      // a Tele guard ends above a bridge without a plate
    const from = a.filter(p => !(p[1] < top && p[0] < (side ?? r) && p[1] < 60 && Math.abs(p[1] - edge) < 8)), to = b.filter(p => !(p[1] < top && p[0] > -(side ?? l) && Math.abs(p[1] - b.at(-1)[1]) < 8));
    const base = b.at(-1)[1], notch = open ? [[-(side ?? l), base], [-(side ?? l), top], [side ?? r, top], [side ?? r, tele ? 58.5 : a[0][1]]] : [];
    guard = { outline: [...from, [pocket, heel], [-pocket, heel], [-pocket, b[0][1]], ...to, ...notch], thickness: 2.3, screws: SCREWS[s.shape] };
  }
  const L = { s, n, g, INCH, BODY_T, BOARD_Z, BOARD_T, FRAME, outline, outlineKey: s.shape, halfAt, boardZ, fretAt, endAt, end, frets: g.frets, radiusAt, wire: WIRE, strings, nut, fan: 0, pickups, knobs, switch: sw, minis, plate, cover, jack, guard, bridge: { ...br, saddles: strings.map(t => t.saddle), pitch: 10.5 } };
  L.head = headLayout(s, nut); L.head.faceZ += BOARD_Z - 10;
  L.heel = rg ? end + 2 : heel;                                            // the neck wood stops here inside the body, the fretboard may reach further
  L.strapButtons = spot.pins.map(([x, Y, angle]) => ({ x, Y, angle }));    // angle: turn from +Y, counter-clockwise
  // four neck bolts: under a square plate, or in ferrules placed like the RG's
  L.neckPlate = s.joint === 'neck-plate' ? { x: 0, Y: 218, w: 51.5, h: 64 } : null;
  L.bolts = L.neckPlate ? [[-19.3, 243.5], [19.3, 243.5], [-19.3, 192.5], [19.3, 192.5]] : rg ? [[-17, 229], [15.5, 207], [-17, 171.5], [20.5, 171.5]] : [[-16, 243], [14, 228], [-17, 196], [18, 196]];
  // spring cover on the back of a tremolo: middle and size
  L.tremCover = !br.arm ? null : br.lock || cover ? { x: 2, Y: 27, w: 74, h: 126, r: 3 } : { x: 4, Y: 25, w: 94, h: 142, r: 7 };      // the narrow one leaves room for a control cover beside it
  // plate on the back of an EverTune, from the maker's drawing and photo
  L.backPlate = br.id === 'evertune' ? { x: -1.5, Y: 19.4, w: 91.8, h: 175.8, r: 6 } : null;
  L.top = Math.max(nut.Y + L.head.length); L.bottom = Math.min(...outline.map(p => p[1]));
  return L;
}
