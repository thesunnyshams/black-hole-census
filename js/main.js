import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { loadCensus } from "./data.js";
import { createStarfield } from "./render/starfield.js";
import { createBlackHoleRenderer } from "./render/blackhole.js";
import { createCensus } from "./render/census.js";
import { createCatalog } from "./ui/list.js";
import { renderDetail, renderHero } from "./ui/detail.js";
import { createLesson } from "./ui/lesson.js";

const $ = id => document.getElementById(id);
const dom = {
  app: $("app"), stage: $("main-content"), scene: $("scene"), censusCanvas: $("census"), censusTip: $("census-tip"),
  intro: $("intro"), startLesson: $("start-lesson"), exploreCensus: $("explore-census"), exploreObject: $("explore-object"),
  catalog: $("catalog"), openCatalog: $("open-catalog"), list: $("object-list"), search: $("search"),
  resultCount: $("result-count"), recordCount: $("record-count"), sort: $("sort-toggle"),
  details: $("detail-panel"), openDetailsMobile: $("open-details"), detailsTrigger: $("details-trigger"), closeDetails: $("close-details"),
  scrim: $("scrim"), modes: $("modes"), loading: $("loading"), loadingStatus: $("loading-status"),
  hero: $("hero-label"), heroKind: $("object-kind"), heroTitle: $("object-title"), heroSubtitle: $("object-subtitle"),
  detailHeading: $("detail-heading"), uncertainty: $("uncertainty-callout"), measurements: $("measurements"),
  radiusStory: $("radius-story"), evidence: $("evidence-summary"), matters: $("why-matters"), sources: $("source-links"),
  renderNote: $("render-note"), renderNoteToggle: $("render-note-toggle"),
  censusOverlay: $("census-overlay"), censusCoverage: $("census-coverage"), filters: $("filter-row"), lesson: $("lesson"),
  learnTopics: $("learn-topics"), lessonStatus: $("lesson-status"), lessonSources: $("lesson-sources"),
  lessonProgress: $("lesson-progress"), lessonStepLabel: $("lesson-step-label"), lessonTitle: $("lesson-title"),
  lessonCopy: $("lesson-copy"), lessonExample: $("lesson-example"), lessonBack: $("lesson-back"), lessonNext: $("lesson-next"),
  guideResponse: $("guide-response")
};

let records = [];
let selected = null;
let mode = "object";
let catalogController = null;
let censusController = null;
let world = null;
let lastDetailsTrigger = null;

function isMobile() { return window.matchMedia("(max-width: 47.99rem)").matches; }

function setScrim() {
  const on = isMobile() && (dom.catalog.classList.contains("open") || dom.details.classList.contains("open"));
  dom.scrim.classList.toggle("on", on);
}

function openCatalog() {
  dom.catalog.classList.add("open"); dom.openCatalog?.setAttribute("aria-expanded", "true"); setScrim();
}
function closeCatalog() {
  dom.catalog.classList.remove("open"); dom.openCatalog?.setAttribute("aria-expanded", "false"); setScrim();
}
function openDetails(trigger = document.activeElement) {
  const wasOpen = dom.details.classList.contains("open");
  if (!wasOpen && trigger instanceof HTMLElement && !dom.details.contains(trigger)) lastDetailsTrigger = trigger;
  dom.details.inert = false;
  dom.details.removeAttribute("inert");
  dom.details.setAttribute("aria-hidden", "false");
  dom.details.classList.add("open");
  dom.app.classList.add("details-open");
  dom.detailsTrigger.setAttribute("aria-expanded", "true");
  dom.openDetailsMobile?.setAttribute("aria-expanded", "true");
  setScrim();
  if (!wasOpen) window.setTimeout(() => dom.closeDetails.focus({ preventScroll: true }), 120);
}
function closeDetails({ restoreFocus = true } = {}) {
  if (!dom.details.classList.contains("open")) return;
  dom.details.classList.remove("open");
  dom.app.classList.remove("details-open");
  dom.details.setAttribute("aria-hidden", "true");
  dom.details.inert = true;
  dom.details.setAttribute("inert", "");
  dom.detailsTrigger.setAttribute("aria-expanded", "false");
  dom.openDetailsMobile?.setAttribute("aria-expanded", "false");
  setScrim();
  if (restoreFocus) {
    const fallback = dom.detailsTrigger.offsetParent ? dom.detailsTrigger : dom.modes.querySelector('[aria-selected="true"]');
    const target = lastDetailsTrigger?.isConnected && lastDetailsTrigger.offsetParent ? lastDetailsTrigger : fallback;
    target?.focus({ preventScroll: true });
  }
  lastDetailsTrigger = null;
}

dom.openCatalog?.addEventListener("click", openCatalog);
dom.openDetailsMobile?.addEventListener("click", event => openDetails(event.currentTarget));
dom.detailsTrigger.addEventListener("click", event => openDetails(event.currentTarget));
dom.closeDetails.addEventListener("click", closeDetails);
dom.scrim.addEventListener("click", () => { closeCatalog(); closeDetails(); });
window.addEventListener("resize", setScrim);
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && dom.details.classList.contains("open")) {
    event.preventDefault();
    closeDetails();
  }
});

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
  if (isMobile()) closeCatalog();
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
  dom.stage.classList.toggle("census-mode", censusOn);
  dom.stage.classList.toggle("lesson-mode", lessonOn);
  dom.censusCanvas.classList.toggle("on", censusOn);
  dom.censusOverlay.classList.toggle("on", censusOn);
  dom.lesson.classList.toggle("on", lessonOn);
  dom.hero.classList.toggle("hidden", next !== "object");
  dom.renderNote.style.display = next === "object" ? "block" : "none";
  dom.detailsTrigger.style.display = next === "object" ? "flex" : "none";
  world?.exhibit.setVisible(!censusOn);
  if (censusOn) censusController?.activate(); else censusController?.deactivate();
  if (lessonOn) closeDetails({ restoreFocus: false });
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
  if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
  const buttons = [...dom.modes.querySelectorAll("button")];
  const index = buttons.findIndex(button => button.dataset.mode === mode);
  const direction = event.key === "ArrowRight" ? 1 : -1;
  const next = buttons[(index + direction + buttons.length) % buttons.length];
  setMode(next.dataset.mode); next.focus();
});

const lessonController = createLesson({
  topics: dom.learnTopics, status: dom.lessonStatus, sources: dom.lessonSources,
  progress: dom.lessonProgress, stepLabel: dom.lessonStepLabel, title: dom.lessonTitle, copy: dom.lessonCopy,
  example: dom.lessonExample, back: dom.lessonBack, next: dom.lessonNext,
  onFinish: () => { lessonController.reset(); setMode("object"); }
});

function reviewedFallback(task) {
  const responses = {
    detect: `<strong>Reviewed demo response.</strong> ${selected.evidenceSummary}`,
    compare: `<strong>Reviewed demo response.</strong> ${selected.name} is ${selected.population === "supermassive" ? "millions of times more massive than the nearby stellar-mass systems" : "part of the stellar-mass or merger population"}. Open Census to see that contrast on logarithmic axes.`,
    quiz: `<strong>Quick check:</strong> Which clue is most important here—stellar motion, X-rays, horizon-scale radio imaging, or a gravitational-wave chirp? Use the “Detection evidence” paragraph to test your answer.`
  };
  return `${responses[task] || responses.detect}<br><small>Reviewed fallback: the live GPT-5.6 guide was unavailable, so this response uses only the selected record.</small>`;
}

async function runGuide(task) {
  if (!selected) return;
  dom.guideResponse.classList.add("on");
  dom.guideResponse.classList.add("loading");
  dom.guideResponse.textContent = "The guide is reading this exhibit…";
  const level = $("guide-level").value;
  const comparison = selected.featuredRole === "milky-way-center"
    ? records.find(record => record.id === "gaia-bh1")
    : records.find(record => record.featuredRole === "milky-way-center");
  try {
    const response = await fetch("./api/guide", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ recordId: selected.id, compareId: comparison?.id, task, level })
    });
    const payload = await response.json();
    if (!response.ok || !payload.text) throw new Error(payload.error || "Guide unavailable");
    dom.guideResponse.textContent = payload.text;
    if (payload.demo) dom.guideResponse.insertAdjacentHTML("beforeend", "<br><small>Reviewed fallback mode</small>");
  } catch (error) {
    dom.guideResponse.innerHTML = reviewedFallback(task);
  } finally {
    dom.guideResponse.classList.remove("loading");
  }
}
document.querySelector(".guide-actions").addEventListener("click", event => {
  const button = event.target.closest("[data-guide]"); if (button) runGuide(button.dataset.guide);
});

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
    catalogController = createCatalog({ list: dom.list, search: dom.search, count: dom.resultCount, sort: dom.sort }, selectRecord);
    catalogController.setRecords(records);
    world = startWorld();
    censusController = createCensus({ canvas: dom.censusCanvas, tooltip: dom.censusTip, filters: dom.filters, coverage: dom.censusCoverage, overlay: dom.censusOverlay }, records, record => selectRecord(record, { openDetails: true }));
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
