# Black Hole Census — submission pack

## Category

Education

## Paste-ready description

Black Hole Census is a Codex-built interactive museum for learning how astronomers discover and measure black holes. Students enter through a short lesson or explore a 3D object exhibit paired with a 2D logarithmic census. The 304 sourced exhibits describe 846 individual black holes and span X-ray binaries, gravitational-wave mergers, dormant black holes, and Sagittarius A* at the center of our galaxy.

Every displayed measurement keeps its uncertainty, provenance, and scientific status. Schwarzschild radii are derived transparently from mass, including one-sided limits, while spin remains textual and never drives the 3D visualization. A deterministic study guide combines reviewed educational templates with the selected record's sourced fields to explain detection evidence, compare objects, and generate a knowledge check at three learning levels without inventing a number or citation.

Built collaboratively with Codex, the project turns fragmented catalogs and disagreement into the lesson: students do not only memorize what black holes are—they learn how evidence, uncertainty, and models create scientific knowledge.

## Three-minute demo script

### 0:00–0:20 — Problem and promise

“Black holes are found through very different kinds of evidence, but that information is fragmented and difficult for students to compare. Black Hole Census turns the messiness into the lesson.”

Show the landing headline and the two paths.

### 0:20–1:00 — Census

- Choose **Explore the census**.
- Point out logarithmic mass and distance axes.
- Change Evidence, Population, and Confidence filters.
- Mention the plotted-count note: objects without defensible distances remain in the catalog rather than being given fake coordinates.
- Select one gravitational-wave event and show its two components plus remnant inside one exhibit.

### 1:00–1:40 — Evidence and uncertainty

- Select Sagittarius A* and show its special typography.
- Open evidence and measurements.
- Show mass and distance intervals, source links, textual spin limitation, Schwarzschild comparison radius, and the radius-specific scale fact.
- Say that the centered 3D scene is an interpretation—not an observation or scale model—and never visualizes spin.

### 1:40–2:15 — Study guide

- Run **Explain the detection**, then switch the level from Beginner to University and show the same exhibit re-explained at a different depth.
- Run **Compare it** and point out that the mass ratio, radius ratio, and distance are computed from the records rather than asserted.
- Run **Quiz me**, answer incorrectly, and show that the correction cites the record's own detection evidence.
- Say that reviewed templates provide the explanatory prose while every number, citation, qualifier, and classification comes from sourced record fields.

### 2:15–2:40 — Codex collaboration

Show `data/blackholes.json`, `pipeline/build_expanded_catalog.py`, and `js/ui/guide.js` beside the Codex task. Explain that Codex accelerated source strategy, schema design, implementation, data validation, accessibility, and browser verification. Name the user's decisions: keep the project 3D; keep spin out of 3D; center the object; use sliding panels; combine merger components and remnant; target desktop; build toward 100 records; feature Sagittarius A*.

### 2:40–2:55 — Impact

“Students do not only memorize what a black hole is; they learn how evidence, uncertainty, and scientific debate produce knowledge.”

## Final submission checklist

- [ ] Push the reviewed commit to the final GitHub repository.
- [ ] Enable GitHub Pages with **GitHub Actions** and set the production URL below.
- [ ] Share the repository with `testing@devpost.com` and `build-week-event@openai.com` (required while it stays private).
- [ ] Verify the production URL from a clean desktop browser.
- [ ] Run `npm run verify` on the submitted commit.
- [ ] Test all three study-guide actions at every learning level, including correct and incorrect quiz answers.
- [ ] Capture final landing, census, and detail screenshots from production and add them to the README.
- [ ] Record a public YouTube demo with audio under three minutes.
- [ ] Add the code repository, demo, and `/feedback` Codex Session ID to the form.
- [ ] Recheck the official rules and submit before July 21, 2026 at 5:00 p.m. Pacific.

## Submission links

- Production URL: `https://thesunnyshams.github.io/black-hole-census/`
- Repository URL: `https://github.com/thesunnyshams/black-hole-census`
- YouTube demo: `TODO`
- Codex `/feedback` Session ID: `TODO`
