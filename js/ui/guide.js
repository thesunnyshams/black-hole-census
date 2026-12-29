/* guide.js: reviewed study-guide templates populated from curated record fields.
   There is no network call or model-generated prose; inserted values are already
   displayed and sourced elsewhere in the exhibit. */

import { displayMass, formatRadius, methodGroup, populationLabel, schwarzschildRadius } from "../physics.js";
import { num } from "../util.js";

/* Plain-language account of each detection route, keyed on the method rather
   than the population: two supermassive black holes in the same population can
   have been found in completely different ways, and saying otherwise would be
   the one thing this exhibit cannot afford to get wrong. */
const EVIDENCE_STORY = {
  "astrometry": {
    short: "watching a star's position wobble on the sky",
    long: "The black hole emits nothing. Gaia measured the position of a visible star again and again for five and a half years and found it tracing a small ellipse. The size of the ellipse, the time it takes and the distance to the star together give the mass of the unseen companion, and that mass is too large for an ordinary star to go unnoticed."
  },
  "astrometry-radial-velocity": {
    short: "watching a companion star wobble",
    long: "The black hole emits nothing. Its presence is inferred from a visible companion star that orbits an unseen mass: astrometry tracks the star's position on the sky, spectroscopy measures its velocity toward and away from us, and the orbit that fits both requires more mass than any non-collapsed object could hold."
  },
  "x-ray-binary-dynamics": {
    short: "X-rays from gas falling inward",
    long: "Gas pulled from a companion star spirals inward, heats to millions of degrees, and radiates X-rays before it crosses the horizon. The X-rays locate the system; the companion's orbital motion is what actually weighs the compact object."
  },
  "stellar-orbits-eht": {
    short: "tracking stars that orbit the galactic center",
    long: "Individual stars are tracked for decades as they sweep around an invisible focus. Their orbits are Keplerian, so the enclosed mass follows directly from the orbital period and size. Horizon-scale radio interferometry independently images the shadow cast on surrounding emission."
  },
  "gravitational-waves": {
    short: "a spacetime ripple from a merger",
    long: "No light is involved. Two compact objects spiral together and radiate gravitational waves that stretch and squeeze the detector arms by a fraction of a proton's width. Matching the recorded waveform against relativity's predictions recovers both masses, the remnant, and the distance."
  },
  "galaxy-centre-dynamics": {
    short: "stars and gas moving too fast near a galaxy's nucleus",
    long: "The centre of the galaxy is observed spectroscopically, and the stars or gas there are found to move faster than the visible matter can account for. A dynamical model is fitted to those motions, and it needs a compact central mass to work. The black hole itself is never seen; what is measured is the mass it forces everything nearby to orbit."
  },
  "megamaser-dynamics": {
    short: "water masers tracing a disk around the nucleus",
    long: "Clouds of water vapour in the nucleus amplify microwave radiation into narrow, bright maser lines. Radio interferometry resolves individual maser spots, and their positions and velocities fall on a Keplerian rotation curve within a fraction of a parsec of the centre. It is the closest thing to weighing a supermassive black hole with a ruler."
  },
  "reverberation-mapping": {
    short: "an echo delayed by the light-travel time",
    long: "The continuum from the accretion disk varies, and the broad emission lines follow it days to weeks later. That lag is a light-travel time, so it gives the radius of the gas responding. Combining the radius with the width of the lines gives a virial mass, which depends on a calibration factor whose value is still argued over."
  },
  "cluster-dynamics": {
    short: "stellar motions at the centre of a star cluster",
    long: "Velocities of individual stars are measured toward the crowded centre of a globular cluster and compared with dynamical models. A rise in velocity near the centre can mean a central black hole, but it can also come from a dense group of stellar remnants or from the shape of the stellar orbits, and different models of the same cluster have reached opposite conclusions."
  }
};

function evidence(record) {
  return EVIDENCE_STORY[record.detectionMethod] || {
    short: record.detectionLabel?.toLowerCase() || "indirect evidence",
    long: record.evidenceSummary || "The catalog does not record a detection narrative for this exhibit."
  };
}

function massValue(record) {
  const measurement = displayMass(record);
  return Number.isFinite(measurement?.value) ? measurement.value : null;
}

function ratioPhrase(a, b) {
  if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) return null;
  const r = a / b;
  if (r >= 1e6) return `${num(r / 1e6, 1)} million times`;
  if (r >= 1000) return `${num(r / 1000, r >= 10000 ? 0 : 1)} thousand times`;
  return `${r >= 10 ? num(r, 0) : num(r, 1)} times`;
}

function reviewCaveat(record) {
  return record.reviewLevel === "catalog-thin"
    ? "This is a catalog-snapshot record: its numbers come straight from the source catalog and have had lighter editorial review than the featured exhibits."
    : "";
}

/* ---------- Explain the detection ---------- */

function detectResponse(record, level) {
  const story = evidence(record);
  const mass = displayMass(record);
  const name = record.name;

  if (level === "beginner") {
    return [
      `<p>Nobody has ever seen ${name} directly. A black hole gives off no light of its own, so it has to be found by its effect on something we <em>can</em> see.</p>`,
      `<p>For this one, the clue was ${story.short}. ${record.evidenceSummary}</p>`,
      mass?.display ? `<p>That evidence points to a mass of <strong>${mass.display}</strong>. The range matters: it is the honest width of what the measurement can tell us, not a rounding error.</p>` : ""
    ].join("");
  }

  if (level === "university") {
    const radius = schwarzschildRadius(mass);
    return [
      `<p><strong>What is actually constrained.</strong> ${story.long}</p>`,
      `<p><strong>Provenance.</strong> The mass is ${mass?.origin === "model-inferred" ? "model-inferred rather than directly observed" : "a published observational estimate"}, obtained by ${mass?.method ? mass.method.toLowerCase() : "the method recorded in the source"}. The quoted interval is ${mass?.intervalLabel || "the published uncertainty"}${mass?.qualifier === "lower-limit" ? ", and it is a one-sided lower bound rather than a symmetric error" : ""}.</p>`,
      radius ? `<p><strong>Derived scale.</strong> Applying rₛ = 2GM/c² to the displayed mass gives ${formatRadius(radius)}. For any rotating black hole this is a mass-based comparison scale, not the Kerr horizon radius.</p>` : "",
      `<p><strong>Spin.</strong> ${record.spin?.display || "Not published"}. ${record.spin?.explanation || ""}</p>`,
      reviewCaveat(record) ? `<p><small>${reviewCaveat(record)}</small></p>` : ""
    ].join("");
  }

  // secondary
  return [
    `<p>${story.long}</p>`,
    `<p>${record.evidenceSummary}</p>`,
    mass?.display ? `<p>The result is a mass of <strong>${mass.display}</strong> — ${mass.intervalLabel || "the published uncertainty"}. ${record.uncertaintySummary}</p>` : ""
  ].join("");
}

/* ---------- Compare it ---------- */

function compareResponse(record, comparison, level) {
  if (!comparison) return `<p>No second exhibit is loaded to compare against. Pick another object from the catalog first.</p>`;

  const a = massValue(record);
  const b = massValue(comparison);
  const heavier = Number.isFinite(a) && Number.isFinite(b) ? (a >= b ? record : comparison) : null;
  const lighter = heavier === record ? comparison : record;
  const massRatio = heavier ? ratioPhrase(massValue(heavier), massValue(lighter)) : null;

  const da = record.distanceLy?.value;
  const db = comparison.distanceLy?.value;
  const distanceLine = Number.isFinite(da) && Number.isFinite(db)
    ? `${record.name} sits ${num(da, 0)} light-years away; ${comparison.name} sits ${num(db, 0)} light-years away. The more distant is about ${ratioPhrase(Math.max(da, db), Math.min(da, db))} as far from Earth.`
    : `One of these exhibits has no defensible published distance, which is why it stays in the catalog but off the distance axis of the census.`;

  const sameMethod = record.detectionMethod === comparison.detectionMethod;
  const methodLine = sameMethod
    ? `Both were found the same way — ${evidence(record).short} — so their measurements carry similar strengths and similar blind spots.`
    : `They were found by completely different routes: ${record.name} through ${evidence(record).short}, ${comparison.name} through ${evidence(comparison).short}. That is why a single catalog of black holes is never a fair sample of the population.`;

  if (level === "beginner") {
    return [
      massRatio ? `<p><strong>${heavier.name}</strong> is about ${massRatio} the mass of <strong>${lighter.name}</strong>.</p>` : "",
      `<p>${methodLine}</p>`,
      `<p>Open Census to see both plotted. The axes are logarithmic because these two objects cannot share an honest straight-line scale.</p>`
    ].join("");
  }

  const ra = schwarzschildRadius(displayMass(record));
  const rb = schwarzschildRadius(displayMass(comparison));

  return [
    massRatio ? `<p><strong>Mass.</strong> ${heavier.name} (${displayMass(heavier)?.display || "unpublished"}) is about ${massRatio} the mass of ${lighter.name} (${displayMass(lighter)?.display || "unpublished"}).</p>` : "",
    ra && rb ? `<p><strong>Comparison radius.</strong> ${record.name}: ${formatRadius(ra)}. ${comparison.name}: ${formatRadius(rb)}. Both derived from mass alone with rₛ = 2GM/c², so the ratio is exactly the mass ratio.</p>` : "",
    `<p><strong>Distance.</strong> ${distanceLine}</p>`,
    `<p><strong>Evidence.</strong> ${methodLine}</p>`,
    level === "university" ? `<p><strong>Selection effect.</strong> ${populationLabel(record.population)} and ${populationLabel(comparison.population)} objects are discovered by surveys with different sensitivities and different biases in mass and distance. Their relative numbers in this census reflect how we look, not how common they are.</p>` : ""
  ].join("");
}

/* ---------- Quiz me ---------- */

const QUIZ_OPTION_TEXT = {
  "astrometry": "A star whose position on the sky wobbles",
  "astrometry-radial-velocity": "A visible star orbiting an unseen mass",
  "x-ray-binary-dynamics": "X-rays from gas heated as it falls inward",
  "stellar-orbits-eht": "Stellar orbits and a horizon-scale radio image",
  "gravitational-waves": "A gravitational-wave chirp from a merger",
  "galaxy-centre-dynamics": "Stars or gas orbiting a galaxy's nucleus",
  "megamaser-dynamics": "Maser spots tracing a disk around the nucleus",
  "reverberation-mapping": "An emission line echoing a flare days later",
  "cluster-dynamics": "Stellar motions at the centre of a star cluster"
};

const QUIZ_KEYS = Object.keys(QUIZ_OPTION_TEXT);

/* Nine detection routes, four buttons. The three wrong answers are drawn from
   the record's own id so that an exhibit always asks the same question, and the
   correct one is not always in the same slot. */
function quizKeys(record, answer) {
  const seed = Array.from(record.id || "x").reduce((total, character) => total + character.charCodeAt(0), 0);
  /* The two stellar-motion routes would be near-identical answers, so one is
     never offered as a wrong answer to the other. */
  const others = QUIZ_KEYS.filter(key => methodGroup(key) !== methodGroup(answer));
  const distractors = [0, 1, 2].map(offset => others[(seed + offset) % others.length]);
  const keys = [...distractors];
  keys.splice(seed % (keys.length + 1), 0, answer);
  return keys;
}

function quizResponse(record, level) {
  const answer = QUIZ_OPTION_TEXT[record.detectionMethod] ? record.detectionMethod : null;
  if (!answer) return `<p>This exhibit does not carry a detection category that supports a knowledge check.</p>`;

  const options = quizKeys(record, answer).map(key =>
    `<button type="button" class="quiz-option" data-quiz-key="${key}">${QUIZ_OPTION_TEXT[key]}</button>`
  ).join("");

  const because = level === "beginner"
    ? evidence(record).short
    : evidence(record).long;

  return `<p class="quiz-question">Which evidence identified <strong>${record.name}</strong>?</p>
    <div class="quiz-options" data-quiz-answer="${answer}" data-quiz-because="${because.replace(/"/g, "&quot;")}">${options}</div>
    <p class="quiz-verdict" role="status" hidden></p>`;
}

/* ---------- Public API ---------- */

export function buildGuideResponse({ record, comparison, task, level }) {
  if (!record) return;
  return task === "compare"
    ? compareResponse(record, comparison, level)
    : task === "quiz"
      ? quizResponse(record, level)
      : detectResponse(record, level);
}

export function renderGuide(container, { record, comparison, task, level }) {
  if (!record) return;
  const body = buildGuideResponse({ record, comparison, task, level });

  container.innerHTML = body || `<p>The catalog does not hold enough detail to answer that for this exhibit.</p>`;
  container.classList.add("on");
  container.classList.remove("loading");

  const options = container.querySelector(".quiz-options");
  if (!options) return;
  options.addEventListener("click", event => {
    const button = event.target.closest("[data-quiz-key]");
    if (!button || options.dataset.answered === "true") return;
    options.dataset.answered = "true";
    const correct = options.dataset.quizAnswer;
    for (const option of options.querySelectorAll("[data-quiz-key]")) {
      option.classList.toggle("correct", option.dataset.quizKey === correct);
      option.classList.toggle("chosen-wrong", option === button && button.dataset.quizKey !== correct);
      option.disabled = true;
    }
    const verdict = container.querySelector(".quiz-verdict");
    verdict.hidden = false;
    verdict.innerHTML = button.dataset.quizKey === correct
      ? `<strong>Correct.</strong> ${options.dataset.quizBecause}`
      : `<strong>Not quite.</strong> The answer is “${QUIZ_OPTION_TEXT[correct]}”. ${options.dataset.quizBecause}`;
  });
}
