# Black Hole Census

**Live: [thesunnyshams.github.io/black-hole-census](https://thesunnyshams.github.io/black-hole-census/)**

We can't photograph black holes. Everything we know about them is inferred from something else: a wobbling binary star, gas that emits X-ray EM waves before it falls past the event horizon, a gravitational-wave ripple that stretches a four-kilometre laser by less than the width of a proton.

I got inspired to build Black Hole Census around that idea as a museum exhibit. It currently holds 304 sourced exhibits describing 846 black holes, and it deliberately shows numbers only after telling the user how sure anyone actually is about them, in other words, with a necessary emphasis on uncertainties.

The problem it solves in education is fragmentation. A student researching black holes will meet X-ray binaries in one place, dormant candidates in another, supermassive galaxy-centre giants in a third, gravitational-wave events in a fourth, and each with their own conventions and uncertainties. There aren't many interactive, modern platforms that put them side by side. Black Hole Census does, on a single logarithmic chart, without flattening the differences that made them hard to compare.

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
- Only 846 black holes, also for the deadline.
- Sagittarius A* gets its own typography.

## Run it

No install step and no installed npm dependencies. `package.json` declares none. Three.js is the only automatic external runtime dependency, loaded as an ES module from unpkg. The app's data and study guide are local static files. There is no application backend and no API key. Running locally requires Node/npm and Python 3 for the static preview server.

```sh
npm run serve     # http://localhost:8322
npm run verify    # catalog, study guide, and syntax checks
```

`npm run verify` checks the catalog, all 2,736 study-guide responses, and JavaScript syntax. It does not run browser tests.

## Deploy

Push `main`. [`.github/workflows/verify.yml`](.github/workflows/verify.yml) validates the release and deploys the static repository to GitHub Pages. No build command or output directory is required.
