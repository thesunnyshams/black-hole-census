# How Black Hole Census works

A technical orientation to the project: what it is made of, where the numbers come from, and what the 3D view is actually doing.

## The short answer on APIs

**At runtime the application calls no APIs at all.**

There is no backend, no serverless function, no database, and no API key anywhere in the project. The only network request the browser makes beyond loading the site's own files is a single CDN fetch for the Three.js library:

```
https://unpkg.com/three@0.160.0/build/three.module.js
```

That is declared as an [import map](../index.html) in `index.html`, not bundled. Everything else (every black hole record, all copy, all study-guide responses) ships as static files in the repository and is read with `fetch("./data/…")` from the same origin.

An earlier version had an OpenAI-backed guide endpoint. It was removed: it required a paid key sitting behind an unauthenticated public URL, and the feature now runs entirely in the browser instead. Nothing in the codebase reads an environment variable.

## Architecture

No framework, no build step, no bundler, no dependencies. `package.json` declares zero `dependencies` and zero `devDependencies`. The three npm scripts are `serve`, `check`, and `verify`. You can open the project with any static file server.

```
index.html            single page, three view modes
css/styles.css        one stylesheet, OKLCH design tokens
js/main.js            orchestration: state, modes, drawers, keyboard
js/data.js            loads and merges the two JSON catalogs
js/physics.js         derived quantities and formatting
js/util.js            number formatting helpers
js/render/
  blackhole.js        the Three.js exhibit
  census.js           the 2D canvas scatter chart
  starfield.js        background starfield
js/ui/
  list.js             catalog / search / sort
  detail.js           measurement panel
  lesson.js           the Learn library
  guide.js            study-guide responses
data/
  blackholes.json     8 deeply reviewed featured records
  expanded-records.json  92 catalog-snapshot records
pipeline/             the build-time catalog assembler (Python)
scripts/              validators run by npm run verify
```

State lives in module-scope variables in `main.js`. Rendering is direct DOM manipulation via template strings. There is no virtual DOM and no reactivity system.

## Where the data comes from

The catalog is 304 exhibits describing 846 individual black holes, assembled from three tiers with different levels of review. The two counts differ because a gravitational-wave merger is one exhibit holding two components plus the inferred remnant.

**8 featured records** (`data/blackholes.json`) are hand-curated from primary literature and carry a `Deeply reviewed` badge. Each measurement links to the paper it came from. These include Sagittarius A\* (GRAVITY Collaboration 2022), Cygnus X-1 (Miller-Jones et al. 2021), GW150914 (GWTC-1 parameters), the three Gaia dormant black holes, A0620-00, and V404 Cygni.

**26 Galactic X-ray binaries and candidates** come from the [BlackCAT catalog](https://www.sc.eso.org/~jcorral/BlackCAT/) of black hole X-ray transients (Corral-Santana et al. 2016, *A&A* 587, A61), filtered to records carrying usable dynamical mass information.

**270 gravitational-wave events** come from the [Gravitational Wave Open Science Center](https://gwosc.org/) cumulative event API, spanning GWTC-1 through GWTC-5.0. Masses are read from the `mass_1_source`, `mass_2_source`, and `final_mass_source` fields, which are source-frame rather than detector-frame values, and GWOSC's `_lower`/`_upper` fields are signed offsets from the median rather than absolute bounds.

`scripts/build-gw-catalog.mjs` rebuilds this tier. It admits an event only when all four required measurements carry intervals, the lighter component's 90% lower bound is above 3 M☉, any published astrophysical probability is at least 0.5, the remnant is lighter than the sum of its components, and the primary is the heavier body. It keeps the highest published version of each event and sorts nearest-first.

Both supplemental sets are marked `reviewLevel: "catalog-thin"` and display a `Catalog snapshot` badge, so the interface never presents them as equal in review depth to the featured eight.

`pipeline/build_expanded_catalog.py` is the assembler. It runs at build time, not at page load, and its output is committed. Re-running it requires network access to both upstream sources.

**This is a teaching snapshot, not a canonical catalog and not a representative sample.** Different detection methods have wildly different selection effects, so the distribution of objects here reflects how astronomers look, not what actually exists.

## How the 3D works

`js/render/blackhole.js`, roughly 200 lines, built on Three.js.

**The scene.** A `WebGLRenderer` with alpha and antialiasing, pixel ratio capped at `min(devicePixelRatio, 2)` so retina displays do not render 4x the pixels. ACES Filmic tone mapping, sRGB output. A 42 degree perspective camera at `(0, 0.15, 8.6)` with `OrbitControls`: damped, zoom clamped between 5.4 and 13, panning disabled so the object stays centered.

**What is actually drawn.** Every object is assembled from primitives and canvas-generated textures. Nothing is a mesh imported from a modeling tool.

- The shadow is a black `SphereGeometry` with a thin additive `TorusGeometry` ring at 1.07x its radius.
- The halo is a `Sprite` with a radial gradient texture painted onto a 512px canvas.
- The accretion disk is a `PlaneGeometry` carrying a 1024px canvas texture built from 150 stroked arcs, tinted through three color bands from pale gold at the inner edge to deep rust at the outer.
- A companion star is a small emissive sphere plus a `PointLight`.
- A merger event draws three shadows (primary, secondary, remnant), seven concentric torus rings standing in for the wave field, and canvas text sprites labeling each component.

**What drives the visuals.** Only two things. Mass sets the apparent size, and deliberately barely: `0.92 + min(0.42, log10(mass) * 0.075)`, so a stellar-mass object and a supermassive one differ in screen size by about 40 percent rather than by the six orders of magnitude that separate them physically. The rest is `record.environment`: a disk appears if `environment.disk` is set, a companion star if `environment.companion` is set. These are **evidence cues**, meaning they show what kind of observation identified the object, not what it looks like.

**Spin never touches the renderer.** This is scientific policy rule 5 and it holds in code: `blackhole.js` never reads `record.spin`. The disk's tilt is a fixed constant. The only animation in the entire exhibit is a 0.7 second entrance easing opacity and scale, so nothing spins at a rate a viewer could mistake for a measurement.

**Determinism.** The disk texture is seeded with an FNV-1a hash of the record's id, so a given black hole always renders identically across reloads and machines.

**Memory.** Switching objects calls `dispose()` on the outgoing exhibit's geometries, materials, and textures before dropping the reference, so browsing the catalog does not leak GPU memory.

## How the census chart works

`js/render/census.js` draws to a separate 2D canvas layered over the same stage. Mass runs on a logarithmic x-axis, distance on a logarithmic y-axis, because objects spanning from a few solar masses to millions cannot share an honest linear scale.

Each mark carries a horizontal whisker for its mass interval. One-sided limits draw as arrows pointing toward the possible true value rather than as symmetric error bars. Color encodes detection method and is always paired with a text label, so color is never the sole carrier of meaning.

Records with no defensible published distance are **excluded from the plot but kept in the catalog**, with a visible count of how many were omitted. The alternative, assigning them a plausible-looking coordinate, would manufacture data.

The canvas is not keyboard accessible on its own, so the catalog list and a data table serve as its equivalent.

## Derived physics

`js/physics.js` computes the Schwarzschild radius as `r_s = 2GM/c²`, implemented as `RS_KM_PER_SOLAR_MASS = 2.95325008` km per solar mass. That constant is `2·GM☉/c²` using the IAU nominal `GM☉ = 1.32712440018e20`, correct to nine significant figures. One solar mass gives 2.953 km, which is the standard sanity anchor.

Two honesty constraints apply. Asymmetric error bars and one-sided limits propagate through the derivation rather than being flattened, because the scaling is linear. And for any rotating black hole the result is labeled explicitly as a **mass-based comparison scale, not the Kerr horizon radius**, which differs.

Every exhibit also derives a scale analogy (light-crossing time, AU, Sun diameters, or Earth radii depending on magnitude) chosen deterministically from the record id.

## The study guide

`js/ui/guide.js` produces three responses (explain the detection, compare it, quiz me) at three learning levels. It is template composition, not generation: every sentence is assembled from fields already displayed and sourced elsewhere in the interface, so it structurally cannot invent a number, a citation, or a classification.

The comparison computes real mass ratios, radius ratios, and distance ratios from the records. The quiz derives its correct answer from the record's own detection category rather than a stored answer key, and marks results with glyphs as well as color.

`scripts/validate-guide.mjs` exercises every combination (each record x 3 tasks x 3 levels, currently 2,736) on every `npm run verify`.

## Verification

```sh
npm run verify
```

Runs three checks: the catalog validator (unique sourced records above a minimum count, every displayed black hole radius-capable, positive log-safe mass and distance, spin vocabulary conforming to policy), the study-guide validator (every record at every task and level), and a syntax check across every JavaScript module.

## What this project deliberately does not do

- It does not claim the 3D view is an observation, a photograph, or a scale model.
- It does not visualize spin, in any form.
- It does not show a measurement without its uncertainty, an explicit limit, or a stated reason none is available.
- It does not split a gravitational-wave merger into separate exhibits; components and remnant stay in one.
- It does not present the census as complete or representative.

These are recorded as non-negotiable rules in [`docs/scientific-policy.md`](./scientific-policy.md).
