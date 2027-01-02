// Every option on the site. Lists are "Name #hex #hex; Name ..." strings; ids are slugs of the names.
export const slug = s => s.toLowerCase().replace(/["”]/g, '').replace(/[^a-z0-9.]+/g, '-').replace(/^-|-$/g, '');
const L = (str, extra = {}) => str.split(';').map(s => s.trim()).filter(Boolean).map(s => {
  const c = s.match(/#[0-9a-f]{6}/gi) || [];
  const name = s.replace(/\s*#[0-9a-f]{6}/gi, '').trim();
  return { id: slug(name), name, c, ...extra };
});

// ---- woods: light colour, dark (growth ring) colour, then parameters read by params() in woods.js ----
export const WOODS = {};
const W = (name, a, b, p = {}) => { const id = slug(name); WOODS[id] = { id, name, a, b, ...p }; return id; };
const woodOpts = names => names.map(n => { const w = WOODS[slug(n)]; if (!w) throw Error('unknown wood ' + n); return { id: w.id, name: w.name, wood: w.id }; });
const FLAME = f => ({ flame: [f, 1.25] }), MAPLE = { ring: [4, .12, 2, .8], line: [.55, .3], fleck: .16, fibre: .035 }, BURL = (amount, scale) => ({ ring: [6, 0, 2, .5], fibre: 0, fig: ['burl', amount, scale] });
W('Alder', '#cba27c', '#a9784f', { ring: [5, .2, 2, .8], line: [.5, .3], fleck: .2, fibre: .05 });
W('Basswood', '#dcc8a5', '#c0a47b', { ring: [5, .14, 2, .8], line: [.4, .5], fleck: .08, fibre: .035 });
W('Poplar', '#e6d6b6', '#c4ae84', { ring: [4.6, .2, 2, .8], line: [.4, .4], c: '#c0bc94', p: '#b09c92', streak: [.5, 15], fleck: .06, fibre: .035 });
W('Swamp Ash', '#e2c8a2', '#b58c5e', { ring: [5.4, .7, -2.4, .9], jitter: .2, pore: [.85, 6, .3, 1, .65], p: '#8f6a43' });
W('Ash', '#e3d3b6', '#ad8b60', { ring: [3.5, .62, -2.2, .9], cut: 'side', jitter: .16, pore: [.8, 5, .26, 1, .6], p: '#97774f' });
W('Mahogany', '#a5714f', '#85533a', { cut: 'side', ring: [7, .35, 2, .8], pore: [.55, 3.5, .22, 0, .65], p: '#57301f', ribbon: .35 });
W('Walnut', '#7d6552', '#4a382d', { ring: [3.6, .55, 2.6, .9], line: [.6, .35], jitter: .13, pore: [.75, 4, .24, .3, .7], p: '#30221b', c: '#4b3a30', streak: [.6, 11], fibre: .1 });
W('Maple', '#e5ccab', '#c9a67c', { ...MAPLE });
W('Flamed Maple', '#e4c9a6', '#c8a476', { ...MAPLE, ...FLAME(1.3) });
W('Quilted Maple', '#e6cda9', '#c89f70', { ...MAPLE, jitter: .02, line: [.35, .2], c: '#b87a3c', fig: ['quilt', 1, 1.2] });
W('Birdseye Maple', '#e3c7a2', '#b98c5c', { ...MAPLE, cut: [-14, 92, .02, 5], fig: ['birdseye', 1, 1], ...FLAME(.15) });
W('Spalted Maple', '#e2caa4', '#c4a47a', { ...MAPLE, c: '#a98a68', p: '#1d1713', fig: ['spalt', 1, 1.5] });
W('Spalted Tamarind', '#e4d2b4', '#c9b08a', { ...MAPLE, c: '#8f7a62', p: '#15100d', fig: ['spalt', 1, 1.5] });
W('Flamed Spalted Maple', '#e2c9a2', '#c4a47a', { ...MAPLE, c: '#a98a68', p: '#1d1713', fig: ['spalt', 1, 1.5], ...FLAME(.8) });
const ROASTED = { ...MAPLE, cut: 'rift', jitter: .04, line: [.75, .3], ring: [3.1, .35, -2, .7], fleck: .42, tone: .22, fibre: .09 };                // baked: straight dark growth lines and ray flecks stand out
W('Roasted Maple', '#a16b3d', '#724423', { ...ROASTED });
W('Roasted Flamed Maple', '#a96f3e', '#784624', { ...ROASTED, ...FLAME(1.2) });
W('Roasted Birdseye Maple', '#a96f3e', '#6b3d1f', { ...ROASTED, cut: [-14, 92, .02, 5], fig: ['birdseye', 1, 1], ...FLAME(.15) });
W('Poplar Burl', '#cda870', '#7a5227', { ...BURL(1, 1), p: '#33200f' });
W('Purpleheart', '#76465f', '#572c46', { cut: 'side', ring: [4.2, .36, 2, .8], pore: [.4, 3.5, .18, 0], p: '#3b1a33', ribbon: .25, fibre: .08 });
W('Zebrawood', '#caa97a', '#54382a', { ring: [5.2, .2, 3, 1], line: [1, 1.7], cut: [-300, 60, .05, 3], jitter: .1, pore: [.4, 5, .2, 0], p: '#5b3c22', fibre: .09 });
W('Royal Ebony', '#6a5040', '#1f1916', { ring: [7, .8, 1, .8], cut: 'rift', pore: [.2, 3, .12, 0], p: '#120d0b', c: '#1c1715', streak: [.95, 9], fibre: .08 });
W('Ebony', '#2b2624', '#171311', { ring: [5, .35, 2, .8], cut: 'rift', pore: [.25, 3, .12, 0], p: '#0c0a09', c: '#45372e', streak: [.35, 8], fibre: .08 });
W('Ebony (Less Colour Variation)', '#241f1e', '#171413', { ring: [5, .25, 2, .8], cut: 'rift', pore: [.25, 3, .12, 0], p: '#0b0909', fibre: .06 });
W('Palemoon Ebony', '#cdae7d', '#b3915f', { ring: [8, .2, 2, .8], pore: [.2, 3, .12, 0], p: '#5a4632', c: '#1d1816', streak: [.95, 8], fibre: .06 });
W('Rosewood', '#63463a', '#38251f', { ring: [6, .55, 1.5, .8], cut: 'rift', pore: [.6, 3.5, .2, 0, .75], p: '#20130e', c: '#2e1e20', streak: [.7, 6], web: [.35, 3.2], fibre: .1 });

// Strips of the pinstriped 5-piece neck, after a photo of one of the owner's. The ebony is cut so that its rings cross one strip in jagged bands and run along the other
W('White Veneer', '#efe7d6', '#ddd0b8', { ...MAPLE });
W('Banded Ebony', '#6b4330', '#14100e', { ring: [3.4, 1, .8, .5], cut: [955, 420, .5, 4], jitter: .12, pore: [.15, 3, .12, 0], p: '#120d0b', c: '#110e0c', streak: [1, 3.4], fibre: .1 });
W('Golden Rosewood', '#a5713f', '#6b4224', { ring: [5.5, .5, 1.6, .7], line: [.5, .2], cut: 'rift', jitter: .14, pore: [.7, 7, .15, 0, .55], p: '#33190d', c: '#3a2016', streak: [.75, 4.5], web: [.25, 5], fibre: .1 });

// The body of one of the owner's, after photos
W('Figured Rosewood', '#9c512c', '#3e1a0d', { ring: [11, .9, 3.4, .9], line: [1, 1.2], cut: [108, 36, .05, 8], jitter: .35, pore: [.5, 4, .2, 0, .6], p: '#1f0e09', c: '#1c0c08', streak: [.7, 16], web: [.3, 7], fibre: .08 });
W('Roasted Eucalyptus', '#3e2d26', '#211714', { ring: [4.5, .5, 1.6, .8], cut: 'rift', pore: [.6, 3, .18, 0, .8], p: '#140d0b', c: '#1d1411', streak: [.6, 7], ribbon: .12, fibre: .09 });

// Photographed woods: the photos are listed in wood-photos.js
W('Maple / Pinstriped Walnut Stripe', '#e3cfae', '#c9ae82');

export const BODY_WOODS = woodOpts(['Alder', 'Basswood', 'Swamp Ash', 'Ash', 'Mahogany', 'Poplar', 'Figured Rosewood']);
export const TOP_WOODS = woodOpts(['Flamed Maple', 'Quilted Maple', 'Spalted Maple', 'Flamed Spalted Maple', 'Maple', 'Poplar Burl']);
export const BOARD_WOODS = woodOpts(['Ebony', 'Ebony (Less Colour Variation)', 'Royal Ebony', 'Palemoon Ebony', 'Rosewood', 'Roasted Eucalyptus', 'Maple', 'Birdseye Maple', 'Flamed Maple', 'Roasted Maple', 'Roasted Birdseye Maple', 'Roasted Flamed Maple']);

// Neck: main wood, stripe woods from the centre out as [halfStart, halfEnd] fractions of the half width (34 mm), then the half width in mm of a black line in the middle of the stripe (of the neck, for the one that starts at 0)
const N = (name, main, ...stripes) => ({ id: slug(name), name, wood: slug(main), stripes: stripes.map(([w, ...at]) => [slug(w), ...at]) });
const five = (a, b) => N(`5-Piece ${a} / 2 ${b} Stripes`, a, [b, .24, .42]);
export const NECKS = [N('3-Piece Maple / Pinstriped Walnut Stripe', 'Maple / Pinstriped Walnut Stripe'), N('3-Piece Maple / Mahogany Stripe', 'Maple', ['Mahogany', 0, .115]), ...['Maple', 'Walnut', 'Mahogany', 'Roasted Maple'].map(n => N(n, n)),
  five('Maple', 'Walnut'), five('Maple', 'Mahogany'), five('Walnut', 'Maple'), five('Walnut', 'Mahogany'), five('Mahogany', 'Maple'), five('Mahogany', 'Walnut'),
  N('7-Piece Maple / Walnut / Mahogany', 'Maple', ['Walnut', .14, .26], ['Mahogany', .48, .62]),
  { ...N('5-Piece Maple / Ebony / Rosewood, Pinstriped', 'Maple', ['Banded Ebony', .247, .46], ['White Veneer', .206, .247, .22], ['Golden Rosewood', 0, .206]), polish: .46 },
  { ...N('17-Piece Ebony / Maple / Rosewood, Pinstriped', 'Banded Ebony', ['Maple', .44, .67], ['White Veneer', .2, .241, .22], ['Figured Rosewood', 0, .2, .35]), polish: .44 }];      // polish: up to here the wood shines under any finish

// ---- finishes ----
export const TRANS = L(`Translucent Aqua #0a9cb2; Translucent Carstairs Blue #2566a8; Translucent Crimson Red #960812; Translucent Emerald Green #06773f; Translucent Moss Green #77701a; Translucent Orange #e65a08; Translucent Pearl Blue #5f96c4; Translucent Sapphire Blue #0845a0; Translucent Teal #05686f; Translucent Vintage Yellow #e3b04a; Translucent White #d9d9d4; Translucent Pink #d83c7c; Translucent Purple #4a1f86; Black Cherry #4a0a18; Black Stain #232326; Deep Antique Brown #5e3416; Umber Stain #735031; Tiger's Eye Stain #a05a12; Deep Wine #560c2a; Lava Stain #c22e0e; Malibu Stain #0f4b91; Solana Stain #e04a1c; Imperial Stain #5c2560; Aurora Blue Stain #4f7686; Daisy Yellow Stain #e8bd1e; Forest Green Stain #1c5430; Fuchsia Stain #bf1d7d; Midnight Blue Stain #13224f; Purple Drink Stain #6a2a9c; Raspberry Jam Stain #941542; Scarlet Red Stain #bb1614; Whiskey Brown Stain #8a4c1b; White Wash #dcd8cc`).concat(
  L(`Deep Blue #0a3390; Deep Clear #e3c48c; Deep Green #0a5c2a; Deep Moss Green #5a5c14; Deep Red #900c12; Deep Teal #04565e; Saber Blue #0a5cb4; Saber Green #5f8a16`, { deep: 1 }));
// centre, middle, edge
export const BURSTS = L(`Aqua Burst #0c8f96 #0a62a0 #0b2f84; Autumn Burst #dc8a2c #b05a10 #46170a; Cherry Sunburst #e2a23a #b83a1a #5e0a10; Classic Sunburst #e6b04a #a8401a #120706; Dragon Burst #dc8a1e #b01a10 #230507; Honey Burst #e09a34 #b05c12 #552210; Lagoon Burst #3fb4a8 #0a7a8c #0a3558; Lizard Burst #b4c23a #3d8a26 #0c3216; Night Burst #0d7d92 #0b3f8a #060f38; Orange Burst #f0a030 #de5a0e #842404; Sunset Burst #ecc890 #d8661e #6a1a10; Tobacco Sunburst #d99a3a #87480f #170b06; Vintage Burst #dfb064 #a5672c #40220e; Monster Burst #40206e #14408e #0a7cb0; Reverse Monster Burst #0a7c9c #123a78 #2a184e; Sunset Coral Burst #f0983a #e8502e #b0183a; Violet Ember Burst #e0803a #9c2866 #280f48; Purple Burst #8a1fa8 #45289e #10388e`);
export const SOLIDS = L(`Jet Black #0e0e10; Classic White #e0dac3; White/White #eceeef; Voorhees White #dcd8c8; Vintage Cream #e6d5a8; Primer Gray #a3b1b7; Acid Green #c4d816; Kiesel Racing Green #3fcb0c; British Racing Green #06291f; Olive Drab Green #47472f; Seafoam Green #9fd2ba; Surf Green #add4bc; Tropic #0ac8bd; Sky Blue #0c8bdc; Light Blue #9fcce6; Grabber Blue #0a6ad0; Royal Blue #1a3ab0; Purple #4b1f8c; Purple Lavender #9c84ca; Light Pink #efbccb; Pink #c96fb0; Hot Pink #fa2a76; Blood Red #7a0508; Ferrari Red #b20a14; Kiesel Racing Orange #f4560c; Hi Viz Yellow #e4e52c; McLaren Yellow #efbd10; Zaza Yellow #f2cc1c; Gambale Pearl Yellow #ecd06a; Black Pearl #1a1d24; Slate Blue #4b5e72; Sage #8a9a80; Oxblood #480e13`);
export const METALS = L(`80s Pink Purple Pearl #c23ca0; Black Magic Metallic #22232b; Blue Mist Metallic #7fa3bf; Copper Penny Metallic #a5512f; Grape Jelly Metallic #360d56; Gunmetal Gray Metallic #63676b; Lavender Metallic #a18fc4; Magma Orange Metallic #cc4416; Metallic Lambo Blue #0a7fc4; Metallic Lambo Orange #cc4416; Metallic Pearl Peach #f2624c; Radiation Green Metallic #68c42e; Red Metallic #a40612; Diamond Pearl White #ebebe8; Pearl Blue #0b557e; Gold Top #c29a45; Silver #b9bdc2; Emerald Metallic #0d6044`);
export const SPARKLES = L(`Aqua Sparkle #0a96b8; Crimson Red Sparkle #a80d1e; Emerald Green Sparkle #0b7c44; Orange Sparkle #dc6212; Pink Sparkle #e05094; Purple Sparkle #5f269c; Sapphire Blue Sparkle #0c58b0; Silver Sparkle #aeb3b8; Teal Sparkle #097178; Wine Sparkle #5e0e2c; Gold Sparkle #bb8e2e; Black Sparkle #1b1b20`).concat(
  L(`Rainbow Sparkle - Black #131318; Rainbow Sparkle - Blue Mist #7fa3bf; Rainbow Sparkle - Lambo Blue #0a7fc4; Rainbow Sparkle - Pearl Blue #1f6a9c; Rainbow Sparkle - Pearl Pink #e49cba; Rainbow Sparkle - Silver #aeb3b8; Rainbow Sparkle - White #e6e6e6`, { rainbow: 1 }), L('Rainbow Sparkle - Color Shift #2c5fd0 #8a2cc0', { rainbow: 1 }));
export const SPECIALS = [
  ...L('Black Fade #c8b190 #0b0b0c; Clear To Blue Fade #d8bf94 #0a4f86', { mode: 'fade', clear: 1 }), ...L('Pink To Purple Fade #dc2a60 #35105c; Teal To Blue Fade #0a9a98 #0e3a8c; Yellow To Red Fade #e8ac14 #b0141c; Aqua To Purple Fade #0fa9bd #45208a', { mode: 'fade' }),
  ...L('Blue To Purple Color Shift #1c55b8 #a03ad8; Green To Purple Color Shift #148a50 #8a34d0; Teal To Copper Color Shift #0c827e #d87a3c', { mode: 'shift' }),
  ...L('Black Crackle #101012 #d2d2cf; White Crackle #e8e8e4 #1a1a1c; Multi-Color Crackle Fade #101012 #bd2198 #0f7cbe #80be30; Unicorn Crackle #efecf1 #ea84c4 #66b9e2', { mode: 'crackle' }),
  ...L('Acid Green / Black Swirl #b9d61c #0e0e10; Hot Pink / Black Swirl #fa2a76 #0e0e10; Hot Pink / Purple / Black Swirl #fa2a76 #4b1f8c #0e0e10; Racing Green / Black Swirl #3fcb0c #0e0e10; Pink / Racing Green / Black Swirl #e07ab4 #3fcb0c #0e0e10; Purple / Sky Blue / Silver Swirl #4b1f8c #4aa8dc #b9bdc2; Red / Black Swirl #b20a14 #0e0e10; Royal Blue / White / Baby Blue Swirl #1a3ab0 #e6e4dc #9fcce6; Tropic / Purple / Silver Swirl #0ac8bd #4b1f8c #b9bdc2; Lava Swirl #f4560c #7a0508 #0e0e10', { mode: 'swirl' }),
  ...L('Black Denim #232125; Blue Denim #1f4270; Aqua Denim #1f5f68; Green Denim #26573a; Pink Denim #93356a; Red Denim #82161f', { mode: 'denim' }),
  ...L('Onyx - Aqua #14b8c6; Onyx - Blue #1c5ce6; Onyx - Racing Green #3fcb0c; Onyx - Pink #f04a96; Onyx - Purple #8038d0; Onyx - Red #cc1620; Onyx - White #e6e6e4; Onyx - Yellow #f0c41c; Onyx - Aqua To Blue Fade #14b8c6 #1c3ce0; Onyx - Pink To Purple Fade #f04a96 #702cc8', { mode: 'onyx' }),
  ...L('Diamond Acrylic Clear #cfd8da; Diamond Acrylic Aqua #35bcc6; Diamond Acrylic Blue #2460d8; Diamond Acrylic Green #28ac56; Diamond Acrylic Purple #7c40ca; Diamond Acrylic Red #cc2630', { mode: 'acrylic' }),
  ...L('Camo Hydro Dip #5c5f3c #363a26 #97895f #1b1c17', { mode: 'camo' }), ...L('Red Digital Camo Hydro Dip #c01226 #2a272a #4a474b #8c1a26', { mode: 'camo', digital: 1 }),
  ...L('Dark Matter #161c20 #050607; Blood Finish #e6e1d8 #7c0a0e; Eruption #aa0610 #0c0c0e #e8e6e0', { mode: 'splat' }), ...L('Viola Pasifae #5a0c80', { mode: 'metal' }), ...L('Carbon Fiber #17181a #5a5e64', { mode: 'carbon' }),
];
export const FLAKES = L('Aqua #14aebf; Black Rainbow #3a3a48; Cosmic #5a3cc0; Gold #d0a034; Green #28a04a; Monster #96cc30; Ocean #1868b4; Pink #e85a9e; Purple #8040c4; Red #c41e2e; Silver #b8bcc2');

export const INLAY_MATS = L('Mother of Pearl #e9ebe6; Abalone #4fa59b; White Acrylic #fafafa; Black Acrylic #101012; Green Acrylic #35c040; Red Acrylic #d81c24; Pink Acrylic #ff5aa5; Blue Acrylic #2468e8; Gold Metal Flake Acrylic #d3a237; Mirror Gold #edc65c; Luminlay Green #b8f5b0; Luminlay Blue #9fd8ff; Black / Pink / Green Staggered #101012 #ff5aa5 #35c040; Blue & White Staggered #2468e8 #fafafa; Clay #c9a577');
// Pickup parts sold by Bare Knuckle and Seymour Duncan. tex: pattern in electronics.js, age: also sold aged
const guitar = s => !isBass(s), passive = s => guitar(s) && s.pu === 'passive-humbuckers', open = s => passive(s) && s.puCover === 'uncovered-open-coils', hum = s => guitar(s) && /h/.test(s.puLay), solo = s => guitar(s) && /s/.test(s.puLay);
// Active pickups (Seymour Duncan, EMG) and Fishman's: only the sets these makers sell. A set of two singles is one for the Tele, with its own bridge plate
const sealed = s => /^(active|fishman)/.test(s.pu), fish = s => s.pu === 'fishman-style', core = s => fish(s) && s.fluence.startsWith('open'), teleSet = s => s.puLay === 'ss' && s.shape === 'telecaster' && !!bridgeOf(s).tele;
const upTo = n => s => +s.strings <= n, six = upTo(6);
const SETS = { 'passive-humbuckers': /h/, 'single-coils': /^s+$/, 'active-humbuckers': /^(hh?|hss|sss?)$/, 'fishman-style': /^(hh?|hss|hsh|hs|sss?)$/ }, inSet = (id, s) => SETS[s.pu].test(id) && (!sealed(s) || (six(s) ? /h/.test(id) || (id === 'ss') === teleSet({ ...s, puLay: 'ss' }) : /^hh?$/.test(id)));
const plain = s => !fish(s) || s.fluence === 'modern', pair = s => fish(s) ? upTo(7)(s) : six(s) && /^hh?$/.test(s.puLay), bars = s => sealed(s) && hum(s) && !core(s) && !upTo(7)(s);      // bars: long pickups for 8 and 9 strings that are never put in a ring
const SOLIDS_OF = (str, when, x) => L(str, { when, ...x }), SEALED = [...SOLIDS_OF('Black #17171a', plain, { type: 'plain' }), ...SOLIDS_OF('White #efece4', s => plain(s) && (fish(s) || /[69]/.test(s.strings)), { type: 'plain' }), ...SOLIDS_OF('Red #c4202b', s => fish(s) && plain(s) && upTo(8)(s), { type: 'plain' }), ...SOLIDS_OF('Black Chrome #34343a', s => !fish(s) && pair(s)), ...SOLIDS_OF('Gold #dcb765; Nickel #cdc8bd', pair), ...SOLIDS_OF('Black Nickel #5d564e', s => fish(s) && pair(s)), ...SOLIDS_OF('Brushed Stainless #b7b5b1', s => fish(s) && upTo(8)(s)), ...SOLIDS_OF('Brushed Black Nickel #6a635b', s => fish(s) && plain(s) && pair(s))];
// Humbuckers in the size of a single coil (Seymour Duncan): black, white, cream or parchment, for the Tele only black
const small = s => !sealed(s) && six(s) && s.rods !== 'magnet-rods', ofSingles = (o, s) => sealed(s) ? /^(black|white)$/.test(o.id) : !small(s) || (teleSet(s) ? o.id === 'black' : /^(black|white|cream|parchment)$/.test(o.id));
const covered = s => passive(s) && !open(s), as = (...v) => ({ when: s => !covered(s) || v.includes(s.puCover) }), any = as('covered', 'radiator', 'tv'), full = as('covered');
const BOBBINS = [
  ...L('Black #0e0d12; White #f9f5f2; Cream #e7dbb5; Parchment #ece8dc; Grey #b1b1b1; Red #ce212d; Pink #e0269b; Orange #f49231; Yellow #fadc42; Lime #bfd602; Green #029c3c; Blue #022978; Purple #641f77; Pastel Pink #dcb6ab; Pastel Green #c5d499; Pastel Blue #9edefd', { age: 1 }),
  ...L('Black Stained Wood #323230; White Stained Wood #f6f6f5; Cream Stained Wood #fdf9d4; Grey Stained Wood #abaca6; Red Stained Wood #bb3025; Pink Stained Wood #be1986; Orange Stained Wood #e6a605; Yellow Stained Wood #f4e728; Lime Stained Wood #c7d60d; Green Stained Wood #61b827; Blue Stained Wood #3a3c80; Purple Stained Wood #653d6e; Pastel Pink Stained Wood #cda89d; Pastel Green Stained Wood #c7c090; Pastel Blue Stained Wood #98bbcb', { tex: 'grain' }),
  ...L('Red, White & Black Stripes #b3161c #f4f2ec #0e0d12; White & Black Stripes #f4f2ec #0e0d12 #0e0d12; Yellow & Black Stripes #0e0d12 #e3d021 #e3d021; Grey & Black Stripes #0e0d12 #7f858c #7f858c', { tex: 'stripes' }),
];
const COVERS = [
  ...L('Nickel #cdc8bd; Gold #dcb765; Raw Nickel #aeaa97', { ...any, age: 1 }), ...L('Chrome #d3d6d9; Black #2a2a2c; Brushed Nickel #b9b7ad', any), ...L('Black Nickel #5d564e; Black Chrome #2f2f33', full), ...L('White Powder Coat #eeeae8; Eliminator Red #b01820', { ...full, type: 'plain' }),
  ...L('Burnt Chrome #4f86c6; Burnt Chrome Battleworn #4f86c6', { ...as('covered', 'tv'), tex: 'burnt' }), ...L('Chrome Battleworn #bcbdbf; Gold Battleworn #dcb765; Black Battleworn #2a2a2c', { ...any, tex: 'worn' }), ...L('Tyger #cecaae; Gold Tyger #dcb765', { ...any, tex: 'tyger' }),
  ...L('Camo #7b7363; Camo Battleworn #7b7363', { ...any, tex: 'camo' }), ...L('Carbon Fibre #2b2b30', { ...any, tex: 'carbon' }),
  ...L('Black Camo Print #474648 #f0e7d5 #474648; Blue Camo Print #066faf #6fa0af #565253; Green Camo Print #129a5c #6b8b7b #504f4f; Pink Camo Print #cb2f86 #c08ab0 #5e5b5f; Purple Camo Print #4540a0 #7883b2 #5a595d; Red Camo Print #cb2526 #ae706a #5e5757', { ...full, tex: 'print' }),
  ...L('Raw Nickel, Gold Mesh #aeaa97 #8f7638; Raw Nickel, Tortoise Shell #aeaa97 #5a1f10', { ...as('mesh'), type: 'multi' }),
];
const SINGLES = [...L('White #f9f5f2; Parchment #ece8dc; Cream #e7dbb5; Mint Green #e2f1d0; Black #0e0d12', { age: 1 }), ...L('Grey #b1b1b1; Red #ce212d; Pink #e0269b; Orange #f49231; Yellow #fadc42; Lime #bfd602; Green #029c3c; Blue #022978; Purple #641f77; Pastel Pink #dcb6ab; Pastel Green #c5d499; Pastel Blue #9edefd')].map(o => ({ ...o, when: s => ofSingles(o, s) }));
export const HW = L('Black #1d1d20; Chrome #c9ccd1; Gold #d1a344; Nickel #b8b0a0; White #eceae4');
export const TINTS = L('None; Black #15151a; Baked #6b3a18; Aqua #14a0ac; Blue #1c4fc0; Green #1c8a40; Pink #e84a94; Purple #6a2bab; Red #b01820');

// ---- bridges by Hipshot, Gotoh, Floyd Rose and EverTune, after the makers' drawings. In mm from the saddles: front, back, and half the width on the bass and the treble side ----
// arm: a tremolo, lock: comes with a locking nut, tele: a Tele plate with the bridge pickup in it, most: up to how many strings it is sold (6), less: for headless guitars. bass: for basses, there half is how far it reaches beyond the outer string
const BR = (name, front, back, half, p) => ({ id: slug(name), name, front, back, half: [half, half], ...p });
export const BRIDGES = [
  BR('Hipshot Hardtail', 9, 33, 41.3, { most: 8 }), BR('Hipshot Contour Tremolo', 13.7, 30, 42, { arm: 1, most: 7 }),
  BR('Gotoh 510 Tremolo', 12, 30, 41, { arm: 1, most: 7 }), BR('Gotoh Vintage Tremolo', 13, 28, 37.1, { arm: 1 }), BR('Gotoh Hardtail', 13, 28, 41),
  BR('Gotoh Tele Bridge, 3 Brass Saddles', 66, 36, 41, { tele: 1 }), BR('Gotoh Tele Bridge, 6 Saddles', 66, 36, 41, { tele: 1 }),
  BR('Floyd Rose Original', 22, 48, 47.7, { arm: 1, lock: 1, most: 8 }), BR('EverTune', 10.3, 58.2, 40.6, { most: 8 }),
  BR('Hipshot Solo (individual bridges)', 7.8, 43, 32, { less: 1, most: 9 }), BR('Hipshot Fixed (one-piece)', 5.5, 54.6, 35, { less: 1, most: 9 }), BR('Hipshot Tremolo', 7, 50.2, 47, { less: 1, arm: 1, most: 9 }),
  BR('Hipshot KickAss', 12, 56.25, 12.6, { bass: 1, most: 5 }), BR('Hipshot A-Style', 14, 36.8, 14.45, { bass: 1 }), BR('Hipshot Headless Bass', 11.7, 51.8, 14.25, { bass: 1, less: 1 }),
];
// A routed Floyd Rose: its recess reaches beyond the plate on all sides, and bridge, strings and neck sit this much lower
const RECESS = { front: 22.2, back: 59.5, half: [46.3, 50.8], sunk: 1.5 };
const pitchOf = s => guitar(s) ? 10.5 : headless(s) || s.strings > 5 ? 16.7 : 19.05;      // from string to string at the bridge
const bridgeAs = s => { const b = { ...opt(s, 'bridge'), ...s.bridge === 'floyd-rose-original' && s.floyd === 'routed' ? RECESS : {} }, e = (s.strings - (guitar(s) ? 6 : 1)) * pitchOf(s) / 2; return { ...b, half: b.half.map(v => v + e) }; };
// Which pickup sits where, from the neck to the bridge. t: made for the Tele
export const LAYOUTS = { sss: 's,s,s', ss: 's,,s', hss: 's,s,h', hsh: 'h,s,h', hh: 'h,,h', hs: 's,,h', sh: 'h,,s', h: ',,h' };
export const pickupKinds = s => guitar(s) ? LAYOUTS[s.puLay].split(',').map(k => ({ h: 'humbucker', s: 'single' })[k] || 0) : [];

// ---- instruments: which bodies can go without a headstock, which exist for more than six strings, and which are basses ----
export const isBass = s => s.inst === 'bass', headless = s => s.build === 'headless';
const faced = s => !(headless(s) && (s.hpiece === 'hipshot-lowpro' || s.tip === 'yildizian-style'));      // the head has a face
export const fretless = s => isBass(s) && s.fretless !== 'with-frets';
const LESS = /^(boden|salen|kyber)$/, OWN = /^y\d$/, BASS = /^y[45]$/, FENDER = /^(stratoc|telec)aster$/, most = s => headless(s) ? 9 : FENDER.test(s.shape) ? 6 : 8;

// ---- what each body comes with. Picking a body sets all of these; woods and finish stay ----
const STRANDBERG = { build: 'headless', strings: '6', edges: 'original', armCut: 10, bellyCut: 17, tip: 'strandberg-style', hpiece: 'hipshot-headpiece', head: 'kyber-style', reverse: 'reversed', headFin: 'natural', truss: 'head', profile: 'endurneck-style', joint: 'bolts-with-ferrules', frets: '24', radius: '20', pu: 'passive-humbuckers', puLay: 'hh', neckSlant: 'straight', puSingle: 'black', controls: '2', knob: 'metal', switch: '5-way-blade', tipCol: 'black', jack: 'angled-on-the-back', guard: 'none', bridge: 'hipshot-solo-individual-bridges', floyd: 'elevated', tremCover: 'black', tuners: 'hipshot-grip-lock-locking' };
const MODELS = {
  stratocaster: { edges: 'original', armCut: 15, bellyCut: 26, head: 'strat-style', reverse: 'standard', headFin: 'natural', profile: 'rounded-c', joint: 'neck-plate', frets: '22', radius: '9.5', pu: 'single-coils', puLay: 'sss', neckSlant: 'straight', puSingle: 'parchment', controls: '3', knob: 'numbered-parchment', switch: '5-way-blade', tipCol: 'parchment', jack: 'boat-plate-on-the-top', guard: 'parchment-3-ply', bridge: 'gotoh-510-tremolo', floyd: 'elevated', tremCover: 'parchment', tuners: 'gotoh-sg381-locking' },
  telecaster: { edges: 'original', armCut: 0, bellyCut: 0, head: 'tele-style', reverse: 'standard', headFin: 'natural', profile: 'rounded-c', joint: 'neck-plate', frets: '22', radius: '9.5', pu: 'single-coils', puLay: 'ss', neckSlant: 'straight', puSingle: 'black', controls: '2', knob: 'metal', switch: '3-way-blade', tipCol: 'black', jack: 'side-cup', guard: 'black-3-ply', bridge: 'gotoh-tele-bridge-3-brass-saddles', floyd: 'elevated', tuners: 'gotoh-sd91-vintage', cavity: 'front' },
  rg: { strings: '6', edges: 'original', armCut: 10, bellyCut: 19, head: 'rg-style', reverse: 'standard', headFin: 'painted-body-colour', profile: 'thin-flat-d', joint: 'bolts-with-ferrules', frets: '24', radius: '16', pu: 'passive-humbuckers', puLay: 'hsh', neckSlant: 'straight', puSingle: 'black', controls: '2', knob: 'metal', switch: '5-way-blade', tipCol: 'black', jack: 'side', guard: 'none', bridge: 'floyd-rose-original', floyd: 'routed', tremCover: 'black', tuners: 'gotoh-sg381-locking' },
  boden: STRANDBERG, salen: { ...STRANDBERG, fhole: 'none' },
  kyber: { ...STRANDBERG, edges: 'beveled', armCut: 0, bellyCut: 16, tip: 'mini-kyber-style', profile: 'thin-flat-d', controls: '1', switch: '3-way-toggle' },
  // the owner's own, each with the parts of the one it was measured on
  y1: { strings: '6', edges: 'original', armCut: 0, bellyCut: 0, head: 'yildizian-pointed', reverse: 'reversed', headFin: 'painted-body-colour', profile: 'thin-flat-d', joint: 'neck-plate', frets: '22', radius: '16', pu: 'fishman-style', puLay: 'hs', neckSlant: 'diagonal', puSingle: 'black', mount: 'direct-mount', controls: '1', knob: 'black-no-line', switch: '3-way-toggle', tipCol: 'black', jack: 'angled-on-the-back', guard: 'none', bridge: 'floyd-rose-original', floyd: 'elevated', tremCover: 'none', tuners: 'gotoh-sg381-locking' },
  y2: { strings: '7', edges: 'original', armCut: 0, bellyCut: 18, head: 'yildizian-curved', reverse: 'standard', headFin: 'natural', profile: 'thin-flat-d', joint: 'recessed-bolts', frets: '24', radius: '16', pu: 'active-humbuckers', puLay: 'h', neckSlant: 'straight', puSingle: 'black', mount: 'direct-mount', controls: '1', knob: 'black-no-line', switch: 'none', jack: 'oval-plate', guard: 'none', bridge: 'hipshot-hardtail', floyd: 'elevated', tuners: 'hipshot-grip-lock-locking' },
  y3: { strings: '7', edges: 'original', armCut: 13, bellyCut: 20, head: 'yildizian-angular', reverse: 'reversed', headFin: 'natural', profile: 'thin-flat-d', joint: 'recessed-bolts', frets: '24', radius: '16', pu: 'passive-humbuckers', puLay: 'hh', neckSlant: 'straight', puSingle: 'black', mount: 'direct-mount', controls: '3', knob: 'black-no-line', switch: '5-way-blade', tipCol: 'black', jack: 'side', guard: 'none', bridge: 'hipshot-hardtail', floyd: 'elevated', tuners: 'hipshot-grip-lock-locking' },
  y4: { inst: 'bass', strings: '4', scale: '34', edges: 'original', armCut: 12, bellyCut: 18, head: 'yildizian-bass', reverse: 'standard', headFin: 'natural', truss: 'head', profile: 'rounded-c', joint: 'neck-plate', frets: '20', fretless: 'with-frets', radius: '9.5', bpu: 'pj', bpole: 'hex-screws', controls: '3', knob: 'metal', mini: 'none', jack: 'side', bridge: 'hipshot-kickass', tuners: 'hipshot-ultralite-clover-keys' },
  y5: { inst: 'bass', build: 'headless', strings: '5', scale: '35', edges: 'original', armCut: 12, bellyCut: 0, tip: 'yildizian-style', hpiece: 'hipshot-headpiece', headFin: 'natural', truss: 'slot', profile: 'thin-flat-d', joint: 'recessed-bolts', frets: '24', fretless: 'with-lines', radius: '16', bpu: 'soap2', controls: '4', knob: 'black-ribbed', mini: 'none', jack: 'side', bridge: 'hipshot-headless-bass' },
};

// ---- groups. ui: chips | swatch | wood | select | range | color ----
const is = (k, ...v) => s => v.includes(s[k]), fans = s => headless(s) && guitar(s);
const hasTop = s => s.topType !== 'none';
const paints = s => s.finish !== 'natural', filled = s => /^(solid|metal)$/.test(s.finish) || s.finish === 'custom' && s.customKind !== 'translucent';
const bridgeOf = s => BRIDGES.find(b => b.id === s.bridge) || {};
const guarded = s => FENDER.test(s.shape);      // has a pickguard
export const rearRouted = s => s.shape === 'telecaster' ? s.cavity === 'back' : !guarded(s) || s.guard === 'none';      // controls go in from the back, under a cover
// The woods of the body: the main one, then the treble side and the centre where they are pieces of their own
const PIECES = [{ id: 'same', name: 'Same as body wood', from: 'body' }, ...BODY_WOODS];
export const bodyWoods = s => [s.body, ...[s.pieces !== '1-piece' && s.treble, s.pieces === '3-piece' && s.mid].map(w => !w || w === 'same' ? s.body : w)];
const G = (id, label, ui, opts, x = {}) => ({ id, label, ui, opts: typeof opts === 'string' ? L(opts) : opts, ...x });
export const SECTIONS = [
  ['Model', [
    G('inst', 'Instrument', 'chips', [['guitar', 'Guitar', 'stratocaster'], ['bass', 'Bass', 'y4']].map(([id, name, shape]) => ({ id, name, also: { shape, ...MODELS[shape] } }))),
    G('shape', 'Body shape', 'wood', [['stratocaster', 'Stratocaster-style'], ['telecaster', 'Telecaster-style'], ['rg', 'RG-style'], ['boden', 'Boden-style'], ['salen', 'Sälen-style'], ['kyber', 'Kyber-style'], ...[1, 2, 3, 4, 5].map(i => ['y' + i, 'Yildizian’s own', i > 3 ? 'Bass shape ' + (i - 3) : 'Shape ' + i])].map(([id, name, label]) => ({ id, name, label, also: MODELS[id], outline: { shape: id }, when: s => isBass(s) === BASS.test(id) })), { hint: 'Picking a body also sets the headstock, hardware and pickups it usually comes with. All of them can be changed.' }),
    G('hand', 'Orientation', 'chips', 'Right-handed; Left-handed'),
    G('build', 'Headstock or headless', 'chips', [{ id: 'headed', name: 'With a headstock', when: s => s.shape !== 'y5' }, { id: 'headless', name: 'Headless', when: s => LESS.test(s.shape) || s.shape === 'y5' }], { when: s => LESS.test(s.shape) }),
    G('strings', 'Strings', 'chips', ['4', '5', '6', '7', '8', '9'].map(id => ({ id, name: id, when: s => isBass(s) ? id < 7 : id > 5 && id <= most(s) })), { def: '6', when: s => isBass(s) || most(s) > 6 }),
    G('scaleType', 'Scale', 'chips', [{ id: 'fixed', name: 'Fixed' }, { id: 'multiscale', name: 'Multiscale', when: fans }], { when: fans }),
    G('scale', 'Scale length', 'chips', [...['25.5', '26.5', '27'].map(id => ({ id, name: `${id}"`, when: guitar })), ...[['28', '28'], ['28.625', '28 5/8'], ['29.75', '29.75']].map(([id, name]) => ({ id, name: `${name}" baritone`, when: guitar, also: { frets: '24' } })), ...['34', '35'].map(id => ({ id, name: `${id}"`, when: isBass }))], { when: is('scaleType', 'fixed'), hint: s => guitar(s) && 'Baritone: a longer neck for low tunings. It comes with 24 frets.' }),
    G('multi', 'Multiscale length (bass–treble)', 'chips', [[26.5, 25.5], [27, 25.5], [27, 26.5]].map(([b, t]) => ({ id: `${b}-${t}`, name: `${b}"–${t}"`, b, t })), { when: is('scaleType', 'multiscale') }),
  ]],
  ['Body', [
    G('body', 'Body wood', 'wood', BODY_WOODS, { def: 'alder' }),
    G('pieces', 'Body blank', 'chips', [{ id: '1-piece', name: '1-piece' }, { id: 'standard-2-piece', name: '2-piece' }, { id: '3-piece', name: '3-piece' }], { def: 'standard-2-piece' }),
    G('mid', 'Centre piece', 'wood', PIECES, { when: s => s.pieces === '3-piece', hint: 'The body wood above is the bass side, and every piece without a wood of its own.' }),
    G('treble', 'Treble-side piece', 'wood', PIECES, { when: s => s.pieces !== '1-piece' }),
    G('topType', 'Top', 'chips', [{ id: 'veneer', name: 'Veneer (0.6 mm)' }, { id: 'half', name: 'Laminate cap (1/4")' }, { id: 'none', name: 'No top (body wood)' }], { def: 'veneer', hint: 'The thickness shows on the sides, unless they are painted.' }),
    G('top', 'Veneer / top wood', 'wood', TOP_WOODS, { def: 'flamed-maple', when: hasTop }),
    G('grade', 'Figure grade', 'chips', 'Standard; 5A; 7A', { when: hasTop, def: '5a' }),
    G('match', 'Top layout', 'chips', 'Bookmatched; Single piece; Chevron', { when: hasTop }),
    G('ash', 'Ash treatment', 'chips', 'None; Antique Ash; Blacked Out Ash; Summer Ash', { when: s => bodyWoods(s).some(w => /ash$/.test(w)) }),
    G('edges', 'Body edges', 'chips', [{ id: 'original', name: 'As on the original' }, ...L('Beveled; Rounded; Sculpted')]),
    G('edgeSize', 'Edge size', 'range', null, { when: s => s.edges !== 'original', def: 8, min: 2, max: 12 }),
    // how much the contours take off at the edge of the body, in mm
    G('armCut', 'Forearm contour', 'range', null, { def: 15, min: 0, max: 20, hint: 'On the front, where the arm rests.' }),
    G('bellyCut', 'Belly cut', 'range', null, { def: 26, min: 0, max: 28, hint: 'On the back, at the waist.' }),
    G('binding', 'Body binding', 'chips', [...L('None; Natural Top Wood'), ...L('Natural Top Wood on Bevel', { when: s => s.edges !== 'original' }), ...L('Deep Natural Top Wood; Multi-Layer; Black; White; Cream; Abalone')]),
    G('fhole', 'F-hole', 'chips', 'None; F-hole', { when: is('shape', 'telecaster', 'salen') }),
  ]],
  ['Finish', [
    G('finish', 'Finish type', 'chips', [['natural', 'Natural'], ['trans', 'Translucent'], ['burst', 'Colour burst'], ['solid', 'Solid'], ['metal', 'Metallic'], ['sparkle', 'Sparkle'], ['special', 'Special'], ['custom', 'Custom colour']].map(([id, name]) => ({ id, name })), { def: 'trans' }),
    G('trans', 'Translucent / deep stain', 'swatch', TRANS, { when: is('finish', 'trans'), def: 'translucent-sapphire-blue' }),
    G('burst', 'Translucent burst', 'swatch', BURSTS, { when: is('finish', 'burst'), def: 'sunset-coral-burst' }),
    G('solid', 'Solid colour', 'swatch', SOLIDS, { when: is('finish', 'solid') }),
    G('metal', 'Metallic / pearl', 'swatch', METALS, { when: is('finish', 'metal') }),
    G('sparkle', 'Sparkle', 'swatch', SPARKLES, { when: is('finish', 'sparkle') }),
    G('special', 'Special finish', 'swatch', SPECIALS, { when: is('finish', 'special') }),
    G('customColor', 'Custom colour', 'color', null, { when: is('finish', 'custom'), def: '#7a1fd0' }),
    G('customKind', 'Custom colour type', 'chips', 'Translucent; Solid; Metallic', { when: is('finish', 'custom') }),
    G('crack', 'Cracked finish', 'chips', [['none', 'None'], ['all', 'Front, back & sides'], ['front', 'Front only'], ['back', 'Back & sides only']].map(([id, name]) => ({ id, name })), { when: filled, hint: 'Crackle paint: the colour above splits into islands and shows a second colour in the gaps.' }),
    G('under', 'Colour under the cracks', 'swatch', [...SOLIDS, ...METALS.map(o => ({ ...o, type: 'metal' }))], { when: s => filled(s) && s.crack !== 'none', def: 'silver' }),
    G('cali', 'California burst', 'chips', 'None; California; Reverse California; Summer California; Summer Reverse California', { when: paints, hint: 'California: colour at the edge, clear centre. Reverse: colour in the centre, natural edge. Summer: amber instead of clear.', def: 'california' }),
    G('caliW', 'California burst width', 'range', null, { when: s => paints(s) && s.cali !== 'none', def: 62, min: 25, max: 100 }),
    G('edge', 'Black / edge burst', 'chips', 'None; Black Burst; Translucent Black Burst; Reverse Translucent Black Burst; White Burst; Honey Burst', { hint: 'Sits on top of the colour and any California burst.', def: 'black-burst' }),
    G('edgeW', 'Edge burst width', 'range', null, { when: s => s.edge !== 'none', def: 30, min: 8, max: 80 }),
    G('splat', 'Splatter overlay', 'swatch', [{ id: 'none', name: 'None', c: [] }, ...SOLIDS.filter(o => !/zaza|gambale|voorhees|slate|sage|oxblood|black pearl/i.test(o.name)), ...METALS.filter(o => /gold|mist|grape/i.test(o.name))]),
    G('splatStyle', 'Splatter style', 'chips', 'Smooth; Textured', { when: s => s.splat !== 'none' }),
    G('flake', 'Metal flake infusion', 'swatch', [{ id: 'none', name: 'None', c: [] }, ...FLAKES]),
    G('flakeStyle', 'Infusion level', 'chips', 'Standard; Artistry', { when: s => s.flake !== 'none' }),
    G('coat', 'Top coat', 'chips', 'Clear Gloss; Satin Matte; Ultra-Thin Raw Tone Satin; Tung Oil; Gloss Top / Raw Tone Body; Gloss Top / Tung Oil Body'),
    G('rear', 'Back & sides', 'chips', 'Match Top (with bursts); Match Top Colour (no bursts); Natural Clear; Black Back & Sides; Black Sides w/ Black Burst Back; White Back & Sides'),
    G('relic', 'Relic', 'chips', [['none', 'None'], ['cracked-lacquer-only', 'Cracked lacquer only', s => /gloss/.test(s.coat)], ['light', 'Light'], ['medium', 'Medium'], ['heavy', 'Heavy']].map(([id, name, when]) => ({ id, name, when, also: { aged: /medium|heavy/.test(id) ? 'aged' : 'new' } })), { hint: 'Worn finish, neck and hardware; a gloss top coat cracks as well. Or only the cracks, on a gloss top coat that is otherwise new.' }),
  ]],
  ['Neck', [
    G('neck', 'Neck wood', 'wood', NECKS, { def: '3-piece-maple-pinstriped-walnut-stripe' }),
    G('profile', 'Neck profile', 'wood', ['Rounded C', 'Rounded D', 'Thin Flat D', 'Soft V', 'EndurNeck style', 'Asymmetric C', 'Asymmetric V'].map(name => ({ id: slug(name), name, section: true })), { hint: 'Cut across at the nut, bass side on the left. Dashed: the same neck at the body.' }),
    G('neckFin', 'Back of neck finish', 'chips', 'Raw / Satin; Tung Oil; Clear Satin; Clear Gloss; Painted Gloss (body colour); Painted Satin (body colour)'),
    G('head', 'Headstock', 'wood', [['strat-style', 'Strat-style'], ['tele-style', 'Tele-style'], ['rg-style', 'RG-style'], ['yildizian-curved', 'Yildizian, curved'], ['yildizian-angular', 'Yildizian, angular', 1], ['yildizian-pointed', 'Yildizian, pointed', 1], ['kyber-style', 'Kyber-style', 1], ['yildizian-bass', 'Yildizian, bass']].map(([id, name, rev]) => ({ id, name, outline: { head: id }, when: s => isBass(s) === (id === 'yildizian-bass'), also: { reverse: rev ? 'reversed' : 'standard' } })), { when: s => !headless(s) && guitar(s) }),
    G('reverse', 'Headstock direction', 'chips', [{ id: 'standard', name: 'Standard' }, { id: 'reversed', name: 'Reverse headstock' }], { when: s => !headless(s), hint: 'Reverse: with the tuners on the treble side.' }),
    G('tip', 'Head shape', 'wood', [['strandberg-style', 'Strandberg-style'], ['mini-kyber-style', 'Kyber-style'], ['yildizian-style', 'Yildizian-style'], ['flush', 'Flush']].map(([id, name]) => ({ id, name, outline: { shape: 'boden', build: 'headless', tip: id } })), { when: headless }),
    // the face of the headstock; `also` makes a choice visible at once: the top comes with the finish of the body, other woods without paint
    G('overlay', 'Head face', 'wood', [{ id: 'neck', name: 'Neck wood', from: 'neck', also: {}, when: s => !headless(s) }, { id: 'board', name: 'Fretboard wood', from: 'board' }, { id: 'top', name: 'Matches the body top', from: 'top', also: { headFin: 'painted-body-colour' } }, ...TOP_WOODS].map(o => ({ also: { headFin: 'natural' }, ...o })), { when: faced }),
    G('headFin', 'Head finish', 'chips', [{ id: 'natural', name: 'Natural' }, { id: 'painted-body-colour', name: 'Body finish' }, { id: 'black', name: 'Black' }], { when: faced }),
    G('truss', 'Truss rod access', 'chips', [{ id: 'head', name: 'At the head' }, { id: 'wheel', name: 'Spoke wheel at the body end' }, { id: 'slot', name: 'Slot in the fretboard', when: is('shape', 'y5') }]),
    G('joint', 'Neck joint', 'chips', [...L('Neck plate', { when: s => guarded(s) || /^y[14]$/.test(s.shape) }), ...L('Bolts with ferrules', { when: s => !OWN.test(s.shape) }), ...L('Recessed bolts', { when: s => OWN.test(s.shape) }), ...L('Set neck; Neck-through', { when: is('shape', 'boden', 'salen') })]),
  ]],
  ['Fretboard', [
    G('board', 'Fretboard wood', 'wood', BOARD_WOODS, { def: 'maple' }),
    G('radius', 'Fretboard radius', 'chips', [...['7.25', '9.5', '10', '12', '14', '16', '20'].map(r => [r, r]), ['10', '16'], ['12', '16'], ['16', '20']].map(([a, b]) => ({ id: a === b ? a : `${a}-${b}`, name: a === b ? `${a}"` : `${a}"–${b}"`, nut: +a, end: +b })), { def: '9.5', hint: 'How round the fretboard is across: the smaller, the rounder. Two numbers: rounder at the nut, flatter at the body.' }),
    G('treat', 'Fretboard treatment', 'swatch', [...TINTS, ...L('Black Denim #2c3036; Painted White #f2f0ea')]),
    G('frets', 'Fret count', 'chips', ['20', '22', '24'].map(n => ({ id: n, name: n, when: s => n > 20 || isBass(s) })), { def: '22' }),
    G('fretless', 'Frets', 'chips', [...L('With frets'), ...L('With lines; Without lines', { when: isBass }).map(o => ({ ...o, name: 'Fretless, ' + o.name.toLowerCase() }))], { when: isBass }),
    G('inlay', 'Inlay shape', 'select', 'Centre Dots; Offset Dots (bass side); Staggered Offset Dots; Staggered Offset Rings; Centre Rings; Blocks; Diamonds; Hexagons; Shark Teeth; Crescent Moons; Crescent Moon + Staggered Dots; Yin Yang; Neo Circle (12th); Acrylic Fret Lines; Acrylic Fret Lines + Dots; None (side dots only)'),
    G('inlayMat', 'Inlay material', 'swatch', INLAY_MATS, { when: s => s.inlay !== 'none-side-dots-only', def: 'black-acrylic' }),
    G('side', 'Side dots', 'chips', 'Luminlay Green; Luminlay Blue; Luminlay Orange; White; Black; White Side Bars'),
    G('boardBind', 'Fretboard binding', 'chips', 'None; Black #101012; White #f3f1ea; Cream #ead9ae; Flamed Maple #e3c287'),
    G('scallop', 'Scalloped fretboard', 'chips', [...L('No'), ...L('Yes', { when: guitar })], { when: guitar }),
    G('nut', 'Nut', 'chips', [...L('Bone #e9ddc0; Black TUSQ #17171a; Ivory TUSQ #efe6cd; Brass #c9a14a'), ...L('Zero fret #c9ccd1', { when: s => headless(s) && !fretless(s) })], { when: s => !bridgeOf(s).lock, hint: 'A Floyd Rose brings its own locking nut.' }),
  ]],
  ['Pickups & electronics', [
    G('pu', 'Pickups', 'chips', [['passive-humbuckers', 'Passive humbuckers'], ['active-humbuckers', 'Active'], ['fishman-style', 'Fishman style'], ['single-coils', 'Single coils']].map(([id, name]) => ({ id, name })), { def: 'single-coils', when: guitar }),
    // for basses: the P, J and soapbar pickups Seymour Duncan sells, and for how many strings
    G('bpu', 'Pickups', 'chips', [['pj', 'P and J', 5], ['p', 'P', 5], ['jj', 'Two J', 5], ['soap2', 'Two active soapbars', 6], ['soap', 'One active soapbar', 6]].map(([id, name, n]) => ({ id, name, when: s => guitar(s) || s.strings <= n })), { when: isBass, hint: s => s.strings === '6' && 'For six strings there are only soapbars.' }),
    G('bpole', 'Poles of the J pickup', 'chips', 'Magnet rods; Hex screws', { when: s => isBass(s) && /j/.test(s.bpu) }),
    G('puLay', 'Pickup layout', 'chips', [['sss', 'Three single coils'], ['ss', 'Two single coils'], ['hss', 'Two singles, humbucker bridge'], ['hsh', 'Humbucker, single, humbucker'], ['hh', 'Two humbuckers'], ['hs', 'Single neck, humbucker bridge'], ['sh', 'Humbucker neck, single bridge'], ['h', 'Bridge humbucker only']].map(([id, name]) => ({ id, name, when: s => inSet(id, s) })), { when: guitar, near: (a, b) => a[0] + a.at(-1) === b[0] + b.at(-1), hint: 'Active and Fishman pickups: only the sets one can buy.' }),
    G('fluence', 'Fishman humbucker', 'chips', [['Modern', 9], ['Classic', 6], ['Open Core Classic', 8], ['Open Core Modern', 8]].map(([name, n]) => ({ id: slug(name), name, when: upTo(n) })), { when: s => fish(s) && hum(s) }),
    G('neckSlant', 'Neck single coil', 'chips', 'Straight; Diagonal', { when: s => pickupKinds(s)[0] === 'single' }),
    G('puCover', 'Humbucker style', 'chips', [{ id: 'uncovered-open-coils', name: 'Uncovered (open coils)' }, { id: 'covered', name: 'Covered' }, { id: 'radiator', name: 'Radiator' }, { id: 'tv', name: 'TV' }, { id: 'mesh', name: 'Slotted with mesh' }], { when: s => passive(s) && hum(s) }),
    G('puMetal', 'Cover finish', 'swatch', COVERS, { when: covered }),
    G('bobOut', 'Outer bobbins', 'swatch', BOBBINS, { when: s => open(s) || covered(s) && /radiator|tv/.test(s.puCover), hint: 'The ones nearest the neck and the bridge.' }),
    G('bobIn', 'Inner bobbins', 'swatch', BOBBINS, { when: s => open(s) || covered(s) && /radiator|tv/.test(s.puCover) }),
    G('poles', 'Pole pieces', 'chips', [{ id: 'screws-and-slugs', name: 'Screws & slugs' }, { id: 'screws', name: 'Screws in both rows' }, { id: 'hex-bolts', name: 'Hex bolts' }, { id: 'rails', name: 'Rails', when: open }, { id: 'double-rails', name: 'Double rails (four in total)', when: open }, { id: 'none', name: 'None (solid cover)', when: s => passive(s) && s.puCover === 'covered' }], { when: s => passive(s) && hum(s) && s.puCover !== 'mesh' }),
    G('puCore', 'Bobbins', 'swatch', [...L('Black #0e0d12; White #f4f1ea; Red #c4202b'), ...L('Zebra #e4d3ba #0e0d12; Reverse Zebra #0e0d12 #e4d3ba', { type: 'multi' })], { when: s => core(s) && hum(s), hint: 'Zebra: the bobbins nearest the neck and the bridge are cream. Reverse: the inner ones.' }),
    G('poleCol', 'Pole finish', 'chips', [...L('Nickel #c9c4b8'), ...L('Black #1b1b1d', { when: s => !fish(s) }), ...L('Gold #d1a344', { when: s => !fish(s) && s.poles !== 'rails' }), ...L('Burnt Chrome #4a3f86', { when: s => !fish(s) && !/rails/.test(s.poles) }), ...L('Black Nickel #5d564e', { when: fish })], { when: s => hum(s) && (fish(s) ? s.fluence === 'open-core-modern' : passive(s) && s.puCover !== 'mesh' && s.poles !== 'none') }),
    G('puSolid', 'Humbucker cover', 'swatch', SEALED, { near: (a, b) => /^black-/.test(a) && /^black-/.test(b), when: s => sealed(s) && hum(s) && !core(s) }),
    G('rods', 'Pickups of single-coil size', 'chips', [['magnet-rods', 'Single coil'], ['rails', 'Humbucker, rails'], ['screws', 'Humbucker, 12 screws'], ['split', 'Humbucker, 3 + 3 screws'], ['hex', 'Humbucker, screws & hex bolts']].map(([id, name]) => ({ id, name, ...(id !== 'magnet-rods' && { when: six }) })), { when: s => solo(s) && !sealed(s) && six(s) }),
    G('puSingle', 'Single-coil covers', 'swatch', SINGLES, { when: s => solo(s) && !(sealed(s) && (teleSet(s) || hum(s) && !fish(s))), def: 'parchment' }),
    G('aged', 'Pickup ageing', 'chips', 'New; Aged', { when: s => !sealed(s) && ['puMetal', 'bobOut', 'bobIn', 'puSingle'].some(id => visible(GROUPS.find(g => g.id === id), s) && opt(s, id)?.age), hint: 'Worn plating and yellowed plastic.' }),
    G('mount', 'Mounting', 'chips', [...L('Direct Mount'), ...L('Black Rings #17171a; Cream Rings #e9d9ae', { when: s => !bars(s) }), { id: 'metal-rings', name: 'Metal rings', when: s => /h/.test(s.puLay) && !bars(s) }], { when: s => guitar(s) && !bars(s), hint: 'Metal rings take the hardware colour. They are only for humbuckers.' }),
    G('cavity', 'Control cavity', 'chips', [{ id: 'front', name: 'Metal plate on the front' }, { id: 'back', name: 'Cover on the back' }], { when: is('shape', 'telecaster') }),
    G('controls', 'Number of knobs', 'chips', [['1', '1 knob', 1], ['2', '2 knobs', 2], ['2s', '2 knobs, one stacked', 2], ['3', '3 knobs', 3], ['4', '4 knobs', 4]].map(([id, name, k]) => ({ id, name, k, when: k > 3 ? s => LESS.test(s.shape) || OWN.test(s.shape) : k > 2 ? s => s.shape !== 'telecaster' : null })), { def: '3' }),
    G('knob', 'Knob style', 'chips', 'Numbered, Parchment #ece8dc; Numbered, White #f9f5f2; Numbered, Black #17171a; Metal; Metal, Abalone Top; Metal, White Pearl Top; Black, No Line #17171a; Black, Ribbed #17171a; Black Plastic #17171a; White Plastic #f0eee8; Cream Plastic #ead9ae; Tamarind Wood #8a5a34; Ebony #1d1817'),
    G('switch', 'Pickup selector', 'chips', [...L('5-Way Blade; 3-Way Blade; 3-Way Toggle', { when: guitar }), ...L('None')], { when: guitar }),
    G('tipCol', 'Selector cap', 'chips', 'Cream #ead9ae; Parchment #ece8dc; White #f0eee8; Black #121214; Match Hardware', { when: s => s.switch !== 'none' }),
    G('mini', 'Extra switches', 'chips', [['none', 'None', 0], ['one', 'One mini switch', 1], ['two', 'Two mini switches', 2], ['kill', 'LED kill switch', 1]].map(([id, name, k]) => ({ id, name, k }))),
    G('jack', 'Output jack', 'chips', [...L('Boat plate on the top', { when: is('shape', 'stratocaster') }), ...L('Angled, on the back', { when: s => LESS.test(s.shape) || s.shape === 'y1' }), ...L('Side cup; Side'), { id: 'oval-plate', name: 'Oval plate on the side' }, { id: 'square-plate', name: 'Square plate on the side', when: s => s.edges === 'original' ? s.shape !== 'stratocaster' : s.edgeSize <= 6 }]),
    G('guard', 'Pickguard', 'chips', 'Parchment 3-Ply #ece8dc; White 3-Ply #f2f0ea; Mint Green 3-Ply #dfead2; Black 3-Ply #17171a; Black Satin #242428; Cream #ead9ae; White Pearloid #dfe2e2; Red Tortoise #7a2414; Mirror Gold #e0b850; None', { when: guarded }),
  ]],
  ['Hardware', [
    G('hw', 'Hardware colour', 'swatch', HW, { def: 'chrome' }),
    G('bridge', 'Bridge', 'chips', BRIDGES.map(o => ({ ...o, when: s => headless(s) === !!o.less && isBass(s) === !!o.bass && s.strings <= (o.most || 6) && (!o.tele || s.shape === 'telecaster' && pickupKinds(s)[2] === 'single') })), { def: 'gotoh-510-tremolo', near: (a, b) => !!bridgeOf({ bridge: a }).arm === !!bridgeOf({ bridge: b }).arm }),
    G('floyd', 'Floyd Rose mounting', 'chips', [{ id: 'elevated', name: 'Elevated' }, { id: 'routed', name: 'Routed into the body' }], { when: is('bridge', 'floyd-rose-original'), hint: 'Elevated: it stands on the top. Routed: it sits lower, in a recess with room to pull it up.' }),
    G('hpiece', 'Headpiece', 'chips', [{ id: 'hipshot-headpiece', name: 'Hipshot Traditional' }, { id: 'hipshot-lowpro', name: 'Hipshot LowPro', when: s => guitar(s) && s.tip === 'flush' }], { when: s => headless(s) && guitar(s), hint: 'The smaller LowPro is screwed to the end of the neck, so it needs the flush head shape.' }),
    G('tuners', 'Tuners', 'chips', [...L('Gotoh SG381 (locking); Gotoh SD91 (vintage); Hipshot Grip-Lock (locking)', { when: guitar }), ...L('Hipshot Ultralite, Clover Keys; Hipshot Ultralite, Y Keys', { when: isBass })], { when: s => !headless(s) }),
    G('cover', 'Rear cavity cover', 'chips', [...L('Black'), { id: 'match-body', name: 'Matched grain (cut from the body)' }, ...L('Maple; Mahogany; Ebony; Purpleheart; Zebrawood; Roasted Flamed Maple')], { when: rearRouted }),
    G('tremCover', 'Tremolo cover', 'chips', [...L('Parchment #ece8dc; White #f2f0ea; Black #17171a'), { id: 'match-body', name: 'Matched grain (cut from the body)' }, ...L('Ebony; Purpleheart; Roasted Flamed Maple; None')], { when: s => !!bridgeOf(s).arm }),
  ]],
];
export const GROUPS = SECTIONS.flatMap(s => s[1]);

// ---- state ----
export const visible = (g, s) => !g.when || g.when(s);
export const optsFor = (g, s) => g.opts.filter(o => !o.when || o.when(s));
export const defaults = () => Object.fromEntries(GROUPS.map(g => [g.id, g.def ?? g.opts[0].id]));
// Returns a state in which every value exists and is allowed; anything else falls back to the default or first allowed option.
export function normalise(input) {
  const s = { ...defaults(), ...input };
  for (const g of GROUPS) {
    if (g.ui === 'range') { const v = +s[g.id]; s[g.id] = v >= g.min && v <= g.max ? v : g.def; }
    else if (g.ui === 'color') { if (!/^#[0-9a-f]{6}$/i.test(s[g.id])) s[g.id] = g.def; }
    else { const o = optsFor(g, s); if (!o.some(x => x.id === s[g.id])) s[g.id] = (g.near && o.find(x => g.near(x.id, String(s[g.id]))) || o.find(x => x.id === g.def) || o[0] || g.opts[0]).id; }
  }
  return s;
}
// A search also offers options that don't apply yet. A way to one is the list of choices, as [group, option], that leads there.
export const after = (s, way) => way.reduce((t, [g, o]) => normalise({ ...t, ...o.also, [g.id]: o.id }), s);
const choose = (g, o, s, depth, test = o.when) => { const way = unlock(test, s, depth)?.concat([[g, o]]); return way && after(s, way)[g.id] === o.id ? way : null; };
// The shortest way that makes `test` pass, null if there is none. It only tries the groups which the test looks at.
function unlock(test, s, depth) {
  if (!test || test(s)) return []; if (!depth) return null;
  const asked = new Set(), tried = []; let best = null; test(new Proxy(s, { get: (o, k) => (asked.add(k), o[k]) }));
  for (const g of GROUPS) if (g.opts && asked.has(g.id)) for (const o of g.opts) if (o.id !== s[g.id]) { const way = choose(g, o, s, depth - 1); if (way && !(way.length >= best?.length)) { const t = after(s, way); if (test(t)) best = way; else tried.push([t, way]); } }
  if (!best) for (const [t, way] of tried) { const more = unlock(test, t, depth - 1); if (more && !(way.length + more.length >= best?.length)) best = [...way, ...more]; }
  return best;
}
// Everything else it takes to choose o in g on the guitar S, null if there is no way, if need be on the other instrument. Options with the same condition share the answer until the guitar changes.
let known = new Map();
export function wayTo(g, o, S) {
  if (known.S !== S) { known = new Map(); known.S = S; } const k = known.get(g) || known.set(g, new Map()).get(g); if (k.has(o.when)) return k.get(o.when);
  const test = s => visible(g, s) && (!o.when || o.when(s)), swap = [GROUPS[0], GROUPS[0].opts.find(x => x.id !== S.inst)], over = after(S, [swap]); let way = null;
  for (const depth of [2, 3]) if (!way) { way = unlock(test, S, depth); const there = way?.length < 2 ? null : unlock(test, over, depth); if (there && !(way?.length <= there.length + 1)) way = [swap, ...there]; }
  for (const step of way || []) { const less = way.filter(x => x !== step); if (test(after(S, less))) way = less; }
  k.set(o.when, way); return way;
}
// Crackle paint on the front, or on the back and sides
export const cracked = (s, rear) => filled(s) && (s.crack === 'all' || s.crack === (rear ? 'back' : 'front'));
export const opt = (s, id) => GROUPS.find(g => g.id === id).opts.find(o => o.id === s[id]);
// The build the site opens with, as a link. Links hold only what differs from each option's `def`: change this line, not a `def`, or links people have saved turn into other guitars
const START = 'shape=telecaster&scale=28&topType=none&armCut=14&bellyCut=22&binding=natural-top-wood&trans=black-stain&cali=none&edge=none&coat=tung-oil&rear=natural-clear&head=yildizian-curved&truss=wheel&board=ebony-less-colour-variation&inlayMat=mother-of-pearl&pu=passive-humbuckers&puLay=h&poles=double-rails&mount=metal-rings&cavity=back&controls=1&knob=black-no-line&switch=none&jack=square-plate&guard=none&hw=black&bridge=evertune&cover=maple';
// Whole guitars after real ones: the picture (presets/<id>.jpg), a name for screen readers, the post that shows the real one, and what differs from the usual parts of its body. own: these differences
const DARK = 'cali=none&edge=none&hw=black', BARE = DARK + '&topType=none';
export const PRESETS = [
  ['strat', 'Stratocaster-style, relic green', 'Dhm28HfpRB0', BARE + '&shape=stratocaster&body=mahogany&pieces=1-piece&finish=custom&customColor=#33721f&customKind=metallic&relic=light&aged=new&neck=mahogany&neckFin=tung-oil&head=strat-style&reverse=reversed&joint=bolts-with-ferrules&board=roasted-eucalyptus&inlay=none-side-dots-only&nut=black-tusq&pu=passive-humbuckers&puLay=hh&bobOut=black&bobIn=cream&guard=none&controls=3&knob=numbered-black&switch=3-way-toggle&tipCol=black&jack=side&bridge=hipshot-contour-tremolo&tuners=hipshot-grip-lock-locking&cover=mahogany&tremCover=none'],
  ['tele-black', 'Telecaster-style, black baritone', 'DQBy0GhiAMA', START],
  ['tele-amber', 'Telecaster-style, amber', 'DYRF8qKjRr1', BARE + '&shape=telecaster&body=poplar&pieces=1-piece&finish=custom&customColor=#dc9a08&customKind=translucent&head=yildizian-curved&neck=3-piece-maple-mahogany-stripe&neckFin=clear-gloss&board=maple&inlayMat=black-acrylic&pu=passive-humbuckers&puLay=hh&puCover=covered&puMetal=brushed-nickel&mount=black-rings&controls=2&knob=black-no-line&jack=square-plate&guard=black-3-ply&bridge=hipshot-hardtail&tuners=hipshot-grip-lock-locking'],
  ['rg', 'RG-style, amber burl', 'DcYAicMjd0S', 'shape=rg&hw=black&body=poplar&pieces=1-piece&top=poplar-burl&match=single-piece&grade=standard&finish=burst&burst=autumn-burst&cali=none&edge=none&neck=5-piece-maple-ebony-rosewood-pinstriped&overlay=top&headFin=painted-body-colour&board=ebony&inlayMat=mother-of-pearl&puLay=hs&neckSlant=diagonal&rods=rails&puSingle=black&poleCol=gold&controls=2&knob=black-plastic&bridge=gotoh-510-tremolo&floyd=elevated&tremCover=none&tuners=hipshot-grip-lock-locking'],
  ['boden', 'Boden-style, purple burl', '', 'shape=boden&strings=7&scale=26.5&body=poplar&pieces=1-piece&top=poplar-burl&finish=trans&trans=translucent-purple&cali=california&caliW=65&edge=black-burst&neckFin=tung-oil&overlay=top&headFin=painted-body-colour&board=palemoon-ebony&inlay=staggered-offset-rings&inlayMat=mother-of-pearl&nut=black-tusq&controls=1&hw=black&cover=match-body'],
  ['y1', 'Shape 1, red', 'DP1aNHKiMnN', BARE + '&shape=y1&finish=solid&solid=ferrari-red&board=ebony-less-colour-variation&inlayMat=mother-of-pearl&cover=mahogany'],
  ['y2', 'Shape 2, dark red', 'DWMLgGyiCmK', BARE + '&shape=y2&scale=27&finish=metal&metal=red-metallic&coat=satin-matte&board=ebony&inlayMat=mother-of-pearl&cover=maple'],
  ['y3', 'Shape 3, natural', 'DejlTT8DWji', BARE + '&shape=y3&scale=26.5&body=figured-rosewood&pieces=3-piece&mid=alder&finish=natural&coat=satin-matte&neck=5-piece-maple-ebony-rosewood-pinstriped&headFin=black&board=ebony-less-colour-variation&inlay=none-side-dots-only'],
  ['y4', 'Bass shape 1, sunburst', 'Dbszm0EDR8f', 'shape=y4&topType=none&hw=chrome&pieces=1-piece&finish=burst&burst=honey-burst&cali=none&edge=none&board=rosewood&inlayMat=mother-of-pearl'],
  ['y5', 'Bass shape 2, purple burst', 'Dc_QISFDXde', 'shape=y5&hw=black&top=poplar-burl&match=single-piece&grade=standard&finish=burst&burst=purple-burst&cali=none&edge=none&neck=17-piece-ebony-maple-rosewood-pinstriped&board=ebony-less-colour-variation&inlay=none-side-dots-only'],
].map(([id, name, post, q]) => { const o = Object.fromEntries(new URLSearchParams(q.replace(/#/g, '%23'))); return { id, name, post, own: o, build: normalise({ ...MODELS[o.shape], ...o }) }; });
export const encode = s => { const d = defaults(), q = new URLSearchParams(GROUPS.filter(g => String(s[g.id]) !== String(d[g.id])).map(g => [g.id, s[g.id]])).toString(); return q === START ? '' : q || 'shape=' + s.shape; };
export const decode = h => normalise(Object.fromEntries([...new URLSearchParams(h.replace(/^#/, '') || START)].filter(([k]) => GROUPS.some(g => g.id === k))));
export const inMm = v => +v ? v + ' mm' : 'None';
export const specs = s => SECTIONS.map(([t, gs]) => [t, gs.filter(g => visible(g, s)).map(g => [g.label, g.ui === 'range' ? inMm(s[g.id]) : g.ui === 'color' ? s[g.id] : opt(s, g.id).name])]);

// ---- geometry seen from above (mm, y down towards the tail, 0 = the saddles of a guitar with a headstock, nut at negative y). u: 0 bass string, 1 treble string ----
// Headless: the tuners stand where the wood ends, so the saddles go as far back (dy) as the body allows
const TAIL = { boden: 52, salen: 43, kyber: 57, y5: 55.8 };
// Bass necks by the number of strings: from string to string at the nut, from the outer string to the edge of the fretboard there, and how much more that is at the saddles
const BASS_NECK = { 4: [11.3, 4.05, 2.65], 5: [10, 3.5, 3.35], 6: [9.4, 3.5, 3.35] };
export function geometry(s) {
  const n = +s.strings, less = headless(s), { b, t } = s.scaleType === 'multiscale' ? opt(s, 'multi') : { b: s.scale, t: s.scale }, B = b * 25.4, T = t * 25.4, scale = (B + T) / 2, bridge = bridgeAs(s);
  const dy = less ? Math.min(14, Math.max(4, TAIL[s.shape] - bridge.back)) : 0;
  const [close, rim, more] = isBass(s) ? BASS_NECK[n] : [7.2, 3.4, 0], nutHalf = (n - 1) * close / 2, bridgeHalf = (n - 1) * pitchOf(s) / 2, grow = bridgeHalf - nutHalf;      // outer strings, half spacing
  const m = 2 ** (-9 / 12), Y9 = dy - scale * m, fretY = (f, u = .5) => Y9 + (B + (T - B) * u) * (m - 2 ** (-f / 12)), nutY = (u = .5) => fretY(0, u), saddleY = (u = .5) => Y9 + (B + (T - B) * u) * m;      // on a multiscale the 9th fret is the straight one
  const stringX = (u, y) => (2 * u - 1) * (nutHalf + grow * (y - nutY(u)) / (saddleY(u) - nutY(u)));
  const edge = y => nutHalf + rim + (grow + more) * (y - dy + scale) / scale;          // half width of the board
  const slope = (saddleY(0) - saddleY(1)) / (2 * bridgeHalf);                          // of the line of the saddles
  return { n, scale, dy, slope, pitch: pitchOf(s), bridgeHalf, tail: less ? { Y: 1 - dy - bridge.back, slope } : null, bridge, fretY, nutY, saddleY, stringX, edge, frets: +s.frets };
}
