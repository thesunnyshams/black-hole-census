import fs from "node:fs";
import path from "node:path";

const ALLOWED_TASKS = new Set(["detect", "compare", "quiz"]);
const ALLOWED_LEVELS = new Set(["beginner", "secondary", "university"]);

function loadRecords() {
  const root = process.cwd();
  const curated = JSON.parse(fs.readFileSync(path.join(root, "data", "blackholes.json"), "utf8")).records;
  let expanded = [];
  try {
    expanded = JSON.parse(fs.readFileSync(path.join(root, "data", "expanded-records.json"), "utf8")).records || [];
  } catch (_) {
    // The API remains useful with only the curated starter set.
  }
  const byId = new Map();
  for (const record of [...curated, ...expanded]) if (!byId.has(record.id)) byId.set(record.id, record);
  return byId;
}

function compactRecord(record) {
  if (!record) return null;
  return {
    id: record.id,
    name: record.name,
    kind: record.kind,
    status: record.status,
    population: record.population,
    detection: record.detectionLabel,
    distance: record.distanceLy?.display || "not published",
    mass: record.kind === "merger-event"
      ? {
          primary: record.components?.[0]?.massSolar?.display,
          secondary: record.components?.[1]?.massSolar?.display,
          remnant: record.remnant?.massSolar?.display
        }
      : record.massSolar?.display,
    spin: record.spin ? { display: record.spin.display, assessment: record.spin.assessment, explanation: record.spin.explanation } : null,
    uncertainty: record.uncertaintySummary,
    evidence: record.evidenceSummary,
    whyItMatters: record.whyItMatters,
    sources: (record.sources || []).map(source => ({ label: source.label, url: source.url }))
  };
}

function extractOutputText(payload) {
  return (payload.output || [])
    .filter(item => item.type === "message")
    .flatMap(item => item.content || [])
    .filter(item => item.type === "output_text")
    .map(item => item.text)
    .join("\n")
    .trim();
}

export default async function handler(request, response) {
  if (request.method !== "POST") {
    response.setHeader("allow", "POST");
    return response.status(405).json({ error: "Use POST for the learning guide." });
  }
  const body = typeof request.body === "string" ? JSON.parse(request.body || "{}") : (request.body || {});
  if (!ALLOWED_TASKS.has(body.task) || !ALLOWED_LEVELS.has(body.level)) {
    return response.status(400).json({ error: "Invalid guide task or learning level." });
  }
  const records = loadRecords();
  const record = records.get(String(body.recordId || ""));
  const comparison = records.get(String(body.compareId || ""));
  if (!record) return response.status(404).json({ error: "That curated exhibit was not found." });
  if (!process.env.OPENAI_API_KEY) return response.status(503).json({ error: "The live guide is not configured." });

  const tasks = {
    detect: "Explain how astronomers detected this object or event and why that evidence supports the catalog status.",
    compare: "Compare the selected exhibit with the comparison exhibit. Use only supplied measurements and emphasize one meaningful difference in evidence or scale.",
    quiz: "Write one short multiple-choice knowledge check with three options, then give the answer on a separate line with a one-sentence explanation."
  };
  const instructions = [
    "You are the learning guide inside an educational black-hole museum.",
    "Use only the supplied curated record data. Never add a measurement, citation, classification, or historical claim from background knowledge.",
    "If the records do not support a requested claim, say that the supplied catalog does not answer it.",
    "Preserve uncertainty language and distinguish published/model-inferred facts from an explanatory analogy.",
    "Never describe the 3D illustration as an observation or claim that spin controls its animation.",
    "Write for the requested learning level in at most 130 words. Use plain text, no markdown table and no invented citation."
  ].join(" ");
  const input = JSON.stringify({
    task: tasks[body.task],
    learningLevel: body.level,
    selectedRecord: compactRecord(record),
    comparisonRecord: body.task === "compare" ? compactRecord(comparison) : null
  });

  try {
    const apiResponse = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "authorization": `Bearer ${process.env.OPENAI_API_KEY}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        model: "gpt-5.6",
        reasoning: { effort: "low" },
        text: { verbosity: "low" },
        max_output_tokens: 320,
        instructions,
        input
      })
    });
    const payload = await apiResponse.json();
    if (!apiResponse.ok) {
      console.error("OpenAI guide error", apiResponse.status, payload?.error?.type || "unknown");
      return response.status(502).json({ error: "The live guide could not answer right now." });
    }
    const text = extractOutputText(payload);
    if (!text) return response.status(502).json({ error: "The live guide returned no text." });
    return response.status(200).json({ text, model: "gpt-5.6", grounded: true });
  } catch (error) {
    console.error("OpenAI guide request failed", error?.message || error);
    return response.status(502).json({ error: "The live guide could not be reached." });
  }
}
