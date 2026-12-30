# Black Hole Census

**Live: [shamseddin.net/blackhole-census](https://www.shamseddin.net/blackhole-census/)**

We can't photograph black holes. Everything we know about them is inferred from something else: a wobbling binary star, gas that emits X-ray EM waves before it falls past the event horizon, a gravitational-wave ripple that stretches a four-kilometre laser by less than the width of a proton.

I got inspired to build Black Hole Census around that idea as a museum exhibit. It currently holds 687 sourced exhibits describing 1,297 black holes, and it deliberately shows numbers only after telling the user how sure anyone actually is about them, in other words, with a necessary emphasis on uncertainties. It also carries 69 published upper limits: places astronomers looked for a black hole and found a ceiling instead of an object, which is a result worth showing rather than hiding.

The problem it solves in education is fragmentation. A student researching black holes will meet X-ray binaries in one place, dormant candidates in another, supermassive galaxy-centre giants in a third, gravitational-wave events in a fourth, and each with their own conventions and uncertainties. There aren't many interactive, modern platforms that put them side by side. Black Hole Census does, on a single logarithmic chart, without flattening the differences that made them hard to compare.

It also has a game in it. In December 2026 the Gaia team published 126 stars that seem to circle something unseen. They accepted 26 as black holes, rejected 71 and left 29 open. **Judge** deals ten of those real cases, draws each star's published orbit, and asks for a verdict before showing the team's. It teaches three clues as you play, no physics required, and keeps the black holes you find. A round has a number, so `#judge-4821` deals the same ten to anyone.

## Building it with Codex

Codex was the builder as I planned and directed. The work Codex did, roughly in order, was the following: researched which black-hole catalogs were machine-readable and legally usable, designed the record schema that had to absorb four incompatible kinds of evidence, implemented the interface and both renderers, wrote the multi-source ingestion pipeline, ran browser verification passes, confirmed completion.

It saved me a lot of time with the schema. Getting one record shape to hold a dormant black hole with an astrometric orbit, an X-ray binary with dynamical mass, a supermassive object measured in two independent ways, and a merger with two components plus a remnant, all while keeping asymmetric error bars and one-sided limits intact, was the hard design problem in this project.

**Codex sessions**

- Core build: `019f8142-f7a9-7bc2-950f-bd6e98a83ea4`
- Review and hardening: `019f81ff-b0b7-7f72-ace0-0d8b61127e1f`

## The calls I made:

- Keeping it 3D, while keeping spin out of the interface visually, at least - animating spin would have looked better but taught something false, let alone the amount of controversy around most black holes' spin values.
- A merger is one exhibit, not three.
- Center the object and slide the panels in around it.
- Show the review tier.
- Desktop only, for the deadline.
- Sagittarius A* gets its own typography.
- Take every black hole the sources will actually give up. The deadline version stopped at 846 because the supermassive population was missing; adding van den Bosch's compilation took it to 1,076 and finally put something in the six orders of magnitude above Sagittarius A*.
- A ceiling is a result. Where the literature says "no black hole was detected, here is the most it could weigh", the exhibit says exactly that instead of quietly dropping the object.
- A neutron star in a merger is not a black hole, and the interface has to say so rather than average it into a count.
- Label the evidence instead of picking a cutoff. Every record declares whether its mass was measured directly (tier A), measured and then scaled by a population factor (tier B), or inferred from a relation calibrated on tier B (tier C). The tier follows from the detection method and the validator enforces it, so the ~750,000 published single-epoch quasar masses have somewhere honest to land without a single one of them ever passing as a dynamical measurement.

## Run it

No install step and no installed npm dependencies. `package.json` declares none. Three.js is the only automatic external runtime dependency, loaded as an ES module from unpkg. The app's data and study guide are local static files. There is no application backend and no API key. Running locally requires Node/npm and nothing else.

```sh
npm run serve     # http://localhost:8322
npm run verify    # catalog, study guide, and syntax checks
```

`npm run verify` checks the catalog, the 126 Gaia cases, all 6,183 study-guide responses, the physics, and JavaScript syntax. It does not run browser tests.

The catalog tiers are rebuilt from upstream by three scripts, each of which owns its own slice of `data/expanded-records.json` and leaves the rest alone. All need network access and all take a `--dry` flag. The first two retry when an archive is down and write nothing unless the whole download arrives.

```sh
node scripts/build-gw-catalog.mjs      # gravitational-wave events, from GWOSC
node scripts/build-gaia-catalog.mjs    # dormant black holes and the Judge cases, from Gaia DR4
node scripts/build-smbh-catalog.mjs    # galaxy centres and star clusters, from VizieR
```

## Deploy

Push `main`. [`.github/workflows/verify.yml`](.github/workflows/verify.yml) validates the release and deploys the static repository to GitHub Pages. No build command or output directory is required.

The public URL is `shamseddin.net/blackhole-census`, which is not a second deployment: [`thesunnyshams/shamseddin.net`](https://github.com/thesunnyshams/shamseddin.net) carries a Vercel rewrite proxying that path onto this repository's Pages deployment. The path prefix maps one to one onto the Pages prefix, which is what keeps the relative asset and data URLs in `index.html` resolving. Deploying here is still the only step; nothing needs to be rebuilt on the other side.

## Attribution

- Galactic X-ray binary data comes from the [BlackCAT catalog](https://www.sc.eso.org/~jcorral/BlackCAT/), compiled by Corral-Santana et al. (2016), *Astronomy & Astrophysics* 587, A61.
- Gravitational-wave data comes from the [Gravitational Wave Open Science Center (GWOSC)](https://gwosc.org/). See the [GWOSC acknowledgements and data-use guidance](https://gwosc.org/acknowledgement/).
- Dormant black holes and every Judge verdict come from Gaia Collaboration (2026), [arXiv:2612.04279](https://arxiv.org/abs/2612.04279), read from the table `gaiadr4.bh_two_body_orbit` in the [Gaia archive](https://gea.esac.esa.int/archive/).
- Galaxy-centre and star-cluster black-hole masses come from van den Bosch (2016), *The Astrophysical Journal* 831, 134, retrieved from [VizieR catalog J/ApJ/831/134](https://vizier.cds.unistra.fr/viz-bin/VizieR-3?-source=J/ApJ/831/134) at the CDS, Strasbourg. Each record also links the original measurement papers that compilation cites.
- The computed lensing view is solved from the Schwarzschild metric rather than ported from anyone's renderer: light paths come from the geodesic equation, the deflection from Darwin (1959), the lookup tables from Carlson symmetric elliptic integrals, and the radius along a ray from inverting the same integral with a Jacobi elliptic function. Its accuracy is checked against that exact solution on every run of `npm run check`, including where each ray meets the accretion disc, which is checked against a straight integration of the same ray.
- The accretion disc follows Shakura & Sunyaev (1973), *Astronomy & Astrophysics* 24, 337, with its inner edge at the innermost stable circular orbit, so its temperature runs as `((1 − √(6M/r)) / r³)^¼`. What reaches the camera is shifted by the orbiting gas's motion and by the black hole's own potential together, and a shifted black body is still a black body, so one factor sets both the colour and, by Stefan's law, the brightness. That is why the approaching side is not slightly brighter but roughly eighty times brighter.
- Three ideas in that view are adapted from Eric Bruneton's [black_hole_shader](https://github.com/ebruneton/black_hole_shader) (BSD-3-Clause, Copyright © 2020 Eric Bruneton) and the accompanying paper, [arXiv:2010.08735](https://arxiv.org/abs/2010.08735): that point sources and extended sources have to be lensed as different kinds of light; that stars belong in a table of positions and intensities, rebuilt at the size of a pixel, rather than in an image; and that a lensed star's brightness follows the ratio of solid angles before and after bending. Reimplemented, not copied.
- The black body colour curve is adapted from [junhoyeo/blackhole](https://github.com/junhoyeo/blackhole) (Apache-2.0, Copyright © 2024 Junho Yeo), itself the Tanner Helland approximation. It is used in both views so they agree about what a disc of a given mass looks like.
- Application code is available under the [MIT License](LICENSE). Source catalogs and linked publications retain their original terms and attribution requirements.
