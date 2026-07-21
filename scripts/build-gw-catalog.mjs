#!/usr/bin/env node
/* Rebuild the gravitational-wave portion of data/expanded-records.json from the
   GWOSC cumulative event API.

   GWOSC publishes `_lower` as a NEGATIVE offset and `_upper` as a POSITIVE
   offset from the median, so absolute bounds are value+lower and value+upper.
   Masses are read from the *_source fields, which are source-frame (already
   corrected for redshift) rather than detector-frame.

   Usage: node scripts/build-gw-catalog.mjs [--dry]
*/

import fs from "node:fs";
import path from "node:path";

const CATALOG_URL = "https://gwosc.org/eventapi/json/GWTC/";
const LY_PER_MPC = 3.26156e6;
const MIN_SECONDARY_MASS = 3.0; // below this the lighter object may be a neutron star
const MIN_P_ASTRO = 0.5;
const EXCLUDE = new Set(["GW150914"]); // deeply reviewed in blackholes.json

const root = path.resolve(import.meta.dirname, "..");
const target = path.join(root, "data", "expanded-records.json");
const dry = process.argv.includes("--dry");

const n = (v, d = 2) => Number(v.toFixed(d));
const trimZero = v => String(v).replace(/\.0$/, "");

function lightYears(mpc) {
  return mpc * LY_PER_MPC;
}

function distanceDisplay(mpc, lo, hi, ly) {
  const scale = ly >= 5e7
    ? `${(ly / 1e9).toFixed(2)} billion light-years`
    : `${Math.round(ly / 1e6)} million light-years`;
  return `${mpc.toFixed(1)} +${hi.toFixed(1)}/−${Math.abs(lo).toFixed(1)} Mpc · about ${scale}`;
}

function massDisplay(v, lo, hi) {
  return `${trimZero(n(v, 2))} +${Math.abs(hi).toFixed(2)}/−${Math.abs(lo).toFixed(2)} M☉`;
}

function measurement(value, lower, upper, display, method) {
  return {
    value: n(value, 2),
    lower: n(value + lower, 2),
    upper: n(value + upper, 2),
    display,
    intervalLabel: "GWOSC 90% credible interval",
    qualifier: "estimate",
    origin: "model-inferred",
    method
  };
}

const WAVEFORM = "Gravitational-wave waveform parameter estimation";

function toRecord(event) {
  const name = event.commonName;
  const version = event.version;
  const id = `gwosc-${name.toLowerCase()}-v${version}`;
  const shortName = event["catalog.shortName"] || "GWTC";
  const sourceIds = [id];

  const withSource = m => ({ ...m, sourceIds });

  const ly = lightYears(event.luminosity_distance);
  const distanceLy = {
    ...withSource(measurement(
      ly,
      lightYears(event.luminosity_distance_lower),
      lightYears(event.luminosity_distance_upper),
      distanceDisplay(event.luminosity_distance, event.luminosity_distance_lower, event.luminosity_distance_upper, ly),
      "Gravitational-wave luminosity-distance inference"
    ))
  };

  const component = (role, value, lower, upper) => ({
    role,
    nature: "confirmed-black-hole",
    massSolar: withSource(measurement(value, lower, upper, massDisplay(value, lower, upper), WAVEFORM))
  });

  const record = {
    id,
    kind: "merger-event",
    name,
    aliases: [`${name}-v${version}`, shortName],
    status: "confirmed-event",
    population: "gravitational-wave",
    detectionMethod: "gravitational-waves",
    detectionLabel: "Gravitational waves",
    distanceLy,
    components: [
      component("primary", event.mass_1_source, event.mass_1_source_lower, event.mass_1_source_upper),
      component("secondary", event.mass_2_source, event.mass_2_source_lower, event.mass_2_source_upper)
    ],
    remnant: {
      nature: "confirmed-black-hole",
      massSolar: withSource(measurement(
        event.final_mass_source, event.final_mass_source_lower, event.final_mass_source_upper,
        massDisplay(event.final_mass_source, event.final_mass_source_lower, event.final_mass_source_upper),
        WAVEFORM
      ))
    },
    spin: Number.isFinite(event.chi_eff)
      ? {
          assessment: "weakly-constrained",
          display: `χeff ${n(event.chi_eff, 2)} +${Math.abs(event.chi_eff_upper ?? 0).toFixed(2)}/−${Math.abs(event.chi_eff_lower ?? 0).toFixed(2)} · system-level parameter`,
          explanation: "χeff combines component spins projected along the orbit; it is not either black hole's rotation speed and never controls the render.",
          sourceIds
        }
      : {
          assessment: "unknown",
          display: "Not published",
          explanation: "No effective inspiral spin is published for this event in the GWOSC default parameters.",
          sourceIds
        },
    environment: { mode: "merger", companion: false, disk: false },
    reviewLevel: "catalog-thin",
    uncertaintySummary: "Masses and luminosity distance are source-frame waveform-model estimates with asymmetric 90% credible intervals from GWOSC.",
    evidenceSummary: "The detector network measured a gravitational-wave signal consistent with two black holes merging. The component and remnant properties are inferred jointly from waveform models.",
    whyItMatters: "It is one event in the growing gravitational-wave population, revealing black holes that may never emit detectable light.",
    sources: [
      { id, label: `GWOSC ${name}-v${version} default parameters`, url: `https://gwosc.org/api/v2/event-versions/${name}-v${version}` },
      { id: "gwosc-attribution", label: "GWOSC catalog attribution", url: "https://gwosc.org/acknowledgement/" }
    ]
  };
  return record;
}

const REQUIRED = ["mass_1_source", "mass_2_source", "final_mass_source", "luminosity_distance"];

function usable(event) {
  if (!event.commonName || EXCLUDE.has(event.commonName)) return false;
  for (const field of REQUIRED) {
    if (!Number.isFinite(event[field])) return false;
    if (!Number.isFinite(event[`${field}_lower`]) || !Number.isFinite(event[`${field}_upper`])) return false;
  }
  // Require the secondary's 90% lower bound to clear the neutron-star boundary.
  if (event.mass_2_source + event.mass_2_source_lower <= MIN_SECONDARY_MASS) return false;
  // Keep only confident astrophysical detections when a probability is published.
  if (Number.isFinite(event.p_astro) && event.p_astro < MIN_P_ASTRO) return false;
  // The remnant must be lighter than the sum of the components (energy is radiated away).
  if (event.final_mass_source >= event.mass_1_source + event.mass_2_source) return false;
  // The primary must be the heavier body.
  if (event.mass_1_source < event.mass_2_source) return false;
  return true;
}

const response = await fetch(CATALOG_URL);
if (!response.ok) throw new Error(`GWOSC returned ${response.status}`);
const payload = await response.json();
const events = Object.values(payload.events || {});
console.log(`GWOSC cumulative catalog: ${events.length} event versions`);

// Keep the highest published version of each event.
const best = new Map();
for (const event of events) {
  if (!usable(event)) continue;
  const prior = best.get(event.commonName);
  if (!prior || (event.version ?? 0) > (prior.version ?? 0)) best.set(event.commonName, event);
}

const gwRecords = [...best.values()]
  .map(toRecord)
  .sort((a, b) => a.distanceLy.value - b.distanceLy.value);

console.log(`usable, deduplicated events: ${gwRecords.length}`);

const existing = JSON.parse(fs.readFileSync(target, "utf8"));
const others = existing.records.filter(r => r.kind !== "merger-event");
const records = [...others, ...gwRecords];

const ids = new Set();
for (const r of records) {
  if (ids.has(r.id)) throw new Error(`duplicate id ${r.id}`);
  ids.add(r.id);
}

const out = {
  meta: {
    ...existing.meta,
    version: new Date().toISOString().slice(0, 10),
    targetCount: records.length + 8,
    curatedCount: 8,
    blackcatCount: others.length,
    gwoscCount: gwRecords.length,
    note: existing.meta.note
  },
  records
};

if (dry) {
  console.log("dry run, nothing written");
} else {
  fs.writeFileSync(target, JSON.stringify(out, null, 2) + "\n");
  console.log(`wrote ${records.length} supplemental records (${others.length} BlackCAT + ${gwRecords.length} GWOSC)`);
  console.log(`total exhibits: ${records.length + 8}`);
}
