---
name: edit-guitar
description: Change how the guitar looks or what can be chosen. Add, change or remove an option, wood, finish, colour, inlay, pickup, bridge, head or body shape, move a part, fix a shape or proportion, or change the build the site opens with. Holds the measurements and where they came from. Use before editing data.js, layout.js, woods.js, finish.js or any part of the 3D model.
---

# Change the guitar

1. See the real thing first: product photos from several sides, or the maker's drawing if there is one. What is already measured, and how, is in [sources.md](sources.md). Don't model from memory.
2. Make the change as below.
3. Run `node test.mjs`, then the sweep for the groups you touched, then take pictures close up and compare them with the photos (`look` skill).

## An option

1. **`js/data.js`**: add it to its group in `SECTIONS`, or add a group with `G(id, label, ui, options, extras)`.
   - `ui` is `chips`, `swatch` (every option needs a colour or a wood), `wood`, `select`, `range` (a slider, needs `min` and `max`) or `color`.
   - Options can be written `'Name #hex #hex; Name'`. The id is the slug of the name.
   - Extras of a group: `def`, `when: s => …` (when it is shown), `hint`, `min` and `max`. Extras of an option: `when`, `also: { group: 'id' }` (set together with it), `from` (its thumbnail copies the choice of another group), `section` (its thumbnail is a cut through the neck, drawn by `sectionSwatch` in neck.js), `outline` (its thumbnail is the outline of these options, drawn by `outlineSwatch` in layout.js), `label` (what screen readers hear instead of the name).
   - The `def` of a new group must look like the guitar did before, because every saved link gets it.
2. **`deps`** of the part that draws it, or `FINISH_KEYS` in finish.js if it changes the lacquer or wood of the body.
3. **The part**: use it in `build`. If it cuts into the body, return the hole from `routes()`.
4. **`LOOK` in `js/app.js`**: add the group to the row whose view shows it, so the camera goes there.

Search, thumbnails, the build sheet and the links follow by themselves.

## A wood

`W('Name', light, dark, { … })` in data.js, then its name in `BODY_WOODS`, `TOP_WOODS` (also the head faces), `BOARD_WOODS` or `NECKS`. The owner chose these lists: ask before adding one. Everything is optional:

| Setting | Meaning |
| --- | --- |
| `ring: [mm, strength, shape, variety]` | Growth rings: spacing, darkness, shape (positive: darkens slowly and stops sharply, negative: the other way round), how much they differ from each other |
| `line: [strength, mm]` | Thin dark line at each ring |
| `cut` | `flat` (arches), `side`, `rift`, `quarter` (straight lines), or where the heart of the tree is: `[x, depth, taper, wobble]` |
| `jitter` | How ragged the rings are along the fibres |
| `pore: [density, length, width, early, strength]`, `p` | Pores in mm, `early` 1 = only at the start of a ring, and their colour |
| `streak: [strength, mm]`, `c`, `p` | Coloured streaks and their colours |
| `flame: [strength, scale]` | Flame figure |
| `fig: [name, strength, scale]` | `quilt`, `birdseye`, `burl` or `spalt` |
| `web`, `ribbon`, `fleck`, `tone`, `fibre`, `rough` | Dark web lines, interlocked grain, ray flecks, cloudiness, fine fibres, roughness |

A photographed wood also needs an entry in `js/wood-photos.js`. How the three existing ones were made: straighten the photo so 8 pixels are 1 mm, take the colour from white paper lying beside the wood, even out the light, fill tape, labels and holes from the wood around them, crop everything else, and save without metadata. List it in `CREDITS.md`.

## A finish

Colours go in `TRANS`, `BURSTS`, `SOLIDS`, `METALS`, `SPARKLES` or `SPECIALS`. The special ones have a `mode`, drawn by the shader `FINISH` in finish.js. A new mode goes at the end of `MODES`, because the first six let the wood show through and are recognised by their position, and into `TEXTURED` if it has its own bumps or metal. Pickup looks are `COVERS`, `BOBBINS` and `SINGLES`; `tex` names a pattern in electronics.js, `age` means it is also sold aged.

## Cracks and wear

- Two kinds of cracks: the cracked finish is paint that splits into islands (`crackle` in finish.js), and the fine lines of a relic are old gloss lacquer (`relic` in relic.js).
- Wear is measured in mm: above 0 the finish is gone. A body wears at `spotsOf`, along its rim, and in chips. `BY(a, b, c)` holds the values for light, medium and heavy.
- Patterns take the position in 3D, so they run over the edges without a seam. The rounded edges are unrolled in the texture: `unroll` in finish.js and body.js must agree.
- Necks, heads and fretboards go through `wornPart`, which wears any finished material. Without a relic it returns the material untouched.
- Metal and plastic: guitar.js calls `setAge` before it builds the hardware and electronics, `metal` and `plastic` then mark their materials with `WORN` and `WEARS`, and scene.js adds `PARTS_GLSL` to three's shader for those.
- It is drawn again on every change, so keep it fast: about 50 ms on an M-series Mac. `M`, `mbm` and `lump` are the fast versions of `N`, `fbm` and `cell`.

## A part

- Its position belongs in `js/layout.js`, never in the part itself.
- A bridge is `BR(name, front, back, half, { arm, lock, tele, most, less, bass })` in data.js: in mm from the saddles to its front and back edge, its half width, and whether it has an arm, a locking nut or a Tele plate, for how many strings it is sold, and whether it is for headless guitars or for basses. Pickguard, pickups and covers are placed from these. Its model goes into bridges.js, or less.js if it is headless.
- Contours: `CARVE` in surface.js holds the line, circle or planes where each one starts, the sliders (`armCut`, `bellyCut`, `edgeSize`) how deep it goes. `MODELS` sets the usual depth of each body. Facets that belong to a shape and have no slider are in `FACETS`, a heel that gets thinner in `THIN` or `TAPER`. test.mjs checks that at least 3 mm of wood is left between front and back.
- Lettering is `logo(name, width)` from logos.js with `engraved(hardware colour)` on metal; it lies flat and faces +z. Trace a new logo from the maker's own picture. The logo on the headstock has its place in `LOGO` (neck.js), and test.mjs checks that it keeps clear of the edge and the tuners.
- A body shape needs an outline in `SHAPES`, places in `SPOTS` (layout.js), an edge and carving (surface.js), a set of parts in `MODELS` and, if it has one, a pickguard in `GUARDS`. If it was traced from one with more than six strings, say so in `TRACED` (layout.js). A headstock needs an outline and the tuner posts in `HEADS` (shapes.js), its thickness in head.js, and in neck.js a place for the logo (`LOGO`, and `BESIDE` for necks with dark strips) and for the truss rod slot (`SLOT`).
- parts.js has the shapes: `slab`, `lathe`, `loft`, `tube`, `knurled`, `spring`, `screw`. Collect them with `batch()`, which merges them into one mesh per material.
- Give every edge a small radius (`bevel`); a perfectly sharp edge catches no light and looks fake.

## The build the site opens with

Choose the options on the site and copy what comes after `#` in the address into `START` in data.js, exactly as the site wrote it. Then retake `preview.jpg` (`look` skill).

A preset is a line in `PRESETS` (data.js): only what differs from the usual parts of its body. test.mjs checks that it is possible. Then take its picture with `presets.mjs` (`look` skill) and add it to the strip in the README.

## What makes it look real

- Black hardware is nearly black on purpose, as in product photos.
- Wood and pigment under lacquer have almost no shine of their own; only the lacquer reflects.
- A veneer is 0.6 mm thick, so the edge treatment cuts through it and the body wood shows. A 1/4" top shows its own wood down to 6.35 mm (`cutAt` in finish.js).
- `shift: 200` gives a neck or board straight grain, `62` arches.
