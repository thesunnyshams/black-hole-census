/* scale.js: the size sandbox.

   The rest of this interface is about what anyone can actually claim to have
   measured. This section is the opposite and says so: put in any mass and the
   horizon size that follows is exact arithmetic, because r = 2GM/c² has no
   uncertainty in it at all. What it cannot tell you is whether such an object
   exists, or how you would ever compress something that far.

   Nothing here reads the catalog. The one exception is the closing line, which
   looks up the nearest real exhibit by mass so the toy has a way back into the
   evidence. */

import {
  C, EARTH_MASS_KG, SOLAR_MASS_KG, displayMass, evaporationYears, hawkingTemperature,
  horizonRadius, meanDensity, tidalStretch
} from "../physics.js";
import { num } from "../util.js";

const AGE_OF_UNIVERSE_YEARS = 1.38e10;
const CMB_TEMPERATURE_K = 2.725;
const HUMAN_HEIGHT_M = 1.8;
const GRAVITY = 9.80665;

/* Slider range: a bag of sugar up to about fifty billion suns, which covers
   every black hole anyone has ever claimed and a great deal that nobody has.
   The bottom has to reach a person, or the first preset would be clamped into
   a number the visitor never asked for. */
const MIN_LOG_KG = 0;
const MAX_LOG_KG = 41;

const UNITS = {
  kg: { label: "kilograms", perUnit: 1 },
  earth: { label: "Earth masses", perUnit: EARTH_MASS_KG },
  sun: { label: "solar masses", perUnit: SOLAR_MASS_KG },
  million: { label: "million suns", perUnit: SOLAR_MASS_KG * 1e6 }
};

const PRESETS = [
  { id: "person", label: "A person", kg: 70, actualDiameter: 0.45, actualLabel: "about half a metre tall" },
  { id: "pyramid", label: "The Great Pyramid", kg: 5.9e9, actualDiameter: 230, actualLabel: "230 metres along its base" },
  { id: "moon", label: "The Moon", kg: 7.342e22, actualDiameter: 3.4748e6, actualLabel: "3,475 km across" },
  { id: "earth", label: "The Earth", kg: EARTH_MASS_KG, actualDiameter: 1.2742e7, actualLabel: "12,742 km across" },
  { id: "jupiter", label: "Jupiter", kg: 1.8982e27, actualDiameter: 1.39820e8, actualLabel: "139,820 km across" },
  { id: "sun", label: "The Sun", kg: SOLAR_MASS_KG, actualDiameter: 1.3914e9, actualLabel: "1.39 million km across" },
  { id: "stellar", label: "10 suns", kg: 10 * SOLAR_MASS_KG },
  { id: "sgra", label: "Sagittarius A*'s mass", kg: 4.297e6 * SOLAR_MASS_KG },
  { id: "m87", label: "M87*'s mass", kg: 6.5e9 * SOLAR_MASS_KG }
];

/* Familiar things, by size in metres, for locating an answer. Every entry is a
   real dimension rather than a vibe: a marble really is about 16 mm. Each one
   also carries the word for the dimension being quoted, so the comparison can
   say "as tall as Mount Everest" rather than silently treating a mountain's
   height as a width. */
const LADDER = [
  { size: 1.7e-15, name: "a proton", span: "wide" },
  { size: 1.06e-10, name: "a hydrogen atom", span: "wide" },
  { size: 2e-9, name: "a strand of DNA", span: "wide" },
  { size: 1e-7, name: "a virus", span: "wide" },
  { size: 7e-6, name: "a red blood cell", span: "wide" },
  { size: 7e-5, name: "a human hair", span: "thick" },
  { size: 5e-4, name: "a grain of sand", span: "wide" },
  { size: 8e-3, name: "a pea", span: "wide" },
  { size: 1.6e-2, name: "a marble", span: "wide" },
  { size: 6.7e-2, name: "a tennis ball", span: "wide" },
  { size: 2.4e-1, name: "a basketball", span: "wide" },
  { size: 1.7, name: "a person", span: "tall" },
  { size: 24, name: "a tennis court", span: "long" },
  { size: 105, name: "a football pitch", span: "long" },
  { size: 330, name: "the Eiffel Tower", span: "tall" },
  { size: 8849, name: "Mount Everest", span: "tall" },
  { size: 2.1e4, name: "Manhattan", span: "long" },
  { size: 3.4748e6, name: "the Moon", span: "wide" },
  { size: 1.2742e7, name: "the Earth", span: "wide" },
  { size: 1.3982e8, name: "Jupiter", span: "wide" },
  { size: 1.3914e9, name: "the Sun", span: "wide" },
  { size: 1.16e11, name: "Mercury's orbit", span: "wide" },
  { size: 2.992e11, name: "Earth's orbit", span: "wide" },
  { size: 9.0e12, name: "Neptune's orbit", span: "wide" },
  { size: 9.461e15, name: "a light-year", span: "long" },
  { size: 4.014e16, name: "the distance to the nearest star", span: "long" }
];

const DENSITIES = [
  { value: 1.2, name: "air at sea level" },
  { value: 1000, name: "water" },
  { value: 7874, name: "iron" },
  { value: 22590, name: "osmium, the densest natural element" },
  { value: 1.5e5, name: "the core of the Sun" },
  { value: 1e9, name: "a white dwarf" },
  { value: 2.3e17, name: "an atomic nucleus" }
];

/* --- formatting ----------------------------------------------------------- */

const SUPERSCRIPT = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };

function scientific(value, digits = 2) {
  const exponent = Math.floor(Math.log10(Math.abs(value)));
  const mantissa = value / 10 ** exponent;
  const power = String(exponent).split("").map(character => SUPERSCRIPT[character]).join("");
  return `${mantissa.toFixed(digits)} × 10${power}`;
}

const LENGTH_UNITS = [
  { limit: 9.461e15, per: 9.461e15, unit: "light-years" },
  { limit: 1.496e11, per: 1.496e11, unit: "AU" },
  { limit: 1e3, per: 1e3, unit: "km" },
  { limit: 1, per: 1, unit: "m" },
  { limit: 1e-2, per: 1e-2, unit: "cm" },
  { limit: 1e-3, per: 1e-3, unit: "mm" },
  { limit: 1e-6, per: 1e-6, unit: "µm" },
  { limit: 1e-9, per: 1e-9, unit: "nm" },
  { limit: 1e-12, per: 1e-12, unit: "pm" },
  { limit: 1e-15, per: 1e-15, unit: "fm" }
];

/* Three significant figures, and never a comma-grouped integer pretending to
   be exact: 25.4 million km, not 25,380,231 km. */
function length(metres) {
  for (const step of LENGTH_UNITS) {
    if (metres < step.limit) continue;
    const value = metres / step.per;
    if (step.unit === "km" && value >= 1e6) return `${num(Number((value / 1e6).toPrecision(3)), 2)} million km`;
    return `${num(Number(value.toPrecision(3)), value >= 100 ? 0 : 2)} ${step.unit}`;
  }
  return `${scientific(metres)} m`;
}

function bigNumber(value, unit) {
  if (value >= 1e6 || value < 1e-3) return `${scientific(value)} ${unit}`;
  return `${num(value, value >= 100 ? 0 : 2)} ${unit}`;
}

function years(value) {
  if (value < 1e-6) return `${scientific(value)} years, which is less than a millionth of a second`;
  if (value < 1) return `${scientific(value)} years`;
  if (value < 1e6) return `${num(value, 0)} years`;
  return `${scientific(value)} years`;
}

function nearest(list, value, key = "size") {
  return list.reduce((best, item) =>
    Math.abs(Math.log10(item[key]) - Math.log10(value)) < Math.abs(Math.log10(best[key]) - Math.log10(value)) ? item : best);
}

/* Ratios are rounded hard on purpose. "236,000 times smaller" is the honest
   shape of the answer; "235,571 times" pretends the marble was measured. */
function ratioText(value) {
  if (value >= 1e6) return scientific(value, 1);
  if (value >= 100) return num(Number(value.toPrecision(3)), 0);
  return num(value, value >= 10 ? 0 : 1);
}

function comparison(diameter) {
  const reference = nearest(LADDER, diameter);
  const ratio = diameter / reference.size;
  const { name, span } = reference;
  if (ratio > 0.8 && ratio < 1.25) return { reference, ratio, text: `about as ${span} as ${name}` };
  if (ratio >= 1.25) return { reference, ratio, text: `${ratioText(ratio)} times as ${span} as ${name}` };
  if (ratio >= 0.4) return { reference, ratio, text: `${num(ratio * 100, 0)}% as ${span} as ${name}` };
  return { reference, ratio, text: `${ratioText(1 / ratio)} times smaller than ${name}` };
}

function densityLine(density) {
  const reference = nearest(DENSITIES, density, "value");
  const ratio = density / reference.value;
  if (ratio > 0.6 && ratio < 1.7) return `about the density of ${reference.name}`;
  if (ratio >= 1.7) return `${ratioText(ratio)} times denser than ${reference.name}`;
  return `${ratioText(1 / ratio)} times less dense than ${reference.name}`;
}

function tidalLine(massKg) {
  const difference = tidalStretch(massKg) * HUMAN_HEIGHT_M / GRAVITY;
  if (difference > 1e3) return { value: difference, verdict: "You would be pulled apart long before you reached it." };
  if (difference > 1) return { value: difference, verdict: "The pull on your feet and your head would differ violently." };
  if (difference > 0.01) return { value: difference, verdict: "You would feel a real stretch, but survive the crossing." };
  return { value: difference, verdict: "You would feel nothing unusual at the moment you crossed." };
}

/* --- the drawing ---------------------------------------------------------- */

function figure(diameter) {
  const { reference, ratio } = comparison(diameter);
  const largest = Math.max(diameter, reference.size);
  const scale = 150 / largest;
  const holeRadius = Math.max(1.5, diameter * scale / 2);
  const referenceRadius = Math.max(1.5, reference.size * scale / 2);

  return `<svg viewBox="0 0 460 230" role="img" aria-label="The black hole is ${comparison(diameter).text}">
    <defs>
      <radialGradient id="rim">
        <stop offset="72%" stop-color="#000"/><stop offset="94%" stop-color="#000"/>
        <stop offset="100%" stop-color="oklch(78% .1 78 / .55)"/>
      </radialGradient>
    </defs>
    <g transform="translate(125 100)">
      <circle r="${holeRadius}" fill="#000" stroke="oklch(80% .1 78)" stroke-width="1.4"/>
      <circle r="${holeRadius}" fill="url(#rim)"/>
    </g>
    <g transform="translate(325 100)">
      <circle r="${referenceRadius}" fill="oklch(88% .03 82 / .07)" stroke="oklch(84% .02 82 / .55)" stroke-width="1.2" stroke-dasharray="4 4"/>
    </g>
    <text x="125" y="205" text-anchor="middle" class="figure-label">your black hole</text>
    <text x="125" y="222" text-anchor="middle" class="figure-size">${length(diameter)} across</text>
    <text x="325" y="205" text-anchor="middle" class="figure-label">${reference.name}</text>
    <text x="325" y="222" text-anchor="middle" class="figure-size">${length(reference.size)} across</text>
  </svg>`;
}

/* --- controller ----------------------------------------------------------- */

export function createScale(dom, { onSelectRecord } = {}) {
  let massKg = SOLAR_MASS_KG;
  let preset = PRESETS.find(item => item.id === "sun");
  let records = [];

  dom.presets.innerHTML = PRESETS.map(item =>
    `<button type="button" data-preset="${item.id}" aria-pressed="${item.id === preset.id}">${item.label}</button>`).join("");
  dom.unit.innerHTML = Object.entries(UNITS).map(([key, unit]) =>
    `<option value="${key}">${unit.label}</option>`).join("");

  /* Show the mass in whichever unit keeps it a number a person can read, so
     the Earth reads as 1 rather than 5.972e24. */
  function preferredUnit() {
    const order = ["kg", "earth", "sun", "million"];
    return order.find(key => {
      const value = massKg / UNITS[key].perUnit;
      return value >= 0.1 && value < 10000;
    }) || (massKg < UNITS.earth.perUnit ? "kg" : "million");
  }

  function syncInputs({ retainUnit = false, retainAmount = false } = {}) {
    if (!retainUnit) dom.unit.value = preferredUnit();
    const unit = UNITS[dom.unit.value];
    const value = massKg / unit.perUnit;
    /* Never rewrite the field the user is currently typing into. */
    if (!retainAmount) dom.amount.value = value >= 1e6 || value < 1e-3 ? value.toPrecision(4) : Number(value.toPrecision(4));
    dom.slider.value = String(Math.round((Math.log10(massKg) - MIN_LOG_KG) / (MAX_LOG_KG - MIN_LOG_KG) * 1000));
    dom.presets.querySelectorAll("[data-preset]").forEach(button =>
      button.setAttribute("aria-pressed", String(button.dataset.preset === preset?.id)));
  }

  function bridge() {
    if (!records.length) return "";
    const closest = records.reduce((best, record) => {
      /* Match the census default: the nearest real black hole should be one
         somebody actually weighed, not the nearest of a million estimates. */
      if (record.evidenceTier === "C") return best;
      const value = displayMass(record)?.value;
      if (!Number.isFinite(value)) return best;
      const massValue = value * SOLAR_MASS_KG;
      const distance = Math.abs(Math.log10(massValue) - Math.log10(massKg));
      return !best || distance < best.distance ? { record, distance, massValue } : best;
    }, null);
    if (!closest) return "";
    const factor = 10 ** closest.distance;
    const gap = closest.distance < 0.05 ? "A real black hole of almost exactly this mass has been observed"
      : closest.distance < 1 ? `The closest real mass in this census, within a factor of ${ratioText(factor)}`
        : closest.distance < 3 ? `Nothing this close has been found. The nearest in the census is ${ratioText(factor)} times away`
          : `No black hole remotely this ${closest.massValue > massKg ? "light" : "heavy"} has ever been detected. The nearest in the census is ${ratioText(factor)} times off`;
    return `<span>${gap}:</span> <button type="button" data-open-record="${closest.record.id}">${closest.record.name}</button>
      <small>${displayMass(closest.record)?.display || ""}</small>`;
  }

  function render() {
    const radius = horizonRadius(massKg);
    const diameter = radius * 2;
    const density = meanDensity(massKg);
    const tidal = tidalLine(massKg);
    const temperature = hawkingTemperature(massKg);
    const lifetime = evaporationYears(massKg);
    const crossing = diameter / C;

    dom.headline.innerHTML = `
      <p class="section-label">Horizon diameter</p>
      <p class="scale-value">${length(diameter)}</p>
      <p class="scale-compare">${comparison(diameter).text}</p>`;

    dom.figure.innerHTML = figure(diameter);

    const squeeze = preset?.actualDiameter
      ? `<div class="scale-fact"><dt>The squeeze</dt><dd>${preset.label} is ${preset.actualLabel} today. To become a black hole it would have to hold that same mass inside ${length(diameter)}, about ${ratioText(preset.actualDiameter / diameter)} times smaller across.</dd></div>`
      : "";

    dom.facts.innerHTML = `${squeeze}
      <div class="scale-fact"><dt>Density</dt><dd>${bigNumber(density, "kg/m³")}<small>${densityLine(density)}</small></dd></div>
      <div class="scale-fact"><dt>Tidal stretch</dt><dd>${bigNumber(tidal.value, "g")} difference across a human body at the horizon<small>${tidal.verdict}</small></dd></div>
      <div class="scale-fact"><dt>Hawking temperature</dt><dd>${bigNumber(temperature, "K")}<small>${temperature < CMB_TEMPERATURE_K
        ? `Colder than the ${CMB_TEMPERATURE_K} K afterglow of the Big Bang, so it absorbs more than it radiates and grows instead of shrinking.`
        : "Warm enough to radiate faster than the universe feeds it, so it shrinks."}</small></dd></div>
      <div class="scale-fact"><dt>Time to evaporate</dt><dd>${years(lifetime)}<small>${lifetime > AGE_OF_UNIVERSE_YEARS
        ? `${bigNumber(lifetime / AGE_OF_UNIVERSE_YEARS, "times")} the current age of the universe.`
        : "Shorter than the universe has already existed."}</small></dd></div>
      <div class="scale-fact"><dt>Light-crossing time</dt><dd>${crossing < 1 ? `${scientific(crossing)} seconds` : crossing < 3600 ? `${num(crossing, 1)} seconds` : `${num(crossing / 3600, 1)} hours`}<small>How long light needs to cross the full width.</small></dd></div>`;

    dom.bridge.innerHTML = bridge();
  }

  function setMass(next, { fromPreset = null, ...sync } = {}) {
    if (!Number.isFinite(next) || next <= 0) return;
    massKg = Math.min(10 ** MAX_LOG_KG, Math.max(10 ** MIN_LOG_KG, next));
    preset = fromPreset;
    syncInputs(sync);
    render();
  }

  dom.presets.addEventListener("click", event => {
    const button = event.target.closest("[data-preset]");
    if (!button) return;
    const chosen = PRESETS.find(item => item.id === button.dataset.preset);
    if (chosen) setMass(chosen.kg, { fromPreset: chosen });
  });

  dom.slider.addEventListener("input", () => {
    const dex = MIN_LOG_KG + Number(dom.slider.value) / 1000 * (MAX_LOG_KG - MIN_LOG_KG);
    setMass(10 ** dex);
  });

  dom.amount.addEventListener("input", () => {
    const value = Number(dom.amount.value);
    if (Number.isFinite(value) && value > 0) setMass(value * UNITS[dom.unit.value].perUnit, { retainUnit: true, retainAmount: true });
  });

  dom.unit.addEventListener("change", () => syncInputs({ retainUnit: true }));

  dom.bridge.addEventListener("click", event => {
    const button = event.target.closest("[data-open-record]");
    if (!button) return;
    const record = records.find(item => item.id === button.dataset.openRecord);
    if (record) onSelectRecord?.(record);
  });

  syncInputs();
  render();

  return {
    setRecords(next) { records = next; dom.bridge.innerHTML = bridge(); }
  };
}
