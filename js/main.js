import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { loadCensus, loadGaiaCases } from "./data.js";
import { blackHolesIn, displayMass, schwarzschildRadius } from "./physics.js";
import { num } from "./util.js";

/* Exact by the definition of the light year and the metre. */
const LIGHT_YEAR_KM = 9.4607304725808e12;
import { createDrift } from "./render/drift.js";
import { createStarfield } from "./render/starfield.js";
import { createBlackHoleRenderer } from "./render/blackhole.js";
import { createLensingRenderer } from "./render/lensing/lensing.js";
import { createCensus } from "./render/census.js";
import { createCatalog } from "./ui/list.js";
import { renderDetail, renderHero } from "./ui/detail.js";
import { createFall } from "./ui/fall.js";
import { createLesson } from "./ui/lesson.js";
import { createScale } from "./ui/scale.js";
import { createJudge } from "./ui/judge.js";
import { renderGuide } from "./ui/guide.js";

const $ = id => document.getElementById(id);
const dom = {
  app: $("app"), stage: $("main-content"), scene: $("scene"), censusCanvas: $("census"), censusTip: $("census-tip"),
  intro: $("intro"), introScroll: $("intro-scroll"), introDark: $("intro-dark"), fallReadout: $("fall-readout"), fallDistance: $("fall-distance"), fallTime: $("fall-time"),
  catalog: $("catalog"), openCatalog: $("open-catalog"), list: $("object-list"), search: $("search"),
  resultCount: $("result-count"), recordCount: $("record-count"), sort: $("sort-toggle"),
  introBlackHoleCount: $("intro-black-hole-count"),
  details: $("detail-panel"), openDetailsMobile: $("open-details"), detailsTrigger: $("details-trigger"), closeDetails: $("close-details"),
  scrim: $("scrim"), modes: $("modes"), loading: $("loading"), loadingStatus: $("loading-status"),
  hero: $("hero-label"), heroKind: $("object-kind"), heroTitle: $("object-title"), heroSubtitle: $("object-subtitle"),
  detailHeading: $("detail-heading"), story: $("story"), uncertainty: $("uncertainty-callout"), measurements: $("measurements"),
  radiusStory: $("radius-story"), evidence: $("evidence-summary"), matters: $("why-matters"), sources: $("source-links"),
  renderNote: $("render-note"), renderNoteToggle: $("render-note-toggle"),
  renderNoteLabel: $("render-note-label"), renderNoteCopy: $("render-note-copy"), lensingToggle: $("lensing-toggle"),
  censusOverlay: $("census-overlay"), censusBrief: $("census-brief"), censusBriefToggle: $("census-brief-toggle"), censusCoverage: $("census-coverage"), censusTableBody: $("census-table-body"), filters: $("filter-row"), lesson: $("lesson"),
  scale: $("scale"), scalePresets: $("scale-presets"), scaleAmount: $("scale-amount"), scaleUnit: $("scale-unit"),
  scaleSlider: $("scale-slider"), scaleHeadline: $("scale-headline"), scaleFigure: $("scale-figure"),
  scaleFacts: $("scale-facts"), scaleBridge: $("scale-bridge"),
  judge: $("judge"), judgeBoard: $("judge-board"), backToGame: $("back-to-game"),
  learnTopics: $("learn-topics"), lessonStatus: $("lesson-status"), lessonSources: $("lesson-sources"),
  lessonProgress: $("lesson-progress"), lessonStepLabel: $("lesson-step-label"), lessonTitle: $("lesson-title"),
  lessonCopy: $("lesson-copy"), lessonExample: $("lesson-example"), lessonBack: $("lesson-back"), lessonNext: $("lesson-next"),
  guideResponse: $("guide-response"), guideActions: document.querySelector(".guide-actions"), guideLevel: $("guide-level")
};

let lastGuideTask = null;

let records = [];
let selected = null;
let mode = "object";
let catalogController = null;
let censusController = null;
let world = null;
let lastDetailsTrigger = null;
let catalogBackgroundState = null;
let detailBackgroundState = null;

function isMobile() { return window.matchMedia("(max-width: 47.99rem)").matches; }

function setInert(element, inert) {
  if (!element) return;
  element.inert = inert;
  if (inert) element.setAttribute("inert", ""); else element.removeAttribute("inert");
}

function isolate(elements) {
  const state = new Map();
  for (const element of elements) {
    state.set(element, element.inert);
    setInert(element, true);
  }
  return state;
}

function restoreIsolation(state) {
  if (!state) return;
  for (const [element, wasInert] of state) setInert(element, wasInert);
}

function syncCatalogAccessibility() {
  const open = dom.catalog.classList.contains("open");
  const hidden = isMobile() && !open;
  setInert(dom.catalog, hidden);
  dom.catalog.setAttribute("aria-hidden", String(hidden));

  const shouldIsolate = isMobile() && open;
  if (shouldIsolate && !catalogBackgroundState) {
    catalogBackgroundState = isolate([dom.stage]);
  } else if (!shouldIsolate && catalogBackgroundState) {
    restoreIsolation(catalogBackgroundState);
    catalogBackgroundState = null;
  }
}

function syncDetailsAccessibility() {
  const open = dom.details.classList.contains("open");
  const shouldIsolate = isMobile() && open;
  dom.details.setAttribute("role", shouldIsolate ? "dialog" : "region");
  if (shouldIsolate) dom.details.setAttribute("aria-modal", "true"); else dom.details.removeAttribute("aria-modal");

  if (shouldIsolate && !detailBackgroundState) {
    detailBackgroundState = isolate([...dom.stage.children].filter(element => element !== dom.details));
  } else if (!shouldIsolate && detailBackgroundState) {
    restoreIsolation(detailBackgroundState);
    detailBackgroundState = null;
  }
}

function setScrim() {
  const on = isMobile() && (dom.catalog.classList.contains("open") || dom.details.classList.contains("open"));
  dom.scrim.classList.toggle("on", on);
}

function syncResponsiveAccessibility() {
  syncCatalogAccessibility();
  syncDetailsAccessibility();
  setScrim();
}

function openCatalog() {
  if (dom.details.classList.contains("open")) closeDetails({ restoreFocus: false });
  dom.catalog.classList.add("open");
  dom.openCatalog?.setAttribute("aria-expanded", "true");
  syncCatalogAccessibility();
  setScrim();
  window.setTimeout(() => dom.search.focus({ preventScroll: true }), 120);
}
function closeCatalog({ restoreFocus = false } = {}) {
  const wasOpen = dom.catalog.classList.contains("open");
  dom.catalog.classList.remove("open");
  dom.openCatalog?.setAttribute("aria-expanded", "false");
  syncCatalogAccessibility();
  setScrim();
  if (restoreFocus && wasOpen) dom.openCatalog?.focus({ preventScroll: true });
}
/* `quiet` is for a link that opens straight onto an exhibit. Focus still moves
   into the panel, but to the panel itself: nobody has pressed anything yet, and
   a ring round the close button is a strange first thing to see. */
function openDetails(trigger = document.activeElement, { quiet = false } = {}) {
  const wasOpen = dom.details.classList.contains("open");
  if (isMobile()) closeCatalog();
  if (!wasOpen && trigger instanceof HTMLElement && !dom.details.contains(trigger)) lastDetailsTrigger = trigger;
  setInert(dom.details, false);
  dom.details.setAttribute("aria-hidden", "false");
  dom.details.classList.add("open");
  dom.app.classList.add("details-open");
  dom.detailsTrigger.setAttribute("aria-expanded", "true");
  dom.openDetailsMobile?.setAttribute("aria-expanded", "true");
  syncDetailsAccessibility();
  setScrim();
  if (!wasOpen) window.setTimeout(() => (quiet ? dom.details : dom.closeDetails).focus({ preventScroll: true }), 120);
}
function closeDetails({ restoreFocus = true } = {}) {
  if (!dom.details.classList.contains("open")) return;
  dom.details.classList.remove("open");
  dom.app.classList.remove("details-open");
  dom.details.setAttribute("aria-hidden", "true");
  setInert(dom.details, true);
  dom.detailsTrigger.setAttribute("aria-expanded", "false");
  dom.openDetailsMobile?.setAttribute("aria-expanded", "false");
  syncDetailsAccessibility();
  setScrim();
  if (restoreFocus) {
    const fallback = dom.detailsTrigger.offsetParent ? dom.detailsTrigger : dom.modes.querySelector('[aria-selected="true"]');
    const triggerVisible = lastDetailsTrigger?.isConnected
      && lastDetailsTrigger.offsetParent
      && getComputedStyle(lastDetailsTrigger).visibility !== "hidden"
      && !lastDetailsTrigger.closest("[inert]");
    const target = triggerVisible ? lastDetailsTrigger : fallback;
    target?.focus({ preventScroll: true });
  }
  lastDetailsTrigger = null;
}

function focusableElements(container) {
  return [...container.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')]
    .filter(element => element.tabIndex >= 0 && element.offsetParent !== null && getComputedStyle(element).visibility !== "hidden");
}

function trapMobileDrawerFocus(event) {
  if (event.key !== "Tab" || !isMobile()) return false;
  const drawer = dom.details.classList.contains("open")
    ? dom.details
    : dom.catalog.classList.contains("open") ? dom.catalog : null;
  if (!drawer) return false;
  const focusable = focusableElements(drawer);
  if (!focusable.length) return false;
  const first = focusable[0], last = focusable[focusable.length - 1];
  const outside = !drawer.contains(document.activeElement);
  if (outside || (!event.shiftKey && document.activeElement === last) || (event.shiftKey && document.activeElement === first)) {
    event.preventDefault();
    (event.shiftKey && !outside ? last : first).focus({ preventScroll: true });
  }
  return true;
}

dom.openCatalog?.addEventListener("click", openCatalog);
dom.openDetailsMobile?.addEventListener("click", event => openDetails(event.currentTarget));
dom.detailsTrigger.addEventListener("click", event => openDetails(event.currentTarget));
dom.closeDetails.addEventListener("click", closeDetails);
dom.scrim.addEventListener("click", () => { closeCatalog(); closeDetails(); });
window.addEventListener("resize", syncResponsiveAccessibility);
document.addEventListener("keydown", event => {
  if (trapMobileDrawerFocus(event)) return;
  if (event.key === "Escape" && dom.details.classList.contains("open")) {
    event.preventDefault();
    closeDetails();
  } else if (event.key === "Escape" && isMobile() && dom.catalog.classList.contains("open")) {
    event.preventDefault();
    closeCatalog({ restoreFocus: true });
  }
});
syncResponsiveAccessibility();

dom.renderNoteToggle.addEventListener("click", () => {
  const expanded = dom.renderNote.classList.toggle("expanded");
  dom.renderNoteToggle.setAttribute("aria-expanded", String(expanded));
});

/* How to read the census chart: folded by default at every width. pad() sizes
   the plot area to clear this panel, so the instructions cost the chart their
   own height on a laptop as well as a phone. The legend is outside the fold,
   so the marker shapes stay decodable while it is closed.

   Once opened, it stays open: dataset.touched marks the choice as the
   visitor's rather than the layout's. */
function syncCensusBrief() {
  if (!dom.censusBrief || dom.censusBrief.dataset.touched) return;
  dom.censusBrief.hidden = true;
  dom.censusBriefToggle?.setAttribute("aria-expanded", "false");
}
dom.censusBriefToggle?.addEventListener("click", () => {
  const shown = dom.censusBrief.hidden;
  dom.censusBrief.hidden = !shown;
  dom.censusBrief.dataset.touched = "1";
  dom.censusBriefToggle.setAttribute("aria-expanded", String(shown));
  censusController?.resize();
});
window.addEventListener("resize", syncCensusBrief);
syncCensusBrief();

/* Two views of the same object, and the label has to say which one is on
   screen without the visitor having to ask. The interpretive model stays the
   default for an exhibit: it is the one that shows what kind of evidence there
   is. The front page opens on the computed view of Sagittarius A*, says so, and
   says it is not a photograph.

   Both descriptions name their own approximations. Neither claims to be a
   photograph, because neither is. */
/* The computed view's copy is per record, because the honest thing to say
   about it changes from record to record.

   The picture itself does not. A non-rotating black hole's lensed image is the
   same image at every mass: written in units of the horizon radius, the
   Schwarzschild solution has no mass left in it. That is not a shortcut in
   this renderer, it is the physics, and it is a better fact than any invented
   variation would be. What mass and distance really change is how large the
   thing would appear from here, which the catalog can answer for each record
   and which is the number below. */
const RENDER_NOTES = {
  interpretive: {
    label: "Interpretive 3D model",
    copy: record => `This is a teaching model, not a photograph, and not to scale. ${movingPart(record)}`
  },
  computed: {
    label: "Computed · Schwarzschild",
    copy: record => {
      const scale = computedScale(record);
      const shared = "Every pixel here is traced along a light path solved from the Schwarzschild solution, so the shadow, the Einstein ring and the distortion of the background stars are computed rather than drawn.";
      const universal = " Written in units of its own horizon, the bending is identical for every non-rotating black hole in the census: mass changes the scale, never the shape.";
      /* The disc is the one thing on screen that is this record's own, so what
         the note says about it has to change with the record. Drawing one where
         the catalog reports none would be an invention, and saying nothing
         about the absence would let it read as an oversight. */
      const disc = record?.environment?.disk
        ? " The accretion disc is this record's own: its temperature comes from the measured mass, and one side is far brighter than the other because the gas orbiting towards us is doing so at a good fraction of the speed of light. Its far side is the arc bent up over the top of the shadow."
        : " No accretion disc is drawn, because this record reports none detected.";
      const named = " It is still not a photograph: the black hole is treated as non-rotating, the background stars as infinitely distant, the disc's extent and its temperature scale are illustrative, and there is no motion blur.";
      const bound = record?.status === "mass-upper-limit"
        ? ` No black hole has been detected here: the mass is a published upper limit, so the size below is a bound on one and not a measurement of one.`
        : "";
      return shared + universal + bound + (scale ? ` For ${record.name || "this record"}, that shadow would be ${scale} across from Earth.` : "") + disc + named;
    }
  }
};

/* What the moving picture shows, and which part of it is made up. The parts are
   chosen in render/blackhole.js, and this has to say what it chose. */
function movingPart(record) {
  if (record?.kind === "merger-event") return "The two bodies close in the way gravitational waves make them, slowed down: the last turns really take a fraction of a second. Their sizes follow the published masses.";
  const { disk, companion } = record?.environment || {};
  if (companion && disk) return "The star circles the black hole and loses gas to it, which is how this one was found. The speeds are changed so you can watch.";
  if (companion) return "The star is on the orbit Gaia measured, sped up. The black hole gives off no light, so its pull on this star is the evidence.";
  if (record?.status === "mass-upper-limit") return "Nobody has found a black hole here. The broken circle is the largest one there could be, and the stars and gas around it are made up.";
  switch (record?.detectionMethod) {
    case "megamaser-dynamics": return "The bright points are clouds of water vapor. Radio telescopes timed clouds like these to weigh the black hole. Their places here are made up.";
    case "reverberation-mapping": return "When the middle flares, the gas around it lights up a little later. That delay is how this one was weighed. The clouds here are made up.";
    default: return disk
      ? "Gas and stars close to the black hole move faster, and that is how this one was weighed. The ones here are made up."
      : "Stars close to the black hole move faster, and that is how this one was weighed. The ones here are made up.";
  }
}

/* The one thing in the computed view that is genuinely this record's own: how
   wide its shadow would be on our sky, from the measured mass and distance.
   The shadow's radius is 3√3 GM/c², which is 2.598 horizon radii.

   Where the mass is a published upper limit rather than a detection, so is
   this: the sentence has to say "at most", because a bound run through an
   exact formula comes out an exact-looking number and stops looking like a
   bound. Policy item 7. */
function computedScale(record) {
  const radius = schwarzschildRadius(displayMass(record));
  const distanceLy = record.distanceLy?.value;
  if (!radius || !Number.isFinite(distanceLy) || distanceLy <= 0) return null;
  const microArcseconds = 2 * 2.598 * radius.value / (distanceLy * LIGHT_YEAR_KM) * 206264806247;
  const bounded = record.status === "mass-upper-limit" ? "at most " : "about ";
  if (microArcseconds >= 1) return `${bounded}${num(microArcseconds, microArcseconds < 10 ? 1 : 0)} microarcseconds`;
  if (microArcseconds >= 1e-3) return `${bounded}${num(microArcseconds * 1e3, 0)} nanoarcseconds`;
  return "far too small for any telescope built or planned";
}

/* A black hole that has not merged is one object with one horizon. A merger
   event is two, and then briefly neither, so a single static Schwarzschild
   picture would be a claim about it that is simply untrue. The computed view
   is withheld there rather than shown wrongly. */
function supportsComputedView(record) {
  return !!record && record.kind !== "merger-event";
}

/* Which view the visitor asked for. The renderer is told separately, in the
   frame loop, because the answer is also no whenever Object mode is not the
   one on screen: the computed view draws over the whole canvas and has no
   business doing that behind the census or the size sandbox. */
let lensingWanted = false;
/* Whether the visitor pressed the button, as opposed to arriving on the
   computed view from the front page. A choice carries over to the next exhibit;
   an arrival does not. */
let lensingChosen = false;

function setLensing(on) {
  lensingWanted = on && supportsComputedView(selected);
  const note = RENDER_NOTES[lensingWanted ? "computed" : "interpretive"];
  dom.renderNoteLabel.textContent = note.label;
  dom.renderNoteCopy.textContent = note.copy(selected);
  dom.lensingToggle.setAttribute("aria-pressed", String(lensingWanted));
  dom.lensingToggle.textContent = lensingWanted ? "Interpretive view" : "Computed view";
  dom.lensingToggle.hidden = !supportsComputedView(selected);
}

dom.lensingToggle.addEventListener("click", () => {
  lensingChosen = true;
  setLensing(dom.lensingToggle.getAttribute("aria-pressed") !== "true");
});

function selectRecord(record, options = {}) {
  selected = record;
  catalogController?.setSelected(record.id);
  censusController?.setSelected(record.id);
  renderHero(record, { kind: dom.heroKind, title: dom.heroTitle, subtitle: dom.heroSubtitle });
  renderDetail(record, {
    heading: dom.detailHeading, story: dom.story, uncertainty: dom.uncertainty, measurements: dom.measurements,
    radius: dom.radiusStory, evidence: dom.evidence, matters: dom.matters, sources: dom.sources
  });
  world?.exhibit.show(record);
  /* The computed view is per record now, so switching records has to refresh
     what it claims, and withdraw it entirely where it cannot be honest. */
  world?.lensing.setDisc({ present: !!record.environment?.disk, massSolar: displayMass(record)?.value });
  setLensing(lensingWanted && lensingChosen);
  dom.guideResponse.classList.remove("on");
  dom.guideResponse.innerHTML = "";
  lastGuideTask = null;
  dom.guideActions?.querySelectorAll("[data-guide]").forEach(button => button.setAttribute("aria-pressed", "false"));
  if (isMobile()) closeCatalog({ restoreFocus: dom.catalog.classList.contains("open") });
  /* An exhibit chosen from the catalog is an exhibit asked for, whichever view
     was open. Only the census used to give way, so the same click beside
     Scale or Learn changed the exhibit behind the panel and looked dead. */
  if (mode !== "object") setMode("object");
  if (options.openDetails) openDetails(undefined, options);
  writeRoute();
}

function setMode(next) {
  mode = next;
  dom.modes.querySelectorAll("button").forEach(button => {
    const active = button.dataset.mode === next;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
    button.tabIndex = active ? 0 : -1;
  });
  const censusOn = next === "census";
  const lessonOn = next === "lesson";
  const scaleOn = next === "scale";
  const judgeOn = next === "judge";
  const objectOn = next === "object";
  dom.stage.classList.toggle("census-mode", censusOn);
  dom.stage.classList.toggle("lesson-mode", lessonOn || scaleOn || judgeOn);
  dom.censusCanvas.classList.toggle("on", censusOn);
  dom.censusOverlay.classList.toggle("on", censusOn);
  dom.lesson.classList.toggle("on", lessonOn);
  dom.scale.classList.toggle("on", scaleOn);
  dom.judge.classList.toggle("on", judgeOn);
  dom.hero.classList.toggle("hidden", !objectOn);
  dom.renderNote.style.display = objectOn ? "block" : "none";
  dom.detailsTrigger.style.display = objectOn ? "flex" : "none";

  for (const [element, active] of [[dom.hero, objectOn], [dom.censusOverlay, censusOn], [dom.lesson, lessonOn], [dom.scale, scaleOn], [dom.judge, judgeOn]]) {
    element.setAttribute("aria-hidden", String(!active));
    element.inert = !active;
    if (active) element.removeAttribute("inert"); else element.setAttribute("inert", "");
  }
  dom.scene.setAttribute("aria-hidden", String(!objectOn));
  dom.censusCanvas.setAttribute("aria-hidden", String(!censusOn));
  dom.renderNote.inert = !objectOn;
  dom.detailsTrigger.inert = !objectOn;
  /* The exhibit's visibility is set in the frame loop, which is the only
     place that knows whether accurate mode is currently covering it. */
  if (censusOn) censusController?.activate(); else censusController?.deactivate();
  if (judgeOn) { dom.backToGame.hidden = true; judgeController.activate(wantedRound); } else judgeController.deactivate();
  wantedRound = null;
  if (lessonOn || scaleOn || judgeOn) closeDetails({ restoreFocus: false });
  writeRoute();
}

/* --- links --------------------------------------------------------------

   Every view and every exhibit has an address, kept in the hash because the
   site is static files with nothing behind them to answer a path:

     #census  #scale  #learn  #judge  #judge-4821  #gaia-bh21

   The address is replaced rather than pushed, so Back leaves the site as it
   always has instead of stepping through every exhibit looked at. Nothing is
   written until the visitor does something. */
const ROUTE_OF_MODE = { census: "census", scale: "scale", lesson: "learn" };
const MODE_OF_ROUTE = { census: "census", scale: "scale", learn: "lesson", judge: "judge" };
let routing = false;
let wantedRound = null;

function writeRoute() {
  if (!routing) return;
  const route = mode === "judge" ? (judgeController.seed ? `judge-${judgeController.seed}` : "judge")
    : ROUTE_OF_MODE[mode] || selected?.id;
  if (route && location.hash !== `#${route}`) history.replaceState(null, "", `#${route}`);
}

function readRoute() {
  const route = location.hash.slice(1);
  const round = /^judge-(\d{4})$/.exec(route);
  const next = round ? "judge" : Object.hasOwn(MODE_OF_ROUTE, route) ? MODE_OF_ROUTE[route] : null;
  const record = next ? null : records.find(item => item.id === route);
  /* Anything else, the skip link's own target included, is not ours. */
  if (!next && !record) return false;
  if (round) wantedRound = Number(round[1]);
  /* Followed from outside, an address is the first thing that happens, so there
     is no press for the focus to follow. */
  const quiet = !routing;
  if (dom.intro.classList.contains("on")) leaveIntro(next || "object", { quiet });
  else if (next) setMode(next);
  if (record) selectRecord(record, { openDetails: true, quiet });
  return true;
}
window.addEventListener("hashchange", () => { if (routing) readRoute(); });

function leaveIntro(nextMode, { quiet = false } = {}) {
  dom.intro.classList.remove("on");
  dom.stage.classList.remove("opening");
  dom.intro.setAttribute("aria-hidden", "true");
  dom.intro.inert = true;
  dom.intro.setAttribute("inert", "");
  /* Into the object, the picture on screen stays the one it was. Anywhere else
     the exhibit goes back to how it is normally met. */
  world?.leaveOpening(nextMode === "object" && !quiet);
  if (nextMode === "object" && !quiet) setLensing(true);
  setMode(nextMode);
  if (!quiet) dom.modes.querySelector(`[data-mode="${nextMode}"]`)?.focus({ preventScroll: true });
}

dom.intro.addEventListener("click", event => {
  const button = event.target.closest("[data-leave]"); if (button) leaveIntro(button.dataset.leave);
});

dom.modes.addEventListener("click", event => {
  const button = event.target.closest("[data-mode]");
  if (button) {
    if (dom.intro.classList.contains("on")) leaveIntro(button.dataset.mode);
    else setMode(button.dataset.mode);
  }
});
dom.modes.addEventListener("keydown", event => {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  const buttons = [...dom.modes.querySelectorAll("button")];
  const index = buttons.findIndex(button => button.dataset.mode === mode);
  const nextIndex = event.key === "Home" ? 0
    : event.key === "End" ? buttons.length - 1
      : (index + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
  const next = buttons[nextIndex];
  setMode(next.dataset.mode); next.focus();
});

const scaleController = createScale({
  presets: dom.scalePresets, amount: dom.scaleAmount, unit: dom.scaleUnit, slider: dom.scaleSlider,
  headline: dom.scaleHeadline, figure: dom.scaleFigure, facts: dom.scaleFacts, bridge: dom.scaleBridge
}, {
  onSelectRecord: record => { setMode("object"); selectRecord(record, { openDetails: true }); }
});

/* On a phone the exhibit covers the tabs, so the game needs its own way back. */
dom.backToGame.addEventListener("click", () => {
  setMode("judge");
  dom.modes.querySelector('[data-mode="judge"]')?.focus({ preventScroll: true });
});

const judgeController = createJudge({ panel: dom.judge, board: dom.judgeBoard }, {
  loadCases: loadGaiaCases,
  findExhibit: name => records.find(item => item.name === name),
  countBlackHoles: () => records.reduce((total, record) => total + blackHolesIn(record), 0),
  onOpenExhibit: name => {
    const record = records.find(item => item.name === name);
    if (!record) return;
    dom.backToGame.textContent = `Back to ${judgeController.waiting}`;
    dom.backToGame.hidden = false;
    selectRecord(record, { openDetails: true });
  },
  onGo: next => {
    setMode(next);
    dom.modes.querySelector(`[data-mode="${next}"]`)?.focus({ preventScroll: true });
  },
  onRoundChange: writeRoute
});

const lessonController = createLesson({
  topics: dom.learnTopics, status: dom.lessonStatus, sources: dom.lessonSources,
  progress: dom.lessonProgress, stepLabel: dom.lessonStepLabel, title: dom.lessonTitle, copy: dom.lessonCopy,
  example: dom.lessonExample, back: dom.lessonBack, next: dom.lessonNext,
  onFinish: () => { lessonController.reset(); setMode("object"); }
});

function runGuide(task) {
  if (!selected) return;
  const level = $("guide-level").value;
  const comparison = selected.featuredRole === "milky-way-center"
    ? records.find(record => record.id === "gaia-bh1")
    : records.find(record => record.featuredRole === "milky-way-center");
  lastGuideTask = task;
  renderGuide(dom.guideResponse, { record: selected, comparison, task, level });
  dom.guideActions?.querySelectorAll("[data-guide]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.guide === task));
  });
}
dom.guideActions?.addEventListener("click", event => {
  const button = event.target.closest("[data-guide]"); if (button) runGuide(button.dataset.guide);
});
// Changing the level re-answers the question already on screen rather than clearing it.
dom.guideLevel?.addEventListener("change", () => { if (lastGuideTask) runGuide(lastGuideTask); });

function startWorld() {
  const renderer = new THREE.WebGLRenderer({ canvas: dom.scene, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  /* A perspective camera's field of view is the vertical one, so a phone held
     upright leaves the horizontal field far narrower than the design assumes
     and the exhibit runs off both sides. Below square, the vertical field
     widens to hold the horizontal one where it sits on a square viewport. The
     cap is the point past which the perspective itself starts to look wrong.

     Both views follow this, the computed one because it rebuilds each pixel's
     ray from the camera's own projection matrix. */
  const BASE_FOV = 42;
  const camera = new THREE.PerspectiveCamera(BASE_FOV, 1, .05, 4000);
  /* Further out to begin with on a portrait screen. A phone held upright has
     far less room across than down, and the exhibit is as wide as it is tall,
     so the framing that suits a laptop puts the accretion disc off both sides
     at once. The visitor can still zoom to either end of the same range. */
  const portrait = window.innerHeight > window.innerWidth;
  const home = new THREE.Vector3(0, .15, portrait ? 11.4 : 8.6);
  /* The front page looks along the disc rather than down on it. That is the
     angle the bending shows best from: the far side of the disc, which should
     be hidden behind the black hole, stands up over the top of it. */
  const openingAt = new THREE.Vector3().setFromSphericalCoords(portrait ? 9.9 : 8.2, 106 * Math.PI / 180, 18 * Math.PI / 180);
  let opening = false;
  /* Leaving it takes a moment. Into the object, the camera first climbs back
     out to where the controls can take over. Anywhere else the picture is
     fading, and holds still until it has gone. */
  let climbing = false, fading = false;
  /* How far up the screen the black hole is held, as a share of its height. The
     front page raises it so that the words have the bottom to themselves. */
  let lift = 0;
  camera.position.copy(home);
  const controls = new OrbitControls(camera, dom.scene);
  controls.enableDamping = true; controls.dampingFactor = .08; controls.enablePan = false;
  controls.minDistance = 5.4; controls.maxDistance = 13; controls.rotateSpeed = .4; controls.zoomSpeed = .65;
  controls.target.set(0, 0, 0);

  scene.add(new THREE.AmbientLight(0xd8c8ad, .45));
  const key = new THREE.DirectionalLight(0xe6c68a, 1.2); key.position.set(-3, 4, 5); scene.add(key);
  const starfield = createStarfield(THREE, scene);
  const exhibit = createBlackHoleRenderer(THREE, scene);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const lensing = createLensingRenderer(THREE, {
    scene, camera, starfield
  });
  const drift = createDrift(THREE, { stage: dom.stage, reduceMotion });
  const fall = createFall(THREE, {
    scroll: dom.introScroll, dark: dom.introDark, readout: dom.fallReadout, distance: dom.fallDistance, time: dom.fallTime
  }, {
    lensing, camera, openingAt, reduceMotion,
    solarMasses: displayMass(selected || records.find(record => record.featuredRole === "milky-way-center"))?.value || 4.3e6,
    wideFov: () => camera.aspect < 1 ? 104 : 92
  });
  let baseFov = BASE_FOV;

  function resize() {
    const width = dom.stage.clientWidth, height = dom.stage.clientHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(height, 1);
    const halfBase = Math.tan(BASE_FOV * Math.PI / 360);
    camera.fov = baseFov = Math.min(68, 2 * Math.atan(halfBase / Math.min(1, camera.aspect)) * 180 / Math.PI);
    camera.updateProjectionMatrix();
    censusController?.resize();
  }
  window.addEventListener("resize", resize);
  new ResizeObserver(resize).observe(dom.stage);
  resize();

  function hold(dt) {
    const wide = dom.stage.clientWidth >= 768;
    /* Bent upwards, the disc is taller than the model is, and on a wide screen
       it reaches the exhibit's own title unless it sits a little lower. */
    if (opening || climbing) {
      camera.fov = fall.fov(baseFov);
      lift = fall.lift(wide ? .13 : .2);
      const { clientWidth: width, clientHeight: height } = dom.stage;
      camera.setViewOffset(width, height, 0, lift * height, width, height);
      return;
    }
    const wanted = wide && lensingWanted && mode === "object" ? -.08 : 0;
    if (lift === wanted) return;
    lift += (wanted - lift) * (1 - Math.exp(-dt * 7));
    if (Math.abs(lift - wanted) < .001) lift = wanted;
    const { clientWidth: width, clientHeight: height } = dom.stage;
    if (lift) camera.setViewOffset(width, height, 0, lift * height, width, height); else camera.clearViewOffset();
  }

  /* The computed view traces every pixel, and the front page now asks that of
     whatever phone turns up. One that cannot keep pace gets fewer pixels, a
     step at a time, rather than a slideshow. A long gap is a tab coming
     back, not a slow frame. */
  let slowest = 0, timed = 0, before = null, asGoodAsItGets = false;
  function easeOff(elapsed) {
    if (asGoodAsItGets || !lensing.covering || elapsed > 250) return;
    slowest += elapsed; timed += 1;
    if (timed < 45) return;
    const pace = slowest / timed, ratio = renderer.getPixelRatio();
    slowest = timed = 0;
    if (before && pace > before.pace * .88) {
      /* Fewer pixels did not help, so it was never the pixels: a phone saving
         its battery draws thirty frames a second whatever it is asked for. */
      renderer.setPixelRatio(before.ratio); asGoodAsItGets = true;
    } else if (pace > 24 && ratio > 1) {
      before = { pace, ratio };
      renderer.setPixelRatio(Math.max(1, ratio * .75));
    } else { before = null; return; }
    resize();
  }

  /* The same lean as the front page, in every view, on top of wherever the
     visitor has turned things to. The controls never hear about it. */
  const resting = new THREE.Vector3(), orbit = new THREE.Spherical();
  function leanFrom() {
    resting.copy(camera.position);
    orbit.setFromVector3(resting);
    orbit.theta -= drift.lean.x * .06;
    orbit.phi = Math.max(.05, Math.min(Math.PI - .05, orbit.phi + drift.lean.y * .04));
    camera.position.setFromSpherical(orbit);
    camera.lookAt(controls.target);
    camera.updateMatrixWorld();
  }

  /* Every exhibit is laid out to be seen from the starting place, and the front
     page leaves the camera somewhere else. The first teaching model after it
     brings the camera round, unless the visitor has already taken hold. */
  let astray = false;
  controls.addEventListener("start", () => { astray = false; });
  const here = new THREE.Spherical(), there = new THREE.Spherical().setFromVector3(home);
  function comeHome(dt) {
    if (!astray || lensingWanted || mode !== "object") return;
    const step = reduceMotion.matches ? 1 : 1 - Math.exp(-dt * 1.6);
    here.setFromVector3(camera.position);
    here.radius += (there.radius - here.radius) * step;
    here.theta += (there.theta - here.theta) * step;
    here.phi += (there.phi - here.phi) * step;
    camera.position.setFromSpherical(here);
    if (camera.position.distanceTo(home) < .01) { camera.position.copy(home); astray = false; }
  }

  /* Back to the lens and the distances that the controls know about. */
  function settleOutside() {
    lensing.from(null);
    camera.fov = baseFov; camera.updateProjectionMatrix();
  }

  let last = performance.now();
  function frame(now) {
    const elapsed = now - last;
    /* Never below zero. A frame is stamped with when it was due, and on a slow
       start that can be seconds before the clock above was first read. */
    const dt = Math.max(0, Math.min(.05, elapsed / 1000)); last = now;
    easeOff(elapsed);
    drift.update(dt);
    if (climbing && fall.out) { climbing = false; astray = true; settleOutside(); camera.position.copy(openingAt); }
    if (fading && !lensing.showing) { fading = false; settleOutside(); camera.position.copy(home); }
    const guided = opening || climbing;
    if (guided) fall.update(dt, drift);
    else if (!fading) { comeHome(dt); controls.update(); leanFrom(); }
    hold(dt);
    exhibit.update(dt);
    if (!reduceMotion.matches) starfield.update(dt);
    drift.pull(lensing, camera);
    lensing.setEnabled((lensingWanted || opening) && mode === "object");
    lensing.update(dt);
    /* Accurate mode draws the whole frame itself, so once its quad is opaque
       the starfield and the interpretive model behind it are wasted work. */
    starfield.group.visible = !lensing.covering;
    exhibit.setVisible(mode === "object" && !lensing.covering);
    renderer.render(scene, camera);
    if (!guided && !fading) camera.position.copy(resting);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    renderer, scene, camera, controls, exhibit, lensing, resize,
    open() {
      opening = true;
      climbing = fading = false;
      fall.reset();
      camera.position.copy(openingAt);
      lensing.arrive();
    },
    leaveOpening(stay) {
      if (!opening) return;
      opening = false;
      if (stay) { climbing = true; fall.leave(); } else fading = true;
    }
  };
}

async function boot() {
  try {
    dom.loadingStatus.textContent = "Loading the curated evidence";
    const payload = await loadCensus();
    records = payload.records;
    dom.recordCount.textContent = records.length;
    /* The catalog is rebuilt by scripts, so the headline numbers are counted
       from it rather than written into the page. */
    dom.introBlackHoleCount.textContent = records.reduce((total, record) => total + blackHolesIn(record), 0).toLocaleString("en-US");
    catalogController = createCatalog({ list: dom.list, search: dom.search, count: dom.resultCount, sort: dom.sort }, selectRecord);
    catalogController.setRecords(records);
    scaleController.setRecords(records);
    world = startWorld();
    censusController = createCensus({ canvas: dom.censusCanvas, tooltip: dom.censusTip, filters: dom.filters, coverage: dom.censusCoverage, tableBody: dom.censusTableBody, overlay: dom.censusOverlay }, records, record => selectRecord(record, { openDetails: true }));
    const initial = records.find(record => record.featuredRole === "milky-way-center") || records[0];
    selectRecord(initial);
    setMode("object");
    if (!readRoute()) world.open();
    routing = true;
    requestAnimationFrame(() => dom.loading.classList.add("gone"));
  } catch (error) {
    dom.loadingStatus.textContent = error?.message || "The exhibit could not start.";
    console.error(error);
  }
}

boot();
