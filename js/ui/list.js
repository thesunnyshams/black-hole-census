import { searchText } from "../data.js";
import { formatDistanceShort, populationLabel } from "../physics.js";

const METHOD_COLORS = {
  "astrometry-radial-velocity": "oklch(68% 0.075 151)",
  "x-ray-binary-dynamics": "oklch(68% 0.115 71)",
  "stellar-orbits-eht": "oklch(78% 0.105 78)",
  "gravitational-waves": "oklch(64% 0.075 303)"
};

export function createCatalog(dom, onSelect) {
  let all = [];
  let filtered = [];
  let selectedId = null;
  let nearestFirst = true;

  function sortRows(rows) {
    return [...rows].sort((a, b) => nearestFirst
      ? (a.distanceLy?.value ?? Infinity) - (b.distanceLy?.value ?? Infinity)
      : a.name.localeCompare(b.name, undefined, { numeric: true }));
  }

  function render() {
    const rows = sortRows(filtered);
    if (!rows.length) {
      dom.list.innerHTML = `<div class="catalog-empty"><strong>No exhibit matches that search.</strong><span>Try a name such as Gaia, GW150914, X-ray, or Sagittarius.</span></div>`;
      dom.count.textContent = "0 exhibits";
      return;
    }
    dom.list.innerHTML = rows.map(record => {
      const special = record.featuredRole === "milky-way-center";
      return `<button class="object-row${special ? " row-special" : ""}" type="button" role="option" aria-selected="${record.id === selectedId}" data-id="${record.id}" style="--method-color:${METHOD_COLORS[record.detectionMethod] || "var(--bone-600)"}">
        <span class="row-marker" aria-hidden="true"></span>
        <span><span class="row-name">${special ? "Sagittarius A<span class=\"sgra-star\">*</span>" : record.name}</span><span class="row-meta">${populationLabel(record.population)} · ${record.detectionLabel}</span></span>
        <span class="row-distance">${formatDistanceShort(record)}</span>
      </button>`;
    }).join("");
    dom.count.textContent = `${rows.length} ${rows.length === 1 ? "exhibit" : "exhibits"}`;
  }

  dom.list.addEventListener("click", event => {
    const row = event.target.closest("[data-id]");
    if (!row) return;
    const record = all.find(item => item.id === row.dataset.id);
    if (record) onSelect(record);
  });

  dom.search.addEventListener("input", () => {
    const query = dom.search.value.trim().toLowerCase();
    filtered = query ? all.filter(record => searchText(record).includes(query)) : all;
    render();
  });

  dom.sort.addEventListener("click", () => {
    nearestFirst = !nearestFirst;
    dom.sort.textContent = nearestFirst ? "Nearest first" : "A–Z";
    render();
  });

  return {
    setRecords(records) { all = records; filtered = records; render(); },
    setSelected(id) { selectedId = id; render(); }
  };
}
