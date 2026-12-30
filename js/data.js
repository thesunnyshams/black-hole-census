/* The catalog only changes when the site deploys, so both files are fetched
   with ordinary caching. They were previously fetched with `no-store`, which
   re-downloaded the megabyte-scale supplemental catalog on every single page
   load and could never warm up. */
export async function loadCensus() {
  /* Asked for together: the second does not depend on the first. */
  const supplement = fetch("./data/expanded-records.json");
  supplement.catch(() => {});   // dealt with below, where it is awaited
  const response = await fetch("./data/blackholes.json");
  if (!response.ok) throw new Error(`The curated census could not be loaded (${response.status}).`);
  const payload = await response.json();
  if (!payload || !Array.isArray(payload.records)) throw new Error("The census file has an invalid shape.");
  try {
    const expandedResponse = await supplement;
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

/* Fetched the first time Judge opens, not with the census: most visits never
   need it. */
export async function loadGaiaCases() {
  const response = await fetch("./data/gaia-cases.json");
  if (!response.ok) throw new Error(`The Gaia cases could not be loaded (${response.status}).`);
  const payload = await response.json();
  if (!Array.isArray(payload?.cases)) throw new Error("The Gaia case file has an invalid shape.");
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
