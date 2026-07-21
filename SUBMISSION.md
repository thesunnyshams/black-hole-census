# Black Hole Census — submission pack

## Category

Education

## Paste-ready description

Black Hole Census is an AI-guided interactive museum for learning how astronomers discover and measure black holes. Students enter through a short lesson or explore a 3D object exhibit paired with a 2D logarithmic census. The 100 sourced exhibits span X-ray binaries, gravitational-wave mergers, dormant black holes, and Sagittarius A* at the center of our galaxy.

Every displayed measurement keeps its uncertainty, provenance, and scientific status. Schwarzschild radii are derived transparently from mass, including one-sided limits, while spin remains textual and never drives the 3D visualization. A grounded GPT-5.6 guide uses only the selected local records to explain detection evidence, compare objects, or create a short quiz at three learning levels; a reviewed fallback preserves the journey when the API is unavailable.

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

### 1:40–2:15 — GPT-5.6 guide

- Select a learning level.
- Run **Explain the detection** and **Compare it**.
- Show that the server reloads the curated record instead of trusting free-form browser content.
- Briefly demonstrate fallback mode if useful.

### 2:15–2:40 — Codex collaboration

Show `data/blackholes.json`, `pipeline/build_expanded_catalog.py`, and `api/guide.js` beside the Codex task. Explain that Codex accelerated source strategy, schema design, implementation, data validation, accessibility, and browser verification. Name the user's decisions: keep the project 3D; keep spin out of 3D; center the object; use sliding panels; combine merger components and remnant; target desktop; build toward 100 records; feature Sagittarius A*.

### 2:40–2:55 — Impact

“Students do not only memorize what a black hole is; they learn how evidence, uncertainty, and scientific debate produce knowledge.”

## Final submission checklist

- [ ] Push the reviewed commit to the final GitHub repository.
- [ ] Deploy to Vercel and set the production URL below.
- [ ] Add Vercel Firewall rate limiting for `/api/guide` before enabling `OPENAI_API_KEY`.
- [ ] Verify the production URL from a clean desktop browser.
- [ ] Run `npm run check` on the submitted commit.
- [ ] Test the live and fallback learning-guide paths.
- [ ] Capture final landing, census, and detail screenshots from production and add them to the README.
- [ ] Record a public YouTube demo with audio under three minutes.
- [ ] Add the code repository, demo, and `/feedback` Codex Session ID to the form.
- [ ] Recheck the official rules and submit before July 21, 2026 at 5:00 p.m. Pacific.

## Submission links

- Production URL: `TODO`
- Repository URL: `TODO`
- YouTube demo: `TODO`
- Codex `/feedback` Session ID: `TODO`
