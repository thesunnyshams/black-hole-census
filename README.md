# Black Hole Census

An uncertainty-first desktop exhibit that pairs a centered 3D black-hole interpretation with a 2D logarithmic census. It is inspired by the interaction rhythm of the author's Exoplanet Explorer, while using a new visual system and a data model designed for heterogeneous black-hole evidence.

The education problem is fragmentation: students encounter X-ray binaries, dormant candidates, supermassive black holes, and gravitational-wave events in different places and with different conventions. This exhibit lets secondary-school and early-university learners compare the evidence without hiding scientific uncertainty.

## Preview

The landing exhibit asks how an invisible object can be known, then offers two complete paths: a three-minute guided lesson or free census exploration. A repository screenshot should be captured again from the final deployed URL before submission so it cannot drift from the build.

## What is included

- 100 sourced exhibits sorted nearest-first when distance is available.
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

The static server cannot execute the optional `/api/guide` route, so the interface uses reviewed local explanations. To enable live guide responses, deploy on Vercel and set `OPENAI_API_KEY` as a server-side environment variable. Copy `.env.example` only as a naming reference; never expose the key in browser code.

## Deploy

1. Push this repository to GitHub.
2. Import it as a new Vercel project with the repository root as the project root.
3. Leave framework detection as `Other`; no build command or output directory is required.
4. Optionally set `OPENAI_API_KEY` for the live guide. Before doing so on a public URL, add a Vercel Firewall rate limit for `/api/guide`.
5. Deploy, open the production URL in a clean browser session, and repeat the tests below.

A GitHub Pages deployment can host the static exhibit but cannot run `api/guide.js`; it will always use the reviewed fallback.

## Verify

```sh
npm run verify
```

The catalog validator requires exactly 100 unique, sourced records, a radius-capable mass for every displayed black hole, and an explicit spin policy.

Manual desktop journey:

1. Confirm the landing headline and both entry actions appear.
2. Open Learn, complete the five-stage detection lesson, then switch among Hawking radiation, white holes, fuzzballs, the information paradox, and living horizons.
3. Open Census, change each filter, and select a plotted object.
4. Confirm the evidence drawer opens without covering the centered 3D object.
5. Confirm mass, distance when available, uncertainty, radius, spin limitation, and source links are visible.
6. Run all three guide actions with the API configured and once without it to verify the fallback.
7. Use Tab, arrow keys in the view tabs, and Escape on the evidence drawer; repeat with reduced motion enabled.

## Data and provenance

`data/blackholes.json` contains the deeply reviewed featured records. `data/expanded-records.json` contains a thinner deadline snapshot and marks every record with `reviewLevel: "catalog-thin"`. The interface exposes that difference rather than presenting every record as equally reviewed.

The supplement builder is in `pipeline/build_expanded_catalog.py`. It combines:

- BlackCAT Galactic X-ray transient and candidate records with usable dynamical mass information.
- The official GWOSC cumulative event API, conservatively limited to events with the component, remnant, distance, and probability fields needed by this exhibit.

Each measurement points to its source record. This repository is an educational snapshot, not a canonical catalog and not a representative sample of the black-hole population. Read `docs/scientific-policy.md` before changing data or visual encodings.

## Scientific display rules

- The 3D object is an interpretive teaching model, never an observation or scale rendering.
- Uncertainty or an explicit limitation accompanies displayed measurements.
- Schwarzschild radius is derived with `r_s = 2GM/c²` from the displayed mass. For rotating objects it remains a non-spinning comparison scale, not an exact Kerr horizon.
- Spin is shown only as text and may be marked measured, model-dependent, contested, limited, or unknown.
- Gravitational-wave mergers remain single exhibits containing both inferred components and the remnant.

## Project structure

```text
api/                         optional grounded guide endpoint
css/                         visual system and desktop layout
data/blackholes.json         deeply reviewed featured exhibits
data/expanded-records.json   generated deadline supplement
docs/scientific-policy.md    non-negotiable display rules
docs/learn-sources.md        lesson provenance and status policy
js/render/                   Three.js and census renderers
js/ui/                       list, detail, and lesson UI
pipeline/                    multi-source catalog builder
scripts/                     validation
```

## AI guide boundary

The browser submits only record IDs, task, and learning level. The server reloads the local catalog and sends a compact, curated record to the OpenAI Responses API. Its instructions prohibit invented numbers, classifications, or citations. If the API is absent or unavailable, the interface returns reviewed local content.

The endpoint has a strict response-token cap, but a public deployment should also add Vercel Firewall rate limiting before `OPENAI_API_KEY` is enabled. Leaving the key unset keeps the reviewed fallback and prevents paid calls.

## Accessibility

The desktop interface includes a skip link, semantic tabs, a keyboard-operable catalog, visible focus states, reduced-motion support, an inert/aria-hidden closed evidence drawer, Escape-to-close, and focus restoration. The canvas census has the catalog as its keyboard-accessible data alternative. Color is reinforced with text labels; it is not the only source of meaning.

## Hackathon scope and collaboration

The repository was empty before this build. The visual rhythm and starfield technique reference the author's pre-existing Exoplanet Explorer, but the black-hole schema, 100-record snapshot, pipeline, 3D exhibit variants, census chart, uncertainty system, Schwarzschild-radius stories, guided lesson, and GPT-5.6 endpoint are new for Black Hole Census.

Codex helped turn the brief into the working application: it researched source strategy, implemented the schema and interface, built and checked the multi-source supplement, added grounded AI boundaries, and ran desktop verification. The user's key product decisions were to keep the project 3D, keep spin out of the 3D visualization, combine both components and the remnant inside one merger exhibit, center the object while panels slide in, target desktop for the deadline, expand to 100 records starting with the nearest, and make Sagittarius A* a special exhibit.

## Known limitations

- The 100-object file is a deadline snapshot, not a complete or statistically representative census.
- Eight featured exhibits have deeper editorial review; supplemental records deliberately display a `Catalog snapshot` badge.
- Some catalog records have no defensible distance and therefore remain in the searchable catalog but outside the distance chart.
- The 3D scenes encode evidence categories, not measured appearance, physical size, orientation, or spin.
- The live guide needs a serverless deployment, an API key, and public-endpoint rate limiting; the static fallback remains usable without them.
- Phone support, automated recurring ingestion, a teacher dashboard, and publication of a research-grade dataset are deferred.

## Credits and licensing

Application code is provided under the MIT License. Source catalog records and linked publications retain their original terms and attribution requirements. Three.js is imported from its public package build. The starfield renderer was adapted from the author's Exoplanet Explorer; the census, scientific schema, detail system, pipeline, and learning experience were built for this project with Codex collaboration.

Data acknowledgement: the Galactic supplement uses the [BlackCAT catalog](https://www.sc.eso.org/~jcorral/BlackCAT/) and should cite Corral-Santana et al. (2016), *A&A* 587, A61. Gravitational-wave event parameters come from the [Gravitational Wave Open Science Center](https://gwosc.org/) and retain GWOSC's source attribution and data-use terms. Individual featured-record papers are linked directly inside each exhibit.
