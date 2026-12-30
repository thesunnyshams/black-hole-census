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
  return `<div class="judge-track" style="--line:${line.toFixed(1)}%" aria-hidden="true">
      ${value == null ? "" : `<i style="left:${along(check, value).toFixed(1)}%"></i>`}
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
  return { at, place, path, ring, outer, inner, middle, seconds: lapSeconds(item) };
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

/* The same orbit, small and still, with the black hole drawn in. */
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
    started = performance.now();
    animate();
  }

  /* --- a case --- */

  function progress() {
    const pips = hand.map((item, k) => {
      const state = answers[k] == null ? (k === index ? "now" : "todo") : answers[k] === item.verdict ? "agreed" : "differed";
      return `<i class="${state}"></i>`;
    }).join("");
    return `<div class="judge-progress"><p class="section-label" tabindex="-1" data-case-label>Case ${index + 1} of ${hand.length}</p><span class="judge-pips" aria-hidden="true">${pips}</span><button type="button" class="judge-link" data-help>How to play</button></div>`;
  }

  function showCase() {
    const item = hand[index];
    revealed = false;
    seen.add(item.id);
    view = plot(item);
    dom.board.innerHTML = `${progress()}
      <div class="judge-board">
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
    if (answers[index] != null) { reveal(answers[index]); return; }
    started = performance.now();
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

  function reveal(choice) {
    const item = hand[index];
    if (revealed || !item) return;
    revealed = true;
    answers[index] = choice;
    const agreed = choice === item.verdict;
    const pointed = shortcut(item);
    const lookback = lookBack(item, choice, pointed);
    dom.board.querySelector(".judge-progress").outerHTML = progress();
    dom.board.querySelector("[data-answer]").innerHTML = `
      <div class="judge-verdict" data-verdict="${item.verdict}" role="status">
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
    if (item.verdict === "solid") showCompanion(item);
    dom.board.querySelector("[data-next]").focus({ preventScroll: true });
    if (isStacked()) dom.board.querySelector(".judge-next").scrollIntoView({ block: "end" });
    animate();
  }

  /* Only once the team accepts the companion is it drawn: opposite the star,
     and closer to the centre by the ratio of the two masses. */
  function showCompanion(item) {
    view.companion = -item.starMass / item.darkMass;
    dom.board.querySelector("[data-companion]").innerHTML =
      `<path class="judge-dark-orbit" d="${view.path(view.ring(view.companion))}"/><circle data-dark class="judge-dark" r="8"/>`;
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
    dom.board.innerHTML = `
      <p class="section-label">Round ${seed}</p>
      <h2 class="judge-score" tabindex="-1" data-score>You got ${score()} of ${hand.length}</h2>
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
  }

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
  function toTop() { dom.panel.scrollTop = 0; dom.board.scrollTop = 0; }

  /* --- motion --- */

  function paint(turns) {
    const star = dom.board.querySelector("[data-star]");
    if (!star || !view) return;
    const put = (node, point) => {
      const [x, y] = view.place(point);
      node.setAttribute("cx", x.toFixed(2)); node.setAttribute("cy", y.toFixed(2));
    };
    put(star, view.at(turns, 1));
    dom.board.querySelectorAll("[data-trail] circle").forEach((dot, k) => put(dot, view.at(turns - (k + 1) * .009, 1)));
    const dark = dom.board.querySelector("[data-dark]");
    if (dark) put(dark, view.at(turns, view.companion));
  }

  function animate() {
    cancelAnimationFrame(frameId);
    if (!view) return;
    paint(reduceMotion.matches ? .15 : (performance.now() - started) / 1000 / view.seconds);
    if (active && !reduceMotion.matches) frameId = requestAnimationFrame(animate);
  }
  reduceMotion.addEventListener("change", animate);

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
      active = true;
      if (!await ensureCases()) return;
      if (hand.length && (!wantedSeed || wantedSeed === seed)) { animate(); return; }
      start(wantedSeed);
      if (taught()) showCase(); else showLesson(0, { focus: false });
    },
    deactivate() { active = false; cancelAnimationFrame(frameId); },
    get seed() { return seed; },
    /* What waits in the game for someone who left it to read. */
    get waiting() { return scored ? "your score" : `case ${index + 1}`; }
  };
}
