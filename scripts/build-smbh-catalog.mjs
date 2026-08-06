#!/usr/bin/env node
/* Rebuild the supermassive, nuclear intermediate-mass, and star-cluster portion
   of data/expanded-records.json from van den Bosch (2016) via VizieR.

   Source: J/ApJ/831/134, a heterogeneous compilation of published black-hole
   mass measurements. Table 2 holds the objects with complete host photometry,
   table 3 the ones with incomplete data, table 4 the globular-cluster claims.

   Two conventions in that catalog drive most of the code below:

   1. Masses are logarithmic. logBHMass with E_logBHMass / e_logBHMass as
      asymmetric uncertainties in dex, so the linear interval is
      10^(log - e) .. 10^(log + E) and is never symmetric.
   2. Non-detections are encoded, not flagged. When the lower uncertainty
      reaches log M = 0 the entry is an upper limit, and the number worth
      showing is log + E rather than the central value. Six entries even carry
      logBHMass = 0. Those become upper-limit records, not measurements.

   Usage: node scripts/build-smbh-catalog.mjs [--dry]
*/

import fs from "node:fs";
import path from "node:path";
import { TIER_BY_METHOD } from "../js/physics.js";

const VIZIER = "https://vizier.cds.unistra.fr/viz-bin/asu-tsv";
const CATALOG = "J/ApJ/831/134";
const CATALOG_PAGE = `https://vizier.cds.unistra.fr/viz-bin/VizieR-3?-source=${CATALOG}`;
const PAPER_URL = "https://ui.adsabs.harvard.edu/abs/2016ApJ...831..134V/abstract";
const LY_PER_MPC = 3.26156e6;
const ID_PREFIX = "vdb16-";
/* The Milky Way appears in table 3. Sagittarius A* is a deeply reviewed
   curated exhibit, so the thin catalog row is dropped rather than duplicated. */
const EXCLUDE = new Set(["MW"]);
/* Two objects where the black-hole interpretation is settled beyond the
   dynamical-mass argument alone: M87 has a horizon-scale image, NGC 4258 has a
   sub-parsec Keplerian maser disk. Everything else stays "strongly supported". */
const CONFIRMED = new Set(["NGC4486", "NGC4258"]);

const root = path.resolve(import.meta.dirname, "..");
const target = path.join(root, "data", "expanded-records.json");
const dry = process.argv.includes("--dry");

const num = (v, digits = 2) => Number(v).toLocaleString("en-US", { maximumFractionDigits: digits });

async function table(name) {
  const url = `${VIZIER}?-source=${CATALOG}/${name}&-out.all&-out.max=unlimited`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`VizieR returned ${response.status} for ${name}`);
  const lines = (await response.text()).split("\n").filter(line => line !== "" && !line.startsWith("#"));
  /* VizieR TSV opens with the column names, then a units row (which can be
     entirely blank), then a row of dashes. The dashes are the only unambiguous
     marker of where the data starts. */
  const separator = lines.findIndex(line => line.startsWith("---"));
  if (separator < 1) throw new Error(`Unexpected VizieR layout for ${name}`);
  const columns = lines[0].split("\t").map(value => value.trim());
  return lines.slice(separator + 1).filter(line => line.trim()).map(line => {
    const cells = line.split("\t");
    return Object.fromEntries(columns.map((column, index) => [column, (cells[index] ?? "").trim()]));
  });
}

function number(value) {
  if (value === "" || value == null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/* Catalog shorthand into something a visitor can read and search for. */
const NAME_OVERRIDES = {
  Circinus: "Circinus Galaxy",
  CygnusA: "Cygnus A",
  M60UCD1: "M60-UCD1",
  "Henize2-10": "Henize 2-10",
  A1836BCG: "A1836 BCG",
  A3565BCG: "A3565 BCG",
  "3C120": "3C 120",
  "3C390.3": "3C 390.3",
  "1RXSJ1858+4850": "1RXS J1858+4850",
  G1: "Mayall II (G1)"
};

/* The catalog uses NGC and IC numbers only. Visitors search for Messier numbers
   and proper names, so the well-known objects in this sample carry both. */
const EXTRA_ALIASES = {
  NGC0205: ["M110"], NGC0221: ["M32"], NGC0224: ["M31", "Andromeda Galaxy"],
  NGC0598: ["M33", "Triangulum Galaxy"], NGC1068: ["M77", "Cetus A"],
  NGC1275: ["Perseus A", "3C 84"], NGC1316: ["Fornax A"], NGC3031: ["M81", "Bode's Galaxy"],
  NGC3351: ["M95"], NGC3368: ["M96"], NGC3379: ["M105"], NGC3627: ["M66"],
  NGC3992: ["M109"], NGC4258: ["M106"], NGC4303: ["M61"], NGC4321: ["M100"],
  NGC4374: ["M84"], NGC4382: ["M85"], NGC4472: ["M49"], NGC4486: ["M87", "Virgo A"],
  NGC4501: ["M88"], NGC4548: ["M91"], NGC4552: ["M89"], NGC4579: ["M58"],
  NGC4594: ["M104", "Sombrero Galaxy"], NGC4621: ["M59"], NGC4649: ["M60"],
  NGC4736: ["M94"], NGC4826: ["M64"], NGC5055: ["M63"], NGC5128: ["Centaurus A"],
  NGC5194: ["M51", "Whirlpool Galaxy"], NGC5457: ["M101", "Pinwheel Galaxy"],
  NGC0104: ["47 Tucanae"], NGC1904: ["M79"], NGC5139: ["Omega Centauri"],
  NGC5272: ["M3"], NGC6093: ["M80"], NGC6205: ["M13"], NGC6266: ["M62"],
  NGC6341: ["M92"], NGC7078: ["M15"], G1: ["Mayall II"]
};

function displayName(raw) {
  if (NAME_OVERRIDES[raw]) return NAME_OVERRIDES[raw];
  const padded = raw.match(/^(NGC|IC|UGC|PGC|ESO)0*(\d.*)$/);
  if (padded) return `${padded[1]} ${padded[2]}`;
  const prefixed = raw.match(/^(Mrk|MCG|PG|Ark|Zw|Fairall|Arp|SBS|H)(\d.*)$/);
  if (prefixed) return `${prefixed[1]} ${prefixed[2]}`;
  return raw;
}

function slug(raw) {
  return raw.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/* Three significant figures throughout: the catalog carries mass to two decimal
   places in the log, so anything more precise would be invented. */
function humanMass(value) {
  const round = (v, unit) => `${num(Number(v.toPrecision(3)), 2)} ${unit}`.trim();
  if (value >= 1e9) return round(value / 1e9, "billion");
  if (value >= 1e6) return round(value / 1e6, "million");
  return round(value, "");
}

function humanDistance(ly) {
  if (ly >= 1e9) return `${num(ly / 1e9, 2)} billion light-years`;
  if (ly >= 1e6) return `${num(ly / 1e6, 1)} million light-years`;
  return `${num(ly, 0)} light-years`;
}

/* --- evidence vocabulary ------------------------------------------------- */

/* Tiers come from js/physics.js so the catalog and the interface cannot drift
   apart about what counts as a direct measurement. */
const METHODS = {
  star: { key: "galaxy-centre-dynamics", label: "Stellar dynamics" },
  stars: { key: "galaxy-centre-dynamics", label: "Stellar dynamics" },
  gas: { key: "galaxy-centre-dynamics", label: "Ionized-gas dynamics" },
  CO: { key: "galaxy-centre-dynamics", label: "Molecular-gas (CO) dynamics" },
  maser: { key: "megamaser-dynamics", label: "Megamaser disk" },
  reverb: { key: "reverberation-mapping", label: "Reverberation mapping" },
  GC: { key: "cluster-dynamics", label: "Star-cluster dynamics" }
};

const EVIDENCE = {
  star: "Stars close to the nucleus move faster than the light we can see there could ever explain. Orbit-based dynamical models fit those motions and require a compact central mass. Nothing from the black hole itself is detected.",
  stars: "Stars close to the nucleus move faster than the light we can see there could ever explain. Orbit-based dynamical models fit those motions and require a compact central mass. Nothing from the black hole itself is detected.",
  gas: "Spectroscopy of ionized gas in the nucleus recovers a rotation curve that rises toward the centre. Fitting it requires a central point mass far denser than the surrounding starlight accounts for.",
  CO: "Cold molecular gas orbiting the nucleus is resolved interferometrically in the CO lines. Its rotation is close to Keplerian, so the enclosed mass follows from the orbital speed and radius.",
  maser: "Water masers in the nucleus mark individual clumps in an edge-on disk. Their positions and velocities trace a Keplerian curve over a fraction of a parsec, which is the most geometrically direct way to weigh a supermassive black hole.",
  reverb: "The broad emission lines brighten days to weeks after the continuum does. That delay is a light-travel time, so it measures the radius of the broad-line region; combined with the line width it gives a virial mass, scaled by a calibration factor.",
  GC: "Stellar velocities rise toward the centre of the cluster. Whether that rise needs a central black hole, or is produced by a concentration of stellar remnants and by radial-orbit anisotropy, is actively disputed."
};

const UNCERTAINTY = {
  star: "The mass comes from a dynamical model of stellar motions. The quoted interval is the published one; it does not include disagreements between modelling groups, which for some galaxies exceed it.",
  stars: "The mass comes from a dynamical model of stellar motions. The quoted interval is the published one; it does not include disagreements between modelling groups, which for some galaxies exceed it.",
  gas: "Gas-dynamical masses assume the gas is in circular rotation. Where the gas is disturbed or partly pressure-supported, the true uncertainty is wider than the published interval.",
  CO: "Molecular-gas masses assume near-circular rotation of the resolved disk. The published interval does not carry the systematic cost of that assumption.",
  maser: "Maser disks give the smallest statistical uncertainties of any method here. What the interval does not carry is the distance uncertainty of the host galaxy, which enters the mass linearly.",
  reverb: "Reverberation masses depend on a virial factor calibrated against other methods. That calibration carries roughly a factor-of-three systematic uncertainty that the quoted interval does not show.",
  GC: "This is a contested claim, not a settled measurement. Different dynamical models of the same cluster have produced both a central black hole and no central black hole from the same data."
};

const LIMIT_UNCERTAINTY = {
  default: "No black hole was detected here. The published result is an upper bound on how massive a central black hole could be while remaining consistent with the observed motions, so the figure shown is a ceiling, not a measurement.",
  GC: "No central black hole was detected in this cluster. The number shown is the published ceiling on one, and several of these limits have been argued both ways in the literature."
};

const MATTERS = {
  supermassive: "It is one entry in the compilation that established how black-hole mass tracks the galaxy around it. That correlation is the reason black holes are thought to grow alongside their hosts rather than independently of them.",
  "intermediate-mass": "It sits in the mass range between collapsed stars and the giants at galaxy centres, which is the emptiest and most contested part of this census. Every entry here, measurement or ceiling, is an attempt to fill the gap."
};

/* --- record construction -------------------------------------------------- */

function massMeasurement(row, sources) {
  const log = number(row.logBHMass);
  const upperDex = number(row.E_logBHMass);
  const lowerDex = number(row.e_logBHMass);
  if (log == null || upperDex == null || lowerDex == null) return null;

  /* A lower error that reaches log M = 0 is the catalog's way of writing "no
     detection, here is the ceiling". */
  const isLimit = log - lowerDex <= 0;
  if (isLimit) {
    const bound = 10 ** (log + upperDex);
    if (!(bound > 0)) return null;
    return {
      value: bound,
      lower: null,
      upper: bound,
      display: `< ${humanMass(bound)} M☉ · log M < ${(log + upperDex).toFixed(2)}`,
      intervalLabel: "published upper bound, not a detection",
      qualifier: "upper-limit",
      origin: "model-inferred",
      method: "Dynamical upper bound on a central black hole",
      sourceIds: sources
    };
  }

  const value = 10 ** log;
  return {
    value,
    lower: 10 ** (log - lowerDex),
    upper: 10 ** (log + upperDex),
    display: `${humanMass(value)} M☉ · log M = ${log.toFixed(2)} +${upperDex.toFixed(2)}/−${lowerDex.toFixed(2)}`,
    intervalLabel: "van den Bosch (2016) compiled uncertainty, in dex",
    qualifier: "estimate",
    origin: "model-inferred",
    method: "Dynamical or reverberation black-hole mass measurement",
    sourceIds: sources
  };
}

function distanceMeasurement(row, sources) {
  const mpc = number(row.Dist);
  if (mpc == null || mpc <= 0) return null;
  const error = number(row.e_Dist);
  const ly = mpc * LY_PER_MPC;
  const near = mpc < 1;
  const stated = near
    ? `${num(mpc * 1000, 1)} kpc`
    : `${num(mpc, 1)}${error ? ` ± ${num(error, 1)}` : ""} Mpc`;
  return {
    value: ly,
    lower: error ? Math.max(1, (mpc - error) * LY_PER_MPC) : null,
    upper: error ? (mpc + error) * LY_PER_MPC : null,
    display: `${stated} · about ${humanDistance(ly)}`,
    intervalLabel: error ? "catalog-adopted distance uncertainty" : "catalog-adopted distance",
    qualifier: "estimate",
    origin: "published-observation",
    method: "Host distance adopted by the compilation",
    sourceIds: sources
  };
}

function toRecord(row, { cluster, references }) {
  const raw = row.Name;
  const method = METHODS[cluster ? "GC" : row.Meth];
  if (!method) return null;

  const id = `${ID_PREFIX}${cluster ? "gc-" : ""}${slug(raw)}`;
  const catalogSourceId = `${id}-vizier`;
  const sourceIds = [catalogSourceId];

  const massSolar = massMeasurement(row, sourceIds);
  if (!massSolar) return null;
  const distanceLy = distanceMeasurement(row, sourceIds);

  const limit = massSolar.qualifier === "upper-limit";
  const methodKey = cluster ? "GC" : row.Meth;
  const population = cluster || massSolar.value < 1e6 ? "intermediate-mass" : "supermassive";
  const status = limit
    ? "mass-upper-limit"
    : cluster
      ? "black-hole-candidate"
      : CONFIRMED.has(raw)
        ? "confirmed-black-hole"
        : "strongly-supported-black-hole";

  const simbad = (row.SimbadName || "").replace(/^NAME\s+/, "").trim();
  const name = displayName(raw);
  const aliases = [];
  if (raw !== name) aliases.push(raw);
  if (simbad && simbad !== name && simbad !== raw) aliases.push(simbad);
  for (const alias of EXTRA_ALIASES[raw] || []) if (!aliases.includes(alias)) aliases.push(alias);

  /* Each catalog row cites the papers the measurement came from. Carrying those
     through as ADS links is what keeps a thin record traceable. */
  const sources = [{
    id: catalogSourceId,
    label: `van den Bosch (2016) compilation · ${raw}`,
    year: 2016,
    url: CATALOG_PAGE
  }];
  for (const code of (row.Refs || "").split(",").map(value => value.trim()).filter(Boolean)) {
    const reference = references.get(code);
    if (!reference || sources.some(source => source.id === `${id}-ref-${code}`)) continue;
    sources.push({
      id: `${id}-ref-${code}`,
      label: `Original measurement · ${reference.author}`,
      year: number(reference.bibcode.slice(0, 4)),
      url: `https://ui.adsabs.harvard.edu/abs/${encodeURIComponent(reference.bibcode)}/abstract`
    });
  }
  sources.push({ id: `${id}-paper`, label: "van den Bosch 2016, ApJ 831, 134", year: 2016, url: PAPER_URL });

  return {
    id,
    kind: "single-object",
    name,
    aliases,
    status,
    population,
    detectionMethod: method.key,
    detectionLabel: method.label,
    evidenceTier: TIER_BY_METHOD[method.key],
    distanceLy,
    massSolar,
    spin: {
      assessment: "unknown",
      display: "Not published in this compilation",
      explanation: "The compilation records mass only. Spin measurements for galaxy-centre black holes come from separate X-ray reflection work and are not carried here, and no spin value controls this illustration.",
      sourceIds
    },
    environment: {
      mode: cluster ? "star-cluster" : "galactic-center",
      companion: false,
      disk: !cluster && ["gas", "CO", "maser", "reverb"].includes(methodKey)
    },
    reviewLevel: "catalog-thin",
    uncertaintySummary: limit
      ? (LIMIT_UNCERTAINTY[methodKey] || LIMIT_UNCERTAINTY.default)
      : UNCERTAINTY[methodKey],
    evidenceSummary: EVIDENCE[methodKey],
    whyItMatters: MATTERS[population],
    sources
  };
}

/* --- build ---------------------------------------------------------------- */

const [table2, table3, table4, refs] = await Promise.all([
  table("table2"), table("table3"), table("table4"), table("refs")
]);

const references = new Map(refs.map(row => [row.Ref.trim(), { bibcode: row.BibCode.trim(), author: row.Auth.trim() }]));
console.log(`VizieR ${CATALOG}: ${table2.length} + ${table3.length} galaxy rows, ${table4.length} cluster rows, ${references.size} references`);

const records = [];
const seen = new Set();
/* Table 2 first: three galaxies appear in both tables, and the table 2 entry is
   the one with the complete host data behind it. */
for (const [rows, cluster] of [[table2, false], [table3, false], [table4, true]]) {
  for (const row of rows) {
    if (!row.Name || EXCLUDE.has(row.Name) || seen.has(row.Name)) continue;
    const record = toRecord(row, { cluster, references });
    if (!record) continue;
    seen.add(row.Name);
    records.push(record);
  }
}

records.sort((a, b) => (a.distanceLy?.value ?? Infinity) - (b.distanceLy?.value ?? Infinity));
const limits = records.filter(record => record.massSolar.qualifier === "upper-limit").length;
console.log(`built ${records.length} records (${records.length - limits} measurements, ${limits} upper limits)`);

const existing = JSON.parse(fs.readFileSync(target, "utf8"));
const others = existing.records.filter(record => !record.id.startsWith(ID_PREFIX));
const merged = [...others, ...records];

const ids = new Set();
for (const record of merged) {
  if (ids.has(record.id)) throw new Error(`duplicate id ${record.id}`);
  ids.add(record.id);
}

const curatedCount = JSON.parse(fs.readFileSync(path.join(root, "data", "blackholes.json"), "utf8")).records.length;

const out = {
  meta: {
    ...existing.meta,
    version: new Date().toISOString().slice(0, 10),
    targetCount: merged.length + curatedCount,
    curatedCount,
    blackcatCount: merged.filter(record => record.id.startsWith("blackcat-")).length,
    gwoscCount: merged.filter(record => record.kind === "merger-event").length,
    vdb16Count: records.length
  },
  records: merged
};

if (dry) {
  console.log("dry run, nothing written");
  console.log(JSON.stringify(records[0], null, 2));
} else {
  fs.writeFileSync(target, JSON.stringify(out, null, 2) + "\n");
  console.log(`wrote ${merged.length} supplemental records; total exhibits ${out.meta.targetCount}`);
}
