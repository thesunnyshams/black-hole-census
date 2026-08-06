import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { loadCensus } from "./data.js";
import { blackHolesIn } from "./physics.js";
import { createStarfield } from "./render/starfield.js";
import { createBlackHoleRenderer } from "./render/blackhole.js";
import { createCensus } from "./render/census.js";
import { createCatalog } from "./ui/list.js";
import { renderDetail, renderHero } from "./ui/detail.js";
import { createLesson } from "./ui/lesson.js";
import { createScale } from "./ui/scale.js";
import { renderGuide } from "./ui/guide.js";

const $ = id => document.getElementById(id);
const dom = {
  app: $("app"), stage: $("main-content"), scene: $("scene"), censusCanvas: $("census"), censusTip: $("census-tip"),
  intro: $("intro"), startLesson: $("start-lesson"), exploreCensus: $("explore-census"), exploreObject: $("explore-object"),
  catalog: $("catalog"), openCatalog: $("open-catalog"), list: $("object-list"), search: $("search"),
  resultCount: $("result-count"), recordCount: $("record-count"), sort: $("sort-toggle"),
  introExhibitCount: $("intro-exhibit-count"), introBlackHoleCount: $("intro-black-hole-count"),
  details: $("detail-panel"), openDetailsMobile: $("open-details"), detailsTrigger: $("details-trigger"), closeDetails: $("close-details"),
  scrim: $("scrim"), modes: $("modes"), loading: $("loading"), loadingStatus: $("loading-status"),
  hero: $("hero-label"), heroKind: $("object-kind"), heroTitle: $("object-title"), heroSubtitle: $("object-subtitle"),
  detailHeading: $("detail-heading"), uncertainty: $("uncertainty-callout"), measurements: $("measurements"),
  radiusStory: $("radius-story"), evidence: $("evidence-summary"), matters: $("why-matters"), sources: $("source-links"),
  renderNote: $("render-note"), renderNoteToggle: $("render-note-toggle"),
  censusOverlay: $("census-overlay"), censusCoverage: $("census-coverage"), censusTableBody: $("census-table-body"), filters: $("filter-row"), lesson: $("lesson"),
  scale: $("scale"), scalePresets: $("scale-presets"), scaleAmount: $("scale-amount"), scaleUnit: $("scale-unit"),
  scaleSlider: $("scale-slider"), scaleHeadline: $("scale-headline"), scaleFigure: $("scale-figure"),
  scaleFacts: $("scale-facts"), scaleBridge: $("scale-bridge"),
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
function openDetails(trigger = document.activeElement) {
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
  if (!wasOpen) window.setTimeout(() => dom.closeDetails.focus({ preventScroll: true }), 120);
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

function selectRecord(record, options = {}) {
  selected = record;
  catalogController?.setSelected(record.id);
  censusController?.setSelected(record.id);
  renderHero(record, { kind: dom.heroKind, title: dom.heroTitle, subtitle: dom.heroSubtitle });
  renderDetail(record, {
    heading: dom.detailHeading, uncertainty: dom.uncertainty, measurements: dom.measurements,
    radius: dom.radiusStory, evidence: dom.evidence, matters: dom.matters, sources: dom.sources
  });
  world?.exhibit.show(record);
  dom.guideResponse.classList.remove("on");
  dom.guideResponse.innerHTML = "";
  lastGuideTask = null;
  dom.guideActions?.querySelectorAll("[data-guide]").forEach(button => button.setAttribute("aria-pressed", "false"));
  if (isMobile()) closeCatalog({ restoreFocus: dom.catalog.classList.contains("open") });
  if (mode === "census") setMode("object");
  if (options.openDetails) openDetails();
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
  const objectOn = next === "object";
  dom.stage.classList.toggle("census-mode", censusOn);
  dom.stage.classList.toggle("lesson-mode", lessonOn || scaleOn);
  dom.censusCanvas.classList.toggle("on", censusOn);
  dom.censusOverlay.classList.toggle("on", censusOn);
  dom.lesson.classList.toggle("on", lessonOn);
  dom.scale.classList.toggle("on", scaleOn);
  dom.hero.classList.toggle("hidden", !objectOn);
  dom.renderNote.style.display = objectOn ? "block" : "none";
  dom.detailsTrigger.style.display = objectOn ? "flex" : "none";

  for (const [element, active] of [[dom.hero, objectOn], [dom.censusOverlay, censusOn], [dom.lesson, lessonOn], [dom.scale, scaleOn]]) {
    element.setAttribute("aria-hidden", String(!active));
    element.inert = !active;
    if (active) element.removeAttribute("inert"); else element.setAttribute("inert", "");
  }
  dom.scene.setAttribute("aria-hidden", String(!objectOn));
  dom.censusCanvas.setAttribute("aria-hidden", String(!censusOn));
  dom.renderNote.inert = !objectOn;
  dom.detailsTrigger.inert = !objectOn;
  world?.exhibit.setVisible(objectOn);
  if (censusOn) censusController?.activate(); else censusController?.deactivate();
  if (lessonOn || scaleOn) closeDetails({ restoreFocus: false });
}

function leaveIntro(nextMode) {
  dom.intro.classList.remove("on");
  dom.intro.setAttribute("aria-hidden", "true");
  dom.intro.inert = true;
  dom.intro.setAttribute("inert", "");
  setMode(nextMode);
  dom.modes.querySelector(`[data-mode="${nextMode}"]`)?.focus({ preventScroll: true });
}

dom.startLesson.addEventListener("click", () => leaveIntro("lesson"));
dom.exploreCensus.addEventListener("click", () => leaveIntro("census"));
dom.exploreObject.addEventListener("click", () => leaveIntro("object"));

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
  const camera = new THREE.PerspectiveCamera(42, 1, .05, 4000);
  camera.position.set(0, .15, 8.6);
  const controls = new OrbitControls(camera, dom.scene);
  controls.enableDamping = true; controls.dampingFactor = .08; controls.enablePan = false;
  controls.minDistance = 5.4; controls.maxDistance = 13; controls.rotateSpeed = .4; controls.zoomSpeed = .65;
  controls.target.set(0, 0, 0);

  scene.add(new THREE.AmbientLight(0xd8c8ad, .45));
  const key = new THREE.DirectionalLight(0xe6c68a, 1.2); key.position.set(-3, 4, 5); scene.add(key);
  const starfield = createStarfield(THREE, scene);
  const exhibit = createBlackHoleRenderer(THREE, scene);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function resize() {
    const width = dom.stage.clientWidth, height = dom.stage.clientHeight;
    renderer.setSize(width, height, false); camera.aspect = width / Math.max(height, 1); camera.updateProjectionMatrix();
    censusController?.resize();
  }
  window.addEventListener("resize", resize);
  new ResizeObserver(resize).observe(dom.stage);
  resize();

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    controls.update();
    exhibit.update(dt);
    if (!reduceMotion.matches) starfield.update(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { renderer, scene, camera, controls, exhibit, resize };
}

async function boot() {
  try {
    dom.loadingStatus.textContent = "Loading the curated evidence";
    const payload = await loadCensus();
    records = payload.records;
    dom.recordCount.textContent = records.length;
    /* The catalog is rebuilt by scripts, so the headline numbers are counted
       from it rather than written into the page. */
    dom.introExhibitCount.textContent = records.length.toLocaleString("en-US");
    dom.introBlackHoleCount.textContent = records.reduce((total, record) => total + blackHolesIn(record), 0).toLocaleString("en-US");
    catalogController = createCatalog({ list: dom.list, search: dom.search, count: dom.resultCount, sort: dom.sort }, selectRecord);
    catalogController.setRecords(records);
    scaleController.setRecords(records);
    world = startWorld();
    censusController = createCensus({ canvas: dom.censusCanvas, tooltip: dom.censusTip, filters: dom.filters, coverage: dom.censusCoverage, tableBody: dom.censusTableBody, overlay: dom.censusOverlay }, records, record => selectRecord(record, { openDetails: true }));
    const initial = records.find(record => record.featuredRole === "milky-way-center") || records[0];
    selectRecord(initial);
    setMode("object");
    requestAnimationFrame(() => dom.loading.classList.add("gone"));
  } catch (error) {
    dom.loadingStatus.textContent = error?.message || "The exhibit could not start.";
    console.error(error);
  }
}

boot();
