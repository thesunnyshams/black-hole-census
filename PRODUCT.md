# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Anyone curious about black holes, with no assumed astronomy background and no assumed school level. The primary user is exploring on their own rather than being walked through it, and arrives able to read a chart but not to read a paper.

A second, real audience is people evaluating the builder's work. The project is simultaneously a thing to use and evidence of what its author can build, and both readings are legitimate targets.

No specific classroom or curriculum fit is a constraint. Teachers are welcome but are not a design constraint.

## Product Purpose

A single place where every black hole we have evidence for sits side by side, on one logarithmic mass and distance chart, without flattening the differences that made the populations hard to compare in the first place.

The problem it solves is fragmentation. A person researching black holes meets X-ray binaries in one source, dormant candidates in another, supermassive galaxy-centre objects in a third, and gravitational-wave events in a fourth, each with its own conventions and uncertainties. This puts them on one axis.

The second purpose is epistemic rather than informational: it shows how sure anyone actually is before it shows a number. Uncertainty, provenance, and the strength of the evidence are the content, not the footnotes.

Success has two halves and both must hold: it works as something a curious person can genuinely learn from, and it stands as evidence of the craft and the scientific rigour behind it.

## Positioning

Another product could copy the chart. What it could not truthfully copy is the editorial stance underneath it:

- **A ceiling is a result.** Where the literature says "we looked and found no black hole, here is the most it could weigh", the exhibit says exactly that instead of dropping the object. 69 published upper limits are carried as findings, never as weak detections.
- **Evidence tier follows from method and is machine-enforced.** Every record declares whether its mass was measured directly (A), measured then scaled by a population factor (B), or inferred from a relation calibrated on tier B (C). The tier is implied by the detection method rather than chosen, and a validator enforces it. This gives roughly 750,000 published single-epoch quasar masses somewhere honest to land without any of them ever passing as a dynamical measurement.
- **A merger is one exhibit, not three.** Components and remnant belong to one event.
- **A neutron star in a merger is not a black hole**, and the interface says so rather than averaging it into a count.
- **Nothing is called a photograph.** The 3D view is labelled for what it is in both of its modes.

## Operating Context

Desktop-first: the exhibit is meant to be seen on a large screen, and that is where composition decisions are resolved. Mobile must be usable and must not regress, but it is allowed to be a reduced experience rather than an equal one. Mobile is tested on a physical iPhone in Safari, so the bottom URL bar overlapping fixed elements is a real constraint, and figures must read identically on phone and laptop.

Served as static files. Live at `shamseddin.net/blackhole-census` through a Vercel rewrite, with GitHub Pages behind it. Two publish mechanisms currently race (Pages `build_type: legacy` alongside an `actions/deploy-pages` workflow); this has worked so far and is the first place to look if a deploy misbehaves.

## Capabilities and Constraints

- 687 sourced exhibits describing 1,297 individual black holes, plus 69 published upper limits.
- Judge: 119 real Gaia DR4 cases to call before seeing the published verdict, in numbered rounds of ten, taught one clue at a time as you play. Nine of the ten can always be called from the clues, and the black holes found are kept as a collection of 26.
- Every view and every exhibit has its own link, kept in the URL hash.
- No application backend, no API key, no database. Data and the study guide are local static files.
- No installed npm dependencies. Three.js is the only automatic external runtime dependency, loaded as an ES module from unpkg.
- `npm run verify` is the correctness gate: catalog, the 126 Gaia cases, 6,183 study-guide responses, derived physics against published references, lensing against the exact Schwarzschild solution, and JavaScript syntax. It does not run browser tests. Its lensing table budget is 100ms against a typical 83ms, so it can flake under load.
- `docs/scientific-policy.md` is binding product truth, not documentation. Its eleven items constrain what the interface is allowed to claim, including that spin is never encoded as animation speed, that a disc is drawn only where the record reports one, and that the census is explicitly not a representative sample of black holes in nature.
- No mass boundary between stellar-mass, intermediate and supermassive is defined anywhere in the project, and none should be asserted without a source.
- Tier C is empty in the current snapshot and is excluded from the census by default.

## Brand Commitments

- Name: **Black Hole Census**. Standing description: an uncertainty-first field guide. Since 30 December 2026 an exhibit opens with a plain sentence about the object and then the uncertainty note, so people arriving from the Judge game meet the story first. The note still comes before every number.
- Sagittarius A\* receives its own editorial typography, because it anchors the centre of our galaxy. This is a deliberate, binding exception to otherwise uniform treatment.
- The selected object stays centred while archival panels slide in around it.
- Spin is kept out of the interface visually. Animating it would have looked better and taught something false, and most black holes' spin values are contested.
- Every scientific number retains its uncertainty and its source context.

## Evidence on Hand

Real, machine-readable, legally usable catalogs, all local under `data/`:

- GWOSC gravitational-wave events (341)
- Gaia DR4 dormant black holes (23, plus the 3 in the curated set), and all 126 systems the Gaia team judged
- van den Bosch (2016) supermassive compilation via VizieR (289)
- BlackCAT X-ray binaries (26)
- Curated records including EHT and Sagittarius A\* (8)
- 6,183 record-grounded study-guide responses
- Validators in `scripts/` that check every claim the renderers make

Absences future work must not fabricate: there are no testimonials, no usage or traffic numbers, no institutional endorsement, no classroom deployments, and no peer review of this product. The scientific sources are real; claims about the product's reception are not available.

## Product Principles

1. **Show the uncertainty before the number.** If a value cannot carry its interval, its qualifier, or an explicit statement that no useful uncertainty exists, it does not get displayed as a measurement.
2. **A null result is a result.** Ceilings, non-detections, and contested values are exhibits, not omissions.
3. **Label the evidence rather than picking a cutoff.** Admit weak data with its weakness attached instead of excluding it and calling the remainder complete.
4. **Never invent to fill a gap.** Where the sources are silent, the interface says so. This applies to discs, spins, distances, mass boundaries, and the completeness of the census itself.
5. **Comparability without flattening.** Putting four incompatible kinds of evidence on one axis must not erase what made them incompatible.

## Accessibility & Inclusion

- No astronomy background is assumed, and no school level is targeted. Terminology is introduced rather than presupposed.
- Information carried by colour must also be carried by shape, text, or position. The census encodes the kind of mass claim in marker shape for this reason, and its eight-colour method scale uses lightness as an encoding axis so it survives colour-vision deficiency.
- Touch targets stay usable even where the visible mark is small.
- Reduced motion is respected.
