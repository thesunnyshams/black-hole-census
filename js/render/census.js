import { allMasses, confidenceTier, formatDistanceShort, isBlackHole, natureLabel } from "../physics.js";
import { sigfmt } from "../util.js";

const COLORS = {
  "astrometry-radial-velocity": "#79af92",
  "x-ray-binary-dynamics": "#d4a45f",
  "stellar-orbits-eht": "#e1bd75",
  "gravitational-waves": "#9b86ad",
  "galaxy-centre-dynamics": "#7ba4c9",
  "megamaser-dynamics": "#5fb3ac",
  "reverberation-mapping": "#c98b90",
  "cluster-dynamics": "#bcb583"
};

/* Only black holes belong on a black-hole census. A merger's neutron star still
   appears in the exhibit and in the data table, but not as a point here. */
function plottableMasses(record) {
  return allMasses(record).filter(item => isBlackHole(item.nature) && Number.isFinite(item.measurement?.value));
}

export function createCensus(dom, records, onSelect) {
  const ctx = dom.canvas.getContext("2d");
  let active = false;
  let cssW = 0, cssH = 0, dpr = 1;
  let plotted = [];
  let selectedId = null;
  /* The point a finger has settled on: shown but not yet opened. */
  let settledId = null;
  /* Tier C is a population estimate rather than a claim about any one object,
     so it stays out of the default view and has to be asked for. */
  const filters = { method: "all", population: "all", confidence: "all", tier: "AB" };
  const coverage = dom.coverage || document.getElementById("census-coverage");
  const methods = [...new Set(records.map(record => record.detectionMethod))];

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"]/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character]);
  }

  function renderDataTable(visibleRecords) {
    if (!dom.tableBody) return;
    dom.tableBody.innerHTML = visibleRecords.flatMap(record => allMasses(record).map(item => {
      const mass = item.measurement?.display || `${item.measurement?.value ?? "Not published"} M☉`;
      const role = isBlackHole(item.nature) ? item.label : `${item.label} (${natureLabel(item.nature)})`;
      return `<tr>
        <th scope="row">${escapeHtml(record.name)}</th>
        <td>${escapeHtml(role)}</td>
        <td>${escapeHtml(mass)}</td>
        <td>${escapeHtml(formatDistanceShort(record))}</td>
        <td><button type="button" data-census-record="${escapeHtml(record.id)}" aria-label="Open ${escapeHtml(record.name)} exhibit">Open</button></td>
      </tr>`;
    })).join("");
  }

  /* `t` is only the chart's own breathing room above the highest gridline
     label. It used to be 230 and 270, which was not breathing room at all but
     a hard-coded guess at how far down the floating panel reached. pad() works
     that out from where the panel actually is now, and only when the panel is
     genuinely on top of the chart, so stacked on a phone this is all the top
     margin there is rather than 270 pixels of nothing. */
  const PAD = { l: 60, r: 25, t: 26, b: 68 };
  const mobilePad = { l: 50, r: 16, t: 22, b: 72 };
  const massValues = records.flatMap(record => plottableMasses(record).map(item => item.measurement.value));
  const distanceValues = records.map(record => record.distanceLy?.value).filter(Number.isFinite);
  const x0 = Math.log10(Math.min(...massValues) * .7);
  const x1 = Math.log10(Math.max(...massValues) * 1.8);
  const y0 = Math.log10(Math.min(...distanceValues) * .7);
  const y1 = Math.log10(Math.max(...distanceValues) * 1.6);

  function pad() {
    const base = cssW < 700 ? mobilePad : PAD;
    const canvasRect = dom.canvas.getBoundingClientRect();
    const overlayRect = dom.overlay?.getBoundingClientRect();
    if (!overlayRect) return base;

    /* Keep the plot clear of the panel, but only where the panel is actually
       on top of it. On a phone the two are stacked in a column now, and
       reserving room for something sitting above the canvas rather than over
       it pushed the whole plot into the bottom third of its own box. */
    const overlaps = overlayRect.bottom > canvasRect.top && overlayRect.top < canvasRect.bottom
      && overlayRect.right > canvasRect.left && overlayRect.left < canvasRect.right;
    if (!overlaps) return base;

    const overlayBottom = overlayRect.bottom - canvasRect.top + 28;
    return { ...base, t: Math.min(Math.max(base.t, Math.ceil(overlayBottom)), Math.max(base.t, cssH - 240)) };
  }
  function plotW() { const p = pad(); return cssW - p.l - p.r; }
  function plotH() { const p = pad(); return cssH - p.t - p.b; }
  function sx(value) { const p = pad(); return p.l + (Math.log10(value) - x0) / (x1 - x0) * plotW(); }
  function sy(value) { const p = pad(); return p.t + (1 - (Math.log10(value) - y0) / (y1 - y0)) * plotH(); }

  function filteredRecords() {
    return records.filter(record => {
      const methodMatch = filters.method === "all" || record.detectionMethod === filters.method;
      const populationMatch = filters.population === "all" || record.population === filters.population;
      const confidenceMatch = filters.confidence === "all" || confidenceTier(record) === filters.confidence;
      const tierMatch = filters.tier === "all" || filters.tier.includes(record.evidenceTier);
      return methodMatch && populationMatch && confidenceMatch && tierMatch;
    });
  }

  function resize() {
    const rect = dom.canvas.getBoundingClientRect();
    cssW = rect.width; cssH = rect.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    dom.canvas.width = Math.round(cssW * dpr); dom.canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function line(x1p, y1p, x2p, y2p, color, width = 1) {
    ctx.beginPath(); ctx.moveTo(x1p, y1p); ctx.lineTo(x2p, y2p); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
  }

  function limitArrow(x, y, direction, color) {
    const end = x + direction * 17;
    line(x, y - 5, x, y + 5, color, 1.2);
    line(x, y, end, y, color, 1.4);
    line(end, y, end - direction * 5, y - 4, color, 1.4);
    line(end, y, end - direction * 5, y + 4, color, 1.4);
  }

  function draw() {
    const visibleRecords = filteredRecords();
    renderDataTable(visibleRecords);
    if (!cssW) return;
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.fillStyle = "rgba(9, 9, 7, 0.94)";
    ctx.fillRect(0, 0, cssW, cssH);
    const p = pad(), w = plotW(), h = plotH();
    /* The mass axis now runs from a few solar masses to tens of billions, so it
       is one gridline per decade. Narrow viewports keep every line but label
       only every other one, which is the only way the labels stay readable. */
    const massTicks = [1, 10, 100, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10];
    const distanceTicks = [1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10];
    const sparseLabels = w < 520;
    ctx.font = "11px Avenir Next, sans-serif"; ctx.fillStyle = "rgba(207,196,177,.62)";
    ctx.textAlign = "center";
    for (const [index, tick] of massTicks.entries()) {
      if (Math.log10(tick) < x0 || Math.log10(tick) > x1) continue;
      const x = sx(tick); line(x, p.t, x, p.t + h, "rgba(205,188,159,.075)");
      if (sparseLabels && index % 2 === 1) continue;
      const label = tick >= 1e9 ? `${tick / 1e9}b` : tick >= 1e6 ? `${tick / 1e6}m` : tick >= 1e3 ? `${tick / 1e3}k` : String(tick);
      ctx.fillText(label, x, p.t + h + 20);
    }
    ctx.textAlign = "right";
    for (const tick of distanceTicks) {
      if (Math.log10(tick) < y0 || Math.log10(tick) > y1) continue;
      const y = sy(tick); line(p.l, y, p.l + w, y, "rgba(205,188,159,.075)");
      const label = tick >= 1e9 ? `${tick / 1e9}b` : tick >= 1e6 ? `${tick / 1e6}m` : `${tick / 1e3}k`;
      ctx.fillText(label, p.l - 9, y + 3);
    }
    ctx.textAlign = "center"; ctx.fillStyle = "rgba(224,214,195,.7)";
    ctx.fillText("black-hole mass estimate (solar masses, log scale)", p.l + w / 2, p.t + h + 46);
    ctx.save(); ctx.translate(15, p.t + h / 2); ctx.rotate(-Math.PI / 2); ctx.fillText("published distance estimate (light-years, log scale)", 0, 0); ctx.restore();

    plotted = [];
    for (const record of visibleRecords) {
      const distance = record.distanceLy?.value;
      if (!Number.isFinite(distance)) continue;
      const masses = plottableMasses(record);
      if (!masses.length) continue;
      const color = COLORS[record.detectionMethod] || "#b7ad9d";
      const y = sy(distance);
      const positions = masses.map(item => ({ item, x: sx(item.measurement.value) }));
      if (record.kind === "merger-event" && positions.length > 1) {
        line(Math.min(...positions.map(item => item.x)), y, Math.max(...positions.map(item => item.x)), y, "rgba(155,134,173,.42)", 1.2);
      }
      for (const position of positions) {
        const m = position.item.measurement;
        if (Number.isFinite(m.lower) && Number.isFinite(m.upper)) {
          line(sx(m.lower), y, sx(m.upper), y, color, 1.1);
          line(sx(m.lower), y - 3, sx(m.lower), y + 3, color, 1);
          line(sx(m.upper), y - 3, sx(m.upper), y + 3, color, 1);
        }
        if (m.qualifier === "lower-limit") limitArrow(position.x, y, 1, color);
        if (m.qualifier === "upper-limit") limitArrow(position.x, y, -1, color);
        ctx.beginPath(); ctx.arc(position.x, y, position.item.label === "Remnant" ? 5 : 3.6, 0, Math.PI * 2);
        ctx.fillStyle = color; ctx.fill();
        plotted.push({ record, x: position.x, y, color, item: position.item });
      }
    }

    if (coverage) {
      const plottedRecordCount = new Set(plotted.map(point => point.record.id)).size;
      const unknownCount = visibleRecords.length - plottedRecordCount;
      /* Say out loud how many exhibits the tier filter is holding back, so a
         smaller census never looks like a smaller universe. */
      const tierHidden = filters.tier === "all" ? 0 : records.filter(record => !filters.tier.includes(record.evidenceTier)).length;
      coverage.textContent = `${plottedRecordCount} of ${visibleRecords.length} exhibits plotted`
        + (unknownCount ? ` · ${unknownCount} omitted because distance is not published` : "")
        + (tierHidden ? ` · ${tierHidden} outside the selected evidence tier` : "");
    }

    const selected = plotted.filter(point => point.record.id === selectedId);
    for (const point of selected) {
      ctx.beginPath(); ctx.arc(point.x, point.y, 9, 0, Math.PI * 2); ctx.strokeStyle = "#efe2ca"; ctx.lineWidth = 1.6; ctx.stroke();
    }
    /* The point a tap has settled on, marked so the readout is visibly about
       something rather than floating over a crowd of identical dots. */
    for (const point of plotted.filter(point => point.record.id === settledId)) {
      ctx.beginPath(); ctx.arc(point.x, point.y, 13, 0, Math.PI * 2); ctx.strokeStyle = "#d6ad67"; ctx.lineWidth = 1.4; ctx.stroke();
    }
  }

  /* A fingertip is not a cursor. Fifteen pixels is a fair reach for a mouse
     the visitor can place exactly; a thumb covers rather more than that and
     cannot see what is underneath it. */
  function nearest(x, y, reach = 15) {
    let best = null, bestDistance = reach * reach;
    for (const point of plotted) {
      const distance = (point.x - x) ** 2 + (point.y - y) ** 2;
      if (distance < bestDistance) { bestDistance = distance; best = point; }
    }
    return best;
  }

  function pointerPosition(event) {
    const rect = dom.canvas.getBoundingClientRect();
    const source = event.touches?.[0] || event;
    return { x: source.clientX - rect.left, y: source.clientY - rect.top };
  }

  /* What a point says about itself. `settled` is a tap rather than a hover, so
     it names the action instead of describing one the visitor cannot perform:
     there is no such thing as hovering with a thumb. */
  function describe(point, settled) {
    const measurement = point.item?.measurement;
    const comparator = measurement?.qualifier === "lower-limit" ? "> " : measurement?.qualifier === "upper-limit" ? "< " : "";
    const component = point.record.kind === "merger-event" ? `${point.item.label} · ` : "";
    /* Several of these masses are limits recovered from a logarithm, so their
       raw value carries a dozen decimal places that mean nothing. The readout
       rounds to the significant figures the rest of the interface uses. */
    const mass = measurement?.value == null ? "?" : sigfmt(measurement.value);
    const detail = `${component}Mass ${comparator}${mass} M☉ · ${formatDistanceShort(point.record)}`;
    return `<strong>${point.record.name}</strong>${detail}`
      + (settled ? `<button type="button" class="census-tip-open">Open exhibit</button>` : " · click to open");
  }

  /* The tip is a sibling of the canvas, not a child of it, and on a phone the
     canvas is no longer pinned to the corner of the stage, so its own offset
     has to be added. On a laptop that offset is zero and this is what it always
     was. */
  function placeTip(pos, settled) {
    dom.tooltip.style.display = "block";
    dom.tooltip.style.pointerEvents = settled ? "auto" : "none";
    const width = settled ? 210 : 180, height = settled ? 108 : 70;
    const x = Math.max(0, Math.min(cssW - width, pos.x + 12));
    /* Above the finger where there is room, so the hand is not covering the
       thing it just asked about. */
    const y = settled && pos.y > height + 12 ? pos.y - height - 12 : Math.min(cssH - height, pos.y + 12);
    dom.tooltip.style.left = `${dom.canvas.offsetLeft + x}px`;
    dom.tooltip.style.top = `${dom.canvas.offsetTop + Math.max(0, y)}px`;
  }

  function clearTip() {
    dom.tooltip.style.display = "none";
    dom.tooltip.style.pointerEvents = "none";
    if (settledId) { settledId = null; draw(); }
  }

  let coarse = false;
  dom.canvas.addEventListener("pointerdown", event => { coarse = event.pointerType !== "mouse"; });

  dom.canvas.addEventListener("pointermove", event => {
    /* Hover only. A touch pointer emits this while dragging, and following it
       would tear down the readout the tap just put up. */
    if (!active || event.pointerType !== "mouse") return;
    const pos = pointerPosition(event), point = nearest(pos.x, pos.y);
    if (!point) { dom.tooltip.style.display = "none"; dom.canvas.style.cursor = "default"; return; }
    dom.tooltip.innerHTML = describe(point, false);
    placeTip(pos, false);
    dom.canvas.style.cursor = "pointer";
  });
  dom.canvas.addEventListener("pointerleave", () => { if (!settledId) dom.tooltip.style.display = "none"; });

  dom.canvas.addEventListener("click", event => {
    if (!active) return;
    const pos = pointerPosition(event), point = nearest(pos.x, pos.y, coarse ? 26 : 15);
    if (!point) { clearTip(); return; }

    /* A mouse can point at a thing and read it before deciding. A finger
       cannot, so the first tap answers what is under it and the second acts on
       that answer. Opening an exhibit on the first tap made 596 points into a
       minefield where the only feedback was being somewhere else. */
    if (!coarse || settledId === point.record.id) { onSelect(point.record); clearTip(); return; }
    settledId = point.record.id;
    dom.tooltip.innerHTML = describe(point, true);
    placeTip(pos, true);
    draw();
  });

  dom.tooltip.addEventListener("click", () => {
    const point = plotted.find(item => item.record.id === settledId);
    if (point) { onSelect(point.record); clearTip(); }
  });

  const labels = {
    "all": "All evidence",
    "astrometry-radial-velocity": "Stellar motion",
    "x-ray-binary-dynamics": "X-ray binaries",
    "stellar-orbits-eht": "Galactic center",
    "gravitational-waves": "Gravitational waves",
    "galaxy-centre-dynamics": "Galaxy-centre dynamics",
    "megamaser-dynamics": "Megamaser disks",
    "reverberation-mapping": "Reverberation mapping",
    "cluster-dynamics": "Star clusters"
  };
  dom.filters.innerHTML = `
    <fieldset class="method-filters"><legend>Evidence</legend>
      <div class="method-scroll">
        ${["all", ...methods].map(method => `<button type="button" data-filter="${method}" class="${method === "all" ? "active" : ""}" aria-pressed="${method === "all"}">${labels[method] || method}</button>`).join("")}
      </div>
    </fieldset>
    <label>Population
      <select data-filter-select="population">
        <option value="all">All types</option>
        <option value="dormant">Dormant</option>
        <option value="x-ray-binary">X-ray binary</option>
        <option value="intermediate-mass">Intermediate-mass</option>
        <option value="supermassive">Supermassive</option>
        <option value="gravitational-wave">Merger event</option>
      </select>
    </label>
    <label>Confidence
      <select data-filter-select="confidence">
        <option value="all">All records</option>
        <option value="supported">Confirmed / supported</option>
        <option value="candidate">Candidate / upper limit</option>
      </select>
    </label>
    <label>How the mass was found
      <select data-filter-select="tier">
        <option value="AB">Measured on the object (A + B)</option>
        <option value="A">A · direct only</option>
        <option value="B">B · calibrated only</option>
        <option value="C">C · statistical only</option>
        <option value="all">Everything, including estimates</option>
      </select>
    </label>`;
  dom.filters.addEventListener("click", event => {
    const button = event.target.closest("[data-filter]"); if (!button) return;
    filters.method = button.dataset.filter;
    dom.filters.querySelectorAll("[data-filter]").forEach(item => {
      const activeFilter = item === button;
      item.classList.toggle("active", activeFilter);
      item.setAttribute("aria-pressed", String(activeFilter));
    });
    draw();
  });
  dom.filters.addEventListener("change", event => {
    const select = event.target.closest("[data-filter-select]"); if (!select) return;
    filters[select.dataset.filterSelect] = select.value;
    draw();
  });
  dom.tableBody?.addEventListener("click", event => {
    const button = event.target.closest("[data-census-record]");
    if (!button) return;
    const record = records.find(item => item.id === button.dataset.censusRecord);
    if (record) onSelect(record);
  });

  if (dom.overlay && "ResizeObserver" in window) {
    /* The canvas is watched as well as the panel, because on a phone it is no
       longer the size of the stage: it is a block in a column whose height
       changes when the panel above it grows or folds away. */
    const watcher = new ResizeObserver(() => { if (active) resize(); });
    watcher.observe(dom.overlay);
    watcher.observe(dom.canvas);
  }

  return {
    resize,
    activate() { active = true; resize(); },
    deactivate() { active = false; dom.tooltip.style.display = "none"; },
    setSelected(id) { selectedId = id; draw(); }
  };
}
