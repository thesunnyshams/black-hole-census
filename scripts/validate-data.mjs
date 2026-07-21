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

if (all.length !== 100) issues.push(`Expected 100 exhibits, found ${all.length}`);
if (new Set(all.map(record => record.id)).size !== all.length) issues.push("Exhibit IDs are not unique");

for (const record of all) {
  if (!record.sources?.length) issues.push(`${record.id}: missing source`);
  if (record.distanceLy?.value != null && (!Number.isFinite(record.distanceLy.value) || record.distanceLy.value <= 0)) issues.push(`${record.id}: distance must be positive for the logarithmic census`);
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
  for (const [index, mass] of masses.entries()) {
    if (!Number.isFinite(mass?.value)) issues.push(`${record.id}: mass ${index + 1} cannot produce a Schwarzschild radius`);
    if (Number.isFinite(mass?.value) && mass.value <= 0) issues.push(`${record.id}: mass ${index + 1} must be positive for the logarithmic census`);
    if (mass?.lower != null && mass.value < mass.lower) issues.push(`${record.id}: mass below interval`);
    if (mass?.upper != null && mass.value > mass.upper) issues.push(`${record.id}: mass above interval`);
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
console.log(`Validated ${all.length} sourced, radius-capable exhibits (${expandedPayload.meta.blackcatCount} BlackCAT + ${expandedPayload.meta.gwoscCount} GWOSC supplemental records).`);
