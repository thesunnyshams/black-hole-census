# Black Hole Census

An uncertainty-first desktop exhibit that pairs a centered 3D black-hole interpretation with a 2D logarithmic census. It is inspired by the interaction rhythm of the author's Exoplanet Explorer, while using a new visual system and a data model designed for heterogeneous black-hole evidence.

The education problem is fragmentation: students encounter X-ray binaries, dormant candidates, supermassive black holes, and gravitational-wave events in different places and with different conventions. This exhibit lets secondary-school and early-university learners compare the evidence without hiding scientific uncertainty.

## Preview

The landing exhibit asks how an invisible object can be known, then offers two complete paths: a three-minute guided lesson or free census exploration. A repository screenshot should be captured again from the final deployed URL before submission so it cannot drift from the build.

## What is included

- 304 sourced exhibits describing 846 individual black holes, sorted nearest-first when distance is available. A merger is one exhibit holding two components plus the inferred remnant, which is why the two counts differ.
- Seven deeply reviewed nearby or historically important objects, plus the GW150914 event.
- A deadline supplement drawn from BlackCAT and GWOSC.
- A centered Three.js object view, with evidence cues for accreting binaries, dormant systems, and merger events.
- A separate mass-versus-distance census with logarithmic axes and uncertainty whiskers.
- One merger exhibit containing both component black holes and the inferred remnant.
- A derived Schwarzschild comparison radius and deterministic, record-specific scale fact for every exhibit.
- Text-only spin reporting. Spin never controls the 3D model or animation.
- A source-grounded Learn library covering detection evidence, Hawking radiation, white holes, fuzzballs, the information paradox, and dynamical horizons, with visible observed/theoretical/speculative status.

The required target is desktop. Some smaller-screen styles remain in the code, but phone support is not part of the deadline acceptance target.

## Run locally

No package installation is required for the static exhibit. Three.js is loaded as an ES module from unpkg.

```sh
npm run serve
```

Open [http://localhost:8322](http://localhost:8322).

The exhibit is entirely static. There is no server component, no API key, and no runtime network call other than the Three.js module import.

## Deploy

1. Open Settings → Pages and choose **GitHub Actions** as the publishing source once.
2. Push `main`. `.github/workflows/verify.yml` validates the release and deploys the static repository artifact.
3. No build command, output directory, or framework detection is required.
4. Open the published URL in a clean browser session and repeat the tests below.

Every asset path is relative, so the exhibit works unchanged from a project subpath such as `username.github.io/black-hole-census/`.

## Verify

```sh
npm run verify
```

The catalog validator requires exactly 100 unique, sourced records, positive logarithmic mass/distance values, a radius-capable mass for every displayed black hole, and an explicit spin policy. The same release verifier checks every JavaScript module in GitHub Actions on pushes to `main` and pull requests; successful `main` runs continue to Pages deployment.

Manual desktop journey:

1. Confirm the landing headline and both entry actions appear.
2. Open Learn, complete the five-stage detection lesson, then switch among Hawking radiation, white holes, fuzzballs, the information paradox, and living horizons.
3. Open Census, change each filter, and select a plotted object.
4. Confirm the evidence drawer opens without covering the centered 3D object.
5. Confirm mass, distance when available, uncertainty, radius, spin limitation, and source links are visible.
6. Run all three study-guide actions at each of the three learning levels, and answer a quiz both correctly and incorrectly.
7. Use Tab, arrow keys in the view tabs, and Escape on the evidence drawer; repeat with reduced motion enabled.

## Data and provenance

`data/blackholes.json` contains the deeply reviewed featured records. `data/expanded-records.json` contains a thinner deadline snapshot and marks every record with `reviewLevel: "catalog-thin"`. The interface exposes that difference rather than presenting every record as equally reviewed.

The supplement builder is in `pipeline/build_expanded_catalog.py`. It combines:

- BlackCAT Galactic X-ray transient and candidate records with usable dynamical mass information.
- The official GWOSC cumulative event API, conservatively limited to events with the component, remnant, and distance fields needed by this exhibit; `p_astro` is retained when the catalog publishes it.

Each measurement points to its source record. This repository is an educational snapshot, not a canonical catalog and not a representative sample of the black-hole population. Read `docs/scientific-policy.md` before changing data or visual encodings.

## Scientific display rules

- The 3D object is an interpretive teaching model, never an observation or scale rendering.
- Uncertainty or an explicit limitation accompanies displayed measurements.
- Schwarzschild radius is derived with `r_s = 2GM/c²` from the displayed mass. For rotating objects it remains a non-spinning comparison scale, not an exact Kerr horizon.
- Spin is shown only as text and may be marked measured, model-dependent, contested, limited, or unknown.
- Gravitational-wave mergers remain single exhibits containing both inferred components and the remnant.

## Project structure

```text
css/                         visual system and desktop layout
data/blackholes.json         deeply reviewed featured exhibits
data/expanded-records.json   generated deadline supplement
docs/scientific-policy.md    non-negotiable display rules
docs/learn-sources.md        lesson provenance and status policy
js/render/                   Three.js and census renderers
js/ui/                       list, detail, lesson, and study-guide UI
pipeline/                    multi-source catalog builder
scripts/                     validation
```

## Study guide

Each exhibit offers three study actions (explain the detection, compare it, quiz me) at three learning levels. Responses are assembled in the browser by `js/ui/guide.js`, combining reviewed educational templates with the selected record's sourced fields: detection route, mass, distance, published interval, provenance, spin assessment, and the derived Schwarzschild comparison radius.

No external model generates text at runtime and nothing leaves the browser. Reviewed templates provide the explanatory prose; every inserted number, citation, measurement qualifier, and classification comes from fields already displayed and sourced elsewhere in the exhibit. The quiz derives its correct answer from the record's own detection category rather than a separate answer key.

## Accessibility

The desktop interface includes a skip link, semantic tabs, a keyboard-operable catalog, visible focus states, reduced-motion support, inert closed drawers, contained drawer focus, Escape-to-close, and focus restoration. The canvas census has a filter-synchronized keyboard-accessible data table exposing every plotted mass component and distance. Color is reinforced with text labels; it is not the only source of meaning.

## Hackathon scope and collaboration

The repository was empty before this build. The visual rhythm and starfield technique reference the author's pre-existing Exoplanet Explorer, but the black-hole schema, 100-record snapshot, pipeline, 3D exhibit variants, census chart, uncertainty system, Schwarzschild-radius stories, guided lesson, and record-grounded study guide are new for Black Hole Census.

Codex helped turn the brief into the working application: it researched source strategy, implemented the schema and interface, built and checked the multi-source supplement, added grounded AI boundaries, and ran desktop verification. The user's key product decisions were to keep the project 3D, keep spin out of the 3D visualization, combine both components and the remnant inside one merger exhibit, center the object while panels slide in, target desktop for the deadline, expand to 100 records starting with the nearest, and make Sagittarius A* a special exhibit.

## Known limitations

- The catalog is a snapshot, not a complete or statistically representative census.
- Eight featured exhibits have deeper editorial review; supplemental records deliberately display a `Catalog snapshot` badge.
- Some catalog records have no defensible distance and therefore remain in the searchable catalog but outside the distance chart.
- The 3D scenes encode evidence categories, not measured appearance, physical size, orientation, or spin.
- The study guide combines reviewed educational templates with sourced record fields, so it explains an exhibit consistently but cannot answer a free-form question.
- Phone support, automated recurring ingestion, a teacher dashboard, and publication of a research-grade dataset are deferred.

## Credits and licensing

Application code is provided under the MIT License. Source catalog records and linked publications retain their original terms and attribution requirements. Three.js is imported from its public package build. The starfield renderer was adapted from the author's Exoplanet Explorer; the census, scientific schema, detail system, pipeline, and learning experience were built for this project with Codex collaboration.

Data acknowledgement: the Galactic supplement uses the [BlackCAT catalog](https://www.sc.eso.org/~jcorral/BlackCAT/) and should cite Corral-Santana et al. (2016), *A&A* 587, A61. Gravitational-wave event parameters come from the [Gravitational Wave Open Science Center](https://gwosc.org/) and retain GWOSC's source attribution and data-use terms. Individual featured-record papers are linked directly inside each exhibit.
