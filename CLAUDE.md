# Yildizian Custom Shop

A website that shows a custom guitar in 3D: Stratocaster-style, Telecaster-style and RG-style bodies with hardware by Hipshot, Gotoh, Floyd Rose and EverTune. Live at https://giorgoschr.github.io/yildizian-custom-shop/.

It was copied in December 2026 from the owner's [headless guitar builder](https://github.com/GiorgosChr/headless-guitar-builder) and keeps its page, camera, woods, finishes and tools. What both still share is listed under "The sister site".

GitHub Pages serves the root of `main`, so **a push to `main` publishes the site**. Plain ES modules: no build step, no framework, no packages. three.js r188 is in `vendor/`.

## Commands

| Command | What it does |
| --- | --- |
| `node test.mjs` | Links, scale lengths, string heights, tuner places, the logo's place, contours, pickguards and overlapping parts in about 540 builds. 5 seconds, needs Node 22.15 or newer. Run it after every change. |
| `node .claude/skills/look/shot.mjs '[{"view":"front"},{"s":"+top=flamed-maple","view":"body"}]'` | Pictures of any build from any side on one sheet. Look at them after every visible change. |
| `node .claude/skills/look/sweep.mjs top finish` | Builds every option of these groups. Without names all of them, on all three bodies (about three minutes). |
| `node .claude/skills/look/page-test.mjs` | Uses the page like a visitor: links, dragging, touch, export. |
| `python3 -m http.server` | Opens the site locally. Modules don't load from `file://`. |

The details are in three skills: `look` (pictures and tests), `edit-guitar` (options, woods, finishes, parts, measurements and their sources) and `publish` (commit, push, check the live site, release).

## What the owner decided

Most of it was settled on the headless site and holds here too. Keep to it unless the owner says otherwise.

**What it is for**
- A visual reference for custom guitars: for looking at a build, not ordering one. An option stays only if it changes how the guitar looks. So no string specs, chambering, fret wire or strap pin choices.
- As realistic as possible: real proportions and colours, nothing overlapping or floating.
- Logos: Yildizian's on the website and on every headstock, as on their own guitars, and the hardware makers' own on their bridges and tuners, where the real parts carry them. No other lettering. All outlines are in `js/logos.js`.
- No ray tracing.
- Extra custom-shop features: suggest them first, then add only what the owner picks.

**The guitar**
- Three bodies for now, named "Stratocaster-style", "Telecaster-style" and "RG-style". Always say "-style": they are not made by Fender or Ibanez.
- Picking a body also sets the parts that belong to it (`MODELS` in data.js: headstock, bridge, tuners, pickups, knobs, jack, pickguard, neck joint). Woods and finish stay. Every part can then be changed on its own.
- Every headstock also comes reversed.
- Fretboard radius can be chosen, also compound (rounder at the nut).
- Six strings, 22 or 24 frets, always steel. Scale 25.5", 26.5" or 27", or baritone: 28", 28 5/8" or 29.75". A baritone gets 24 frets and thicker strings; the bridge stays where it is and the neck gets longer.
- Body contours have sliders in mm: forearm, belly and the width of the edges. No contour on the horn. Each body starts with the contours it usually has.
- The body blank is 1, 2 or 3 pieces.
- Woods are only these. Body: alder, basswood, swamp ash, ash, mahogany, poplar. Tops: flamed, quilted, spalted, flamed spalted and plain maple, poplar burl. Necks: maple with the pinstriped walnut stripe, maple, walnut, mahogany, roasted maple, the 5 and 7-piece mixes of maple, walnut and mahogany, and maple with pinstriped dark strips as on one of Yildizian's own guitars. Fretboards: ebony (also with less colour variation), royal and pale moon ebony, rosewood, and maple, birdseye and flamed maple, each also roasted.
- The headstock's face is the neck wood, the fretboard wood, the body's top or any of the top woods.
- The truss rod is reached at the headstock or at a spoke wheel at the body end of the fretboard.
- The Tele-style body has its controls on a metal plate, or under a cover on the back (`cavity`) as on Yildizian's own. The bridge humbucker then moves up and the knobs apart.
- The RG-style body has one control cover on the back. The other plate there is the cover of the tremolo springs.
- No flamed koa binding.

**Hardware, pickups and finish**
- Hardware only by Hipshot, Gotoh, Floyd Rose and EverTune, modelled after the makers' own numbers. The hardware colour applies to all metal parts.
- The Floyd Rose stands above the body or sits in its routing (`floyd`); the RG-style body comes with the routing.
- Only vintage tuners get a string tree: the locking ones have staggered posts, and Yildizian's own guitars have none.
- Pickups are passive, active, Fishman style or single coils. Covers, coils, pole screws and rings: only what Bare Knuckle and Seymour Duncan sell, and two extras the owner asked for: double rails (two blades per coil, four in a humbucker) and the metal rings of their own guitars.
- Active and Fishman pickups come only in the sets and colours their makers sell (`SETS`, `sealed` and `fish` in data.js); any other layout turns into the nearest one sold.
- Humbuckers in the size of a single coil can replace the single coils (`rods`).
- A single coil at the neck can also sit diagonally, its treble end nearer the neck, as on Yildizian's own guitars.
- A single knob sits midway between where volume and tone would be. There is a black knob without a line.
- A blade switch has screws only on a pickguard or control plate. In bare wood it is held from behind: the owner took the two screws for stray dots.
- The black burst goes over the California burst, so both can be used together.
- Relic in three levels, light, medium and heavy, wears the whole guitar: finish, neck, fretboard, metal and plastic. Gloss lacquer cracks with it. "Cracked lacquer only" is just those cracks on a guitar that is otherwise new. Strings and frets stay new.
- Cracked finish (crackle paint) is something else: only for opaque colours, on the front, the back and sides, or both, with a second colour under the cracks.

**The page**
- Dark for everyone, whatever the visitor's system is set to. The Light button lasts for that visit.
- It opens with `START` in `js/data.js`, a copy of one of Yildizian's own guitars: [the baritone Tele](https://www.instagram.com/yildizianguitars/p/DQBy0GhiAMA/), as the owner asked, with its forearm contour. One of the light panels (`BOXES` in scene.js) is there so that the contour shows in the opening view. `preview.jpg` in the README shows the same build.
- Dragging sideways turns the guitar. Dragging up or down tilts it, or moves along it once zoomed in.
- Export gives any set of views, on one picture or as separate files. The build sheet is optional.
- Page and README link to the Instagram pages @yildizianguitars and @gandk.instruments and to gandkinstruments.com, with icons. The README has no text: only the picture and these links (`links/*.svg`).

## How it works

All sizes are in mm, seen from the front of a right-handed guitar: X from bass (−) to treble (+), Y up towards the nut, Z towards the viewer. z = 0 is the top of the body, −44 its back. The surface of the fretboard is at `L.boardZ`: 10, or lower over a Floyd Rose in its routing. Y = 0 is the line of the saddles, the nut is at Y = scale length. Left-handed mirrors the finished model.

A build is an object of option ids: `{ shape: 'stratocaster', top: 'flamed-maple', … }`. The address holds, after `#`, only what differs from each option group's `def`. An empty one means `START`.

On every change `guitar.js` calls `layout(s)` (where everything sits), `bodySurface(s, L)` (heights of top and back), then `build(s, L, surf)` of each part that has a changed option in its `deps`.

| File | Contents |
| --- | --- |
| `js/data.js` | Every option and wood, which options apply when, links, `START`, scale geometry |
| `js/layout.js` | Position of every part: pickups, controls, pickguard, covers, jack, bolts, strap pins, string heights |
| `js/shapes.js`, `js/head.js` | Traced outlines of the bodies, pickguards and headstocks; where the tuners stand |
| `js/surface.js`, `js/body.js` | The carving (edges, forearm, belly, neck pocket), and the body mesh with its holes |
| `js/neck.js` | Neck, headstock with the logo, fretboard, frets, nut, inlays, truss rod access |
| `js/logos.js` | Outlines of the logos, as flat lettering for any part |
| `js/bridges.js` | All bridges, their tremolo arms and what one sees of them inside the body |
| `js/hardware.js` | Strings, tuners, string trees, locking nut, neck plate or bolts, strap pins, tremolo cover. Draws the bridges too |
| `js/electronics.js` | Pickups, pickguard, control plate, knobs, switches, jack, rear covers |
| `js/woods.js`, `js/wood-photos.js` | Wood grain drawn by a shader; the three photographed woods |
| `js/finish.js` | Body finish in two passes: the bare wood, then everything sprayed on it |
| `js/relic.js` | Wear: on the body (shader used by finish.js), on necks, heads and fretboards (`wornPart`), on metal and plastic (`PARTS_GLSL`) |
| `js/bake.js`, `js/materials.js`, `js/parts.js` | Shader to texture; metals and plastics; geometry helpers |
| `js/scene.js` | Lights, reflections (bright metal has its own, or chrome looks grey from the front; both are mirrored for left-handed guitars), camera, mouse and touch, stills. Its first lines document the viewer |
| `js/app.js` | The page: option panel, search, undo, automatic camera, export |

## Rules and traps

- **Never change a group's `def`, and never rename or reuse an option id.** Links people saved hold only the differences from `def`, so they would turn into other guitars. Removing an option is fine: old links fall back to one that exists. To change the build the site opens with, replace `START`.
- Black dots on the page mean invalid pixels, usually from points without a normal. `mend` in parts.js repairs those in every part after it is built. Stills from shot.mjs hide such dots, so look at the live page too.
- An option that does nothing is usually missing from the `deps` of its part, or from `FINISH_KEYS` in finish.js.
- Never dispose materials from `woodMaterial`, `paintMaterial`, `metal` or `plastic`: they are shared and cached. `trim` in bake.js frees the wood, paint and wear textures once they are off the guitar; a new cache of textures should go through `keep` as well, or phones run out of memory.
- Uvs of wooden parts are positions in mm (u = x, v = Y), so the grain runs on from part to part.
- Everything that cuts into the body reports its hole in `routes()` of hardware.js (with bridges.js) or electronics.js. test.mjs checks those for overlaps.
- test.mjs loads layout.js, hardware.js, bridges.js and electronics.js in Node, so loading them must not touch the page or the graphics card.
- Stay on three.js r188: `patchChunks` in scene.js rewrites three's shaders.
- No new dependencies in the site. Third-party material needs an entry in `CREDITS.md`.
- The repo is public. Reference photos, drawings and web pages are for looking and measuring only and never go in it, and neither do personal details, photo metadata or local paths.

## The sister site

`js/woods.js`, `js/wood-photos.js`, `js/bake.js`, `js/materials.js`, `js/relic.js`, `js/finish.js`, `js/scene.js`, `js/app.js`, `style.css` and the tools in `.claude/skills/look` began as copies and are still nearly the same. A fix in one of them is usually worth making in both repos: ask the owner, then compare with `diff`. Body, neck, hardware and electronics are separate. Made here and not there yet: the reflections of bright metal and the mirrored studio for left-handed guitars (`studioEnvironment` and `furnish` in scene.js), the views turned out of the glare (`VIEWS`), and painted heads and necks in exactly the body's translucent colour (`paintMaterial` in finish.js), oil that darkens and warms the wood (`WET`), black stain with calmer grain (`stain`), and the light panel that shows the forearm contour in the opening view (`BOXES`).

## Known limits

- Tested only in Chrome on a Mac, including its phone emulation. Never in Safari or Firefox, on Windows, or on a real phone.
- The repo has no licence, so nobody else may reuse the code or the photos.
