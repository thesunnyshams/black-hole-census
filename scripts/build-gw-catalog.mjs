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
import { TIER_BY_METHOD } from "../js/physics.js";
import { fetchRetry } from "./fetch-retry.mjs";

const CATALOG_URL = "https://gwosc.org/eventapi/json/GWTC/";
const LY_PER_MPC = 3.26156e6;
/* Nothing lighter than 3 M☉ has ever been shown to be a black hole, and no
   neutron star has ever been securely measured above about 2.5 M☉. Between
   those two numbers is a real gap in what anyone can claim from mass alone, so
   a component landing there is recorded as unidentified rather than assigned. */
const BLACK_HOLE_BOUNDARY = 3.0;
const NEUTRON_STAR_CEILING = 2.5;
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

/* GWOSC publishes masses, not identifications. What a component is gets decided
   here, from where its 90% credible interval sits relative to the boundary. */
function nature(value, lower, upper) {
  if (value + lower > BLACK_HOLE_BOUNDARY) return "confirmed-black-hole";
  if (value + upper < NEUTRON_STAR_CEILING) return "neutron-star";
  return "uncertain-compact-object";
}

const MIXED_EVIDENCE = {
  "neutron-star": "The detector network measured a gravitational-wave signal from a black hole merging with a much lighter companion. The lighter body's mass sits firmly in the neutron-star range, so this exhibit holds one black hole, one neutron star, and the black hole they left behind.",
  "uncertain-compact-object": "The detector network measured a gravitational-wave signal from a black hole merging with a much lighter companion whose mass falls in the gap where neutron stars end and black holes begin. Gravitational waves measure mass, not composition, so what the lighter body was remains open."
};

const MIXED_UNCERTAINTY = {
  "neutron-star": "Masses and luminosity distance are source-frame waveform-model estimates with asymmetric 90% credible intervals from GWOSC. No matter was seen in this merger: the lighter component is identified as a neutron star from its mass alone.",
  "uncertain-compact-object": "Masses and luminosity distance are source-frame waveform-model estimates with asymmetric 90% credible intervals from GWOSC. The lighter component's interval crosses the boundary between the heaviest known neutron stars and the lightest known black holes, and this census does not resolve that either way; it is left out of the black-hole count."
};

const MIXED_MATTERS = {
  "neutron-star": "Mixed pairs are rare, and each one tests whether black holes swallow neutron stars whole or tear them apart first, which decides whether such a merger can ever be seen in light as well.",
  "uncertain-compact-object": "It falls in the mass gap between neutron stars and black holes, the range that stellar-collapse models struggled to fill, which makes it one of the most argued-over objects in the catalog."
};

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
    nature: nature(value, lower, upper),
    massSolar: withSource(measurement(value, lower, upper, massDisplay(value, lower, upper), WAVEFORM))
  });

  const components = [
    component("primary", event.mass_1_source, event.mass_1_source_lower, event.mass_1_source_upper),
    component("secondary", event.mass_2_source, event.mass_2_source_lower, event.mass_2_source_upper)
  ];
  const secondary = components[1].nature;
  const mixed = secondary !== "confirmed-black-hole";

  const record = {
    id,
    kind: "merger-event",
    name,
    aliases: [`${name}-v${version}`, shortName],
    status: "confirmed-event",
    population: "gravitational-wave",
    detectionMethod: "gravitational-waves",
    detectionLabel: "Gravitational waves",
    evidenceTier: TIER_BY_METHOD["gravitational-waves"],
    distanceLy,
    components,
    remnant: {
      nature: nature(event.final_mass_source, event.final_mass_source_lower, event.final_mass_source_upper),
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
    uncertaintySummary: mixed
      ? MIXED_UNCERTAINTY[secondary]
      : "Masses and luminosity distance are source-frame waveform-model estimates with asymmetric 90% credible intervals from GWOSC.",
    evidenceSummary: mixed
      ? MIXED_EVIDENCE[secondary]
      : "The detector network measured a gravitational-wave signal consistent with two black holes merging. The component and remnant properties are inferred jointly from waveform models.",
    whyItMatters: mixed
      ? MIXED_MATTERS[secondary]
      : "It is one event in the growing gravitational-wave population, revealing black holes that may never emit detectable light.",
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
  /* At least one black hole has to be established for the event to belong in a
     black-hole census, so the heavier body's 90% lower bound must clear the
     boundary. The lighter one is allowed to be a neutron star or to straddle
     it; toRecord() labels whichever it is. */
  if (event.mass_1_source + event.mass_1_source_lower <= BLACK_HOLE_BOUNDARY) return false;
  // Keep only confident astrophysical detections when a probability is published.
  if (Number.isFinite(event.p_astro) && event.p_astro < MIN_P_ASTRO) return false;
  // The remnant must be lighter than the sum of the components (energy is radiated away).
  if (event.final_mass_source >= event.mass_1_source + event.mass_2_source) return false;
  // The primary must be the heavier body.
  if (event.mass_1_source < event.mass_2_source) return false;
  return true;
}

const payload = JSON.parse(await fetchRetry(CATALOG_URL, { label: "GWOSC" }));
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

/* A rebuild should only ever grow or revise the catalog. An event that was here
   and is now gone means the archive answered with less than it holds. */
const before = JSON.parse(fs.readFileSync(target, "utf8")).records.filter(r => r.kind === "merger-event");
const now = new Set(gwRecords.map(r => r.name));
const lost = before.filter(r => !now.has(r.name)).map(r => r.name);
if (lost.length) throw new Error(`${lost.length} events already in the census are missing from this download: ${lost.slice(0, 5).join(", ")}`);
const known = new Map(before.map(r => [r.name, r.id]));
console.log(`new: ${gwRecords.filter(r => !known.has(r.name)).length}, revised version: ${gwRecords.filter(r => known.has(r.name) && known.get(r.name) !== r.id).length}`);

const existing = JSON.parse(fs.readFileSync(target, "utf8"));
const others = existing.records.filter(r => r.kind !== "merger-event");
const records = [...others, ...gwRecords];

const ids = new Set();
for (const r of records) {
  if (ids.has(r.id)) throw new Error(`duplicate id ${r.id}`);
  ids.add(r.id);
}

const curatedCount = JSON.parse(fs.readFileSync(path.join(root, "data", "blackholes.json"), "utf8")).records.length;

const out = {
  meta: {
    ...existing.meta,
    version: new Date().toISOString().slice(0, 10),
    targetCount: records.length + curatedCount,
    curatedCount,
    blackcatCount: records.filter(r => r.id.startsWith("blackcat-")).length,
    gwoscCount: gwRecords.length,
    vdb16Count: records.filter(r => r.id.startsWith("vdb16-")).length,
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
