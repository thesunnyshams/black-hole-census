/* judge.js: the visitor makes the call on a real suspected black hole, then
   sees what the Gaia team decided and why.

   Written for someone who has never read an orbit, and meant to be got right.
   There is nothing to read first: the first case teaches the first clue, and a
   new clue arrives every third case. The answer comes the instant a button is
   pressed, right answers in a row are counted, and every real black hole called
   correctly goes into a collection of the 26 there are to find.

   The measurements wait under "The numbers", after the answer. The catalog
   number waits too, because the team numbered its accepted systems 1 to 26. */

import { skyPosition } from "../physics.js";
import { num } from "../util.js";
import { COUNTED, HEAVY_RATIO, QUICK_LAP_DAYS, VERDICT_LABELS, clueRecord, deal, drawable, explain, failing, hasThickRing, leastRatio, levelOf } from "./judge-cases.js";

/* A real lap takes anything from two days to twelve years. On screen it takes
   between these, squeezed onto the same scale as the first clue, so a quick
   lap looks quick before anyone has read a number. */
const LAP_SECONDS = { quickest: 2.2, slowest: 15 };
const TRAIL = 16;
/* Seconds, all of them slow on purpose. A new orbit is drawn in DRAW, its ring
   follows SWELL behind, and a false alarm takes APART to come loose. SETTLED is
   longer than any of it: a clock set that far back shows only the end. */
const DRAW = 1.4, SWELL = .6, APART = 2.4, BREATH = 6, COUNT = 1.5, SETTLED = 5;
/* The most the picture turns toward a mouse, in degrees, and how soon. */
const LEAN = 4, LEAN_SECONDS = .11;
const STORE_KEY = "census-judge";

/* What each stage of a round asks. `title` and `copy` greet the first case of
   it, and `again` is all the later ones need. */
const STAGES = [
  { clue: "lap", name: "The lap", title: "What is this star circling?", copy: "Slow laps can mean a black hole. Quick ones are usually a mistake.", again: "Slow lap, or quick?" },
  { clue: "weight", name: "The weight", title: "New clue: weight", copy: "A black hole is much heavier than its star. If it's light, it could just be another star.", again: "Slow and heavy?" },
  { clue: "ring", name: "The ring", title: "New clue: the ring", copy: "Look at the picture. A thin ring is a steady measurement. A thick one can't be trusted.", again: "Slow, heavy, and a thin ring?" },
  { title: "Last one: trust your gut", copy: "The clues can be wrong here. Miss it and you lose nothing.", again: "" }
];
/* On the same sides as the clues: doubt on the left, belief on the right. */
const ANSWERS = ["refuted", "solid"];
const PRAISE = ["Right", "Yes", "Good eye", "Exactly", "Spot on"];

const escapeHtml = value => String(value).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const suns = value => value >= 20 ? num(value, 0) : value.toFixed(1);

function lap(days) {
  if (days < 10) return `${num(days, 1)} days`;
  if (days < 730) return `${num(days, 0)} days`;
  return `${num(days / 365.25, 1)} years`;
}

/* --- the clues ------------------------------------------------------------- */

/* The first two are the same instrument: a log scale, a line, and a dot. Left of
   the line is a reason to doubt, right of it is a reason to believe. */
const CHECKS = {
  lap: {
    title: "One lap takes", low: "Quick", high: "Slow", mark: `${QUICK_LAP_DAYS} days`,
    from: 1.5, to: 5500, line: QUICK_LAP_DAYS,
    value: item => item.periodDays, text: item => lap(item.periodDays)
  },
  weight: {
    title: "Hidden thing", low: "Light", high: "Heavy", mark: `${HEAVY_RATIO}× its star`,
    from: .22, to: 60, line: HEAVY_RATIO,
    value: leastRatio,
    text: item => {
      const ratio = leastRatio(item);
      /* Rounded down, because the claim is "at least". */
      return ratio == null ? "Can't be weighed" : `At least ${ratio < 10 ? (Math.floor(ratio * 10) / 10).toFixed(1) : Math.floor(ratio)}× its star`;
    }
  }
};

const along = (check, value) => Math.log(value / check.from) / Math.log(check.to / check.from) * 100;

function track(check, value) {
  const line = along(check, check.line);
  const lit = side => value != null && (value > check.line) === side ? ' class="on"' : "";
  /* --from is the way back to the line, where the dot sets out from. */
  return `<div class="judge-track" style="--line:${line.toFixed(1)}%" aria-hidden="true">
      ${value == null ? "" : `<i style="left:${along(check, value).toFixed(1)}%;--from:${(line - along(check, value)).toFixed(1)}"></i>`}
    </div>
    <div class="judge-ends" style="--line:${line.toFixed(1)}%" aria-hidden="true"><span${lit(false)}>${check.low}</span><b>${check.mark}</b><span${lit(true)}>${check.high}</span></div>`;
}

function clueCard(clue, item) {
  if (clue === "ring") return `<div class="judge-check" data-clue="ring"><p><span>The ring is</span><strong data-ring aria-hidden="true">Thick or thin?</strong><span class="sr-only">${ringWord(item)}</span></p><div class="judge-rings" aria-hidden="true">${ringPicture(true)}<span>Thick</span><span>Thin</span>${ringPicture(false)}</div></div>`;
  const check = CHECKS[clue], value = check.value(item);
  const side = value == null ? "" : value > check.line ? check.high : check.low;
  return `<div class="judge-check" data-clue="${clue}"><p><span>${check.title}</span><strong>${check.text(item)}</strong><span class="sr-only">${side}</span></p>${track(check, value)}</div>`;
}

const ringWord = item => hasThickRing(item) ? "Thick" : "Thin";

function ringPicture(thick) {
  return `<svg viewBox="0 0 64 36" aria-hidden="true"><ellipse class="judge-ring-band" cx="32" cy="18" rx="24" ry="11" stroke-width="${thick ? 11 : 2}"/><ellipse class="judge-orbit" cx="32" cy="18" rx="24" ry="11"/></svg>`;
}

/* Which clue gave a false alarm away, or what a real one passed. */
const TOLD = {
  lap: item => `The clue: a quick lap, ${lap(item.periodDays)}.`,
  weight: () => "The clue: too light.",
  ring: () => "The clue: a thick, shaky ring."
};
const PASSED = [item => `A slow lap: ${lap(item.periodDays)}.`, () => "Slow and heavy.", () => "Slow, heavy, and a thin ring."];
const BROKEN = { lap: "a quick lap", ring: "a thick ring" };

/* The help page's version: every real case at once, so the line is something
   you can see the reason for rather than a rule to take on trust. */
function spread(check, rows) {
  const line = along(check, check.line);
  const summary = rows.map(({ label, items }) => {
    const values = items.map(check.value).filter(value => value != null);
    return `${label}: ${values.filter(value => value > check.line).length} of ${values.length} on the ${check.high.toLowerCase()} side.`;
  }).join(" ");
  return `<div class="judge-spread" role="img" aria-label="${summary}">${rows.map(({ label, items }) => {
    const values = items.map(check.value).filter(value => value != null);
    return `<div class="judge-spread-row"><span>${label}</span><div class="judge-dots" style="--line:${line.toFixed(1)}%">${values.map((value, k) =>
      `<i style="left:${along(check, value).toFixed(1)}%;top:${18 + (k * 37) % 64}%"></i>`).join("")}</div></div>`;
  }).join("")}
    <div class="judge-spread-row"><span></span><div class="judge-ends" style="--line:${line.toFixed(1)}%"><span>${check.low}</span><b>${check.mark}</b><span>${check.high}</span></div></div></div>`;
}

function lapSeconds(item) {
  const { quickest, slowest } = LAP_SECONDS;
  return quickest + (slowest - quickest) * along(CHECKS.lap, item.periodDays) / 100;
}

/* --- timing ---------------------------------------------------------------- */

const smooth = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
const easeOut = u => u <= 0 ? 0 : u >= 1 ? 1 : 1 - (1 - u) ** 3;

/* Laps the star has made t seconds after it appeared. The first starts from
   rest and slows into the orbit's own pace, so it hands over with no jump. */
function drawnTurns(t, seconds) {
  if (t >= DRAW) return 1 + (t - DRAW) / seconds;
  const u = Math.max(0, t / DRAW);
  return u * u * (3 - 2 * u) + u * u * (u - 1) * DRAW / seconds;
}

/* --- the drawing ----------------------------------------------------------- */

const BOX = { width: 420, height: 300, pad: 30 };

function plot(item) {
  const steps = 240;
  const at = (turns, scale) => {
    const { north, east } = skyPosition(item, turns, scale);
    return [-east, -north];
  };
  const ring = scale => Array.from({ length: steps }, (_, k) => at(k / steps, scale));
  const error = item.wobbleError / item.wobbleMas;
  const outer = ring(1 + error), inner = ring(Math.max(0, 1 - error)), middle = ring(1);
  /* Room for the far side is reserved on every case, not only where there is a
     companion to reveal, or the framing would give the answer away. */
  const frame = [...outer, ...ring(-.35), [0, 0]];
  const xs = frame.map(p => p[0]), ys = frame.map(p => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const perMas = Math.min((BOX.width - 2 * BOX.pad) / (x1 - x0), (BOX.height - 2 * BOX.pad) / (y1 - y0));
  const place = ([x, y]) => [BOX.width / 2 + (x - (x0 + x1) / 2) * perMas, BOX.height / 2 + (y - (y0 + y1) / 2) * perMas];
  const path = points => `M${points.map(p => place(p).map(v => v.toFixed(1)).join(" ")).join("L")}Z`;
  /* Distance along the line at each step, so it can stop where the star is. */
  const screen = middle.map(place), lengths = [0];
  screen.forEach((p, k) => { const q = screen[(k + 1) % steps]; lengths.push(lengths[k] + Math.hypot(q[0] - p[0], q[1] - p[1])); });
  return { at, place, path, ring, outer, inner, middle, perMas, lengths, seconds: lapSeconds(item) };
}

/* Draws only as much of the line as the star has covered. */
function trace(line, view, turns) {
  if (turns >= 1) { line.removeAttribute("stroke-dasharray"); return; }
  const last = view.lengths.length - 1, at = Math.max(0, turns) * last, k = Math.floor(at);
  const covered = view.lengths[k] + (view.lengths[k + 1] - view.lengths[k]) * (at - k);
  line.setAttribute("stroke-dasharray", `${covered.toFixed(1)} ${(view.lengths[last] + 10).toFixed(1)}`);
}

/* The band and the line while they are on the move: swelling out behind the
   star, or coming loose on a false alarm. Both end on the measured shape. */
function shape(view, t, a) {
  const steps = view.middle.length;
  view.passed ||= view.middle.map((_, k) => {
    let low = 0, high = DRAW;
    for (let step = 0; step < 30; step += 1) {
      const half = (low + high) / 2;
      if (drawnTurns(half, view.seconds) < k / steps) low = half; else high = half;
    }
    return low;
  });
  const loose = a < 0 ? 0 : a < APART * .35 ? smooth(a / (APART * .35)) : 1 - smooth((a - APART * .35) / (APART * .65));
  const line = [], outer = [], inner = [];
  view.middle.forEach(([x, y], k) => {
    const width = easeOut((t - view.passed[k]) / SWELL);
    const r = Math.hypot(x, y) || 1, unit = loose / view.perMas / r;
    const stray = unit * 5 * (Math.sin(k / steps * 10 * Math.PI) + .6 * Math.sin(k / steps * 22 * Math.PI + 1));
    const move = (ring, side) => [0, 1].map(i => {
      const mid = view.middle[k][i];
      return mid + mid * stray + (ring[k][i] - mid) * width * (1 + 1.5 * loose) + side * mid * unit * 6;
    });
    line.push([x * (1 + stray), y * (1 + stray)]);
    outer.push(move(view.outer, 1));
    inner.push(move(view.inner, -1));
  });
  return { line: view.path(line), band: view.path(outer) + view.path(inner) };
}

function figure(item, view) {
  const [x, y] = view.place([0, 0]);
  return `<svg viewBox="0 0 ${BOX.width} ${BOX.height}" role="img" aria-label="A star circling something unseen, one lap every ${lap(item.periodDays)}">
    <path class="judge-band" fill-rule="evenodd" d="${view.path(view.outer)}${view.path(view.inner)}"/>
    <path class="judge-orbit" d="${view.path(view.middle)}"/>
    <g data-companion><text class="judge-unknown" x="${x.toFixed(1)}" y="${(y + 7).toFixed(1)}" text-anchor="middle">?</text></g>
    <g data-trail>${Array.from({ length: TRAIL }, (_, k) => `<circle r="${(3.4 - k * .16).toFixed(2)}" opacity="${(.5 * (1 - k / TRAIL)).toFixed(2)}"/>`).join("")}</g>
    <circle data-star class="judge-star" r="6"/>
  </svg>`;
}

function put(node, [x, y]) {
  node.setAttribute("cx", x.toFixed(2)); node.setAttribute("cy", y.toFixed(2));
}

/* The same orbit, small, with the black hole drawn in. */
function thumbnail(item) {
  const view = plot(item), scale = -item.starMass / item.darkMass;
  const dot = (point, name, r) => { const [x, y] = view.place(point); return `<circle class="${name}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}"/>`; };
  return `<svg viewBox="0 0 ${BOX.width} ${BOX.height}" aria-hidden="true"><path class="judge-orbit" d="${view.path(view.middle)}"/>${dot(view.at(.15, 1), "judge-star", 13)}${dot(view.at(.15, scale), "judge-dark", 20)}</svg>`;
}

/* --- controller ------------------------------------------------------------ */

export function createJudge(dom, { loadCases, findExhibit, countBlackHoles, onOpenExhibit, onGo, onRoundChange }) {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let cases = null, meta = null, loading = null;
  let seed = null, hand = [], index = 0, answers = [], view = null, revealed = false;
  let active = false, frameId = 0, started = 0, step = 0, scored = false;
  let streak = 0, longest = 0, fresh = [], counted = false;
  let answeredAt = 0, scoredAt = 0, cards = [], watcher = null;
  let mouse = null, leaned = [0, 0], lastFrame = 0;

  /* What is remembered between visits, on this device only. Storage can be
     blocked outright, and then every visit is simply the first. */
  const memory = { found: [], seen: [], best: 0, rounds: 0 };
  try {
    const kept = JSON.parse(localStorage.getItem(STORE_KEY)) || {};
    for (const key of Object.keys(memory)) if (kept[key] != null && Array.isArray(kept[key]) === Array.isArray(memory[key])) memory[key] = kept[key];
  } catch { /* starts fresh */ }
  function remember() { try { localStorage.setItem(STORE_KEY, JSON.stringify(memory)); } catch { /* lasts as long as the page */ } }

  /* Whoever has finished a round has met every clue, and gets them all from
     the first case on. */
  let veteran = memory.rounds > 0;
  const clues = () => STAGES.slice(0, veteran ? 3 : Math.min(3, levelOf(index) + 1)).map(stage => stage.clue);

  function newSeed() {
    /* Prefer a round with black holes still to be found and as little as
       possible that was dealt before. The last case stays down to luck, until
       the rare ones are all that is left. */
    let best = null;
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const candidate = 1000 + Math.floor(Math.random() * 9000), dealt = deal(cases, candidate);
      const worth = (memory.found.length < 20 ? dealt.slice(0, COUNTED) : dealt).reduce((sum, item) => sum
        + (item.verdict === "solid" && !memory.found.includes(item.name) ? 2 : 0) - (memory.seen.includes(item.id) ? 1 : 0), 0);
      if (!best || worth > best.worth) best = { candidate, worth };
    }
    return best.candidate;
  }

  function start(nextSeed) {
    seed = nextSeed || newSeed();
    hand = deal(cases, seed);
    index = 0; answers = []; fresh = []; scored = counted = false; longest = streak;
    veteran = memory.rounds > 0;
    onRoundChange?.(seed);
  }

  /* right, wrong, or open: a case the team itself never settled. */
  function result(k) {
    if (answers[k] == null) return "";
    return hand[k].verdict === "uncertain" ? "open" : answers[k] === hand[k].verdict ? "agreed" : "differed";
  }

  /* --- how to play --- */

  function lessons() {
    const of = verdict => drawable(cases).filter(item => item.verdict === verdict);
    const { right, of: all } = clueRecord(cases);
    return [
      {
        title: "Clue 1: how long is one lap?",
        copy: "Quick laps are usually mistakes. Two stars close together can fool the telescope.",
        picture: () => spread(CHECKS.lap, [{ label: "False alarms", items: of("refuted") }, { label: "Black holes", items: of("solid") }])
      },
      {
        title: "Clue 2: is the hidden thing heavy?",
        copy: "It should be at least twice as heavy as its star. If it's lighter, it could just be another star.",
        picture: () => spread(CHECKS.weight, [{ label: "Left open", items: of("uncertain") }, { label: "Black holes", items: of("solid") }])
      },
      {
        title: "Clue 3: is the ring thin?",
        copy: "The ring is as wide as the measurement is unsure. One bad clue is enough to say false alarm.",
        picture: () => `<div class="judge-rings judge-rings-large" aria-hidden="true"><div>${ringPicture(true)}<span>Thick: shaky</span></div><div>${ringPicture(false)}<span>Thin: steady</span></div></div>
          <p class="judge-note">The clues are ours, not the astronomers'. They agree with the Gaia team on ${right} of ${all} cases.</p>`
      }
    ];
  }

  function showLesson(next, { focus = true } = {}) {
    step = next;
    view = null;
    dropCards();
    const all = lessons(), lesson = all[step];
    dom.board.innerHTML = `
      <div class="judge-lesson">
        <div class="judge-progress"><p class="section-label">How to play, ${step + 1} of ${all.length}</p><button type="button" class="judge-link" data-play>Back to the game</button></div>
        <h2 tabindex="-1" data-lesson-title>${lesson.title}</h2>
        <p class="judge-copy">${lesson.copy}</p>
        ${lesson.picture()}
        <div class="judge-next">
          <button type="button" class="judge-primary" ${step + 1 < all.length ? "data-lesson-next" : "data-play"}>${step + 1 < all.length ? "Next" : "Back to the game"}</button>
          ${step ? `<button type="button" data-lesson-back>Back</button>` : ""}
        </div>
      </div>`;
    if (focus) dom.board.querySelector("[data-lesson-title]").focus({ preventScroll: true });
    animate();
  }

  /* --- a case --- */

  function pips(extra = "") {
    const squares = hand.map((item, k) => `<i class="${result(k) || (k === index ? "now" : "todo")}" style="--n:${k}"></i>`).join("");
    return `<span class="judge-pips${extra}" aria-hidden="true">${squares}</span>`;
  }

  function progress() {
    return `<div class="judge-progress"><p class="section-label" tabindex="-1" data-case-label>Case ${index + 1}<span> of ${hand.length}</span></p>${pips()}<span class="judge-streak"${streak < 2 ? " hidden" : ""}>${streak} in a row</span><button type="button" class="judge-link" data-help>How to play</button></div>`;
  }

  function showCase() {
    const item = hand[index], stage = STAGES[levelOf(index)];
    const greet = index === COUNTED || (!veteran && index % 3 === 0);
    revealed = false;
    delete dom.board.dataset.result;
    if (!memory.seen.includes(item.id)) { memory.seen.push(item.id); remember(); }
    view = plot(item);
    dropCards();
    const done = answers[index] != null;
    started = performance.now() - (done ? SETTLED * 1000 : 0);
    dom.board.innerHTML = `${progress()}
      <div class="judge-head${greet ? " judge-greet" : ""}" data-head role="status">
        <h2>${greet ? stage.title : (veteran ? STAGES[2] : stage).again}</h2>
        ${greet ? `<p>${stage.copy}</p>` : ""}
      </div>
      <div class="judge-board${done ? "" : " judge-fresh"}">
        <figure class="judge-figure">${figure(item, view)}</figure>
        <div class="judge-side">
          <div class="judge-clues${clues().length > 1 ? " several" : ""}">${clues().map(clue => clueCard(clue, item)).join("")}</div>
          <div class="judge-answer" data-answer>
            <div class="judge-choices" role="group" aria-label="What is the star circling?">
              ${ANSWERS.map(key => `<button type="button" data-choice="${key}"><strong>${VERDICT_LABELS[key]}</strong></button>`).join("")}
            </div>
          </div>
          <div data-after></div>
        </div>
      </div>`;
    if (!done && greet && index && index < COUNTED) dom.board.querySelector(`[data-clue="${stage.clue}"]`).classList.add("judge-new");
    if (done) { reveal(answers[index], { settled: true }); return; }
    animate();
  }

  /* The measurements themselves. Here for whoever wants them, folded for
     everyone else. */
  function numbers(item) {
    const digits = item.wobbleError < .01 ? 3 : 2;
    const tilt = item.eccentricityError >= .01 ? 2 : item.eccentricityError >= .001 ? 3 : 4;
    const rows = [
      ["Star", item.starMass == null ? "Mass unknown" : `${suns(item.starMass)} Suns`],
      ["Hidden thing", item.starMass == null || item.darkMassLower == null ? "Can't be weighed" : `${suns(item.darkMassLower)} to ${suns(item.darkMassUpper)} Suns, if the orbit is right`],
      ["Size of the wobble", `${item.wobbleMas.toFixed(digits)} ± ${item.wobbleError.toFixed(digits)} milliarcseconds`],
      ["Eccentricity", `${item.eccentricity.toFixed(tilt)} ± ${item.eccentricityError.toFixed(tilt)}`],
      ["Catalog", `${item.id}, Gaia DR4 ${item.sourceId}`]
    ];
    return `<details class="judge-numbers"><summary>The numbers</summary><dl class="scale-facts">${rows.map(([term, value]) =>
      `<div class="scale-fact"><dt>${term}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}</dl><a href="${escapeHtml(meta.paper)}" target="_blank" rel="noopener">Read the Gaia paper</a></details>`;
  }

  /* What the answer says. The headline takes the place of the question, so the
     eye is already on it. */
  function said(item, choice) {
    const right = choice === item.verdict, bad = failing(item);
    if (item.verdict === "uncertain") return {
      word: "No wrong answer", clue: "", title: VERDICT_LABELS.uncertain,
      copy: `You said ${VERDICT_LABELS[choice].toLowerCase()}. The Gaia team left it open. ${explain(item)}`
    };
    const rare = item.verdict === "solid" && bad.length > 0;
    return {
      word: rare ? (right ? "You found a rare one" : "A rare one got away") : right ? PRAISE[(seed + index) % PRAISE.length] : "Not this time",
      title: item.verdict === "solid" ? "It's a black hole" : "False alarm",
      clue: rare ? `It has ${bad.map(clue => BROKEN[clue]).join(" and ")}, and it still held up.`
        : item.verdict === "solid" ? PASSED[Math.min(clues().length, 3) - 1](item) : TOLD[bad[0]](item),
      copy: explain(item)
    };
  }

  /* All 26, as a row of dots. The one just found opens last. */
  function strip(name) {
    const all = cases.filter(item => item.verdict === "solid").map(item => item.name);
    return `<div class="judge-found"><p>You found ${escapeHtml(name)}<span>${memory.found.length} of ${all.length}</span></p>
      <div aria-hidden="true">${all.map(one => `<i class="${one === name ? "new" : memory.found.includes(one) ? "have" : ""}"></i>`).join("")}</div></div>`;
  }

  function nextLabel() {
    if (index + 1 === hand.length) return "See your score";
    if (index + 1 === COUNTED) return "One last case";
    return !veteran && index % 3 === 2 ? `Unlock clue ${levelOf(index) + 2}` : "Next";
  }

  function reveal(choice, { settled = false } = {}) {
    const item = hand[index];
    if (revealed || !item) return;
    revealed = true;
    const first = answers[index] == null;
    answers[index] = choice;
    answeredAt = performance.now() - (settled ? SETTLED * 1000 : 0);
    const right = choice === item.verdict, open = item.verdict === "uncertain";
    if (first && !open) {
      /* The last case is a gamble, so losing it costs nothing. */
      if (right) streak += 1; else if (index < COUNTED) streak = 0;
      longest = Math.max(longest, streak);
      memory.best = Math.max(memory.best, streak);
      if (right && item.verdict === "solid" && !memory.found.includes(item.name)) { memory.found.push(item.name); fresh.push(item.name); }
      remember();
    }
    const { word, title, clue, copy } = said(item, choice);
    const isNew = settled ? "" : " judge-fresh";
    dom.board.querySelector(".judge-progress").outerHTML = progress();
    if (!settled) dom.board.querySelector(".judge-streak").classList.toggle("judge-bump", right && streak > 1);
    const head = dom.board.querySelector("[data-head]");
    head.className = `judge-head judge-verdict${isNew}`;
    /* Holds its height, so the picture stays put while the words change. */
    if (!settled) head.style.minHeight = `${head.offsetHeight}px`;
    head.innerHTML = `<h2><span>${word}.</span> ${title}.</h2>${clue && `<p>${clue}</p>`}`;
    dom.board.dataset.result = open ? "open" : right ? "right" : "wrong";
    const ring = dom.board.querySelector("[data-ring]");
    if (ring) ring.textContent = ringWord(item);
    const told = open ? [] : item.verdict === "refuted" ? failing(item).slice(0, 1) : failing(item).length ? failing(item) : clues();
    for (const card of dom.board.querySelectorAll("[data-clue]")) card.classList.add(told.includes(card.dataset.clue) ? "told" : "quiet");
    dom.board.querySelector(".judge-clues").classList.toggle("won", right && item.verdict === "solid");
    dom.board.querySelector("[data-after]").innerHTML = `<div class="judge-why${isNew}">
        ${right && item.verdict === "solid" ? strip(item.name) : ""}
        <p>${escapeHtml(copy)}</p>
        ${item.verdict === "solid" ? `<button type="button" class="judge-to-exhibit" data-exhibit="${escapeHtml(item.name)}">Meet ${escapeHtml(item.name)}</button>` : ""}
      </div>${numbers(item)}`;
    /* One button across the place of both answers, so it is under the pointer
       or the thumb whichever was pressed. */
    dom.board.querySelector("[data-answer]").innerHTML = `<div class="judge-next"><button type="button" class="judge-primary" data-next>${nextLabel()}</button></div>`;
    if (view) view.answer = item.verdict;
    if (item.verdict === "solid") showCompanion(item);
    dom.board.querySelector("[data-next]").focus({ preventScroll: true });
    if (!settled) toTop();
    animate();
  }

  /* Only once the team accepts the companion is it drawn: opposite the star,
     and closer to the centre by the ratio of the two masses. */
  function showCompanion(item) {
    view.companion = -item.starMass / item.darkMass;
    view.darkRing = view.ring(view.companion);
    /* The question mark stays in the drawing, to be seen sinking away. */
    dom.board.querySelector("[data-companion]").insertAdjacentHTML("beforeend",
      `<path class="judge-dark-orbit" data-dark-orbit d=""/><circle data-halo class="judge-halo" r="0"/><circle data-dark class="judge-dark" r="0"/>`);
  }

  function score() { return hand.slice(0, COUNTED).filter((item, k) => result(k) === "agreed").length; }

  function praise() {
    const mine = score();
    return mine === COUNTED ? "A perfect round." : mine >= 7 ? "That's a sharp eye." : mine >= 5 ? "You're getting the hang of it." : "The clues take a round to sink in.";
  }

  /* What the round taught, one row for each clue. */
  function learned() {
    const { right, of } = clueRecord(cases);
    return `<section class="judge-learned"><h3>Your clues</h3><ul>${STAGES.slice(0, 3).map((stage, level) => {
      const marks = [0, 1, 2].map(k => result(level * 3 + k));
      return `<li><span>${stage.name}</span><span class="judge-pips" role="img" aria-label="${marks.filter(mark => mark === "agreed").length} of 3">${marks.map((mark, k) => `<i class="${mark}" style="--n:${level * 3 + k}"></i>`).join("")}</span></li>`;
    }).join("")}</ul>
      <p class="judge-copy">Those three clues agree with the Gaia team on ${right} of ${of} real cases. Now you can read them too.</p></section>`;
  }

  /* Every real black hole there is to find. A found one opens its exhibit. */
  function collection() {
    const all = cases.filter(item => item.verdict === "solid").map(item => item.name);
    const left = all.length - memory.found.length;
    return `<section class="judge-collection" aria-labelledby="judge-collection-title">
        <h3 id="judge-collection-title">Your black holes <span>${memory.found.length} of ${all.length}</span></h3>
        <div>${all.map(name => memory.found.includes(name)
          ? `<button type="button" class="${fresh.includes(name) ? "new" : ""}" data-exhibit="${escapeHtml(name)}" aria-label="${escapeHtml(name)}">${escapeHtml(name.replace("Gaia ", ""))}</button>`
          : `<i aria-hidden="true">?</i>`).join("")}</div>
        <p>${left ? `${fresh.length ? `${fresh.length} new this round. ` : ""}${left} still out there.` : "You found every one Gaia has."}</p>
      </section>`;
  }

  /* The way from the game into the rest of the site. The ones found this round
     come first, and each has a page of its own to read. The numbers are read
     from that page, so the two can never disagree. */
  function meet() {
    const real = hand.filter(item => item.verdict === "solid").map(item => ({ item, record: findExhibit(item.name) })).filter(({ record }) => record)
      .sort((a, b) => fresh.includes(b.item.name) - fresh.includes(a.item.name)).slice(0, 3);
    return `<section class="judge-meet" aria-labelledby="judge-meet-title">
        <h3 id="judge-meet-title">Meet ${real.length} from this round</h3>
        <div class="judge-meet-row">${real.map(({ item, record }) => `<button type="button" data-exhibit="${escapeHtml(item.name)}">
          ${thumbnail(item)}<span><strong>${escapeHtml(item.name)}</strong>About ${num(record.massSolar.value, 0)} Suns<br>About ${num(Number(record.distanceLy.value.toPrecision(2)), 0)} light-years away</span></button>`).join("")}</div>
        <p class="judge-onward"><button type="button" data-go="lesson">How else do we find them?</button><button type="button" data-go="census">See all ${num(countBlackHoles(), 0)}</button></p>
      </section>`;
  }

  function showScore() {
    scored = true;
    delete dom.board.dataset.result;
    view = null;
    dropCards();
    scoredAt = performance.now();
    if (!counted) { counted = true; memory.rounds += 1; }
    remember();
    const mine = score();
    dom.board.innerHTML = `
      <p class="section-label">Round ${seed}</p>
      <h2 class="judge-score" tabindex="-1" data-score><span class="sr-only">You got ${mine} of ${COUNTED}</span><span aria-hidden="true">You got <span class="judge-count" data-count>${mine}</span> of ${COUNTED}</span></h2>
      <p class="judge-copy">${praise()}${longest > 2 && longest !== mine ? ` ${longest} in a row${longest === memory.best && memory.rounds > 1 ? ", your best run yet" : ""}.` : ""}</p>
      <div class="judge-next">
        <button type="button" class="judge-primary" data-again>Next round</button>
        <button type="button" data-share>Send this round to a friend</button>
      </div>
      <p class="judge-shared" data-shared role="status"></p>
      ${collection()}
      ${learned()}
      ${meet()}
      <details class="judge-numbers"><summary>All ten answers</summary><table class="judge-table">
        <caption class="sr-only">Your answers and the Gaia team's</caption>
        <thead><tr><th scope="col">Case</th><th scope="col">You</th><th scope="col">Gaia team</th></tr></thead>
        <tbody>${hand.map((item, k) => `<tr class="${result(k)}">
          <th scope="row">${item.name ? `<button type="button" data-exhibit="${escapeHtml(item.name)}">${escapeHtml(item.name)}</button>` : `Case ${k + 1}`}</th>
          <td>${VERDICT_LABELS[answers[k]]}</td><td>${VERDICT_LABELS[item.verdict]}</td></tr>`).join("")}</tbody>
      </table></details>
      <p class="judge-note">Real cases, judged by the Gaia team in December 2026. This round was picked so the clues work. In the full list of 126, only 26 held up.</p>`;
    dom.board.querySelector("[data-score]").focus({ preventScroll: true });
    toTop();
    watchCards();
    animate();
  }

  /* Each card's orbit waits to be scrolled to before it draws itself. */
  function watchCards() {
    if (reduceMotion.matches) return;
    cards = [...dom.board.querySelectorAll(".judge-meet-row button")].map(node => {
      const item = hand.find(entry => entry.name === node.dataset.exhibit);
      const cardView = plot(item);
      cardView.companion = -item.starMass / item.darkMass;
      return { node, view: cardView, from: null };
    });
    watcher = new IntersectionObserver(entries => entries.filter(entry => entry.isIntersecting).forEach(entry => {
      const card = cards.find(one => one.node === entry.target);
      if (card) card.from ??= performance.now();
      watcher.unobserve(entry.target);
    }), { threshold: .4 });
    cards.forEach(card => watcher.observe(card.node));
  }

  function dropCards() { watcher?.disconnect(); cards = []; }

  async function share() {
    /* Not this page's own address: play.html carries the game's preview card,
       which a site reading a shared link could not get from after a hash. */
    const url = new URL(`play.html?round=${seed}`, location.href).href;
    const text = `Black hole or false alarm? I got ${score()} of ${COUNTED}. Try the same round:`;
    const said = dom.board.querySelector("[data-shared]");
    try {
      if (navigator.share && window.matchMedia("(pointer: coarse)").matches) { await navigator.share({ text, url }); return; }
      await navigator.clipboard.writeText(`${text} ${url}`);
      said.textContent = "Copied. Paste it anywhere.";
    } catch (error) {
      if (error?.name !== "AbortError") said.textContent = `Copy this link: ${url}`;
    }
  }

  function toTop() { dom.panel.scrollTop = 0; dom.board.scrollTop = 0; }

  /* --- motion --- */

  /* Everything that moves is worked out from the time, so any moment can be
     asked for, and the finished one is only a clock set well back. */
  function paintFigure(now) {
    const svg = view && dom.board.querySelector(".judge-figure svg");
    if (!svg) return;
    const still = reduceMotion.matches;
    const t = still ? SETTLED : (now - started) / 1000;
    const turns = still ? .15 : drawnTurns(t, view.seconds);
    const a = !view.answer ? -1 : still ? SETTLED : (now - answeredAt) / 1000;
    const band = svg.querySelector(".judge-band"), line = svg.querySelector(".judge-orbit");

    view.rest ||= { band: band.getAttribute("d"), line: line.getAttribute("d") };
    const apart = view.answer === "refuted" && a < APART;
    if (t < DRAW + SWELL || apart) {
      const moving = shape(view, t, apart ? a : -1);
      band.setAttribute("d", moving.band); line.setAttribute("d", moving.line);
      view.moved = true;
    } else if (view.moved) {
      band.setAttribute("d", view.rest.band); line.setAttribute("d", view.rest.line);
      view.moved = false;
    }
    trace(line, view, still ? 1 : turns);
    if (view.answer === "refuted") {
      const dim = smooth(a / APART);
      line.setAttribute("opacity", (1 - .55 * dim).toFixed(3));
      band.setAttribute("opacity", (1 - .5 * dim).toFixed(3));
    } else if (view.answer === "uncertain") {
      band.setAttribute("opacity", still ? "1" : (1 - .55 * (1 - Math.cos(2 * Math.PI * a / BREATH)) / 2).toFixed(3));
    }

    put(svg.querySelector("[data-star]"), view.place(view.at(turns, 1)));
    svg.querySelectorAll("[data-trail] circle").forEach((dot, k) => {
      const back = turns - (k + 1) * .009;
      dot.setAttribute("visibility", back < 0 ? "hidden" : "visible");
      put(dot, view.place(view.at(back, 1)));
    });
    if (view.answer === "solid") paintCompanion(svg, turns, a);
  }

  /* The question mark sinks to a point, the black disc opens out of it and
     drifts to its place, one ring of light leaves it, and its orbit follows. */
  function paintCompanion(svg, turns, a) {
    const dark = svg.querySelector("[data-dark]");
    if (!dark) return;
    const mark = svg.querySelector(".judge-unknown"), halo = svg.querySelector("[data-halo]");
    const [cx, cy] = view.place([0, 0]), [x, y] = view.place(view.at(turns, view.companion));
    const gone = smooth(a / .6), out = smooth((a - .45) / 1.2);
    mark.setAttribute("transform", `translate(${cx} ${cy}) scale(${(1 - gone).toFixed(3)}) translate(${-cx} ${-cy})`);
    mark.setAttribute("opacity", (1 - gone).toFixed(3));
    const where = [cx + (x - cx) * out, cy + (y - cy) * out];
    put(dark, where); put(halo, where);
    dark.setAttribute("r", (8 * easeOut((a - .45) / .9)).toFixed(2));
    dark.setAttribute("opacity", a > .45 ? "1" : "0");
    halo.setAttribute("r", (8 + 40 * easeOut((a - .6) / 1.6)).toFixed(2));
    halo.setAttribute("opacity", (a > .6 ? .75 * (1 - smooth((a - .6) / 1.6)) : 0).toFixed(3));
    const drawn = smooth((a - .9) / 1.4), count = Math.round(drawn * view.darkRing.length);
    const whole = view.path(view.darkRing);
    svg.querySelector("[data-dark-orbit]").setAttribute("d",
      drawn >= 1 ? whole : count < 2 ? "" : view.path(view.darkRing.slice(0, count)).slice(0, -1));
  }

  function paintScore(now) {
    const count = dom.board.querySelector("[data-count]");
    if (count) count.textContent = reduceMotion.matches ? score() : Math.round(score() * easeOut((now - scoredAt) / 1000 / COUNT));
    if (reduceMotion.matches) return;
    cards.forEach(card => {
      const turns = drawnTurns(card.from == null ? 0 : (now - card.from) / 1000, card.view.seconds);
      trace(card.node.querySelector(".judge-orbit"), card.view, turns);
      put(card.node.querySelector(".judge-star"), card.view.place(card.view.at(turns, 1)));
      put(card.node.querySelector(".judge-dark"), card.view.place(card.view.at(turns, card.view.companion)));
    });
  }

  /* The picture turns a few degrees to face the mouse. A finger never moves it. */
  function lean(now) {
    const passed = Math.min(.1, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    const figureNode = dom.board.querySelector(".judge-figure");
    const svg = figureNode?.querySelector("svg");
    if (!svg) return;
    if (reduceMotion.matches) { leaned = [0, 0]; svg.style.transform = ""; return; }
    let target = [0, 0];
    if (mouse) {
      const box = figureNode.getBoundingClientRect();
      const x = (mouse[0] - box.left - box.width / 2) / (window.innerWidth / 2);
      const y = (mouse[1] - box.top - box.height / 2) / (window.innerHeight / 2);
      const far = Math.max(1, Math.hypot(x, y));
      target = [x / far, y / far];
    }
    const part = 1 - Math.exp(-passed / LEAN_SECONDS);
    leaned = leaned.map((value, i) => value + (target[i] - value) * part);
    if (mouse || Math.hypot(...leaned) > .001) {
      svg.style.transform = `perspective(900px) rotateX(${(-leaned[1] * LEAN).toFixed(3)}deg) rotateY(${(leaned[0] * LEAN).toFixed(3)}deg)`;
    }
  }

  /* The one loop. */
  function animate() {
    cancelAnimationFrame(frameId);
    const now = performance.now();
    paintFigure(now);
    if (scored && !view) paintScore(now);
    lean(now);
    if (active && !reduceMotion.matches && (view || scored)) frameId = requestAnimationFrame(animate);
  }

  /* Coming back to the game shows how things ended, not the middle of them. */
  function settle() {
    const back = performance.now() - SETTLED * 1000;
    started = Math.min(started, back);
    answeredAt = Math.min(answeredAt, back);
    scoredAt = Math.min(scoredAt, back);
    cards.forEach(card => { card.from = Math.min(card.from ?? back, back); });
    dom.board.querySelectorAll(".judge-fresh").forEach(node => node.classList.remove("judge-fresh"));
  }

  reduceMotion.addEventListener("change", () => {
    if (reduceMotion.matches) { dropCards(); settle(); } else if (scored && !view) watchCards();
    animate();
  });
  window.addEventListener("pointermove", event => { if (event.pointerType === "mouse") mouse = [event.clientX, event.clientY]; });
  document.addEventListener("pointerout", event => { if (!event.relatedTarget) mouse = null; });

  /* --- wiring --- */

  /* The arrows answer, on the sides the buttons are on. Enter is already on the
     button that goes on. */
  window.addEventListener("keydown", event => {
    if (!active || event.metaKey || event.ctrlKey || event.altKey || event.target.closest?.("input, select, textarea, [role=tablist]")) return;
    const choice = { ArrowLeft: ANSWERS[0], ArrowRight: ANSWERS[1] }[event.key];
    if (!choice || revealed || !dom.board.querySelector("[data-choice]")) return;
    event.preventDefault();
    reveal(choice);
  });

  dom.board.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    const has = name => name in button.dataset;
    /* The second half of a double click would skip the answer. */
    if (has("next") && performance.now() - answeredAt < 350) return;
    if (button.dataset.choice) reveal(button.dataset.choice);
    else if (has("help")) { showLesson(0); toTop(); }
    else if (has("lessonNext")) { showLesson(step + 1); toTop(); }
    else if (has("lessonBack")) { showLesson(step - 1); toTop(); }
    else if (has("play") || (has("next") && index + 1 < hand.length)) {
      if (!has("play")) index += 1;
      showCase();
      if (!revealed) { toTop(); dom.board.querySelector("[data-case-label]").focus({ preventScroll: true }); }
    } else if (has("next")) showScore();
    else if (has("again")) { start(); showCase(); toTop(); }
    else if (has("share")) share();
    else if (button.dataset.exhibit) onOpenExhibit(button.dataset.exhibit);
    else if (button.dataset.go) onGo(button.dataset.go);
  });

  async function ensureCases() {
    if (cases) return true;
    loading ||= loadCases();
    try {
      const payload = await loading;
      cases = payload.cases; meta = payload.meta;
      return true;
    } catch (error) {
      loading = null;
      dom.board.innerHTML = `<p class="judge-copy" role="status">The cases could not be loaded. Check your connection, then open this view again.</p>`;
      console.error(error);
      return false;
    }
  }

  return {
    /* Opening the view keeps a round in progress; a link to a numbered round
       always deals that round. */
    async activate(wantedSeed) {
      const returning = !active;
      active = true;
      if (!await ensureCases()) return;
      if (hand.length && (!wantedSeed || wantedSeed === seed)) { if (returning) settle(); animate(); return; }
      start(wantedSeed);
      showCase();
    },
    deactivate() { active = false; cancelAnimationFrame(frameId); },
    get seed() { return seed; },
    /* What waits in the game for someone who left it to read. */
    get waiting() { return scored ? "your score" : `case ${index + 1}`; }
  };
}
