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
  judge.js            the Judge view: drawing, answering and scoring
  story.js            the plain line each exhibit opens with
  judge-cases.js      the published reasons in plain words, the three clues, and the dealing
data/
  blackholes.json     8 deeply reviewed featured records
  expanded-records.json  679 catalog-snapshot records
  gaia-cases.json     126 Gaia DR4 systems with their verdicts, for Judge
pipeline/             the build-time catalog assembler (Python)
scripts/              validators run by npm run verify
```

State lives in module-scope variables in `main.js`. Rendering is direct DOM manipulation via template strings. There is no virtual DOM and no reactivity system.

## Where the data comes from

The catalog is 687 exhibits describing 1,297 individual black holes, plus 69 published upper limits on black holes nobody has detected. It is assembled from five tiers with different levels of review. The counts differ because a gravitational-wave merger is one exhibit holding two components plus the inferred remnant, because a merger's lighter component is sometimes a neutron star, and because an upper limit is the absence of a detection rather than a weak one.

**8 featured records** (`data/blackholes.json`) are hand-curated from primary literature and carry a `Deeply reviewed` badge. Each measurement links to the paper it came from. These include Sagittarius A\* (GRAVITY Collaboration 2022), Cygnus X-1 (Miller-Jones et al. 2021), GW150914 (GWTC-1 parameters), the three Gaia dormant black holes, A0620-00, and V404 Cygni.

**26 Galactic X-ray binaries and candidates** come from the [BlackCAT catalog](https://www.sc.eso.org/~jcorral/BlackCAT/) of black hole X-ray transients (Corral-Santana et al. 2016, *A&A* 587, A61), filtered to records carrying usable dynamical mass information. That filter is what caps the tier: of BlackCAT's 73 objects, only 28 publish a mass at all.

**23 dormant black holes from Gaia DR4** come from the table `gaiadr4.bh_two_body_orbit` in the [Gaia archive](https://gea.esac.esa.int/archive/), described in Gaia Collaboration (2026), [arXiv:2612.04279](https://arxiv.org/abs/2612.04279). They are the 26 systems the team called solid, minus Gaia BH1, BH2 and BH3, which are curated by hand. `scripts/build-gaia-catalog.mjs` recomputes each mass from the published orbit and refuses to write anything that is more than 1% off. Distances are one over the bias-corrected parallax and are labelled as worked out here. For the systems weighed with both positions and velocities, the two routes to the mass do not always agree: Gaia BH1 comes out at 9.27 Suns from the size of its orbit and 8.69 from its speeds. The exhibits for BH1 and BH2 say so. For Gaia BH4 the archive and the paper print different masses, and the exhibit says that too.

The other 100 systems in that table, 29 uncertain and 71 rejected, are not exhibits. All 126 are in `data/gaia-cases.json`, which only Judge reads.

**341 gravitational-wave events** come from the [Gravitational Wave Open Science Center](https://gwosc.org/) cumulative event API, spanning GWTC-1 through GWTC-6.0. Masses are read from the `mass_1_source`, `mass_2_source`, and `final_mass_source` fields, which are source-frame rather than detector-frame values, and GWOSC's `_lower`/`_upper` fields are signed offsets from the median rather than absolute bounds.

`scripts/build-gw-catalog.mjs` rebuilds this tier. It admits an event only when all four required measurements carry intervals, the *heavier* component's 90% lower bound clears 3 M☉, any published astrophysical probability is at least 0.5, the remnant is lighter than the sum of its components, and the primary is the heavier body. The lighter component may be a neutron star: components are typed from where their 90% interval falls, as a black hole above 3 M☉, a neutron star below 2.5 M☉, and explicitly unidentified in between. Five events in the catalog are mixed pairs, and their non-black-hole component is excluded from the count, from the census chart, and from the derived-radius rows. The other entries in the GWOSC list are older versions of the same events, or lack a measurement the exhibit needs, and are left out.

**289 galaxy-centre and star-cluster records** come from van den Bosch (2016), *ApJ* 831, 134, read from [VizieR catalog J/ApJ/831/134](https://vizier.cds.unistra.fr/viz-bin/VizieR-3?-source=J/ApJ/831/134). This is the tier that gives the census its supermassive range, from about 10⁴ to 2×10¹⁰ M☉. Masses there are logarithmic with asymmetric dex uncertainties, and non-detections are encoded rather than flagged: when the lower uncertainty reaches log M = 0, the row is an upper limit and the number worth showing is `log + E`. `scripts/build-smbh-catalog.mjs` converts those into `upper-limit` measurements with a `mass-upper-limit` status, splits the tier by measurement method (stellar and gas dynamics, megamaser disks, reverberation mapping, star-cluster dynamics), and carries each row's original references through as ADS links. The 15 globular-cluster claims are included at the same status the literature gives them: contested, and mostly ceilings.

All four supplemental sets are marked `reviewLevel: "catalog-thin"` and display a `Catalog snapshot` badge, so the interface never presents them as equal in review depth to the featured eight.

The three rebuild scripts each own one tier of `data/expanded-records.json` and leave the others untouched, so any of them can run alone. `pipeline/build_expanded_catalog.py` is the original assembler that produced the BlackCAT tier. All of them run at build time, not at page load, and their output is committed. Re-running any of them requires network access to the upstream source.

## How Judge works

`js/ui/judge.js`. A round is ten cases drawn from the 119 systems that have a published path on the sky. The seven found from velocities alone have nothing to draw. `deal()` in `judge-cases.js` turns a four-digit round number into the same ten every time.

The game is built to be got right. There are two answers, false alarm or black hole, and three clues, each taught by the case it is first needed on:

| Cases | Clue | It points to a false alarm when |
| --- | --- | --- |
| 1 to 3 | the lap | one lap is under 150 days |
| 4 to 6 | the weight | the hidden thing might be under twice its star's mass |
| 7 to 9 | the ring | the error is more than 11% of the wobble |

The first nine are picked so that the clues taught by then are enough to call each one, starting with the plainest. `validate-data.mjs` checks that for all 9,000 rounds. The tenth is not counted: it is either a case the Gaia team left open, or one of the five real black holes that break a clue. Someone who has finished a round gets all three clues from the first case on.

This makes a round easier than the real list. About half the counted cases are black holes, against 26 of 126. The score page says the round was picked, and gives the real figure.

**What rewards a right answer.** The words change the moment a button is pressed, before anything animates. Right answers in a row are counted. A black hole called correctly joins a collection of the 26 there are to find, kept in `localStorage` under `census-judge`, on that device only. New rounds lean toward black holes not found yet and cases not seen yet. There is no timer, no lives, no notifications and nothing that expires.

The path is computed by `skyPosition()` in `js/physics.js` from the published size, eccentricity and three angles, and it is checked against known answers in `scripts/validate-physics.mjs`. The star moves at the speed Kepler's laws give it, with one lap squeezed into 2 to 15 seconds: real laps run from days to years, and the ones that are quicker in the sky are quicker on screen. The shaded band is the published error in the orbit's size. The catalog number is hidden until the visitor answers, because the team numbered its accepted systems 1 to 26.

Judge is written for people with no physics. "How to play" shows every real case on each clue's own scale, so the line is something you can see the reason for. The clues are this project's teaching shortcut, chosen after looking at the results, not the team's method, and that page says so. They match the Gaia team on 87 of the 92 cases it decided, and `validate-data.mjs` fails if a data update drops that below 90%.

The game is also the way into the site. An accepted case offers its exhibit ("Meet Gaia BH18"), the exhibit offers the way back to the same case, and the score screen shows the collection and three black holes from that round, then leads on to Learn and the Census.

A shared round uses `play.html?round=8002`, which carries the game's own preview card and forwards to `#judge-8002`.

The measurements stay folded under "The numbers", after the answer.

The rejection reasons come from the archive table. The archive gives no reason for "uncertain", so the build script applies the paper's own rules and stops if none fits.

## Evidence tiers

Every record carries an `evidenceTier` describing what kind of thing its mass number actually is. It answers a different question from `status` (is there a black hole there?) and from `reviewLevel` (how hard did this project look at the record?), and the three are deliberately independent.

| Tier | Meaning | Methods | Records |
|---|---|---|---|
| **A** | Direct. The object was weighed by something it moves, or by a fit to its own gravitational-wave signal. | astrometry, X-ray binary dynamics, stellar orbits, galaxy-centre dynamics, megamaser disks, star-cluster dynamics, gravitational waves | 641 |
| **B** | Calibrated. Something real was measured on this object, but converting it to a mass needs a factor calibrated across the whole population. | reverberation mapping | 46 |
| **C** | Statistical. One property of the object is fed through a relation calibrated on tier B. Defensible for a population, weak for any single object. | single-epoch virial | 0 |

The tier is **implied by the detection method, not chosen per record**. `TIER_BY_METHOD` in `js/physics.js` is the single source of truth, the builders read it, and `validate-data.mjs` fails if any record's tier contradicts its method. That is what stops a future bulk ingest from quietly promoting a line-width estimate into a direct measurement.

Tier C is empty today and exists so the large quasar catalogs have somewhere honest to land. Roughly 750,000 single-epoch virial masses are published and machine-readable (Wu & Shen 2022 from SDSS DR16Q, and overlapping catalogs from DR7 and SDSS-III/IV). Each is that quasar's emission-line width run through a relation calibrated on the ~95 reverberation-mapped objects that make up tier B. They are excluded from the census by default and require an explicit filter change, so the count of "known" black holes always states which standard of knowing produced it.

**This is a teaching snapshot, not a canonical catalog and not a representative sample.** Different detection methods have wildly different selection effects, so the distribution of objects here reflects how astronomers look, not what actually exists.

## How the 3D works

There are two pictures of a black hole, and each is labeled for what it is.

**The interpretive model** is `js/render/blackhole.js` and the parts in `js/render/exhibit/`. It is a teaching picture. What moves in it is the evidence, and each part is drawn only where the record supports it:

- `merger.js`: two bodies circle, touch and become one, every 16 seconds. They close in as the fourth root of the time left, which is how two masses losing energy to gravitational waves really do it. Sizes follow the published masses. A neutron star is drawn bright, and a body nobody has identified is drawn as an empty outline.
- `dormant.js`: the star that gave a Gaia black hole away, on the orbit Gaia published. Orbits measured from positions alone cannot say which half is nearer, so the picture shows one of the two.
- `binary.js` and `disc.js`: the donor star, the gas it loses and the disc. The disc's inner parts turn faster than its outer ones, by Kepler's law.
- `swarm.js`: the stars or clouds that weighed a heavy black hole. All of them are invented, and the way they move is not. Where only an upper limit was published there is no black hole in the picture, only a broken outline of the largest one there could be.

Speeds are changed so that they can be watched: a merger is slowed down, an orbit of months is hurried. Everything that circles the same hole keeps the same clock. Mass changes the size on screen by under 10 percent. Spin never touches the renderer (scientific policy rule 5). The invented stars are seeded from the record's id, so a given black hole always looks the same.

**The computed view** is `js/render/lensing/`. It traces light paths from the exact solution for a black hole that does not spin. It opens the front page and is one button away on every exhibit except mergers.

**The fall.** Scrolling the front page moves the camera from 38 to 2.0 on a scale where the edge is at 2. `js/ui/fall.js` holds the route and the words, `js/render/lensing/fall.js` the light paths, one row of them worked out again for every frame. The view is that of someone hovering at each distance, so it is right wherever the page is stopped. "1 second here = 1.13 seconds on Earth" is the exact clock rate at that distance.

**Moving the cursor.** `js/render/drift.js` leans the view a little and holds a small black hole under the cursor or the finger. It aims a little ahead of the hand, to make up for the time a frame takes to reach the screen: about 2 ms behind in tests, down from 180 when it trailed on purpose. It is invented, and it bends light the way any small mass does.

**Less motion.** With "reduce motion" on, the exhibits hold still at a chosen moment, the front page fades between still views, and nothing follows the cursor.

**Slow machines.** If frames take too long, `js/main.js` lowers the picture's resolution in steps, and puts it back if that did not help.

**Memory.** Each part is made the first time a record needs it, then kept and re-aimed. Browsing the catalog builds nothing new and leaves nothing behind.

## How the census chart works

`js/render/census.js` draws to a separate 2D canvas layered over the same stage. Mass runs on a logarithmic x-axis, distance on a logarithmic y-axis, because objects spanning from a few solar masses to millions cannot share an honest linear scale.

Each mark carries a horizontal whisker for its mass interval. One-sided limits draw as arrows pointing toward the possible true value rather than as symmetric error bars. Color encodes detection method and is always paired with a text label, so color is never the sole carrier of meaning.

Records with no defensible published distance are **excluded from the plot but kept in the catalog**, with a visible count of how many were omitted. The alternative, assigning them a plausible-looking coordinate, would manufacture data.

Opening the chart, marks arrive nearest first and their uncertainty bars open after them. A filter change fades marks out and in, and a soft light follows the mouse. Nothing moves toward the cursor, because position is data. When everything has arrived the picture is the same one as before, pixel for pixel, and drawing stops.

The canvas is not keyboard accessible on its own, so the catalog list and a data table serve as its equivalent.

## Derived physics

`js/physics.js` computes the Schwarzschild radius as `r_s = 2GM/c²`, implemented as `RS_KM_PER_SOLAR_MASS = 2.95325008` km per solar mass. That constant is `2·GM☉/c²` using the IAU nominal `GM☉ = 1.32712440018e20`, correct to nine significant figures. One solar mass gives 2.953 km, which is the standard sanity anchor.

Two honesty constraints apply. Asymmetric error bars and one-sided limits propagate through the derivation rather than being flattened, because the scaling is linear. And for any rotating black hole the result is labeled explicitly as a **mass-based comparison scale, not the Kerr horizon radius**, which differs.

Every exhibit also derives a scale analogy (light-crossing time, AU, Sun diameters, or Earth radii depending on magnitude) chosen deterministically from the record id.

## The study guide

`js/ui/guide.js` produces three responses (explain the detection, compare it, quiz me) at three learning levels. It is template composition, not generation: every sentence is assembled from fields already displayed and sourced elsewhere in the interface, so it structurally cannot invent a number, a citation, or a classification.

The comparison computes real mass ratios, radius ratios, and distance ratios from the records. The quiz derives its correct answer from the record's own detection method rather than a stored answer key, and marks results with glyphs as well as color. There are eight detection methods and four buttons, so the three wrong answers are drawn deterministically from the record's id: the same exhibit always asks the same question, and the right answer is not always in the same slot.

Every narrative is keyed on the detection method rather than the population. Two supermassive black holes in the same population can have been found in completely different ways, and telling a reverberation-mapped quasar that it was found by tracking individual stellar orbits is the one kind of error this section cannot afford.

`scripts/validate-guide.mjs` exercises every combination (each record x 3 tasks x 3 levels, currently 5,382) on every `npm run verify`.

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
