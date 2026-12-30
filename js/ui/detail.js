import { allMasses, displayMass, evidenceTier, formatRadius, isBlackHole, natureLabel, populationLabel, radiusFact, schwarzschildRadius, statusLabel } from "../physics.js";
import { story } from "./story.js";

function originLabel(origin) {
  return ({
    "published-observation": "Published estimate",
    "model-inferred": "Model-inferred",
    "derived-from-parallax": "Derived from parallax",
    derived: "Derived from mass"
  })[origin] || origin || "Published estimate";
}

function sourceName(record, measurement) {
  const id = measurement?.sourceIds?.[0];
  return record.sources?.find(source => source.id === id)?.label || "Curated source";
}

function measurementRow(label, measurement, record) {
  if (!measurement) return `<div class="measurement"><dt>${label}</dt><dd>Not published</dd></div>`;
  const hasRange = Number.isFinite(measurement.lower) && Number.isFinite(measurement.upper) && Number.isFinite(measurement.value);
  const spread = hasRange ? Math.max(measurement.value - measurement.lower, measurement.upper - measurement.value, 1e-12) : 1;
  const low = hasRange ? 50 - Math.min(42, (measurement.value - measurement.lower) / spread * 34) : 50;
  const high = hasRange ? 50 + Math.min(42, (measurement.upper - measurement.value) / spread * 34) : 50;
  return `<div class="measurement">
    <dt>${label}</dt>
    <dd>${measurement.display || measurement.value} <span class="provenance">${originLabel(measurement.origin)}</span>
      ${hasRange ? `<div class="uncertainty-bar" title="${measurement.intervalLabel || "Published interval"}"><span style="--low:${low}%;--high:${high}%"></span></div>` : ""}
      <small>${measurement.qualifier === "lower-limit" ? "Lower limit: the true value is larger" : measurement.qualifier === "upper-limit" ? "Upper limit: the true value is smaller" : measurement.intervalLabel || measurement.method || "Approximate value"} · ${sourceName(record, measurement)}</small>
    </dd>
  </div>`;
}

function radiusRow(label, mass) {
  const radius = schwarzschildRadius(mass);
  const limitCopy = mass?.qualifier === "lower-limit"
    ? "Lower bound; the true comparison radius is larger"
    : mass?.qualifier === "upper-limit"
      ? "Upper bound; the true comparison radius is smaller"
      : "Non-spinning comparison";
  return `<div class="measurement"><dt>${label}</dt><dd>${formatRadius(radius)} <span class="provenance derived">Derived from mass</span><small>${limitCopy} · rₛ = 2GM/c²</small></dd></div>`;
}

function headingName(record) {
  if (record.featuredRole === "milky-way-center") return `Sagittarius A<span class="sgra-star" aria-hidden="true">*</span>`;
  return record.name;
}

export function renderDetail(record, dom) {
  const special = record.featuredRole === "milky-way-center";
  const tier = evidenceTier(record);
  dom.heading.innerHTML = `
    <p class="section-label">${populationLabel(record.population)}</p>
    <h2${special ? " class=\"special\"" : ""}>${headingName(record)}</h2>
    <p>${record.aliases?.length ? `Also known as ${record.aliases.join(", ")}` : record.detectionLabel}</p>
    <div class="status-badges">
      <span class="badge">${statusLabel(record.status)}</span>
      <span class="badge">${record.detectionLabel}</span>
      ${tier ? `<span class="badge tier tier-${record.evidenceTier}" title="${tier.explanation}">Tier ${record.evidenceTier} · ${tier.label}</span>` : ""}
      ${record.reviewLevel === "catalog-thin" ? `<span class="badge">Catalog snapshot</span>` : `<span class="badge special">Deeply reviewed</span>`}
      ${special ? `<span class="badge special">Milky Way center</span>` : ""}
      ${record.spin?.assessment === "contested" ? `<span class="badge contested">Spin methods disagree</span>` : ""}
      ${record.spin?.assessment === "weakly-constrained" ? `<span class="badge contested">Spin weakly constrained</span>` : ""}
    </div>`;
  dom.story.textContent = story(record);
  dom.uncertainty.innerHTML = `<strong>Uncertainty is part of this exhibit.</strong> ${record.uncertaintySummary}`;

  const measurements = [];
  if (record.kind === "merger-event") {
    for (const item of allMasses(record)) {
      const blackHole = isBlackHole(item.nature);
      measurements.push(measurementRow(`${item.label} mass${blackHole ? "" : ` · ${natureLabel(item.nature)}`}`, item.measurement, record));
      /* A comparison radius is only meaningful for a body that collapsed. */
      if (blackHole) measurements.push(radiusRow(`${item.label} rₛ`, item.measurement));
    }
  } else {
    measurements.push(measurementRow("Mass", record.massSolar, record));
    measurements.push(measurementRow("Distance", record.distanceLy, record));
    measurements.push(radiusRow("Mass-equivalent rₛ", record.massSolar));
  }
  measurements.push(`<div class="measurement"><dt>Spin</dt><dd>${record.spin?.display || "Not published"}<small>${record.spin?.explanation || "No defensible spin estimate is available."}</small></dd></div>`);
  /* The tier belongs beside the numbers, not only in a badge: it is the single
     most important thing to know before trusting the mass above it. */
  if (tier) measurements.push(`<div class="measurement"><dt>Evidence tier</dt><dd>${tier.label} · ${tier.summary}<small>${tier.explanation}</small></dd></div>`);
  if (record.kind === "merger-event") measurements.splice(0, 0, measurementRow("Luminosity distance", record.distanceLy, record));
  dom.measurements.innerHTML = measurements.join("");

  const factMass = displayMass(record);
  const factLabel = record.kind === "merger-event" ? "the remnant" : record.name;
  const fact = radiusFact(record, factMass, factLabel);
  const radius = schwarzschildRadius(factMass);
  const radiusCaveat = factMass?.qualifier === "lower-limit"
    ? "This is a strict lower bound derived from a mass lower limit; the true non-rotating comparison radius is larger. It is not an independent observation."
    : factMass?.qualifier === "upper-limit"
      ? "This is an upper bound derived from a mass upper limit; the true non-rotating comparison radius is smaller. It is not an independent observation."
      : "This is the radius a non-rotating black hole of the displayed mass would have. It is not an independent observation.";
  dom.radius.innerHTML = fact ? `<p class="section-label">${fact.label}</p><div class="radius-value">${formatRadius(radius)}</div><p>${fact.text}</p><p><small>${radiusCaveat}</small></p>` : "";
  dom.evidence.textContent = record.evidenceSummary;
  dom.matters.textContent = record.whyItMatters;
  /* Where this line is already the story at the top, once is enough. */
  dom.matters.closest("section").hidden = story(record) === record.whyItMatters;
  dom.sources.innerHTML = (record.sources || []).map(source => `<a class="source-link" href="${source.url}" target="_blank" rel="noreferrer"><span>${source.label}${source.year ? ` · ${source.year}` : ""}</span><span>Open</span></a>`).join("");
}

export function renderHero(record, dom) {
  const special = record.featuredRole === "milky-way-center";
  dom.kind.textContent = special ? "At the center of our galaxy" : populationLabel(record.population);
  dom.title.className = special ? "special" : "";
  dom.title.setAttribute("aria-label", record.spokenName || record.name);
  dom.title.innerHTML = special ? `Sagittarius A<span class="sgra-star" aria-hidden="true">*</span>` : record.name;
  dom.subtitle.textContent = special ? record.featuredReason : `${record.detectionLabel} · ${record.distanceLy?.display || "distance not published"}`;
}
