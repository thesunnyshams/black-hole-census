import fs from "node:fs";

const curated = JSON.parse(fs.readFileSync("data/blackholes.json", "utf8")).records;
const expandedPayload = JSON.parse(fs.readFileSync("data/expanded-records.json", "utf8"));
const all = [...curated, ...expandedPayload.records];
const issues = [];
const allowedSpinAssessments = new Set(["measured", "model-dependent", "contested", "weakly-constrained", "limit", "unknown"]);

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

const expandedMergerCount = expandedPayload.records.filter(record => record.kind === "merger-event").length;
const expandedBlackcatCount = expandedPayload.records.length - expandedMergerCount;
if (expandedPayload.meta.curatedCount !== curated.length) issues.push(`Metadata curated count ${expandedPayload.meta.curatedCount} does not match ${curated.length}`);
if (expandedPayload.meta.blackcatCount !== expandedBlackcatCount) issues.push(`Metadata BlackCAT count ${expandedPayload.meta.blackcatCount} does not match ${expandedBlackcatCount}`);
if (expandedPayload.meta.gwoscCount !== expandedMergerCount) issues.push(`Metadata GWOSC count ${expandedPayload.meta.gwoscCount} does not match ${expandedMergerCount}`);
if (expandedPayload.meta.targetCount !== all.length) issues.push(`Metadata target count ${expandedPayload.meta.targetCount} does not match ${all.length}`);

/* An exhibit is not a black hole: a merger holds two components plus the inferred
   remnant. Both numbers are reported so copy elsewhere cannot conflate them. */
const blackHoleCount = all.reduce((total, record) => total + (record.kind === "merger-event"
  ? (record.components?.length || 0) + (record.remnant ? 1 : 0)
  : 1), 0);

for (const record of all) {
  if (!record.sources?.length) issues.push(`${record.id}: missing source`);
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

if (issues.length) {
  console.error(issues.join("\n"));
  process.exit(1);
}
console.log(`Validated ${all.length} sourced, radius-capable exhibits describing ${blackHoleCount} individual black holes (${expandedPayload.meta.blackcatCount} BlackCAT + ${expandedPayload.meta.gwoscCount} GWOSC supplemental records).`);
