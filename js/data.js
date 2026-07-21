export async function loadCensus() {
  const response = await fetch("./data/blackholes.json", { cache: "no-store" });
  if (!response.ok) throw new Error(`The curated census could not be loaded (${response.status}).`);
  const payload = await response.json();
  if (!payload || !Array.isArray(payload.records)) throw new Error("The census file has an invalid shape.");
  try {
    const expandedResponse = await fetch("./data/expanded-records.json", { cache: "no-store" });
    if (expandedResponse.ok) {
      const expanded = await expandedResponse.json();
      if (Array.isArray(expanded.records)) {
        const curatedIds = new Set(payload.records.map(record => record.id));
        payload.records.push(...expanded.records.filter(record => !curatedIds.has(record.id)));
        payload.expandedMeta = expanded.meta;
      }
    }
  } catch (error) {
    console.warn("Expanded catalog unavailable; using curated starter set.", error);
  }
  return payload;
}

export function searchText(record) {
  return [
    record.name,
    ...(record.aliases || []),
    record.population,
    record.detectionLabel,
    record.status
  ].filter(Boolean).join(" ").toLowerCase();
}
