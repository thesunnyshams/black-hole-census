# Handoff: a lensing renderer for Black Hole Census

Written 6 August 2026. This file is the single handoff for this repo. A cold session should be able to resume from it alone.

Two parts: **where the project stands right now**, and **the design for the next piece of work**, which is a physically computed gravitational-lensing renderer — a small, cheap descendant of the Double Negative Gravitational Renderer built for a phone rather than a render farm.

---

## Part 1 · Where things stand

### Shipped today (4 commits, pushed to `main`)

| Commit | What |
|---|---|
| `fcbc638` | Supermassive population from van den Bosch (2016) via VizieR. 304 → 598 exhibits, 846 → 1,076 black holes, plus 69 upper limits. NSBH mergers admitted with the lighter body typed honestly. |
| `3459c9e` | **Scale** mode: an interactive horizon-size sandbox, plus `scripts/validate-physics.mjs`. |
| `29c40be` | Evidence tiers A/B/C, enforced by `TIER_BY_METHOD` in `js/physics.js`. |
| `121a87c` | Public URL in the README; removed `cache: "no-store"` from both catalog fetches. |

Also pushed to [`thesunnyshams/shamseddin.net`](https://github.com/thesunnyshams/shamseddin.net): commit `62a4e95` adds the Vercel rewrite serving `/blackhole-census`, and `0c3ce1e` repoints the site's three census links at that path and refreshes the stale figure.

### Blocked, not broken

At time of writing GitHub had an **Actions partial outage** and a **Pages deployment lag** incident. The deploy for `121a87c` was queued and `thesunnyshams.github.io/black-hole-census/` was still serving the old build (846 black holes). Nothing to fix — confirm it landed with:

```bash
curl -sS https://www.shamseddin.net/blackhole-census/ | grep -o 'describing [0-9,]* individual'
```

Expected: `describing 1,076 individual`.

One latent oddity: Pages reports `build_type: "legacy"` (deploy from branch) while `.github/workflows/verify.yml` deploys via `actions/deploy-pages`. Two mechanisms race to publish. It has worked so far; first place to look if deploys misbehave.

### Open catalog work (not started)

- **Tier A, ~85–120 records**: extragalactic X-ray binaries (~6, cheapest real win), 4-OGC events not in GWTC (~7), microlensing dark lenses (~24–36), post-2016 dynamical SMBH (~40–60, hand-curated), NGC 3201's detached BH.
- **Tier B**: SDSS-RM gold sample (172 lags, one machine-readable source).
- **Tier C**: empty by design. ~750,000 single-epoch virial masses exist (Wu & Shen 2022). If ingested, `validate-guide.mjs` needs sampling — it currently runs every record × 3 tasks × 3 levels.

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

**DNGR itself is not the target.** It is an offline film renderer whose innovation — ray *bundles* — solves IMAX anti-aliasing at minutes per frame. We do not have that problem. Its [paper](https://arxiv.org/abs/1502.03808) (Class. Quantum Grav. 32 065001) is published, so nothing about it needs reverse engineering. We take the shading intuition and skip the bundles.

### The one idea that makes this cheap

Bruneton's measured result: naive ray marching matched for *speed* puts stars several degrees out of position; matched for *accuracy* it needs ~1,000 steps and collapses to 45 fps on a desktop GPU. On a phone that is hopeless.

The fix is that **Schwarzschild spacetime is spherically symmetric and scale-free**, so a light ray's fate depends on only two numbers: the camera's radius `r_cam` and the ray's impact parameter `b`. Everything else is a rotation. So precompute:

```
LUT(r_cam, b) → { deflection angle, captured?, radius of 1st/2nd/3rd equatorial crossing }
```

One texture fetch per pixel at runtime instead of hundreds of integration steps.

**This project gets an extra simplification nobody else does.** `js/render/blackhole.js` already clamps OrbitControls zoom to 5.4–13. The camera radius lives in a narrow known band, so a 64 × 512 table (32k entries) covers it completely. That is small enough to **generate in JavaScript at load time in well under a second** — no binary assets, no build step, nothing added to git. The repo's "no build step" identity survives intact.

**And the image is mass-independent.** In units of `r_s`, every non-rotating black hole looks identical. One shader serves all 598 exhibits. The only thing mass changes is the disc's *colour*, through its temperature — which is a genuine teaching point tied directly to the catalog (see Disc, below).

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

**Doppler and beaming.** The disc orbits at `Ω = √(M/r³)`. For Doppler factor `δ`, observed intensity scales as `δ⁴` and frequency as `δ`. Combined with gravitational redshift `√(1 − 2M/r)`, this is what makes one side of the disc blindingly brighter than the other — after the ring itself, the most recognisable feature in the image, and the one most "black hole" visuals get wrong.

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

Traps: force `highp` in the fragment shader — `mediump` on mobile GPUs will visibly band the deflection near `b_crit`. Cap `devicePixelRatio` at 2, as the existing renderer already does.

### Validation — the part that makes this better than the three references

None of the three repos ships a verified accuracy claim. This one can, and it needs no Julia and no GPL code, because the Schwarzschild deflection angle has an **exact closed form in elliptic integrals**. Implement it in plain JS (Carlson symmetric forms or AGM) as `scripts/validate-lensing.mjs`, wired into `npm run verify` beside the existing three validators:

1. Weak field: LUT deflection vs `4M/b` for `b > 50 r_s`, agree < 0.5%.
2. Strong field: LUT vs the elliptic-integral solution across `b ∈ [b_crit·1.01, 100 r_s]`, agree < 0.1%.
3. Photon sphere: rays at `b = b_crit` asymptote to `r = 3M`.
4. Capture: `b < b_crit` captured, `b > b_crit` escapes, no exceptions.
5. Table resolution: refining the LUT 2× changes no output by more than the tolerance above.

### Policy consequences — read before writing code

`docs/scientific-policy.md` item 3 currently says the 3D view "never claims to be an observation or a physically exact scale rendering." **A computed lensing mode contradicts that and the policy must be amended in the same PR**, not afterwards. Suggested shape: the interpretive model stays the default and keeps its existing disclaimer; the new mode is labelled as *computed from the Schwarzschild solution for a non-rotating black hole*, with its approximations named (no spin, no interior view, thin-disc assumption, no motion blur).

Item 5 — spin is never visualised — is **preserved**, not broken, because Schwarzschild has no spin. That is a real argument for staying non-rotating even though Kerr is what DNGR is famous for: it keeps an editorial commitment the project already made, and it is the difference between an honest exhibit and a movie effect.

### Build order

- **P0** `geodesic.js` + the elliptic-integral oracle + `validate-lensing.mjs`. No rendering at all. Ends with proven-correct physics in node.
- **P1** `lut.js`, generated at load, timed. Confirm sub-second on a phone.
- **P2** Shader with background-star lensing only, no disc. First real image; Einstein ring should be visible immediately.
- **P3** Disc: temperature, blackbody colour, Doppler, beaming, multiple crossings.
- **P4** LOD levels, mobile budget, reduced-motion path.
- **P5** Catalog wiring (mass → disc colour), mode toggle, policy and docs update.

Each phase is independently shippable. P0–P1 have no visible output and are the ones worth doing carefully.

### Open decisions for Shams

1. **Where the mode lives**: a toggle inside Object mode, or a fifth tab beside Object / Census / Scale / Learn?
2. **Default state**: interpretive first with accurate opt-in (safer, matches current policy), or accurate first on capable hardware?
3. **Scope of the disc**: every exhibit gets one, or only records whose environment says a disc is present? Currently `environment.disk` is already in the schema and set per record.
4. **Kerr, ever?** Recommend no. It breaks the no-spin policy, needs 4D tables that Bruneton himself flags as hard to keep precise at reasonable size, and buys visual drama in exchange for the project's most distinctive editorial stance.
