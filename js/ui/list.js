import { searchText } from "../data.js";
import { formatDistanceShort, populationLabel } from "../physics.js";

/* The same scale the census chart uses, referenced rather than repeated. These
   were a third copy of the method colours, already diverged from the ones the
   chart drew with, so one object could show two colours depending on whether
   you looked at the rail or the plot. The values live in styles.css. */
const METHOD_COLORS = {
  "astrometry": "var(--method-astrometry)",
  "astrometry-radial-velocity": "var(--method-astrometry)",
  "x-ray-binary-dynamics": "var(--method-xray)",
  "stellar-orbits-eht": "var(--method-eht)",
  "gravitational-waves": "var(--method-waves)",
  "galaxy-centre-dynamics": "var(--method-galaxy)",
  "megamaser-dynamics": "var(--method-maser)",
  "reverberation-mapping": "var(--method-reverb)",
  "cluster-dynamics": "var(--method-cluster)"
};

export function createCatalog(dom, onSelect) {
  let all = [];
  let filtered = [];
  let selectedId = null;
  let nearestFirst = true;

  function visibleRows() {
    return [...dom.list.querySelectorAll("[data-id]")];
  }

  function setTabStop(id) {
    const rows = visibleRows();
    const target = rows.find(row => row.dataset.id === id) || rows[0];
    rows.forEach(row => { row.tabIndex = row === target ? 0 : -1; });
    return target;
  }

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
    dom.list.innerHTML = rows.map((record, index) => {
      const special = record.featuredRole === "milky-way-center";
      const selected = record.id === selectedId;
      const hasVisibleSelection = rows.some(item => item.id === selectedId);
      return `<button class="object-row${special ? " row-special" : ""}" type="button" role="option" aria-selected="${selected}" tabindex="${selected || (!hasVisibleSelection && index === 0) ? 0 : -1}" data-id="${record.id}" style="--method-color:${METHOD_COLORS[record.detectionMethod] || "var(--bone-600)"}">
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

  dom.list.addEventListener("keydown", event => {
    const row = event.target.closest("[data-id]");
    if (!row) return;
    if (["Enter", " "].includes(event.key)) {
      event.preventDefault();
      row.click();
      return;
    }
    if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
    const rows = visibleRows();
    const index = rows.indexOf(row);
    const nextIndex = event.key === "Home" ? 0
      : event.key === "End" ? rows.length - 1
        : Math.max(0, Math.min(rows.length - 1, index + (event.key === "ArrowDown" ? 1 : -1)));
    event.preventDefault();
    const target = setTabStop(rows[nextIndex]?.dataset.id);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "nearest" });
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
    setSelected(id) {
      selectedId = id;
      const rows = visibleRows();
      rows.forEach(row => row.setAttribute("aria-selected", String(row.dataset.id === id)));
      setTabStop(id);
    }
  };
}
