---
name: look
description: See and test the guitar site. Takes pictures of any build from any angle, compares options, runs the page like a visitor (drag, touch, export, links), builds every option to find errors, and retakes the README picture. Use after any change to the 3D model, an option, a finish or the page, whenever something looks wrong, and to run, launch, screenshot or test the site.
---

# Look at the guitar

The scripts start their own server and Chrome and stop both at the end. Run them from the repo root. They need Google Chrome, Node 22.15 or newer, and once per computer:

```sh
npm install --prefix .claude/skills/look --no-package-lock
```

## Pictures

```sh
node .claude/skills/look/shot.mjs '[{"view":"front"},{"view":"head"},{"s":"+overlay=board","view":"head"}]'
```

Then open the printed file with the Read tool. A list can also come from a file: `shot.mjs list.json`. Each entry:

| Key | Meaning |
| --- | --- |
| `s` | The build. Empty: the one the site opens with. `a=b&c=d`: a link, everything else at its default. `+a=b`: the opening build with changes |
| `view` | hero, front, back, bass, treble, body, arm, belly, bridge, head, heel, neck, jack, controls, board, radius, dots, pickups or truss |
| `cam` | Instead of `view`: `{"az":25,"el":-18,"dist":420,"target":[60,-20,0]}`, degrees and mm. az 90 is the treble side, 180 the back |
| `only` | Shows only some parts: `"neck,hardware"` (body, neck, hardware, electronics) |
| `w`, `h`, `back` | Size in pixels and background colour |

`COLS=2` sets the pictures per row and `NAME=head` the file name, so sheets can be compared. For each picture it prints how long the rebuild took and how much of the picture differs from the one before: an option that changes 0.00 % does nothing in that view.

Every body with its usual parts as a link: `node -e "import('./js/data.js').then(D=>D.GROUPS.find(g=>g.id==='shape').opts.forEach(o=>console.log(D.encode(D.normalise({...o.also,shape:o.id})))))"`. `shape=rg` alone puts Strat parts on an RG body.

Good cameras: whole guitar 2150 mm from [0,320,0], body 900 from [5,60,0], headstock 420 from [5,740,0], bridge 420 from [20,0,0], neck joint az 180 to 205, 520 from [0,210,-20]. On a headless guitar the bridge and the nut sit some 50 mm lower, and a bass is 2600 mm from [0,420,0].

These are stills. The page itself draws a quicker version, with faults of its own: `node .claude/skills/look/preview.mjs '#shape=rg'` saves a sharp picture of the page with that build as `out/page.png` (`'#'` for the opening build).

Judge the pictures, don't just take them. Go close, look at front, back and edges, and put a photo of the real part beside them. After a change to a shape or position check the other bodies too, a hardtail and a tremolo, headless, a bass, more strings, a reversed headstock, and left-handed.

## Tests

| After changing | Run |
| --- | --- |
| Anything | `node test.mjs` |
| Options, woods, finishes, parts | `node .claude/skills/look/sweep.mjs <group ids>`, without ids for all of them (about three minutes). It starts six copies of the model; put `N=3` in front if the computer is busy. `WITH='relic=heavy'` in front adds that to every build. `sweep.mjs random` tries 400 random combinations, for faults that need several options at once |
| The page, camera, mouse or export | `node .claude/skills/look/page-test.mjs`, or only some of `start drag touch export` |
| A preset, or the look of the guitar in general | `node .claude/skills/look/presets.mjs <ids>`, which retakes `presets/<id>.jpg` for the page and the README |
| The opening build or the look of the page | `node .claude/skills/look/preview.mjs`, which retakes `preview.jpg` for the README |

`LIVE=1` in front of page-test.mjs tests the published site instead of these files.

A rebuild should stay well under half a second, or changing options feels slow. The page tests reach into the page through `window.T`, which `lib.mjs` adds; it isn't in the site itself.
