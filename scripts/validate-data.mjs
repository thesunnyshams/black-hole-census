import fs from "node:fs";
import { EVIDENCE_TIERS, TIER_BY_METHOD, blackHolesIn, companionMass, isBlackHole } from "../js/physics.js";
import { story } from "../js/ui/story.js";
import { COUNTED, REASONS, ROUND, VERDICT_LABELS, clueRecord, deal, drawable, explain, failing, levelOf } from "../js/ui/judge-cases.js";

const curated = JSON.parse(fs.readFileSync("data/blackholes.json", "utf8")).records;
const expandedPayload = JSON.parse(fs.readFileSync("data/expanded-records.json", "utf8"));
const all = [...curated, ...expandedPayload.records];
const issues = [];
const allowedSpinAssessments = new Set(["measured", "model-dependent", "contested", "weakly-constrained", "limit", "unknown"]);
const allowedPopulations = new Set(["dormant", "x-ray-binary", "intermediate-mass", "supermassive", "gravitational-wave"]);
const allowedStatuses = new Set(["confirmed-black-hole", "strongly-supported-black-hole", "confirmed-event", "black-hole-candidate", "mass-upper-limit"]);
const allowedNatures = new Set(["confirmed-black-hole", "neutron-star", "uncertain-compact-object"]);

function validateSourceRefs(value, record, sourceIds, path = "record") {
  if (Array.isArray(value)) {
    value.forEach((item, index) => validateSourceRefs(item, record, sourceIds, `${path}[${index}]`));
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const [key, child] of Object.entries(value)) {
    if (key === "sourceIds" && Array.isArray(child)) {
      for (const sourceId of child) {
        if (!sourceIds.has(sourceId)) issues.push(`${record.id}: ${path}.${key} references missing source ${sourceId}`);
      }
    } else {
      validateSourceRefs(child, record, sourceIds, `${path}.${key}`);
    }
  }
}

const MINIMUM_EXHIBITS = 100;
if (all.length < MINIMUM_EXHIBITS) issues.push(`Expected at least ${MINIMUM_EXHIBITS} exhibits, found ${all.length}`);
if (new Set(all.map(record => record.id)).size !== all.length) issues.push("Exhibit IDs are not unique");

/* Each supplemental source counts itself, so a rebuild of one catalog cannot
   silently corrupt the reported size of another. */
const sourceCounts = {
  blackcatCount: expandedPayload.records.filter(record => record.id.startsWith("blackcat-")).length,
  gwoscCount: expandedPayload.records.filter(record => record.kind === "merger-event").length,
  vdb16Count: expandedPayload.records.filter(record => record.id.startsWith("vdb16-")).length,
  gaiaDr4Count: expandedPayload.records.filter(record => record.id.startsWith("gaia-bh")).length
};
if (expandedPayload.meta.curatedCount !== curated.length) issues.push(`Metadata curated count ${expandedPayload.meta.curatedCount} does not match ${curated.length}`);
for (const [key, value] of Object.entries(sourceCounts)) {
  if (expandedPayload.meta[key] !== value) issues.push(`Metadata ${key} ${expandedPayload.meta[key]} does not match ${value}`);
}
const countedRecords = curated.length + Object.values(sourceCounts).reduce((total, value) => total + value, 0);
if (countedRecords !== all.length) issues.push(`${all.length - countedRecords} supplemental records belong to no known source catalog`);
if (expandedPayload.meta.targetCount !== all.length) issues.push(`Metadata target count ${expandedPayload.meta.targetCount} does not match ${all.length}`);

/* An exhibit is not a black hole: a merger holds two components plus the inferred
   remnant, one of which may be a neutron star, and an upper-limit record holds
   no black hole at all. Both numbers are reported so copy elsewhere cannot
   conflate them. */
const blackHoleCount = all.reduce((total, record) => total + blackHolesIn(record), 0);
const upperLimitCount = all.filter(record => record.status === "mass-upper-limit").length;

for (const record of all) {
  if (!record.sources?.length) issues.push(`${record.id}: missing source`);
  if (!allowedPopulations.has(record.population)) issues.push(`${record.id}: unknown population ${record.population}`);
  /* The tier is not a free field. A detection route implies exactly one tier,
     so an ingest cannot label a line-width estimate as a direct measurement. */
  if (!EVIDENCE_TIERS[record.evidenceTier]) issues.push(`${record.id}: missing or unknown evidence tier ${record.evidenceTier}`);
  const expectedTier = TIER_BY_METHOD[record.detectionMethod];
  if (!expectedTier) issues.push(`${record.id}: detection method ${record.detectionMethod} has no declared evidence tier`);
  else if (record.evidenceTier !== expectedTier) issues.push(`${record.id}: tier ${record.evidenceTier} contradicts ${record.detectionMethod}, which is tier ${expectedTier}`);
  if (!allowedStatuses.has(record.status)) issues.push(`${record.id}: unknown status ${record.status}`);
  if (record.status === "mass-upper-limit" && record.massSolar?.qualifier !== "upper-limit") issues.push(`${record.id}: upper-limit status without an upper-limit mass`);
  if (record.distanceLy?.value != null && (!Number.isFinite(record.distanceLy.value) || record.distanceLy.value <= 0)) issues.push(`${record.id}: distance must be positive for the logarithmic census`);
  if (record.distanceLy?.lower != null && (!Number.isFinite(record.distanceLy.lower) || record.distanceLy.lower <= 0 || record.distanceLy.value < record.distanceLy.lower)) issues.push(`${record.id}: invalid distance lower bound`);
  if (record.distanceLy?.upper != null && (!Number.isFinite(record.distanceLy.upper) || record.distanceLy.value > record.distanceLy.upper)) issues.push(`${record.id}: invalid distance upper bound`);
  const sourceIds = new Set(record.sources?.map(source => source.id));
  if (sourceIds.size !== record.sources?.length) issues.push(`${record.id}: source IDs are not unique`);
  for (const source of record.sources || []) {
    if (!source.id || !source.label || !source.url) issues.push(`${record.id}: incomplete source entry`);
    try {
      if (new URL(source.url).protocol !== "https:") issues.push(`${record.id}: source URL must use HTTPS (${source.url})`);
    } catch {
      issues.push(`${record.id}: invalid source URL (${source.url})`);
    }
  }
  validateSourceRefs(record, record, sourceIds);
  const masses = record.kind === "merger-event"
    ? [...(record.components || []).map(component => component.massSolar), record.remnant?.massSolar]
    : [record.massSolar];
  if (record.kind === "merger-event") {
    if (record.components?.length !== 2) issues.push(`${record.id}: merger must have exactly two components`);
    if (!record.remnant?.massSolar) issues.push(`${record.id}: merger remnant mass is missing`);
    for (const nature of [...(record.components || []).map(component => component.nature), record.remnant?.nature]) {
      if (!allowedNatures.has(nature)) issues.push(`${record.id}: unknown component nature ${nature}`);
    }
    /* A merger belongs in this census only if it actually holds a black hole. */
    if (!isBlackHole(record.components?.[0]?.nature)) issues.push(`${record.id}: merger primary is not a black hole`);
    const primary = record.components?.[0]?.massSolar?.value;
    const secondary = record.components?.[1]?.massSolar?.value;
    const remnant = record.remnant?.massSolar?.value;
    if (Number.isFinite(primary) && Number.isFinite(secondary) && primary < secondary) issues.push(`${record.id}: primary mass is below secondary mass`);
    if (Number.isFinite(primary) && Number.isFinite(secondary) && Number.isFinite(remnant) && remnant >= primary + secondary) issues.push(`${record.id}: remnant mass is not below the component sum`);
  }
  for (const [index, mass] of masses.entries()) {
    if (!Number.isFinite(mass?.value)) issues.push(`${record.id}: mass ${index + 1} cannot produce a Schwarzschild radius`);
    if (Number.isFinite(mass?.value) && mass.value <= 0) issues.push(`${record.id}: mass ${index + 1} must be positive for the logarithmic census`);
    if (mass?.lower != null && (!Number.isFinite(mass.lower) || mass.lower <= 0 || mass.value < mass.lower)) issues.push(`${record.id}: invalid mass lower bound`);
    if (mass?.upper != null && (!Number.isFinite(mass.upper) || mass.value > mass.upper)) issues.push(`${record.id}: invalid mass upper bound`);
    if (mass?.qualifier === "lower-limit" && !/^>\s+\d/.test(mass.display || "")) issues.push(`${record.id}: lower-limit mass display is not canonical`);
    if (mass?.qualifier === "upper-limit" && !/^<\s+\d/.test(mass.display || "")) issues.push(`${record.id}: upper-limit mass display is not canonical`);
  }
  if (!record.spin?.assessment || !record.spin?.explanation) issues.push(`${record.id}: spin policy missing`);
  if (record.spin?.assessment && !allowedSpinAssessments.has(record.spin.assessment)) issues.push(`${record.id}: invalid spin assessment ${record.spin.assessment}`);
}

/* The Judge cases. Every verdict shown there is the Gaia team's, so what has to
   hold is that the file still matches the published table, that no case can
   reach the page without an explanation, and that the 26 accepted systems are
   exactly the ones the census exhibits. */
const { meta: caseMeta, cases } = JSON.parse(fs.readFileSync("data/gaia-cases.json", "utf8"));
if (new Set(cases.map(item => item.id)).size !== cases.length) issues.push("Gaia case IDs are not unique");
for (const [verdict, expected] of Object.entries(caseMeta.counts)) {
  const found = cases.filter(item => item.verdict === verdict).length;
  if (found !== expected) issues.push(`Gaia cases: expected ${expected} ${verdict}, found ${found}`);
}
for (const item of cases) {
  if (!VERDICT_LABELS[item.verdict]) issues.push(`${item.id}: unknown verdict ${item.verdict}`);
  if (item.verdict !== "solid" && !REASONS[item.reason]) issues.push(`${item.id}: no explanation written for "${item.reason}"`);
  if (/\b(?:NaN|undefined|null|Infinity)\b/.test(explain(item))) issues.push(`${item.id}: invalid value in explanation`);
  if (item.wobbleMas != null) {
    for (const key of ["wobbleError", "periodDays", "parallax", "eccentricity", "inclination", "argPeriastron", "ascendingNode"]) {
      if (!Number.isFinite(item[key])) issues.push(`${item.id}: ${key} is missing, so its orbit cannot be drawn`);
    }
    if (item.eccentricity < 0 || item.eccentricity >= 1) issues.push(`${item.id}: eccentricity ${item.eccentricity} is not a closed orbit`);
  }
  if (item.verdict !== "solid") continue;
  const exhibit = all.find(record => record.name === item.name);
  if (!exhibit) { issues.push(`${item.name}: accepted by the Gaia team but missing from the census`); continue; }
  const massFunction = item.solution === "AstroSpectroSB1"
    ? item.massFunctionVelocity
    : (item.wobbleMas / item.parallax) ** 3 / (item.periodDays / 365.25) ** 2;
  if (Math.abs(companionMass(massFunction, item.starMass) / item.darkMass - 1) > .01) issues.push(`${item.name}: mass does not follow from its orbit`);
}

/* A round number is a promise that someone else will see the same ten. And the
   counted cases are a promise too: the clues taught by then are enough to get
   every one of them right, so nobody loses for following what the page said. */
const TAUGHT = ["lap", "weight", "ring"];
for (let seed = 1000; seed < 10000; seed += 1) {
  const round = deal(cases, seed);
  const again = deal(cases, seed);
  if (round.length !== ROUND || round.some(item => !item) || new Set(round.map(item => item.id)).size !== ROUND) { issues.push(`round ${seed} does not hold ten different cases`); continue; }
  if (round.some((item, index) => item.id !== again[index].id)) issues.push(`round ${seed} is not repeatable`);
  round.slice(0, COUNTED).forEach((item, index) => {
    const taught = TAUGHT.slice(0, levelOf(index) + 1);
    const call = failing(item).some(clue => taught.includes(clue)) ? "refuted" : "solid";
    if (item.verdict !== call) issues.push(`round ${seed}, case ${index + 1}: the clues taught so far give the wrong answer`);
  });
  for (let level = 0; level < 3; level += 1) {
    if (new Set(round.slice(level * 3, level * 3 + 3).map(item => item.verdict)).size !== 2) issues.push(`round ${seed}: clue ${level + 1} is taught with only one kind of answer`);
  }
}
/* The game teaches three clues. If a data update ever made them a poor guide,
   the page would be teaching people to be wrong. */
const { right: agreed, of: decided } = clueRecord(cases);
if (agreed / decided < .9) issues.push(`the Judge clues agree with only ${agreed} of ${decided} decided verdicts`);
/* The only cases the clues get wrong are real black holes, and the page has
   words for those with a quick lap or a thick ring but not for a light one. */
const missed = drawable(cases).filter(item => item.verdict !== "uncertain" && (failing(item).length ? "refuted" : "solid") !== item.verdict);
if (missed.some(item => item.verdict === "refuted" || failing(item).includes("weight"))) issues.push("a decided case breaks the Judge clues in a way the page cannot explain");
if (drawable(cases).length !== 119) issues.push(`expected 119 cases with a path on the sky, found ${drawable(cases).length}`);

/* What each exhibit opens with has to be whole, short, honest about limits and,
   apart from chance twins, its own. */
for (const record of all) {
  const text = story(record);
  if (!text || text.length > 230 || /undefined|NaN|Infinity|null/.test(text)) issues.push(`${record.name}: broken opening "${text}"`);
  if (record.status === "mass-upper-limit" && !text.startsWith("Nobody has found")) issues.push(`${record.name}: an upper limit is described as a find`);
}
if (new Set(all.map(story)).size < all.length * .9) issues.push(`only ${new Set(all.map(story)).size} different openings for ${all.length} exhibits`);

/* The count is written into the page too, for link previews and for the moment
   before the catalog loads. */
const page = fs.readFileSync("index.html", "utf8");
const counted = page.match(/\b\d,\d{3}(?= of them|<\/span> of them)/g) || [];
if (counted.length !== 3 || counted.some(text => text !== blackHoleCount.toLocaleString("en-US"))) issues.push(`index.html should say ${blackHoleCount.toLocaleString("en-US")} three times, found ${counted.join(", ") || "none"}`);

if (issues.length) {
  console.error(issues.join("\n"));
  process.exit(1);
}
const tierCounts = Object.keys(EVIDENCE_TIERS)
  .map(tier => `${tier}:${all.filter(record => record.evidenceTier === tier).length}`)
  .join(" ");

console.log(`Validated ${all.length} sourced, radius-capable exhibits describing ${blackHoleCount} individual black holes and ${upperLimitCount} published upper limits (${curated.length} curated + ${sourceCounts.blackcatCount} BlackCAT + ${sourceCounts.gwoscCount} GWOSC + ${sourceCounts.vdb16Count} van den Bosch + ${sourceCounts.gaiaDr4Count} Gaia DR4).`);
console.log(`Validated ${cases.length} Gaia cases and recomputed all ${caseMeta.counts.solid} accepted masses from their orbits.`);
console.log(`Evidence tiers: ${tierCounts}`);
