# Handoff: Black Hole Census

Written 6 August 2026, revised 9 August 2026. This file is the single handoff for this repo. A cold session should be able to resume from it alone.

Two parts: **where the project stands right now**, and **the design and build log for the computed gravitational-lensing renderer**: a small, cheap descendant of the Double Negative Gravitational Renderer built for a phone rather than a render farm. P0 through P5 are done and unreviewed on `main`; the renderer draws a lensed accretion disc and every claim it makes is checked in `npm run verify`.

**Read the "Uncommitted right now" section first.** There is a working tree full of unreviewed design work and a strong chance a second session was writing to the same file.

---

## Ready, not published: faster cursor and an easier Judge

On branch `gaia-dr4`, on top of `961a720`, built 30 December 2026. Release stamp is already `2026-12-30-3`. Publishing is `git push origin gaia-dr4:main`, and waits for the user's yes.

- **Cursor**: the black hole under the cursor sits on it and aims a little ahead, instead of trailing on purpose. Measured in Safari's engine: 180 ms behind before, 2 ms now. The lean, the light on the chart, the Judge picture and the drag all answer faster too. `js/render/drift.js`.
- **Judge**: two answers, three clues taught one at a time, nine counted cases that the clues always settle, a run of right answers, and a collection of 26. See "How Judge works" in `docs/how-it-works.md`.
- **Round numbers deal different cases from before**, so a score from an old round 8002 does not carry over. Round 8002 is in the user's drafted LinkedIn post.

Not checked: a real iPhone, and touch in Safari.

## Released 30 December 2026: motion

Built on branch `gaia-dr4`, on top of `9a538bd`, pushed to `main`. Release stamp is `2026-12-30-2`.

What was asked for: more motion, on scrolling and on moving, not only on clicking. Slow and heavy.

- **Front page**: scrolling falls into the black hole. `js/ui/fall.js` (route, words, distance and clock), `js/render/lensing/fall.js` (light paths).
- **Cursor or finger**: the view leans and light bends around it. `js/render/drift.js`.
- **Black hole pages**: `js/render/exhibit/`. Mergers merge, Gaia's stars run on their published orbits, donor stars lose gas, discs turn. "What am I seeing?" says what moves and what is made up.
- **Census chart**: marks arrive nearest first, a light follows the mouse. At rest it is pixel for pixel the old chart.
- **Judge**: the path draws itself, answers animate, a phone shows the answer for 1.9 s before scrolling on.

Checked: `npm run verify` (118 new checks on the fall and its captions), Chrome at 1440x900, 375x740 and 812x375, reduced motion, and Safari's engine at 440x860 (60 frames a second throughout). Not checked: a real iPhone, and touch in Safari.

Tried and dropped: getting the exhibits' shaders ready in the background while the front page is up. It made the front page stutter for seconds and the exhibits opened no faster.

`.motion-tools/` (local, not committed) has the test scripts. `webkit/shot.swift` there drives Safari's engine in a hidden window, no simulator needed.

## Released 30 December 2026

Built on branch `gaia-dr4`, on top of `3d3b4c7`, pushed to `main`. Release stamp is `2026-12-30`.

- **Front page** opens on the computed view of Sagittarius A* with one question and three buttons. `world.open()` and `leaveOpening()` in `js/main.js`.
- **Computed view**: the cubemap bake is gone. The clouds are worked out in the shader, so there are no seams, no blotches and no "baked dark" warning. The disc was drawn upside down before; `DISC_TILT` in `js/render/blackhole.js` fixes both views.
- **Judge**: laps now run at a speed that follows the real one, the ring's thickness is a third clue, the hints on the buttons stop after case 3, and the score is compared with the two checks alone. `npm run verify` checks that the ring clue still holds.
- **From game to site**: the score screen leads with the round's real black holes and links to Learn and the Census; an exhibit opened from the game has "Back to case 4". The user wants the game to draw people into reading the site, so do not split it off as a game-only page.
- **Story first**: every exhibit opens with a plain line (`js/ui/story.js`), then the uncertainty note. Decided by the user on 30 December 2026.
- **Sharing**: `play.html?round=8002` has the game's own preview card (`play-image.jpg`) and forwards to `#judge-8002`. "Send these ten to a friend" shares that address.
- **Loading**: minified three.js, both catalogs fetched at once.
- Checked in iPhone 17 Pro Max simulator Safari and the built-in browser at 1440 by 900, 375 by 640, 375 by 600 and 812 by 375. Not on a physical iPhone.

---

## Released 29 December 2026

Built on branch `gaia-dr4`, pushed to `main`.

**Done**
- Data: 23 dormant black holes from Gaia DR4 and 66 mergers from GWTC-6.0. 687 exhibits, 1,297 black holes. Gaia BH1, BH2 and BH3 updated by hand.
- Judge: a fifth view where visitors call real Gaia cases. Rebuilt on 2026-12-29 around a picture tutorial and two visual checks, because the first version was too hard and too wordy. See "How Judge works" in `docs/how-it-works.md`.
- Links: `#census`, `#scale`, `#learn`, `#judge`, `#judge-4821`, `#gaia-bh21`. Routing is at the bottom of `setMode` in `js/main.js`.
- Choosing an exhibit from the catalog now leaves Scale, Learn and Judge. Before, only the census gave way.
- The hard grey edges in the sky came from additive sprites writing almost no alpha to a see-through canvas. `js/render/glow.js` explains and fixes it.
- Checked in the built-in browser at 1440 by 900 and 375 by 812. Not yet checked on a physical iPhone.
- Link preview: `og-image.jpg` and the matching head tags in `index.html`.

**Next**
1. Try Judge on a physical iPhone.
2. The home page chart still says 1,076 black holes. Refresh it from this catalog.

**Known and older than this release**
- Opening the Census view with the details drawer open cuts off the filters on the right.

---

## Part 1 · Where things stand

### Uncommitted right now (9 August 2026): a design pass on the census

Nothing below is committed. `npm run verify` passes and the Impeccable detector returns clean, but none of it has been reviewed.

```
 M css/styles.css        design tokens, census panel, filter rail, chrome
 M index.html            legend markup, chart description copy
 M js/main.js            census brief now folds at every width
 M js/render/census.js   colour resolution, marker shapes, annotations, empty states
?? DESIGN.md             new: the design system, written from this pass
?? .impeccable/          new: design.json sidecar for DESIGN.md
```

**A second session was working here in parallel, and it has already committed.** Its work landed as `bf58d35` "Make the census a chart you can use with a thumb" (the mobile touch path, `PAD.t` 230 to 26, `mobilePad.t` 270 to 22, and a `sigfmt` import with a rewritten `describe()`). Those edits appeared underneath this session mid-flight, which is why earlier notes described them as unattributed. Nothing needs reconciling: the working tree above is purely this design pass, sitting on top of `bf58d35`, and it is one clean commit.

**What changed and why it should not be undone:**

- **The eight detection-method colours moved out of `census.js` into `--method-*` tokens in `styles.css`.** They had been hex, outside the stylesheet and outside oklch. `census.js` now reads them back through a probe that tests colour-syntax support, because assigning an unparseable colour to `ctx.fillStyle` is a no-op and would otherwise paint the chart in whatever fill was set last, which is black on black.
- **Lightness in that scale is an encoding axis, not a constant.** The first re-derivation used one lightness band and hue for separation. Simulated deuteranopia put gravitational waves and galaxy-centre dynamics at dE 2.9, indistinguishable, and those are the two largest populations on the chart. Hand-tuning traded it for a `reverb/cluster` collision at dE 4.0. The shipped assignment was solved exhaustively over 8! orderings for maximum minimum separation across normal, deuteranopic, protanopic and tritanopic simulation, with two editorial constraints: `method-eht` takes the brightest level (Sgr A\* anchors the galaxy), and `method-reverb` keeps chroma enough to read as a hue. **Worst pair is now dE 17.6 normal, 18.3 deuteranopic, 17.7 protanopic, 18.4 tritanopic. Minimum marker contrast 4.34:1.** If you change a method colour, re-run that check.
- **Markers are a shape vocabulary**, so colour is not the only channel: solid square is a measured mass, hollow square is a limit only, diamond is a merger remnant, and the uncertainty interval is a filled 3px rectangle rather than a hairline.
- **The evidence filter buttons carry their own colour swatch**, which makes the filter rail the chart's legend. Before this there was no colour key anywhere in the interface for eight categorical colours.
- **The plot got its screen back.** `pad()` clears the plot area below the panel, so panel height was costing the chart directly. The headline dropped from 3.15rem to a 2.2rem cap, the brief now folds at every width rather than desktop-only, the three selects share one row, and both columns top-align. Plot height went from roughly 250px to 425px at 1440x900.
- **The mass bands are named at the median of the records actually plotted under them, and no dividing rule is drawn.** This is deliberate. No mass boundary constant exists anywhere in the project, and `docs/scientific-policy.md` item 9 states the census is not a representative sample, so a threshold line would assert a limit the data does not establish. Do not "finish" this by adding boundary rules.
- **Sagittarius A\* is annotated directly on the chart**, in the display serif with a leader line. `.impeccable.md` names this as the project's signature and the census was the one surface ignoring it. Suppressed below 700px.
- **Empty states exist** for both the chart and the data table. Every filter combination is reachable and several match nothing (tier C is empty in this snapshot). The message names the selected option responsible when there is exactly one, otherwise the count.
- **Copy changed in one place.** The chart description said "Each dot is a sourced exhibit", which the new markers made false. Rewritten factually.

**Style constraint given mid-session, applies going forward:** do not write in the humanised, essayistic voice the older comments in this repo use. Plain and factual. The exception Shams named is the Scale section, which keeps its voice and was not touched.

**Verified, not asserted:** contrast measured in-page (text 4.62:1 to 9.79:1, markers 4.34:1 minimum), CVD simulated, touch path exercised (first tap settles with an Open button, second opens), filtering exercised (596/598 to 276/276, table 1150 to 828 rows, tier C reports 598 held back), mobile checked at 375x812 with no horizontal scroll. The mode tabs are global chrome and were squared in this pass, so all four views were checked afterwards: Object, Census, Scale and Learn all render correctly, and Scale's copy was deliberately left untouched.

**One caveat on "the detector is clean".** It compares CSS against the documented design system, so before `DESIGN.md` existed it had nothing to compare against and returned empty. With `DESIGN.md` in place it reports 52 findings: 44 raw font-sizes and 8 one-off colours, all pre-existing, none introduced by this pass. See the note under Open work below.

**Exact next steps:**

1. Review the diff and commit it. One commit: the mobile touch work is already committed separately as `bf58d35`. Branch first, since `main` is the default.
2. `PRODUCT.md` does not exist. `/impeccable init` is the interview that writes it; DESIGN.md is purely visual without it.
3. Optional: the gravitational-wave cluster is still a dense blob. That is genuine in the data (275 GWOSC events), so it was left alone rather than inventing separation.

**Token extraction, done:** the stylesheet now has a ten-step `--text-*` type scale and eight `--*-text` / `--*-line` status registers. 78 of 84 font-size declarations and all 7 one-off status colours were migrated. Detector findings went 52 to 15. Every type value moved 0.32px or less except one that moved 0.64px, and all five status text registers measure 8.6:1 to 11.7:1 on ink. Verified visually across Census, Learn and the detail drawer.

Two things were deliberately left literal, and a linter will keep flagging them: the six static display sizes and nine `clamp()` headings, which belong to one surface each and have no shared intent, and the stage's atmospheric gradient stop.

**Open work, sized honestly:** there is still no `--space-*` scale. Around 200 padding, margin and gap declarations use roughly 20 values, but unlike the type sizes they already sit on a clean 0.05rem grid, so they are consistent without being named. Snapping them to a conventional 4px base would move about 60 of them, which is a visible change to nearly every surface. That is a decision to take deliberately rather than as a side effect, so it was measured and left. Nothing here is urgent.

**Fixed in passing:** `js/ui/list.js` held a third copy of the method colours, already diverged from the chart's, so one object could show two different colours depending on whether you looked at the rail or the plot. It now references the `--method-*` tokens.

**Open decision:** on a 375px phone only two of the three mass-band labels fit. Recovering the third costs one of the other two. Currently the collision guard drops whichever does not fit, so a label is never wrong, only absent.

### Shipped 8 August 2026 (4 commits, pushed to `main`)

| Commit | What |
|---|---|
| `fcbc638` | Supermassive population from van den Bosch (2016) via VizieR. 304 → 598 exhibits, 846 → 1,076 black holes, plus 69 upper limits. NSBH mergers admitted with the lighter body typed honestly. |
| `3459c9e` | **Scale** mode: an interactive horizon-size sandbox, plus `scripts/validate-physics.mjs`. |
| `29c40be` | Evidence tiers A/B/C, enforced by `TIER_BY_METHOD` in `js/physics.js`. |
| `121a87c` | Public URL in the README; removed `cache: "no-store"` from both catalog fetches. |

Also pushed to [`thesunnyshams/shamseddin.net`](https://github.com/thesunnyshams/shamseddin.net): commit `62a4e95` adds the Vercel rewrite serving `/blackhole-census`, and `0c3ce1e` repoints the site's three census links at that path and refreshes the stale figure.

### Blocked, not broken

**Resolved.** GitHub had an **Actions partial outage** and a **Pages deployment lag** incident. The `121a87c` deploy did not merely queue, it **failed**, with `The job was not acquired by Runner of type hosted even after multiple attempts`: infrastructure, not code, and the run never got a runner. Two `gh run rerun 31118697747 --failed` attempts were needed (the first was cancelled mid-flight, still outage fallout); the third run succeeded and the live site now serves 1,076. If a deploy ever looks stuck again, re-running is the fix, not a code change.

The old check command in this file was wrong and never could have passed: the counts sit inside `<span id="intro-black-hole-count">` elements, so `grep -o 'describing [0-9,]* individual'` cannot match. Use:

```bash
curl -sS https://www.shamseddin.net/blackhole-census/ | grep -o 'intro-black-hole-count">[0-9,]*'
```

Expected: `intro-black-hole-count">1,076`.

One latent oddity: Pages reports `build_type: "legacy"` (deploy from branch) while `.github/workflows/verify.yml` deploys via `actions/deploy-pages`. Two mechanisms race to publish. It has worked so far; first place to look if deploys misbehave.

### Open catalog work (not started)

- **Tier A, ~85–120 records**: extragalactic X-ray binaries (~6, cheapest real win), 4-OGC events not in GWTC (~7), microlensing dark lenses (~24–36), post-2016 dynamical SMBH (~40–60, hand-curated), NGC 3201's detached BH.
- **Tier B**: SDSS-RM gold sample (172 lags, one machine-readable source).
- **Tier C**: empty by design. ~750,000 single-epoch virial masses exist (Wu & Shen 2022). If ingested, `validate-guide.mjs` needs sampling, because it currently runs every record × 3 tasks × 3 levels.

---

## Part 2 · The renderer

### Goal

Replace nothing. Add a second, opt-in render mode that computes what a black hole actually looks like from the Schwarzschild solution, alongside the existing interpretive model. Target: **60 fps on an iPhone in Safari**.

### What we are and are not copying

Analysis of the three references:

| Repo | License | Take | Leave |
|---|---|---|---|
| [ebruneton/black_hole_shader](https://github.com/ebruneton/black_hole_shader) | BSD-3 | **The core idea**: precomputed tables make lensing constant-time per pixel. Its `paper.tex` is in-repo and is the best reference for disc shading. | The C++ toolchain, the 3.6M-star Gaia texture pipeline, the custom star filtering. |
| [junhoyeo/blackhole](https://github.com/junhoyeo/blackhole) | Apache-2.0 | Proof that a 212-line fragment shader in three.js is enough to be convincing. Useful as a shape reference for three.js integration. | Its 600-step-per-pixel ray march. That is the thing we are specifically not doing. |
| fjebaker/BlackHole | **GPL-3.0** | Nothing. | **Do not read this for implementation.** This repo is MIT; copying from GPL code forces the whole project to GPL. |

**DNGR itself is not the target.** It is an offline film renderer whose innovation, ray *bundles*, solves IMAX anti-aliasing at minutes per frame. We do not have that problem. Its [paper](https://arxiv.org/abs/1502.03808) (Class. Quantum Grav. 32 065001) is published, so nothing about it needs reverse engineering. We take the shading intuition and skip the bundles.

### The one idea that makes this cheap

Bruneton's measured result: naive ray marching matched for *speed* puts stars several degrees out of position; matched for *accuracy* it needs ~1,000 steps and collapses to 45 fps on a desktop GPU. On a phone that is hopeless.

The fix is that **Schwarzschild spacetime is spherically symmetric and scale-free**, so a light ray's fate depends on only two numbers: the camera's radius `r_cam` and the ray's impact parameter `b`. Everything else is a rotation. So precompute:

```
LUT(r_cam, b) → { deflection angle, captured?, radius of 1st/2nd/3rd equatorial crossing }
```

One texture fetch per pixel at runtime instead of hundreds of integration steps.

**This project gets an extra simplification nobody else does.** `js/render/blackhole.js` already clamps OrbitControls zoom to 5.4 to 13. The camera radius lives in a narrow known band, so a 64 × 512 table (32k entries) covers it completely. That is small enough to **generate in JavaScript at load time in well under a second**, with no binary assets, no build step, nothing added to git. The repo's "no build step" identity survives intact.

**And the image is mass-independent.** In units of `r_s`, every non-rotating black hole looks identical. One shader serves all 598 exhibits. The only thing mass changes is the disc's *colour*, through its temperature, which is a genuine teaching point tied directly to the catalog (see Disc, below).

### Physics reference

Geometrized units, `G = c = 1`, mass `M`, `r_s = 2M`.

**Geodesic.** In the orbital plane with `u = 1/r`:

```
d²u/dφ² + u = 3M u²
```

The Newtonian term is `u`; the entire lensing effect is the `3M u²` correction. Integrate with RK4 in `φ`, which is far better behaved than marching in an affine parameter.

**Landmarks** (use these as test fixtures):

| Quantity | Value |
|---|---|
| Photon sphere | `r = 3M = 1.5 r_s` |
| Critical impact parameter | `b_crit = 3√3 M ≈ 5.196M ≈ 2.598 r_s` |
| Capture condition | `b < b_crit` |
| Weak-field deflection | `α → 4M/b = 2r_s/b` as `b → ∞` |
| ISCO (disc inner edge) | `r = 6M = 3 r_s` |

**Disc.** Shakura–Sunyaev thin disc, `T(r) ∝ (Ṁ M)^{1/4} r^{-3/4} (1 − √(r_in/r))^{1/4}`, rendered as a blackbody. Because `T_max ∝ M^{-1/4}` at a fixed Eddington fraction, a stellar-mass disc peaks in X-rays and a supermassive one peaks in the optical/UV. **That is the per-record variable**: the catalog's measured mass sets the colour.

**Doppler and beaming.** The disc orbits at `Ω = √(M/r³)`. For Doppler factor `δ`, observed intensity scales as `δ⁴` and frequency as `δ`. Combined with gravitational redshift `√(1 − 2M/r)`, this is what makes one side of the disc blindingly brighter than the other, and after the ring itself, the most recognisable feature in the image, and the one most "black hole" visuals get wrong.

### Architecture

```
js/render/lensing/
  geodesic.js     RK4 integrator + the analytic oracle (no GPU, testable in node)
  lut.js          builds the (r_cam, b) table into a Float32Array → DataTexture
  lensing.frag    fragment shader: LUT lookup, disc shading, Doppler, starfield
  lensing.js      three.js ShaderMaterial on a fullscreen quad; owns uniforms
```

Sits *inside* three.js. It keeps the existing scene, camera, OrbitControls and starfield, and swaps the object for a fullscreen quad when accurate mode is on. No new dependency.

### Performance budget

| Level | Trigger | Content |
|---|---|---|
| 1 | Coarse pointer / narrow viewport / `prefers-reduced-motion` | LUT lookup, first disc crossing only, no bloom |
| 2 | Desktop default | Full LUT, three disc crossings (front, over-the-top, photon ring), Doppler + beaming |
| 3 | Debug only, off by default | Live ray marching, used solely to check the LUT |

Traps: force `highp` in the fragment shader, because `mediump` on mobile GPUs will visibly band the deflection near `b_crit`. Cap `devicePixelRatio` at 2, as the existing renderer already does.

### Validation: the part that makes this better than the three references

None of the three repos ships a verified accuracy claim. This one can, and it needs no Julia and no GPL code, because the Schwarzschild deflection angle has an **exact closed form in elliptic integrals**. Implement it in plain JS (Carlson symmetric forms or AGM) as `scripts/validate-lensing.mjs`, wired into `npm run verify` beside the existing three validators:

1. Weak field: LUT deflection vs `4M/b` for `b > 50 r_s`, agree < 0.5%.
2. Strong field: LUT vs the elliptic-integral solution across `b ∈ [b_crit·1.01, 100 r_s]`, agree < 0.1%.
3. Photon sphere: rays at `b = b_crit` asymptote to `r = 3M`.
4. Capture: `b < b_crit` captured, `b > b_crit` escapes, no exceptions.
5. Table resolution: refining the LUT 2× changes no output by more than the tolerance above.

### Policy consequences, read before writing code

`docs/scientific-policy.md` item 3 currently says the 3D view "never claims to be an observation or a physically exact scale rendering." **A computed lensing mode contradicts that and the policy must be amended in the same PR**, not afterwards. Suggested shape: the interpretive model stays the default and keeps its existing disclaimer; the new mode is labelled as *computed from the Schwarzschild solution for a non-rotating black hole*, with its approximations named (no spin, no interior view, thin-disc assumption, no motion blur).

Item 5, spin is never visualised, is **preserved**, not broken, because Schwarzschild has no spin. That is a real argument for staying non-rotating even though Kerr is what DNGR is famous for: it keeps an editorial commitment the project already made, and it is the difference between an honest exhibit and a movie effect.

### Build order

- **P0, done.** `geodesic.js` + the elliptic-integral oracle + `validate-lensing.mjs`. No rendering at all. Ends with proven-correct physics in node.
- **P1, done.** `lut.js`, generated at load, timed. Confirm sub-second on a phone.
- **P2, done, and it draws.** Shader with background-star lensing only, no disc. First real image; Einstein ring should be visible immediately.
- **P3, done.** Disc: temperature, blackbody colour, Doppler, beaming, multiple crossings.
- **P4, done for the disc.** LOD levels, mobile budget, reduced-motion path.
- **P5, done.** Catalog wiring (mass → disc colour), mode toggle, policy and docs update.

Each phase is independently shippable. P0–P1 have no visible output and are the ones worth doing carefully.

### P0 as built

`js/render/lensing/geodesic.js`, `scripts/validate-lensing.mjs`, and one line added to `check` in `package.json`. `npm run verify` is green and the lensing validator adds 0.35s.

**Result: 123 checks pass, and the worst disagreement between the integrator and the exact solution anywhere in the strong field is 6.5e-8%.** The target was 0.1%. The two routes share no machinery, so this is a real cross-validation and not a tautology.

Conventions a cold session needs:

- Geometrized units, `M = 1`, so `r_s = 2`, photon sphere `3`, `b_crit = 3√3`, ISCO `6`.
- The integrator steps **in φ**, on `d²u/dφ² + u = 3u²` with `u = 1/r`. Periapsis is an ordinary point of that equation, so there is no turning-point special case anywhere in the code.
- `traceFromCamera(rCam, psi)` takes **ψ measured from the direction of the black hole**: ψ = 0 looks straight at it, ψ = π looks away. So ψ is angular distance from the centre of the image and drops straight onto screen radius. `shadowAngle(rCam)` is in the same convention.
- `invariant(u, du)` is `1/b²` and is constant along a ray. Drift in it measures integration error with no reference solution needed, which is test 6.

Two departures from the plan above, both improvements:

1. **Test 1 as specified could not pass and should not have.** At `b = 100M` the second-order term of the deflection is already 3% of the answer, so "agree with `4M/b` within 0.5%" fails on real physics, not on error. It is now split: `4M/b` at `b ≥ 1000M` within 0.5%, plus agreement with the published expansion `4M/b + (15π/4)(M/b)² + (128/3)(M/b)³` to 1e-4 from `b = 100M`. That pins three textbook coefficients instead of one, and it pins the oracle rather than only the integrator.
2. **Test 3 is asked over bounded azimuth.** The photon sphere is an *unstable* orbit: the same exponential that pulls a `b_crit` ray onto `r = 3M` also magnifies roundoff, so "asymptotes to 3M" is only checkable for a while. It now checks that the gap closes at the expected exponential rate at 2π, 3π and 5π.

### P1 as built

`js/render/lensing/lut.js`. Built from the closed form, not by integrating: a table entry costs about two Carlson `R_F` calls instead of thousands of RK4 steps.

**Measured, in a real browser: 34 ms to build, 64 KB.** An iPhone is roughly 3-4× slower, so ~120 ms. The budget was "well under a second". Nothing is fetched and nothing is added to git, so the no-build-step identity holds.

Accuracy: **the table reconstructs the closed form to 0.078 mrad**, about a twentieth of a pixel. The validator's bar is set at 0.25 mrad rather than at the point of visibility, so a regression fails while it is still invisible.

Three things were measured rather than assumed, and all three changed the design:

1. **The table is half the size the plan called for.** Row spacing was swept against the closed form: geometric in radius beats even spacing badly, because lensing tracks `rs/r` and not `r`. **32 × 512 spaced geometrically is more accurate than 64 × 512 spaced evenly**, at half the memory and half the build time. Columns past 512 buy nothing; the row axis was the limiter throughout.
2. **Columns are spaced geometrically outward from the shadow edge**, since a grazing ray wraps the black hole once more for every fixed factor it closes on the edge. That turns the logarithm into a straight line and keeps the photon ring from smearing. `minGap = 1e-6` sets how deep the table looks and so how many wraps survive.
3. **The column coordinate is computed from `shadowAngle(rCam)` at the camera's true radius**, not from each row's own edge. Doing it per row put rays outside the true shadow inside a neighbouring row's, which the validator caught as a capture disagreement. The shader must do the same: compute the shadow angle analytically, in closed form, so the sharpest feature in the image is never interpolated.

Split by regime, each formula used only where it is well conditioned:

- `b ≥ b_crit`, either direction: elliptic closed form. This covers the whole near-shadow region, where the difficulty is.
- `b < b_crit` heading outward: 16-point Gauss-Legendre. The integrand has no singularity on that path, so quadrature is spectrally accurate here and elliptic integrals would need the awkward complex-root reduction. This is not a small corner: it is the whole cone of sky facing away from the black hole.
- `b < b_crit` heading inward: captured. No computation, and this is the shadow.

**The validation chain now has three independent methods.** Darwin's closed form (in the validator, by the periapsis parameterization) ↔ RK4 integration ↔ lut.js's closed form (by a root-based reduction). The two closed forms share no algebra and the integrator shares no machinery with either. They agree to 4e-9%. `validate-lensing.mjs` deliberately keeps its own copy of `carlsonRF`: importing lut.js's would make it agree by construction.

Still not solved, and it is P3's problem: the *equatorial crossing radii* need `r(φ)`, which means inverting the integral, i.e. a Jacobi `sn`. If that turns awkward, keep the closed form for deflection and capture and use RK4 only for crossings. `trace()` already takes an `onSample` callback for exactly that.

### P2 as built

`js/render/lensing/lensing.js`, plus wiring in `js/main.js`, the toggle in `index.html`, and one CSS rule. The computed view is live and produces a real lensed image: shadow, a bright lensed arc wrapping it, and the starfield's nebula wisps drawn out into rings around it.

*(Replaced 30 December 2026: nothing is baked any more. See the top of this file.)* How it sat in the scene: the starfield is baked once into a cubemap, then a single full-screen quad replaces both the starfield and the interpretive model. The camera, OrbitControls and the starfield object are untouched. The shader is a template string inside `lensing.js`, not a `.frag` file, because a separate file would mean a runtime fetch in a repo with no build step.

The table is built on first toggle and cached, not at page load, so a visitor who never opens the computed view pays nothing. Measured 11-47 ms in the browser.

**Four things went wrong that a cold session should not have to rediscover:**

1. **The plan conflated scene units with units of M, and this is the big one.** OrbitControls clamps to 5.4-13, but those are *scene* units. Read as radii they put the eye about eight M out, where the shadow is 32.2° across. The viewport's half-diagonal is 32.06°, so the shadow correctly covered every pixel and the screen went pure black. It looked exactly like a broken shader and was not. `lensing.js` now maps the zoom band onto a physical band of **25 to 90 M** (`TABLE_DEFAULTS`), where the shadow spans about 23° down to 6°. `uRadius` and `uOutward` are separate uniforms now; do not go back to deriving the radius from `length(cameraPosition)`.
2. **Colour space.** A `ShaderMaterial` writing `gl_FragColor` directly does not get the conversion three.js applies to its own materials, so the linear cubemap landed in an sRGB framebuffer about a stop and a half too dark and the lensing was invisible. The shader now converts on output.
3. **Bake from the frame loop, never from an event handler.** Baking means rendering the scene into a cubemap; done from a click handler it can catch the scene at a moment where the starfield's sprite texture is not uploaded, its points fail their own alpha test, and the bake silently returns an empty sky. All construction now happens on a frame tick, with a retry if the sky comes back dark.
4. **The quad must be gated on Object mode.** It covers the entire canvas, so it has no business drawing behind Census or Scale. `main.js` folds `mode === "object"` into `setEnabled` every frame.

**Testing note that cost real time.** The in-app browser pane pauses `requestAnimationFrame` whenever an evaluated script is awaiting, so the frame loop does not run and nothing builds or fades. It also serves a stale console log across navigations, so console output there cannot be trusted. Verify by pumping `main.js`'s frame loop by hand, one tick at a time, and read pixels or screenshot after. Also beware: with roughly 10% of the sky lit, sampling a 2×2 pixel patch to decide "the sky is black" proves nothing, and a scanline through the middle of the frame is inside the shadow and is *supposed* to be black.

### P3 as built

`js/render/lensing/orbit.js` (r along a ray), `js/render/lensing/disc.js` (what the disc radiates), `js/render/blackbody.js` (colour, shared with the interpretive model), the disc half of the shader in `lensing.js`, and five new sections in `validate-lensing.mjs`.

**`npm run verify` is green at 19,808 checks. The disc lands within 0.12% of where a straight integration of the same ray puts it.**

**The one unsolved piece from P2 is solved, and in two halves.** The equatorial crossing radii needed `r(χ)`, the inverse of the integral lut.js evaluates:

- `b ≥ b_crit`: inverting an elliptic integral of the first kind *is* the Jacobi `sn` function, so this is closed form and needs no iteration. `u(χ) = u₁ + (u₂ − u₁)·sn²(w₀ + χ/scale, k)`, with `sn` by descending Landen on the AGM.
- `b < b_crit`: the closed form would need the reduction for a cubic with two complex roots. Not worth it. The disc stops at the ISCO, and from infinity down to `r = 6` the integrand has no singularity at all (`√(f)` never drops below about 0.136), so 16-point Gauss-Legendre plus Newton inverts it to machine precision in two passes.

**That second half is not a corner case, it is the near side of the disc passing in front of the shadow.** Those rays are captured, so lut.js has nothing to say about them, and they carry the most recognisable feature of the picture.

**No third table was needed.** The trick is that the shape of an orbit in the `(u, φ)` plane depends only on `b`; the camera radius only decides *where along it* you start. So the orbit table is 2D in `(b, χ)`, with χ measured from the end of the ray that reaches the sky. That reference is the one lut.js already uses, so **the total azimuth lut.js returns for a pixel is exactly that pixel's own χ**, and the two tables read together with no glue. For pixels inside the shadow, lut.js has no entry, and the shader computes χ itself with a four-point Gauss-Legendre rule; test 10 proves four points is enough rather than assuming it.

Geometry: **a ray stays in one plane through the whole of its bending, and two planes meet in a line, so the crossings of the disc are exactly π of azimuth apart** however hard the light is bent. The whole search is one `atan` and a march, with no stepping and no intersection test. The disc is optically thick, so the first crossing that lands on the annulus wins.

Shading: a shifted black body is still a black body at a multiplied temperature, so **one number carries both the colour and, by Stefan's law, the brightness**. `discShift` folds the orbital Doppler, the gas's own `√(1 − 3M/r)` and the camera's `√(1 − r_s/r)` into that number. At the ISCO the two sides differ by `(1.5/0.5)⁴ = 81`.

Four things that were measured and changed the design:

1. **The low half of the orbit table cannot be spaced geometrically from `b_crit`.** Running that ladder down to zero puts consecutive rows a factor of twenty apart in `b` at the bottom, and everything about a nearly radial ray scales with `b`, so the outer rim of the disc came out 6% wrong. `log(b / (b_crit − b))` is geometric in the gap at one end and geometric in `b` at the other, inverts in closed form for the shader, and took that error to 0.2%.
2. **A scattered row must end at its own periapsis, not at the disc's inner edge.** Those two definitions cross at `b = 7.348`, the ray grazing the ISCO exactly, and the crossing is a kink: rows either side disagree about what their last column means. Ending every row at the fold costs some columns and removed a 1.6% error.
3. **Both span numbers are stored as logarithms.** They run roughly proportional to `b` at the shallow end and interpolating a proportionality linearly is what misplaced the rim.
4. **Rows are the limiter, columns are not.** Past 512 columns nothing improves, exactly as in P1. 192 × 512 is 0.14%, 384 KB, 47 ms.

**Two things looked like bugs and were not, and one looked fine and was.** The first image was a stack of concentric hoops: that was the `grain` function's radial terms, not the physics, and real structure in a differentially rotating disc shears into filaments, so the phase now drifts slowly with radius instead of ringing. The second was a white blob with no visible asymmetry: that was exposure, not the Doppler term, which was correct all along and measured at (89,83,77) receding against (209,216,230) approaching. The gain is now set so an unshifted peak lands two thirds of the way up, and a Reinhard curve compresses rather than clips, because eighty to one does not fit on a display and clipping it throws away the entire point.

Per record: the disc is drawn only where `environment.disk` says one was detected, its temperature comes from the measured mass through `blackbody.js` (Cygnus X-1 at 21 M☉ comes out blue-white at 18,500 K, Sgr A* at 4.3 million comes out warm at 7,200 K), and the note changes with it. Upper-limit records now say "at most" rather than quoting a bound as a measurement.

**Mobile framing was fixed along the way and it was a pre-existing bug.** A perspective camera's `fov` is the vertical one, so a phone held upright collapsed the horizontal field and the exhibit ran off both sides in *both* views. `resize()` now widens the vertical field below square to hold the horizontal one where a square viewport puts it, capped at 68°. Desktop is unchanged. The camera also **starts further out on a portrait screen** (11.4 scene units against 8.6), because the disc is as wide as it is tall and the two together are what actually fit it in the frame.

### Mobile design, measured at 375 × 812 and 375 × 667

Layout on a phone was checked by reading bounding boxes rather than by looking, because DOM geometry is available in that pane even when the frame loop is stopped. Three real faults, all now fixed in `css/styles.css`:

1. **The introduction did not fit and was not scrollable.** It wanted 822 pixels in an 812 pixel viewport, its top sat at −10, and the first line of the headline was underneath the mode tabs. There was already a rule that anchored and scrolled it, but it was gated on `max-height: 38rem`, which is a zoomed-in desktop window and so **never fired on any phone**. It now applies at every narrow width, with the headline and body a little smaller so the whole thing fits without scrolling at 812 and scrolls cleanly at 667.
2. **The expanded render note climbed over the object's name.** P3 made that note several sentences longer, and it grows upward from a fixed distance off the bottom. Capped at `max(6rem, calc(100dvh - 27rem))`, which is what is left after the title and the note's own offset. A fixed fraction was tried first and passed at 812 while still covering the title at 667.
3. **The note stopped being legible.** It used to sit over empty sky; the computed view puts a bright accretion disc exactly there, and on a phone the disc reaches the bottom corner. The label and buttons now carry a text shadow, and the unpressed toggle a translucent blurred backing. A shadow rather than a panel, because the note is a caption on the picture and not a box in front of it.

`100dvh` was already in use throughout, so Safari's bottom URL bar is handled.

### Verifying this in the in-app browser, which is the real obstacle

The P2 note undersold this. In the Browser pane:

- **`computer` clicks do not reach the page at all.** They report plausible coordinates and nothing happens.
- **`javascript_exec` works for the DOM, but stops `requestAnimationFrame` for good.** The frame loop never resumes, so nothing builds, nothing fades, and every later screenshot is a frame from before.
- **The console is served stale across navigations.** A shader error from three reloads ago will still be sitting there.

What works: add `window.__world = world` after `startWorld()` in `main.js`, drive the loop by hand from the exposed handles, then screenshot. Twice: the first screenshot after a pump is usually one action behind.

```js
window.__pump = n => { for (let i = 0; i < n; i++) {
  w.controls.update(); w.exhibit.update(1/60); w.lensing.setEnabled(true); w.lensing.update(1/60);
  w.exhibit.setVisible(!w.lensing.covering); w.renderer.render(w.scene, w.camera); } };
```

**Trust `readPixels` over screenshots.** Reading a scanline out of the canvas is the only measurement in that pane that was never wrong, and it is what showed the Doppler asymmetry while the screenshots were still showing a white blob. **Remove the handle before committing**; `grep __world` is the check.

### What was taken from the reference repos, and what was not

The two permissively licensed repos were read. **`fjebaker/BlackHole` was not opened**: it is GPL-3.0, this project is MIT, and adapting it would relicense the whole repository including the catalog work.

**Taken, from `ebruneton/black_hole_shader` (BSD-3, `black_hole/model.glsl`, and arXiv:2010.08735 §3.4):** the separation of the background into **point sources and extended sources**, which have to be lensed as different kinds of light. This renderer had baked stars and nebulae into one cubemap, and that single mistake was most of why the first image read as smoke: the soft nebula sprites swamped the stars, and the ring had no points of light to concentrate. Splitting them into two cubemaps, stars at 1024 and nebulae at 256, is what produced the first image that actually looks lensed. Credited in `lensing.js` and in the README. No code copied; `starfield.js` already separates `Points` from `Sprite`, so nothing there had to change.

**Then taken too, once the stars moved to points: his star reconstruction (§3.3.2) and his amplification factor.** These two go together and neither works without the other.

A baked star image can never be sharper than its own texels, and at the resolution a cube map can afford that is about three times blurrier than the screen, so stars magnified into soft ellipses no matter what. Stars now live in a **table instead of a picture**: `buildStarAtlas` writes each star into one texel of a 3x2 face atlas as its colour plus a quantised sub-texel position, and the shader rebuilds it at the size of the pixel. Sharpness stops depending on a resolution at all.

With that representation the amplification factor becomes not just valid but necessary. A reconstructed star is always splatted into one pixel, so nothing else would make the ring brighter than the empty sky around it. `amplification = omega / omega_prime` from `dFdx`/`dFdy` of the bent direction supplies exactly that, with a clamp for the caustic. **Note this was wrong to apply in the previous, cubemap version and is right now**: resampling a radiance map already carries magnification in its geometry, so doing both would have double-counted. The representation decides.

Two consequences to know about:

- **No early return for the shadow.** Screen derivatives are taken across 2x2 pixel blocks, so a block straddling the shadow edge needs every pixel to have taken the same path. Shadow pixels are carried through the arithmetic on a clamped `psiSafe` and painted black at the end. Reinstating the early return would silently corrupt the stars along the entire shadow edge.
- **No LOD, unlike Bruneton.** The shader searches a 3x3 texel neighbourhood, so a pixel covering more than about a third of a degree of sky can miss stars. That only happens under strong demagnification. His answer is a LOD pyramid; ours is to accept it.
- **The nebulae pay for that, and it is the renderer's one visible artifact.** Right outside the shadow the lensing squeezes one direction of the sky by a factor of hundreds while leaving the perpendicular one alone, so a few cube-map texels get smeared across most of the screen and break into combs. It is worst at maximum zoom, where the magnification is largest. The stars in the same pixels stay sharp, because they are a table and not a picture: this is the price of leaving the extended sources as an image.

  **Diagnosed properly on 8 August, because it looks exactly like a physics bug and is not.** Setting the disc's presence to zero and re-rendering leaves the artifact untouched, which rules out the disc, the orbit table and everything P3 added; what remains is teal and purple, which are the starfield's own sprite colours; and raising the cube map softens it, which fixes it as a sampling limit of that one layer. Measured at the worst zoom: 256 combs badly, 1024 still combs and costs 25 MB, **512 is where it stops being the first thing the eye goes to**, and that is what it is set to (256 on coarse pointers). Removing it rather than reducing it needs Bruneton's LOD pyramid for extended sources.

**Staged for P3, not yet used:** his Novikov-Thorne temperature profile `((1 − √(3/r))/r³)^¼`, noting his lengths are in `r_s` where ours are in `M`; and from `junhoyeo/blackhole` (Apache-2.0) the `tempToColor` blackbody polynomial, which gives disc colour with no precomputed texture and so suits a repo with no build step. Its 600-step ray march and Lorentz velocity transform are not wanted: we do not march, and the camera is static.

### Per-record variation, and the thing that cannot vary

Raised by Shams: the computed view drew the same picture for every exhibit.

**That part is not a bug and must not be "fixed" by inventing variation.** Written in units of its own horizon, a non-rotating black hole's lensed image contains no mass at all: the Schwarzschild solution scales it away. Every record in the census genuinely looks identical through this renderer, and that is a better teaching point than any fake difference. It is now stated outright in the computed view's note.

What legitimately differs per record, and is now wired:

- **Angular size.** `computedScale()` in `main.js` gives the shadow's width on our sky from the record's own mass and distance, as `2 × 2.598 r_s / D`. Sgr A* lands near 55 microarcseconds, matching the published EHT ring; almost everything else is nanoarcseconds or smaller, which is itself the point.
- **The computed view is withheld from merger events.** A merger is two horizons and then briefly neither, so one static Schwarzschild picture would be an untrue claim about the record. The toggle is hidden rather than shown wrongly, and `setLensing` re-runs on every record change.
- **Disc colour, in the interpretive model.** See below.

The remaining honest per-record variable in the *computed* view is the accretion disc's colour, which is P3.

### Two real bugs in the interpretive model, found from Shams' screenshots

1. **The bright ring was an un-billboarded torus.** `addShadow` built it with `TorusGeometry` in a fixed plane, so orbiting the camera swung it into an ellipse cutting diagonally through the shadow sphere. It looked broken because it was. It is now a sprite, which always faces the viewer, so the ring stays a ring from every angle. This is also the physically better reading: the bright edge is light that grazed the hole from every direction at once, not a hoop in space.
2. **Every disc was the same disc.** `diskTexture` painted three hard-coded hues regardless of the object. A thin disc runs hotter around a smaller black hole, as `M^(-1/4)`, so a stellar-mass disc is about a hundred times hotter than one around a billion-solar-mass giant, and that is the most important way these objects differ to look at. `diskPalette` now derives the three radial bands from a black body curve driven by the record's mass: stellar-mass discs come out blue-white, supermassive ones stay amber. The black body polynomial is adapted from junhoyeo/blackhole (Apache-2.0), credited in the file.

The fed temperatures are a compressed stand-in, not the real ones, and the code says so: both kinds of disc radiate mostly outside the visible, so neither has a true colour a screen can show. What is faithful is the ordering and the direction.

**Still open, and the reason the model looks banded:** `diskTexture` draws 150 separately stroked arcs spaced 2.15 px apart with 2-7 px line widths. They overlap unevenly and additive blending turns that into the concentric "onion ring" look visible in every screenshot. Colour is now right; the structure is not. Redraw it as a continuous radial gradient with noise rather than stacked strokes.

### Why exhibits looked arbitrarily different, and what was fixed

Shams: one has a star, one has a striped hole through the rings, one has nothing.

All three came from real per-record data (`environment.disk`, `environment.companion`) rendered badly, not from randomness:

1. **The striped hole was a drawing bug.** All 150 arcs in `diskTexture` started near angle zero and ended near the same place, so every gap stacked into one wedge and the disc looked bitten. Each arc now starts at its own angle, scattering the gaps into texture. Fixed and confirmed on screen.
2. **The companion was static.** It sat pinned beside the black hole, which said the wrong thing twice: a donor star is in orbit, and that orbit is the entire reason these records have a measured mass. Every X-ray binary in the catalog was weighed by watching that star move. It now orbits in the disc's plane via an `animate` hook, which `createBlackHoleRenderer`'s `update` drives through a new `animations` list.
3. **"Nothing" is correct and should stay.** A dormant or star-cluster black hole has no detected disc and no companion. Drawing one would be an invention. It may be worth giving that case its own deliberate treatment so it reads as a finding rather than as a missing asset.

**Resolved.** The companion is on screen and orbiting. It was captured on XTE J1118+480 in the interpretive view during P3, as a gold disc crossing the exhibit. Nothing was wrong with it; it had simply never been photographed.

### Next: computing each kind of object differently

Requested and not started. The current computed view assumes one static, isolated, non-rotating black hole, which is true for most of the census and wrong for some of it:

- **Merger events** are the clearest case. Two horizons, then briefly neither, then one. A single Schwarzschild shadow is not a picture of this. The toggle is currently hidden for them, which is honest but is a placeholder for doing it properly. The real version is two shadows on an inspiralling orbit, and the honest framing is that the lensing is computed while the orbit itself is illustrative, since a real binary spacetime is not Schwarzschild and cannot be solved this cheaply.
- ~~**Supermassive with a disc** versus **dormant stellar-mass with nothing**~~. **Done in P3.** They differ in what is drawn around the shadow and not in the lensing, which is identical. `environment.disk` decides, the mass decides the colour, and the note says which case you are looking at.
- ~~**Upper-limit records**~~. **Decided: the toggle stays, the wording changes.** The lensing is a statement about geometry, not about detection, so withholding it would claim more than is true. What was dishonest was running a published bound through an exact formula and printing an exact-looking number. The note now says outright that no black hole has been detected there, and the size reads "at most".

### Making it worth computing

The lensing itself is invisible unless there is something behind it to bend, which is the deeper reason the first images looked dull. Ideas, cheapest first:

- **Let the visitor move.** The strongest demonstration is orbiting the camera and watching the background sky slide and stretch. That already works and simply is not signposted.
- **Show the second image.** Every star behind the hole appears twice, once on each side. Marking one identified star and its counter-image would make the geometry legible in a way no amount of prettiness would.
- ~~**The disc over the top.**~~ **Done, and it is the payoff shot.** The far side of the disc is bent up above the shadow and round underneath it.
- ~~**Doppler asymmetry.**~~ **Done, and measured, not eyeballed.** (89,83,77) on the receding side against (209,216,230) on the approaching one: dimmer and redder against brighter and bluer, from one factor doing both.

### Where P4 should start

The image is right and it is now good-looking. What is left:

- **Star brightness is still unverified.** The intensities are a plausible guess (`material.size * 2.2` times the baked vertex colour), not anything calibrated, and the amplification clamp of `1e4` was picked rather than measured. Tune against the interpretive view so the cross-fade does not change how bright the sky looks. The disc's gain was set by measurement in P3 and the stars are now the only part of the exposure that was not.
- ~~**The nested arcs around the shadow still want checking.**~~ **Answered.** They are the repeated images of the nebula sprites, and they are correct. What is wrong with them is only their resolution: see the extended-source note above. The remaining work there is a LOD pyramid, not a correctness question.
- **Corner artifacts.** Diagonal streaking toward the frame corners, near the direction opposite the black hole. Likely the same extended-source sampling limit rather than a separate bug, since that is where ψ → π stretches hardest, but it has not been isolated. Do it on a record with no disc, which is now the easy way to see the sky on its own.
- **Frame rate has not been measured on a real phone.** The mobile path is confirmed to take the two-crossing branch and the tables build in 37 ms on this laptop, but 60 fps on an iPhone in Safari is still a claim rather than a measurement.
- **Signpost the interaction.** Orbiting the camera carries you over the disc and back under it, and watching the sky slide and stretch is the strongest demonstration in the whole exhibit. It works and nothing tells the visitor to try it.
- **The interpretive disc is still banded.** `diskTexture`'s 150 stacked strokes, unchanged. The computed view now shows what the alternative looks like: mostly azimuthal filaments, phase drifting slowly with radius, no radial ringing.

### Open decisions for Shams

1. ~~**Where the mode lives**~~. **Decided: a toggle inside Object mode.** Not a fifth tab.
2. **Default state**: interpretive first with accurate opt-in, or accurate first on capable hardware? Exhibits stay interpretive-first. Since 30 December 2026 the front page opens on the computed view, which costs one table build of about 25 ms.
3. ~~**Scope of the disc**~~. **Decided: only where `environment.disk` reports one.** Drawing a disc on a record that has none would be exactly the invention this project refuses elsewhere, and the difference between a fed black hole and a dormant one is worth seeing.
4. **Kerr, ever?** Recommend no. It breaks the no-spin policy, needs 4D tables that Bruneton himself flags as hard to keep precise at reasonable size, and buys visual drama in exchange for the project's most distinctive editorial stance. P3 is also an argument against needing it: the disc, not the spin, is what makes these images look like anything.
