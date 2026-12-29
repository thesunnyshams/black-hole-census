#!/usr/bin/env node
/* Rebuild two things from one Gaia DR4 archive table:

   1. The Gaia DR4 portion of data/expanded-records.json: the black holes the
      Gaia Collaboration classed as solid, minus the three already reviewed by
      hand in data/blackholes.json.
   2. data/gaia-cases.json: all 126 systems the team examined, with the verdict
      and, for the rejected ones, the reason. This is what Judge mode reads.

   Source: gaiadr4.bh_two_body_orbit, described in Gaia Collaboration, "Gaia
   Data Release 4: Dormant black holes discovered in binaries",
   arXiv:2612.04279.

   Usage: node scripts/build-gaia-catalog.mjs [--dry]
*/

import fs from "node:fs";
import path from "node:path";
import { TIER_BY_METHOD, companionMass } from "../js/physics.js";
import { fetchRetry } from "./fetch-retry.mjs";

const TABLE = "gaiadr4.bh_two_body_orbit";
const TAP = "https://gea.esac.esa.int/tap-server/tap/sync";
const ARCHIVE_PAGE = "https://gea.esac.esa.int/archive/";
const PAPER = "https://arxiv.org/abs/2612.04279";
const LY_PER_KPC = 3261.56;
const DAYS_PER_YEAR = 365.25;
/* The paper adds this in quadrature for the uncertainty of the parallax bias. */
const BIAS_ERROR_MAS = 0.007;
const ID_PREFIX = "gaia-bh";
const REVIEWED_BY_HAND = new Set(["Gaia-BH1", "Gaia-BH2", "Gaia-BH3"]);
const EXPECTED = { solid: 26, uncertain: 29, refuted: 71 };
const VERDICTS = { 1: "solid", 2: "uncertain", 3: "refuted" };

const root = path.resolve(import.meta.dirname, "..");
const target = path.join(root, "data", "expanded-records.json");
const casesTarget = path.join(root, "data", "gaia-cases.json");
const dry = process.argv.includes("--dry");

/* ---------- Reading the table ---------- */

function parseCsv(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { field += '"'; i += 1; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") { row.push(field); field = ""; }
    else if (char === "\n") { row.push(field.replace(/\r$/, "")); rows.push(row); row = []; field = ""; }
    else field += char;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [header, ...body] = rows;
  return body.filter(cells => cells.length === header.length)
    .map(cells => Object.fromEntries(header.map((name, index) => [name, cells[index]])));
}

const read = (row, key) => {
  const text = row[key];
  if (text === undefined) throw new Error(`column ${key} is missing from ${TABLE}`);
  if (text === "" || text === "null") return null;
  const value = Number(text);
  if (!Number.isFinite(value)) throw new Error(`${row.gaia_black_hole_candidate_id}: ${key} is not a number (${text})`);
  return value;
};
const round = (value, digits = 4) => value == null ? null : Number(value.toFixed(digits));

function toCase(row) {
  const verdict = VERDICTS[row.confidence_level];
  if (!verdict) throw new Error(`unknown confidence level ${row.confidence_level}`);
  const parallax = read(row, "parallax") - read(row, "tentative_parallax_bias");
  const parallaxError = Math.hypot(read(row, "parallax_error"), BIAS_ERROR_MAS);
  const item = {
    id: row.gaia_black_hole_candidate_id,
    name: row.gaia_black_hole_name ? row.gaia_black_hole_name.replace("Gaia-BH", "Gaia BH") : null,
    sourceId: row.source_id,
    verdict,
    reason: verdict === "refuted" ? row.refute_reason : null,
    solution: row.solution_type,
    parallax: round(parallax), parallaxError: round(parallaxError),
    periodDays: read(row, "period"), periodError: read(row, "period_error"),
    wobbleMas: round(read(row, "semi_major_axis"), 5), wobbleError: round(read(row, "semi_major_axis_error"), 5),
    eccentricity: round(read(row, "eccentricity"), 5), eccentricityError: round(read(row, "eccentricity_error"), 5),
    inclination: round(read(row, "inclination"), 3),
    argPeriastron: round(read(row, "arg_periastron"), 3),
    ascendingNode: round(read(row, "pos_ascending_node"), 3),
    starMass: round(read(row, "m1"), 3), starMassLower: round(read(row, "m1_lower"), 3), starMassUpper: round(read(row, "m1_upper"), 3),
    darkMass: round(read(row, "m2"), 3), darkMassLower: round(read(row, "m2_lower"), 3), darkMassUpper: round(read(row, "m2_upper"), 3),
    massFunction: read(row, "mass_function_astro"), massFunctionVelocity: read(row, "mass_function_spectro"),
    note: row.notes || null
  };
  if (verdict === "uncertain") item.reason = uncertainReason(item);
  return item;
}

/* The archive gives a reason for a rejection but not for an "uncertain". The
   paper does, as rules, so they are applied here in the paper's order. */
function uncertainReason(item) {
  if (item.starMass == null) return "no star mass";
  if (item.id === "Gaia-BHOI-099") return "possible neutron star";
  if (item.darkMassLower <= 2 * item.starMass) return "companion not heavy enough";
  if (item.solution === "SB1") return "marginal velocity candidate";
  if (item.massFunction != null && item.massFunction < 3) return "low mass function";
  throw new Error(`${item.id}: no rule in the paper explains why this is uncertain`);
}

/* ---------- Checking it ---------- */

/* A dark companion's mass follows from the orbit and the star's mass. Redoing
   that sum checks the units, the parallax correction and the table itself.
   Where the team combined positions with velocities, the archive's mass follows
   the velocity mass function, so that is the one to reproduce. */
function checkMass(item) {
  const fromOrbit = (item.wobbleMas / item.parallax) ** 3 / (item.periodDays / DAYS_PER_YEAR) ** 2;
  const orbitMass = companionMass(fromOrbit, item.starMass);
  const reproduced = item.solution === "AstroSpectroSB1" ? companionMass(item.massFunctionVelocity, item.starMass) : orbitMass;
  const gap = Math.abs(reproduced / item.darkMass - 1);
  return { orbitMass, reproduced, gap };
}

/* ---------- Writing exhibits ---------- */

const plusMinus = (value, lower, upper, digits) =>
  `${value.toFixed(digits)} +${(upper - value).toFixed(digits)}/−${(value - lower).toFixed(digits)}`;

const VERIFIED_FROM_GROUND = new Set(["Gaia BH16", "Gaia BH17", "Gaia BH22"]);

const NOTES = {
  "Gaia BH4": {
    matters: "The star goes round in 1.88 days, by far the shortest orbit of the 26. It shows that a black hole can sit very close to a star and still give off no obvious light.",
    uncertainty: "The paper and the archive disagree about this one. The archive gives 8.29 solar masses, shown here, while Table 1 of the paper prints 8.89 with the same error widths. The team also notes that the star's velocities scatter more than their quoted errors."
  },
  "Gaia BH5": { uncertainty: "This is the least certain mass of the 26. Its distance and the size of its orbit are both loosely measured, and errors in either count three times over in the mass, so the range runs from about 8 to 20 solar masses." },
  "Gaia BH6": { evidence: "The visible star is a hot subdwarf, the exposed core of a star that lost its outer layers." },
  "Gaia BH10": {
    evidence: "The visible star is a hot subdwarf, the exposed core of a star that lost its outer layers. An X-ray source sits at the same place on the sky, and the team considers the match likely to be real.",
    matters: "It may be a dormant black hole that is not completely quiet. The team could not explain where the X-rays come from and asks for follow-up."
  },
  "Gaia BH15": { matters: "At about 37 solar masses it is the heaviest black hole of the 26, ahead of Gaia BH3. Masses like this were first seen in gravitational-wave mergers." },
  "Gaia BH17": { matters: "Its orbit is almost a perfect circle. That suggests the black hole formed quietly, without a large kick or much mass thrown away, because either would have stretched the orbit." },
  "Gaia BH21": {
    evidence: "The visible star is a white dwarf, the burnt-out core of a star like the Sun.",
    matters: "At about 650 light-years, the Gaia team calls it the nearest known black hole to Earth. The previous record holder, Gaia BH1, is more than twice as far away."
  }
};

function toRecord(item) {
  const archive = `${item.name.toLowerCase().replace(/\s+/g, "-")}-archive`;
  const sourceIds = [archive];
  const combined = item.solution === "AstroSpectroSB1";
  const method = combined ? "astrometry-radial-velocity" : "astrometry";
  const extra = NOTES[item.name] || {};

  const kpc = 1 / item.parallax;
  const nearKpc = 1 / (item.parallax + item.parallaxError), farKpc = 1 / (item.parallax - item.parallaxError);
  const ly = kpc * LY_PER_KPC;
  const kpcDigits = kpc < 1 ? 3 : 2;

  const period = item.periodDays < 100 ? `${Number(item.periodDays.toFixed(item.periodDays < 10 ? 2 : 1))} days`
    : item.periodDays < 730 ? `${Math.round(item.periodDays)} days`
      : `${(item.periodDays / DAYS_PER_YEAR).toFixed(1)} years`;

  const evidence = combined
    ? `Gaia tracked a visible star circling something unseen every ${period}, and its changing speed toward and away from us fits the same orbit.`
    : `Gaia tracked the position of a visible star as it circled something unseen every ${period}. The size and timing of that wobble, together with the distance, give the mass of whatever is pulling on it.`;
  const confirmed = !combined && VERIFIED_FROM_GROUND.has(item.name)
    ? " Speeds measured later from the ground match the orbit Gaia found." : "";

  return {
    id: item.name.toLowerCase().replace(/\s+/g, "-"),
    kind: "single-object",
    name: item.name,
    aliases: [`Gaia DR4 ${item.sourceId}`, item.id],
    status: "strongly-supported-black-hole",
    population: "dormant",
    detectionMethod: method,
    detectionLabel: combined ? "Astrometry + radial velocity" : "Astrometry",
    evidenceTier: TIER_BY_METHOD[method],
    distanceLy: {
      value: Math.round(ly), lower: Math.round(nearKpc * LY_PER_KPC), upper: Math.round(farKpc * LY_PER_KPC),
      display: `${plusMinus(kpc, nearKpc, farKpc, kpcDigits)} kpc · about ${Math.round(ly / 10 ** Math.max(0, Math.floor(Math.log10(ly)) - 2)) * 10 ** Math.max(0, Math.floor(Math.log10(ly)) - 2)} light-years`
        .replace(/about (\d+)/, (_, digits) => `about ${Number(digits).toLocaleString("en-US")}`),
      intervalLabel: "worked out here from Gaia's parallax and its 1σ error",
      qualifier: "estimate", origin: "derived-from-parallax",
      method: "One divided by the bias-corrected Gaia DR4 parallax", sourceIds
    },
    massSolar: {
      value: round(item.darkMass, 2), lower: round(item.darkMassLower, 2), upper: round(item.darkMassUpper, 2),
      display: `${plusMinus(item.darkMass, item.darkMassLower, item.darkMassUpper, item.darkMass >= 30 ? 1 : 2)} M☉`,
      intervalLabel: "68% confidence interval (16th to 84th percentile)",
      qualifier: "estimate", origin: "model-inferred",
      method: combined ? "Astrometric and radial-velocity orbital fit" : "Astrometric orbital fit", sourceIds
    },
    spin: { assessment: "unknown", display: "Not measured", explanation: "The star's orbit gives the black hole's mass, not its spin.", sourceIds },
    environment: { mode: "dormant", companion: true, disk: false },
    reviewLevel: "catalog-thin",
    uncertaintySummary: extra.uncertainty || "The Gaia team put this in its most secure class, but the discovery is new and most of these systems have not been checked by other telescopes yet. The mass also depends on the estimated mass of the visible star.",
    evidenceSummary: [evidence + confirmed, extra.evidence].filter(Boolean).join(" "),
    whyItMatters: extra.matters || "It gives off no detected light of its own. Until Gaia's fourth data release, only three black holes had been found this way, by watching a star's position shift.",
    sources: [
      { id: archive, label: `Gaia DR4 archive · ${item.id}`, year: 2026, url: ARCHIVE_PAGE },
      { id: `${archive}-paper`, label: "Gaia Collaboration · dormant black holes in DR4", year: 2026, url: PAPER }
    ]
  };
}

/* ---------- Run ---------- */

const query = new URL(TAP);
query.search = new URLSearchParams({ REQUEST: "doQuery", LANG: "ADQL", FORMAT: "csv", QUERY: `SELECT * FROM ${TABLE}` });
const cases = parseCsv(await fetchRetry(query, { label: "Gaia archive" })).map(toCase)
  .sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));

for (const [verdict, count] of Object.entries(EXPECTED)) {
  const found = cases.filter(item => item.verdict === verdict).length;
  if (found !== count) throw new Error(`expected ${count} ${verdict} systems as in the paper, found ${found}`);
}

const solid = cases.filter(item => item.verdict === "solid");
for (const item of solid) {
  const { orbitMass, reproduced, gap } = checkMass(item);
  if (gap > .01) throw new Error(`${item.name}: archive mass ${item.darkMass} but the orbit gives ${reproduced.toFixed(2)}`);
  if (item.solution === "AstroSpectroSB1") {
    const edge = orbitMass > item.darkMass ? item.darkMassUpper - item.darkMass : item.darkMass - item.darkMassLower;
    console.log(`  ${item.name}: archive ${item.darkMass.toFixed(2)}, orbit size alone ${orbitMass.toFixed(2)} (${(Math.abs(orbitMass - item.darkMass) / edge).toFixed(1)} error bars apart)`);
  }
}
console.log(`reproduced all ${solid.length} solid masses to within 1%`);

const records = solid.filter(item => !REVIEWED_BY_HAND.has(item.name.replace(" ", "-"))).map(toRecord)
  .sort((a, b) => a.distanceLy.value - b.distanceLy.value);
console.log(`built ${records.length} new exhibits and ${cases.length} cases`);

const existing = JSON.parse(fs.readFileSync(target, "utf8"));
const merged = [...existing.records.filter(record => !record.id.startsWith(ID_PREFIX)), ...records];
if (new Set(merged.map(record => record.id)).size !== merged.length) throw new Error("duplicate exhibit id");
const curatedCount = JSON.parse(fs.readFileSync(path.join(root, "data", "blackholes.json"), "utf8")).records.length;
const version = new Date().toISOString().slice(0, 10);

if (dry) {
  console.log("dry run, nothing written");
  console.log(JSON.stringify(records[0], null, 2));
} else {
  fs.writeFileSync(target, JSON.stringify({
    meta: { ...existing.meta, version, targetCount: merged.length + curatedCount, curatedCount, gaiaDr4Count: records.length },
    records: merged
  }, null, 2) + "\n");
  fs.writeFileSync(casesTarget, JSON.stringify({
    meta: {
      version, table: TABLE, paper: PAPER, archive: ARCHIVE_PAGE, counts: EXPECTED,
      note: "Every system the Gaia Collaboration examined as a possible dormant black hole in DR4, with its published verdict. Parallaxes include the published bias correction."
    },
    cases
  }) + "\n");
  console.log(`wrote ${merged.length} supplemental records; total exhibits ${merged.length + curatedCount}`);
}
