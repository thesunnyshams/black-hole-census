import { allMasses, confidenceTier, formatDistanceShort, isBlackHole, methodGroup, natureLabel } from "../physics.js";
import { sigfmt } from "../util.js";

/* Method token names plus an sRGB fallback for each. The scale is defined in
   styles.css.

   Fallback rationale: assigning an unparseable colour to ctx.fillStyle is a
   no-op, leaving the previous fill in place. Without a fallback, an engine
   lacking oklch() in canvas would paint the chart in whatever was set last. */
const METHOD_TOKENS = {
  "astrometry-radial-velocity": ["--method-astrometry", "#6bc68e"],
  "x-ray-binary-dynamics": ["--method-xray", "#feac5f"],
  "stellar-orbits-eht": ["--method-eht", "#fff2c2"],
  "gravitational-waves": ["--method-waves", "#9a76d4"],
  "galaxy-centre-dynamics": ["--method-galaxy", "#b1d7fe"],
  "megamaser-dynamics": ["--method-maser", "#2cb3b3"],
  "reverberation-mapping": ["--method-reverb", "#bb565d"],
  "cluster-dynamics": ["--method-cluster", "#eae2d3"]
};

/* Marker half-widths. The remnant diamond is drawn rotated 45deg, so it is
   sized up to match the visual area of a square. */
const MARK = { measured: 3.3, limit: 3.7, remnant: 4.3 };

/* Probe context for testing colour-syntax support. */
const probe = document.createElement("canvas").getContext("2d");
function paintable(value, fallback) {
  if (!value) return fallback;
  probe.fillStyle = "#000000";
  probe.fillStyle = value;
  return probe.fillStyle === "#000000" ? fallback : value;
}

/* Resolves every canvas colour and font from the stylesheet, so the chart and
   the surrounding CSS stay on one set of values. */
function readPalette() {
  const styles = getComputedStyle(document.documentElement);
  const token = (name, fallback) => paintable(styles.getPropertyValue(name).trim(), fallback);
  const methods = {};
  for (const [method, [name, fallback]] of Object.entries(METHOD_TOKENS)) methods[method] = token(name, fallback);
  return {
    methods,
    unknown: token("--method-unknown", "#a29e96"),
    backdrop: paintable("oklch(9% 0.012 82 / .94)", "rgba(9, 9, 7, .94)"),
    grid: paintable("oklch(74% 0.02 80 / .085)", "rgba(205, 188, 159, .085)"),
    tick: paintable("oklch(74% 0.02 80 / .82)", "rgba(199, 187, 167, .82)"),
    axis: paintable("oklch(84% 0.021 82 / .8)", "rgba(221, 211, 193, .8)"),
    landmark: paintable("oklch(84% 0.021 82 / .55)", "rgba(221, 211, 193, .55)"),
    selected: paintable("oklch(93% 0.021 83)", "#efe2ca"),
    settled: paintable("oklch(78% 0.105 78)", "#d6ad67"),
    merger: paintable("oklch(71% 0.115 300 / .45)", "rgba(173, 145, 223, .45)"),
    fontData: styles.getPropertyValue("--font-data").trim() || "monospace",
    fontBody: styles.getPropertyValue("--font-body").trim() || "sans-serif",
    fontDisplay: styles.getPropertyValue("--font-display").trim() || "serif"
  };
}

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
  const methods = [...new Set(records.map(record => methodGroup(record.detectionMethod)))];
  const palette = readPalette();

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"]/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character]);
  }

  function renderDataTable(visibleRecords) {
    if (!dom.tableBody) return;
    if (!visibleRecords.length) {
      dom.tableBody.innerHTML = `<tr><td colspan="5" class="census-table-empty">No exhibit matches the current filters.</td></tr>`;
      return;
    }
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
  /* `r` clears the uncertainty bars on the widest exhibits, which run past the
     final gridline and were being cut off by the canvas edge. */
  const PAD = { l: 60, r: 38, t: 26, b: 68 };
  const mobilePad = { l: 50, r: 22, t: 22, b: 72 };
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
      const methodMatch = filters.method === "all" || methodGroup(record.detectionMethod) === filters.method;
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

  /* Marker vocabulary. Shape encodes the kind of mass claim, which gives the
     chart a second channel alongside the eight method colours and keeps the
     categories separable without relying on hue alone.

       solid square   mass measured on the object
       hollow square  limit only, drawn with a direction arrow
       diamond        merger remnant

     Coordinates are rounded so square edges land on device pixels; strokes
     take the extra half-pixel so they do not straddle two. */
  function squareMark(x, y, half, color) {
    const size = Math.round(half * 2);
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x - half), Math.round(y - half), size, size);
  }

  function hollowMark(x, y, half, color) {
    const size = Math.round(half * 2) - 1;
    ctx.strokeStyle = color; ctx.lineWidth = 1.25;
    ctx.strokeRect(Math.round(x - half) + .5, Math.round(y - half) + .5, size, size);
  }

  function diamondMark(x, y, half, color) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = color; ctx.fillRect(-half, -half, half * 2, half * 2);
    ctx.restore();
  }

  /* Uncertainty interval, drawn as a filled bar rather than a hairline with
     end ticks. At 3px it survives the density of the supermassive cluster,
     where 1px lines were being overdrawn by their own markers. */
  function intervalBar(xLo, xHi, y, color) {
    ctx.save();
    ctx.globalAlpha = .42;
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(Math.min(xLo, xHi)), Math.round(y) - 1, Math.max(Math.abs(xHi - xLo), 1), 3);
    ctx.restore();
  }

  /* Corner marks rather than a ring: they read against a dense field without
     adding a filled shape that could be mistaken for another data point. */
  function cropMarks(x, y, half, color, width) {
    const arm = 4;
    const left = Math.round(x - half) + .5, right = Math.round(x + half) - .5;
    const top = Math.round(y - half) + .5, bottom = Math.round(y + half) - .5;
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = "butt";
    ctx.beginPath();
    ctx.moveTo(left, top + arm); ctx.lineTo(left, top); ctx.lineTo(left + arm, top);
    ctx.moveTo(right - arm, top); ctx.lineTo(right, top); ctx.lineTo(right, top + arm);
    ctx.moveTo(right, bottom - arm); ctx.lineTo(right, bottom); ctx.lineTo(right - arm, bottom);
    ctx.moveTo(left + arm, bottom); ctx.lineTo(left, bottom); ctx.lineTo(left, bottom - arm);
    ctx.stroke();
  }

  /* Which populations make up each band of the mass axis. The three bands are
     named, not bounded: no threshold is drawn between them, because the
     project defines no mass boundary and scientific-policy item 9 states the
     census is not a representative sample, so a dividing rule would assert a
     limit the data does not establish. Each label is placed at the median
     mass of the records actually plotted under it, which describes the chart
     rather than making a claim about nature. */
  const BANDS = [
    { label: "stellar-mass", populations: ["dormant", "x-ray-binary", "gravitational-wave"] },
    { label: "intermediate", populations: ["intermediate-mass"] },
    { label: "supermassive", populations: ["supermassive"] }
  ];

  function drawBandLabels(p, w, h) {
    ctx.save();
    ctx.font = `10px ${palette.fontBody}`;
    ctx.fillStyle = palette.landmark;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    let lastRight = -Infinity;
    for (const band of BANDS) {
      const xs = plotted
        .filter(point => band.populations.includes(point.record.population))
        .map(point => point.x)
        .sort((a, b) => a - b);
      if (xs.length < 3) continue;
      const x = xs[Math.floor(xs.length / 2)];
      const text = band.label.toUpperCase();
      const half = ctx.measureText(text).width / 2 + 10;
      /* A label that would sit on the previous one says less than no label. */
      if (x - half < lastRight || x - half < p.l || x + half > p.l + w) continue;
      ctx.fillText(text, x, p.t - 8);
      line(x, p.t - 4, x, p.t + 4, palette.landmark, 1);
      lastRight = x + half;
    }
    ctx.restore();
  }

  /* The one object the brief singles out: it anchors the centre of the galaxy,
     and on a field of 596 identical marks it was a 3px square like any other.
     Named in the display face, the way the exhibit names it. */
  function drawAnchor(p, w, h) {
    const point = plotted.find(item => item.record.id === "sagittarius-a-star");
    if (!point || cssW < 700) return;
    const text = "Sagittarius A*";
    ctx.save();
    ctx.font = `italic 14px ${palette.fontDisplay}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    const width = ctx.measureText(text).width;
    /* Leader goes up and to the right, unless that would leave the plot. */
    const flip = point.x + 18 + width > p.l + w;
    const dx = flip ? -1 : 1;
    const endX = point.x + dx * 16, endY = point.y - 16;
    line(point.x + dx * 6, point.y - 6, endX, endY, palette.landmark, 1);
    line(endX, endY, endX + dx * 10, endY, palette.landmark, 1);
    ctx.fillStyle = palette.selected;
    ctx.fillText(text, flip ? endX - 14 - width : endX + 14, endY + 4);
    ctx.restore();
  }

  /* Every filter combination is reachable, and several of them match nothing:
     tier C is empty in the current snapshot, and most method/population pairs
     do not co-occur. Without this the canvas simply went blank, which reads as
     a chart that broke rather than a question with no answers. */
  function drawEmptyState(p, w, h) {
    /* Name the selected value rather than the control's title: "how the mass
       was found" does not fit inside a sentence, and the option the visitor
       actually picked is the thing they need to change. */
    const chosen = key => {
      const select = dom.filters.querySelector(`[data-filter-select="${key}"]`);
      return select?.selectedOptions?.[0]?.textContent?.trim();
    };
    const active = [
      filters.method !== "all" && (labels[filters.method] || filters.method),
      filters.population !== "all" && chosen("population"),
      filters.confidence !== "all" && chosen("confidence"),
      filters.tier !== "AB" && filters.tier !== "all" && chosen("tier")
    ].filter(Boolean);

    const reason = active.length === 1
      ? `Nothing in the census is filed under “${active[0]}”.`
      : active.length
        ? `No exhibit matches all ${active.length} of these filters at once.`
        : "No exhibit is available to plot.";
    const recovery = active.length === 1
      ? "Pick another option, or reset it to bring the census back."
      : "Widen or reset one of them to bring the census back.";

    const cx = p.l + w / 2, cy = p.t + h / 2;
    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = palette.axis;
    ctx.font = `italic 17px ${palette.fontDisplay}`;
    ctx.fillText(reason, cx, cy - 6);
    ctx.fillStyle = palette.landmark;
    ctx.font = `12px ${palette.fontBody}`;
    ctx.fillText(recovery, cx, cy + 18);
    ctx.restore();
  }

  function markerFor(item) {
    if (item.label === "Remnant") return "remnant";
    const qualifier = item.measurement?.qualifier;
    return qualifier === "lower-limit" || qualifier === "upper-limit" ? "limit" : "measured";
  }

  function drawMark(kind, x, y, color) {
    if (kind === "remnant") diamondMark(x, y, MARK.remnant, color);
    else if (kind === "limit") hollowMark(x, y, MARK.limit, color);
    else squareMark(x, y, MARK.measured, color);
  }

  function draw() {
    const visibleRecords = filteredRecords();
    renderDataTable(visibleRecords);
    if (!cssW) return;
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.fillStyle = palette.backdrop;
    ctx.fillRect(0, 0, cssW, cssH);
    const p = pad(), w = plotW(), h = plotH();
    /* The mass axis now runs from a few solar masses to tens of billions, so it
       is one gridline per decade. Narrow viewports keep every line but label
       only every other one, which is the only way the labels stay readable. */
    const massTicks = [1, 10, 100, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10];
    const distanceTicks = [1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10];
    const sparseLabels = w < 520;
    /* Tick values are measurements, so they are set in the data face; axis
       titles are prose and stay in the body face. Both were previously a
       hard-coded Avenir stack at .62 alpha, below the 4.5:1 floor. */
    ctx.font = `11px ${palette.fontData}`; ctx.fillStyle = palette.tick;
    ctx.textAlign = "center";
    for (const [index, tick] of massTicks.entries()) {
      if (Math.log10(tick) < x0 || Math.log10(tick) > x1) continue;
      const x = sx(tick); line(x, p.t, x, p.t + h, palette.grid);
      if (sparseLabels && index % 2 === 1) continue;
      const label = tick >= 1e9 ? `${tick / 1e9}b` : tick >= 1e6 ? `${tick / 1e6}m` : tick >= 1e3 ? `${tick / 1e3}k` : String(tick);
      ctx.fillText(label, x, p.t + h + 21);
    }
    ctx.textAlign = "right";
    for (const tick of distanceTicks) {
      if (Math.log10(tick) < y0 || Math.log10(tick) > y1) continue;
      const y = sy(tick); line(p.l, y, p.l + w, y, palette.grid);
      const label = tick >= 1e9 ? `${tick / 1e9}b` : tick >= 1e6 ? `${tick / 1e6}m` : `${tick / 1e3}k`;
      ctx.fillText(label, p.l - 10, y + 3.5);
    }
    ctx.textAlign = "center"; ctx.fillStyle = palette.axis; ctx.font = `12px ${palette.fontBody}`;
    ctx.fillText("black-hole mass estimate (solar masses, log scale)", p.l + w / 2, p.t + h + 48);
    ctx.save(); ctx.translate(16, p.t + h / 2); ctx.rotate(-Math.PI / 2); ctx.fillText("published distance estimate (light-years, log scale)", 0, 0); ctx.restore();

    plotted = [];
    for (const record of visibleRecords) {
      const distance = record.distanceLy?.value;
      if (!Number.isFinite(distance)) continue;
      const masses = plottableMasses(record);
      if (!masses.length) continue;
      const color = palette.methods[methodGroup(record.detectionMethod)] || palette.unknown;
      const y = sy(distance);
      const positions = masses.map(item => ({ item, x: sx(item.measurement.value) }));
      if (record.kind === "merger-event" && positions.length > 1) {
        line(Math.min(...positions.map(item => item.x)), y, Math.max(...positions.map(item => item.x)), y, palette.merger, 1.2);
      }
      for (const position of positions) {
        const m = position.item.measurement;
        if (Number.isFinite(m.lower) && Number.isFinite(m.upper)) intervalBar(sx(m.lower), sx(m.upper), y, color);
        if (m.qualifier === "lower-limit") limitArrow(position.x, y, 1, color);
        if (m.qualifier === "upper-limit") limitArrow(position.x, y, -1, color);
        const marker = markerFor(position.item);
        drawMark(marker, position.x, y, color);
        plotted.push({ record, x: position.x, y, color, item: position.item, marker });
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

    if (!plotted.length) drawEmptyState(p, w, h);
    drawBandLabels(p, w, h);
    drawAnchor(p, w, h);

    for (const point of plotted.filter(point => point.record.id === selectedId)) {
      cropMarks(point.x, point.y, 9, palette.selected, 1.5);
    }
    /* The point a tap has settled on, marked so the readout is attached to a
       visible target rather than floating over an undifferentiated cluster. */
    for (const point of plotted.filter(point => point.record.id === settledId)) {
      cropMarks(point.x, point.y, 13, palette.settled, 1.4);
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
    const method = labels[methodGroup(point.record.detectionMethod)] || point.record.detectionMethod;
    return `<strong>${escapeHtml(point.record.name)}</strong>${escapeHtml(detail)}`
      + `<span class="tip-method">${escapeHtml(method)}</span>`
      + (settled ? `<button type="button" class="census-tip-open">Open exhibit</button>` : `<span class="tip-hint">Click to open</span>`);
  }

  /* The tip is a sibling of the canvas, not a child of it, and on a phone the
     canvas is no longer pinned to the corner of the stage, so its own offset
     has to be added. On a laptop that offset is zero and this is what it always
     was. */
  function placeTip(pos, settled, accent) {
    dom.tooltip.style.display = "block";
    dom.tooltip.style.pointerEvents = settled ? "auto" : "none";
    dom.tooltip.style.setProperty("--tip-accent", accent);
    /* Allows for the method line the readout now carries below the figures. */
    const width = settled ? 214 : 190, height = settled ? 126 : 88;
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
    placeTip(pos, false, point.color);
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
    placeTip(pos, true, point.color);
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
        ${["all", ...methods].map(method => {
          /* The swatch is what makes this rail the chart's colour key. */
          const token = METHOD_TOKENS[method]?.[0];
          const swatch = method === "all" ? "var(--bone-300)" : token ? `var(${token})` : "var(--method-unknown)";
          return `<button type="button" data-filter="${escapeHtml(method)}" style="--swatch: ${swatch}" class="${method === "all" ? "active" : ""}" aria-pressed="${method === "all"}">${escapeHtml(labels[method] || method)}</button>`;
        }).join("")}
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
