/* judge.js: the visitor makes the call on a real suspected black hole, then
   sees what the Gaia team decided and why.

   Written for someone who has never read an orbit. A case shows a picture and
   two checks, each a dot on one side of a line or the other. The measurements
   behind them wait under "The numbers", after the answer. The catalog number
   waits too, because the team numbered its accepted systems 1 to 26. */

import { skyPosition } from "../physics.js";
import { num } from "../util.js";
import { HEAVY_RATIO, QUICK_LAP_DAYS, VERDICT_LABELS, deal, drawable, explain, hasThickRing, leastRatio, shortcut } from "./judge-cases.js";

const ROUND = 10;
/* A real lap takes anything from two days to twelve years. On screen it takes
   between these, squeezed onto the same scale as the first check, so a quick
   lap looks quick before anyone has read a number. */
const LAP_SECONDS = { quickest: 2.2, slowest: 15 };
/* The answers carry their hint for the first few cases, and then stop. With it
   always there, everyone who read the buttons got the same score. */
const GUIDED = 3;
const TRAIL = 16;
/* Seconds, all of them slow on purpose. A new orbit is drawn in DRAW, its ring
   follows SWELL behind, and a false alarm takes APART to come loose. SETTLED is
   longer than any of it: a clock set that far back shows only the end. */
const DRAW = 1.4, SWELL = .6, APART = 2.4, BREATH = 6, COUNT = 1.5, SETTLED = 5;
/* The most the picture turns toward a mouse, in degrees, and how lazily. */
const LEAN = 4, LEAN_SECONDS = .11;
const TAUGHT_KEY = "census-judge-taught";
/* Each answer says which pair of checks points to it, so nobody has to hold
   the rule in their head. */
const ANSWERS = [["solid", "Slow lap, heavy"], ["uncertain", "Slow lap, light"], ["refuted", "Quick lap"]];

const escapeHtml = value => String(value).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const suns = value => value >= 20 ? num(value, 0) : value.toFixed(1);

function lap(days) {
  if (days < 10) return `${num(days, 1)} days`;
  if (days < 730) return `${num(days, 0)} days`;
  return `${num(days / 365.25, 1)} years`;
}

/* --- the two checks -------------------------------------------------------- */

/* Both checks are the same instrument: a log scale, a line, and a dot. Left of
   the line is a reason to doubt, right of it is a reason to believe. */
const CHECKS = {
  lap: {
    title: "One lap", low: "Quick", high: "Slow", mark: `${QUICK_LAP_DAYS} days`,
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
  /* --from is the way back to the line, where the dot sets out from. */
  return `<div class="judge-track" style="--line:${line.toFixed(1)}%" aria-hidden="true">
      ${value == null ? "" : `<i style="left:${along(check, value).toFixed(1)}%;--from:${(line - along(check, value)).toFixed(1)}"></i>`}
    </div>
    <div class="judge-ends" style="--line:${line.toFixed(1)}%" aria-hidden="true"><span>${check.low}</span><b>${check.mark}</b><span>${check.high}</span></div>`;
}

function checkCard(check, item) {
  const value = check.value(item);
  const side = value == null ? "" : value > check.line ? check.high : check.low;
  return `<div class="judge-check"><p><span>${check.title}</span><strong>${check.text(item)}</strong><span class="sr-only">${side}</span></p>${track(check, value)}</div>`;
}

/* The tutorial's version: every real case at once, so the line is something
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
  let answeredAt = 0, scoredAt = 0, cards = [], watcher = null;
  let pause = 0;
  let mouse = null, leaned = [0, 0], lastFrame = 0;
  const seen = new Set();

  function newSeed() {
    /* Prefer a round that repeats as little as possible of what was dealt. */
    let best = null;
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const candidate = 1000 + Math.floor(Math.random() * 9000);
      const repeats = deal(cases, candidate, ROUND).filter(item => seen.has(item.id)).length;
      if (!best || repeats < best.repeats) best = { candidate, repeats };
      if (!repeats) break;
    }
    return best.candidate;
  }

  function start(nextSeed) {
    seed = nextSeed || newSeed();
    hand = deal(cases, seed, ROUND);
    index = 0; answers = []; scored = false;
    onRoundChange?.(seed);
  }

  /* --- tutorial --- */

  /* Storage can be blocked outright, and then the tutorial simply shows again. */
  function taught() { try { return localStorage.getItem(TAUGHT_KEY) === "1"; } catch { return false; } }
  function markTaught() { try { localStorage.setItem(TAUGHT_KEY, "1"); } catch { /* shows again next time */ } }

  function lessons() {
    const pool = drawable(cases);
    const of = verdict => pool.filter(item => item.verdict === verdict);
    const right = pool.filter(item => shortcut(item) === item.verdict).length;
    const example = pool.find(item => item.name === "Gaia BH1");
    return [
      {
        title: "What is this star circling?",
        copy: "Something is pulling it around, but we can't see it. It could be a black hole. It could be a mistake.",
        picture: () => { view = plot(example); return `<figure class="judge-figure">${figure(example, view)}</figure>`; },
        next: "How do I tell?"
      },
      {
        title: "Check 1: how long is one lap?",
        copy: "Quick laps are usually mistakes. Two stars close together can fool the telescope.",
        picture: () => spread(CHECKS.lap, [{ label: "False alarms", items: of("refuted") }, { label: "Black holes", items: of("solid") }]),
        next: "Next"
      },
      {
        title: "Check 2: is the hidden thing heavy?",
        copy: "It should be at least twice as heavy as its star. If it's lighter, it could just be another star.",
        picture: () => spread(CHECKS.weight, [{ label: "Can't tell", items: of("uncertain") }, { label: "Black holes", items: of("solid") }]),
        next: "Next"
      },
      {
        title: "Put them together",
        copy: `This shortcut is ours, not the astronomers'. It gets ${right} of ${pool.length} right. To beat it, watch the ring: a thick one means a shaky measurement.`,
        picture: () => `<ul class="judge-recipe">
          <li><span>Quick lap</span><strong>${VERDICT_LABELS.refuted}</strong></li>
          <li><span>Slow lap, light</span><strong>${VERDICT_LABELS.uncertain}</strong></li>
          <li><span>Slow lap, heavy</span><strong>${VERDICT_LABELS.solid}</strong></li>
        </ul>`,
        next: answers.length ? "Back to the game" : "Start"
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
        <div class="judge-progress"><p class="section-label">How to play, ${step + 1} of ${all.length}</p><button type="button" class="judge-link" data-play>${answers.length ? "Back to the game" : "Skip"}</button></div>
        <h2 tabindex="-1" data-lesson-title>${lesson.title}</h2>
        <p class="judge-copy">${lesson.copy}</p>
        ${lesson.picture()}
        <div class="judge-next">
          <button type="button" class="judge-primary" ${step + 1 < all.length ? "data-lesson-next" : "data-play"}>${lesson.next}</button>
          ${step ? `<button type="button" data-lesson-back>Back</button>` : ""}
        </div>
      </div>`;
    if (focus) dom.board.querySelector("[data-lesson-title]").focus({ preventScroll: true });
    /* An example, not a case: it is shown already drawn. */
    started = performance.now() - SETTLED * 1000;
    animate();
  }

  /* --- a case --- */

  function pips(extra = "") {
    const squares = hand.map((item, k) => {
      const state = answers[k] == null ? (k === index ? "now" : "todo") : answers[k] === item.verdict ? "agreed" : "differed";
      return `<i class="${state}" style="--n:${k}"></i>`;
    }).join("");
    return `<span class="judge-pips${extra}" aria-hidden="true">${squares}</span>`;
  }

  function progress() {
    return `<div class="judge-progress"><p class="section-label" tabindex="-1" data-case-label>Case ${index + 1} of ${hand.length}</p>${pips()}<button type="button" class="judge-link" data-help>How to play</button></div>`;
  }

  function showCase() {
    const item = hand[index];
    revealed = false;
    seen.add(item.id);
    view = plot(item);
    dropCards();
    const done = answers[index] != null;
    started = performance.now() - (done ? SETTLED * 1000 : 0);
    dom.board.innerHTML = `${progress()}
      <div class="judge-board${done ? "" : " judge-fresh"}">
        <figure class="judge-figure">${figure(item, view)}<figcaption>${hasThickRing(item) ? "Thick ring: a shaky measurement." : "Thin ring: a steady measurement."}</figcaption></figure>
        <div class="judge-side">
          ${checkCard(CHECKS.lap, item)}${checkCard(CHECKS.weight, item)}
          <div class="judge-answer" data-answer>
            <div class="judge-choices" role="group" aria-label="What is the star circling?">
              ${ANSWERS.map(([key, hint]) => `<button type="button" data-choice="${key}"><strong>${VERDICT_LABELS[key]}</strong>${index < GUIDED ? `<span>${hint}</span>` : ""}</button>`).join("")}
            </div>
            ${index === GUIDED ? `<p class="judge-unguided">You know the checks now, so no more hints.</p>` : ""}
          </div>
        </div>
      </div>`;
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

  /* One line on how it could have been told. Someone who followed the two
     checks and was still wrong deserves to hear that the case was the odd one,
     not them. Someone who missed what the checks said gets shown it, on the
     case they just missed. */
  function lookBack(item, choice, pointed) {
    const agreed = choice === item.verdict, thick = hasThickRing(item);
    if (pointed !== item.verdict) {
      const said = `"${VERDICT_LABELS[pointed].toLowerCase()}"`;
      if (!thick || item.verdict !== "refuted") return `Tricky one: the two checks pointed to ${said}.`;
      return agreed ? `Sharp. The two checks pointed to ${said}, but the thick ring gives it away.`
        : `Tricky one: the two checks pointed to ${said}. The clue was the thick ring.`;
    }
    if (agreed) return "";
    if (thick && choice === "refuted") return `A thick ring is a warning, not proof. ${item.verdict === "solid" ? "This one held up." : "This one is still open."}`;
    if (leastRatio(item) == null && pointed === "uncertain") return "How to spot it: slow lap, can't be weighed.";
    return `How to spot it: ${ANSWERS.find(([key]) => key === pointed)[1].toLowerCase()}.`;
  }

  function reveal(choice, { settled = false } = {}) {
    const item = hand[index];
    if (revealed || !item) return;
    revealed = true;
    answers[index] = choice;
    answeredAt = performance.now() - (settled ? SETTLED * 1000 : 0);
    const agreed = choice === item.verdict;
    const pointed = shortcut(item);
    const lookback = lookBack(item, choice, pointed);
    dom.board.querySelector(".judge-progress").outerHTML = progress();
    dom.board.querySelector("[data-answer]").innerHTML = `
      <div class="judge-verdict${settled ? "" : " judge-fresh"}" data-verdict="${item.verdict}" role="status">
        <p class="judge-agree">${agreed ? "You got it. The Gaia team said" : "Not this time. The Gaia team said"}</p>
        <h3>${VERDICT_LABELS[item.verdict]}</h3>
        <p>${escapeHtml(explain(item))}</p>
        ${lookback && `<p class="judge-lookback">${lookback}</p>`}
      </div>
      <div class="judge-next">
        <button type="button" class="judge-primary" data-next>${index + 1 < hand.length ? "Next case" : "See your score"}</button>
        ${item.verdict === "solid" ? `<button type="button" data-exhibit="${escapeHtml(item.name)}">Meet ${escapeHtml(item.name)}</button>` : ""}
      </div>
      ${numbers(item)}`;
    if (view) view.answer = item.verdict;
    if (item.verdict === "solid") showCompanion(item);
    dom.board.querySelector("[data-next]").focus({ preventScroll: true });
    if (isStacked()) bringUpNext(settled || reduceMotion.matches);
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

  function score() { return hand.filter((item, k) => answers[k] === item.verdict).length; }

  function verdictOnScore() {
    const mine = score(), byRule = hand.filter(item => shortcut(item) === item.verdict).length;
    if (mine > byRule) return `You beat the two checks, which get ${byRule}.`;
    const missedRing = hand.some((item, k) => item.verdict === "refuted" && answers[k] !== "refuted" && shortcut(item) !== "refuted" && hasThickRing(item));
    return `${mine === byRule ? "The same as the two checks on their own." : `The two checks on their own get ${byRule}.`}${missedRing ? " To beat them, be suspicious of thick rings." : ""}`;
  }

  /* The way from the game into the rest of the site. Whoever got this far has
     just weighed two or three real black holes without knowing which, so those
     come first, and each has a page of its own to read. The numbers are read
     from that page, so the two can never disagree. */
  function meet() {
    const real = hand.filter(item => item.verdict === "solid").map(item => ({ item, record: findExhibit(item.name) })).filter(({ record }) => record);
    return `<section class="judge-meet" aria-labelledby="judge-meet-title">
        <h3 id="judge-meet-title">Meet the ${real.length} real ones</h3>
        <div class="judge-meet-row">${real.map(({ item, record }) => `<button type="button" data-exhibit="${escapeHtml(item.name)}">
          ${thumbnail(item)}<span><strong>${escapeHtml(item.name)}</strong>About ${num(record.massSolar.value, 0)} Suns<br>About ${num(Number(record.distanceLy.value.toPrecision(2)), 0)} light-years away</span></button>`).join("")}</div>
        <p class="judge-onward"><button type="button" data-go="lesson">How else do we find them?</button><button type="button" data-go="census">See all ${num(countBlackHoles(), 0)}</button></p>
      </section>`;
  }

  function showScore() {
    scored = true;
    view = null;
    dropCards();
    scoredAt = performance.now();
    const mine = score();
    dom.board.innerHTML = `
      <p class="section-label">Round ${seed}</p>
      <h2 class="judge-score" tabindex="-1" data-score><span class="sr-only">You got ${mine} of ${hand.length}</span><span aria-hidden="true">You got <span class="judge-count" data-count style="min-width:${String(mine).length}ch">${mine}</span> of ${hand.length}</span></h2>
      ${pips(" judge-tally judge-fresh")}
      <p class="judge-copy">${verdictOnScore()}</p>
      ${meet()}
      <div class="judge-next">
        <button type="button" class="judge-primary" data-share>Send these ten to a friend</button>
        <button type="button" data-again>Ten new cases</button>
      </div>
      <p class="judge-shared" data-shared role="status"></p>
      <table class="judge-table">
        <caption class="sr-only">Your answers and the Gaia team's</caption>
        <thead><tr><th scope="col">Case</th><th scope="col">You</th><th scope="col">Gaia team</th></tr></thead>
        <tbody>${hand.map((item, k) => `<tr class="${answers[k] === item.verdict ? "agreed" : "differed"}">
          <th scope="row">${item.name ? `<button type="button" data-exhibit="${escapeHtml(item.name)}">${escapeHtml(item.name)}</button>` : `Case ${k + 1}`}</th>
          <td>${VERDICT_LABELS[answers[k]]}</td><td>${VERDICT_LABELS[item.verdict]}</td></tr>`).join("")}</tbody>
      </table>
      <p class="judge-note">Real cases from the Gaia telescope, judged by its team in December 2026. New measurements could change some answers.</p>`;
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
    const text = `Black hole or false alarm? I got ${score()} of ${hand.length}. Try the same ten:`;
    const said = dom.board.querySelector("[data-shared]");
    try {
      if (navigator.share && window.matchMedia("(pointer: coarse)").matches) { await navigator.share({ text, url }); return; }
      await navigator.clipboard.writeText(`${text} ${url}`);
      said.textContent = "Copied. Paste it anywhere.";
    } catch (error) {
      if (error?.name !== "AbortError") said.textContent = `Copy this link: ${url}`;
    }
  }

  function isStacked() { return window.matchMedia("(max-width: 47.99rem)").matches; }
  function toTop() { clearTimeout(pause); dom.panel.scrollTop = 0; dom.board.scrollTop = 0; }

  /* On a phone the picture and the way on do not fit on one screen. The picture
     is where the answer happens, so it gets to finish before the page moves on
     to the button. Anyone who touches the page has taken over, and it stays
     where they put it. */
  function bringUpNext(atOnce) {
    const go = behavior => dom.board.querySelector(".judge-next")?.scrollIntoView({ block: "end", behavior });
    clearTimeout(pause);
    if (atOnce) go("auto"); else pause = setTimeout(() => go("smooth"), 1900);
  }
  for (const type of ["pointerdown", "wheel", "keydown"]) dom.board.addEventListener(type, () => clearTimeout(pause), { passive: true, capture: true });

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

  /* The picture turns a few degrees to face the mouse, well behind it. A finger
     never moves it. */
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

  dom.board.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    const has = name => name in button.dataset;
    if (button.dataset.choice) reveal(button.dataset.choice);
    else if (has("help")) { showLesson(0); toTop(); }
    else if (has("lessonNext")) { showLesson(step + 1); toTop(); }
    else if (has("lessonBack")) { showLesson(step - 1); toTop(); }
    else if (has("play") || (has("next") && index + 1 < hand.length)) {
      if (has("play")) markTaught(); else index += 1;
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
       always deals that round. The tutorial comes first, once. */
    async activate(wantedSeed) {
      const returning = !active;
      active = true;
      if (!await ensureCases()) return;
      if (hand.length && (!wantedSeed || wantedSeed === seed)) { if (returning) settle(); animate(); return; }
      start(wantedSeed);
      if (taught()) showCase(); else showLesson(0, { focus: false });
    },
    deactivate() { clearTimeout(pause); active = false; cancelAnimationFrame(frameId); },
    get seed() { return seed; },
    /* What waits in the game for someone who left it to read. */
    get waiting() { return scored ? "your score" : `case ${index + 1}`; }
  };
}
