import fs from "node:fs";
import { buildGuideResponse } from "../js/ui/guide.js";

const curated = JSON.parse(fs.readFileSync("data/blackholes.json", "utf8")).records;
const expanded = JSON.parse(fs.readFileSync("data/expanded-records.json", "utf8")).records;
const records = [...curated, ...expanded];
const center = records.find(record => record.featuredRole === "milky-way-center");
const nearby = records.find(record => record.id === "gaia-bh1");
const tasks = ["detect", "compare", "quiz"];
const levels = ["beginner", "secondary", "university"];
const issues = [];

for (const record of records) {
  const comparison = record === center ? nearby : center;
  for (const task of tasks) {
    for (const level of levels) {
      const label = `${record.id}/${task}/${level}`;
      const response = buildGuideResponse({ record, comparison, task, level });
      if (typeof response !== "string" || !response.trim()) issues.push(`${label}: empty response`);
      if (/\b(?:NaN|undefined|Infinity)\b/.test(response || "")) issues.push(`${label}: invalid value in response`);
      if (task === "quiz" && (response?.match(/data-quiz-key=/g) || []).length !== 4) issues.push(`${label}: quiz does not have four options`);
    }
  }
}

const millionRecord = {
  ...nearby,
  id: "validator-million",
  name: "Validator million",
  massSolar: { ...nearby.massSolar, value: 1e7, display: "10 million M☉" }
};
const unitRecord = {
  ...nearby,
  id: "validator-unit",
  name: "Validator unit",
  massSolar: { ...nearby.massSolar, value: 1, display: "1 M☉" }
};
const millionResponse = buildGuideResponse({
  record: millionRecord,
  comparison: unitRecord,
  task: "compare",
  level: "secondary"
});
if (!millionResponse.includes("10 million times")) issues.push("million-scale ratio is not formatted in millions");

if (issues.length) {
  console.error(issues.join("\n"));
  process.exit(1);
}

console.log(`Validated ${records.length * tasks.length * levels.length} record-grounded study-guide responses.`);
