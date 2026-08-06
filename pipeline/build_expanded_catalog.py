#!/usr/bin/env python3
"""Build a 100-exhibit deadline snapshot from BlackCAT and GWOSC.

The curated records in data/blackholes.json always win. This script creates only
thin supplemental records with catalog-level provenance and conservative status
labels. It intentionally rejects entries that cannot support a mass-equivalent
Schwarzschild radius.
"""

from __future__ import annotations

import html
import json
import math
import re
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CURATED_PATH = ROOT / "data" / "blackholes.json"
OUTPUT_PATH = ROOT / "data" / "expanded-records.json"
BLACKCAT_LIST = "https://www.sc.eso.org/~jcorral/BlackCAT/transients.php"
BLACKCAT_INFO = "https://www.sc.eso.org/~jcorral/BlackCAT/info.php?id={}"
GWOSC_URL = "https://gwosc.org/api/v2/catalogs/GWTC/events?include-default-parameters=true&pagesize=50"
LY_PER_KPC = 3261.56378
LY_PER_MPC = 3_261_563.78


def fetch_text(url: str) -> str:
    request = urllib.request.Request(url, headers={"User-Agent": "Black-Hole-Census-Build-Week/1.0"})
    with urllib.request.urlopen(request, timeout=45) as response:
        return response.read().decode("utf-8", errors="replace")


def clean(fragment: str) -> str:
    fragment = re.sub(r"<br\s*/?>", " ", fragment, flags=re.I)
    fragment = re.sub(r"<[^>]+>", "", fragment)
    return " ".join(html.unescape(fragment).replace("−", "-").split())


def row_value(page: str, heading_pattern: str) -> tuple[str | None, str | None]:
    match = re.search(
        rf"<tr[^>]*>\s*<th[^>]*>\s*{heading_pattern}.*?</th>\s*<td[^>]*>(.*?)</td>\s*<td[^>]*>(.*?)</td>",
        page,
        flags=re.I | re.S,
    )
    if not match:
        return None, None
    value = clean(match.group(1))
    ref_match = re.search(r"href=['\"]([^'\"]+)", match.group(2), flags=re.I)
    return value or None, ref_match.group(1) if ref_match else None


def parse_measurement(raw: str | None) -> dict | None:
    if not raw:
        return None
    value_text = raw.replace(",", "").replace("±", "+/-").strip()
    numbers = [float(item) for item in re.findall(r"(?<![A-Za-z])[-+]?\d+(?:\.\d+)?", value_text)]
    if not numbers:
        return None
    if value_text.startswith((">", "≥")):
        value = abs(numbers[0])
        return {"value": value, "lower": value, "upper": None, "qualifier": "lower-limit"}
    if value_text.startswith(("<", "≤")):
        value = abs(numbers[0])
        return {"value": value, "lower": None, "upper": value, "qualifier": "upper-limit"}
    value = abs(numbers[0])
    plus_minus = re.search(r"\+/-\s*(\d+(?:\.\d+)?)", value_text)
    if plus_minus:
        error = float(plus_minus.group(1))
        return {"value": value, "lower": max(0, value - error), "upper": value + error, "qualifier": "estimate"}
    plus = re.search(r"\+(\d+(?:\.\d+)?)", value_text)
    minus = re.search(r"-(\d+(?:\.\d+)?)", value_text[len(str(numbers[0])) :])
    if plus or minus:
        hi = value + (float(plus.group(1)) if plus else 0)
        lo = max(0, value - (float(minus.group(1)) if minus else 0))
        return {"value": value, "lower": lo, "upper": hi, "qualifier": "estimate"}
    range_match = re.fullmatch(r"\s*(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*", value_text)
    if range_match:
        low, high = map(float, range_match.groups())
        return {"value": (low + high) / 2, "lower": low, "upper": high, "qualifier": "range-only"}
    return {"value": value, "lower": None, "upper": None, "qualifier": "approximate"}


def measurement_display(parsed: dict, raw: str, unit: str) -> str:
    """Show the one adopted value, not alternate values from the same cell."""
    if parsed.get("qualifier") in {"lower-limit", "upper-limit"}:
        comparator = ">" if parsed["qualifier"] == "lower-limit" else "<"
        stripped = re.sub(r"^[<>≤≥]\s*", "", raw.strip())
        first = re.match(r"\d+(?:\.\d+)?(?:\s*(?:±|\+/-)\s*\d+(?:\.\d+)?)?", stripped)
        adopted = first.group(0).replace("+/-", "±") if first else f"{parsed['value']:g}"
        adopted = re.sub(r"\s*±\s*", " ± ", adopted)
        return f"{comparator} {adopted} {unit}"
    return f"{raw} {unit}".strip()


def blackcat_status(page: str) -> str:
    lower = clean(page).lower()
    if "dynamically confirmed bh" in lower:
        return "confirmed-black-hole"
    if "strong bh candidate" in lower or "highly probable" in lower:
        return "strongly-supported-black-hole"
    return "black-hole-candidate"


def parse_blackcat() -> list[dict]:
    listing = fetch_text(BLACKCAT_LIST)
    ids = list(dict.fromkeys(re.findall(r"info\.php\?id=(\d+)", listing)))
    records: list[dict] = []
    def parse_one(object_id: str) -> dict | None:
        url = BLACKCAT_INFO.format(object_id)
        page = fetch_text(url)
        name_match = re.search(r"<h2><strong>(.*?)</h2>", page, flags=re.I | re.S)
        if not name_match:
            return None
        name = clean(name_match.group(1))
        alias_match = re.search(r"</h2></strong>\s*<h4>(.*?)</h4>", page, flags=re.I | re.S)
        aliases = [clean(alias_match.group(1))] if alias_match and clean(alias_match.group(1)) else []
        distance_raw, distance_ref = row_value(page, r"Distance\s*\[kpc\]")
        mass_raw, mass_ref = row_value(page, r"BH mass\s*\(M<sub>1</sub>\)")
        mass_origin = "model-inferred"
        method = "Dynamical binary-system mass estimate"
        mass = parse_measurement(mass_raw)
        if not mass:
            function_raw, function_ref = row_value(page, r"Mass function.*?\[M<sub>")
            function = parse_measurement(function_raw)
            if function:
                mass = {"value": function["value"], "lower": function["value"], "upper": None, "qualifier": "lower-limit"}
                mass_raw = function_raw
                mass_ref = function_ref
                mass_origin = "published-observation"
                method = "Dynamical mass-function lower bound"
        if not mass:
            return None

        mass_measurement = {
            **mass,
            "display": measurement_display(mass, mass_raw or str(mass["value"]), "M☉"),
            "intervalLabel": "BlackCAT published value" if mass["qualifier"] != "lower-limit" else "strict dynamical lower bound, not a full mass estimate",
            "origin": mass_origin,
            "method": method,
            "sourceIds": [f"blackcat-{object_id}"]
        }
        distance = parse_measurement(distance_raw)
        distance_measurement = None
        if distance:
            distance_measurement = {
                "value": distance["value"] * LY_PER_KPC,
                "lower": distance["lower"] * LY_PER_KPC if distance.get("lower") is not None else None,
                "upper": distance["upper"] * LY_PER_KPC if distance.get("upper") is not None else None,
                "display": f"{distance_raw} kpc · about {distance['value'] * LY_PER_KPC:,.0f} light-years",
                "intervalLabel": "BlackCAT published value",
                "qualifier": distance["qualifier"],
                "origin": "published-observation",
                "method": "Catalog-adopted distance",
                "sourceIds": [f"blackcat-{object_id}"]
            }

        status = blackcat_status(page)
        uncertainty = (
            "This thin catalog record uses BlackCAT's adopted dynamical mass and distance. Open the source before using it for detailed scientific work."
            if mass["qualifier"] != "lower-limit"
            else "Only a dynamical mass-function lower bound is available here. The true mass—and therefore the true comparison radius—must be larger."
        )
        source = {"id": f"blackcat-{object_id}", "label": f"BlackCAT object #{object_id}", "url": url}
        if mass_ref:
            source["measurementReference"] = mass_ref
        if distance_ref:
            source["distanceReference"] = distance_ref
        return {
            "id": f"blackcat-{object_id}",
            "kind": "single-object",
            "name": name,
            "aliases": aliases,
            "status": status,
            "population": "x-ray-binary",
            "detectionMethod": "x-ray-binary-dynamics",
            "detectionLabel": "X-ray transient + binary dynamics",
            "evidenceTier": "A",
            "distanceLy": distance_measurement,
            "massSolar": mass_measurement,
            "spin": {
                "assessment": "unknown",
                "display": "Not curated in this deadline snapshot",
                "explanation": "Spin is kept textual and requires separate source review before display.",
                "sourceIds": [f"blackcat-{object_id}"]
            },
            "environment": {"mode": "x-ray", "companion": True, "disk": True},
            "reviewLevel": "catalog-thin",
            "uncertaintySummary": uncertainty,
            "evidenceSummary": "BlackCAT catalogs this Galactic X-ray transient or candidate. Its compact-object mass information comes from binary dynamics or a dynamical lower bound, not from seeing a black-hole surface.",
            "whyItMatters": "It helps reveal how the known Galactic population is assembled from many individually studied binary systems rather than one uniform survey.",
            "sources": [source]
        }

    with ThreadPoolExecutor(max_workers=6) as pool:
        futures = {pool.submit(parse_one, object_id): object_id for object_id in ids}
        for index, future in enumerate(as_completed(futures), start=1):
            record = future.result()
            if record:
                records.append(record)
            if index % 20 == 0 or index == len(ids):
                print(f"Fetched {index}/{len(ids)} BlackCAT pages")
    return records


def gw_param(event: dict, name: str) -> dict | None:
    for item in event.get("default_parameters") or []:
        if item.get("name") == name and item.get("best") is not None:
            return item
    return None


def gw_measurement(item: dict, unit: str = "M☉") -> dict:
    value = float(item["best"])
    lower = value + float(item["lower_error"]) if item.get("lower_error") is not None else None
    upper = value + float(item["upper_error"]) if item.get("upper_error") is not None else None
    decimals = min(2, max(0, int(item.get("decimal_places") or 1)))
    if lower is not None and upper is not None:
        display = f"{value:.{decimals}f} +{upper - value:.{decimals}f}/−{value - lower:.{decimals}f} {unit}"
    else:
        display = f"{value:.{decimals}f} {unit}"
    return {
        "value": value,
        "lower": lower,
        "upper": upper,
        "display": display,
        "intervalLabel": "GWOSC 90% credible interval",
        "qualifier": "estimate",
        "origin": "model-inferred",
        "method": "Gravitational-wave waveform parameter estimation"
    }


def fetch_gwosc() -> list[dict]:
    # The first six cumulative pages supply more than enough complete BBH
    # posteriors for a 100-exhibit deadline snapshot. Fetch them in a small,
    # bounded pool rather than crawling the entire 391-event catalog.
    urls = [GWOSC_URL + f"&page={page}" for page in range(1, 7)]
    events: list[dict] = []
    with ThreadPoolExecutor(max_workers=3) as pool:
        futures = [pool.submit(fetch_text, url) for url in urls]
        for future in as_completed(futures):
            payload = json.loads(future.result())
            events.extend(payload.get("results") or [])
            print(f"Fetched {len(events)} GWOSC events")
    return events


def gw_record(event: dict) -> dict | None:
    params = {name: gw_param(event, name) for name in ("mass_1_source", "mass_2_source", "final_mass_source", "luminosity_distance", "chi_eff", "p_astro")}
    if any(params[name] is None for name in ("mass_1_source", "mass_2_source", "final_mass_source", "luminosity_distance")):
        return None
    secondary = gw_measurement(params["mass_2_source"])
    if secondary.get("lower") is None or secondary["lower"] <= 3:
        return None
    if params["p_astro"] and float(params["p_astro"]["best"]) < 0.5:
        return None
    short_name = event["shortName"]
    name = event.get("name") or short_name.split("-v")[0]
    source_id = f"gwosc-{short_name.lower()}"
    primary = gw_measurement(params["mass_1_source"])
    remnant = gw_measurement(params["final_mass_source"])
    for measurement in (primary, secondary, remnant):
        measurement["sourceIds"] = [source_id]
    distance_mpc = gw_measurement(params["luminosity_distance"], "Mpc")
    distance = {
        **distance_mpc,
        "value": distance_mpc["value"] * LY_PER_MPC,
        "lower": distance_mpc["lower"] * LY_PER_MPC if distance_mpc.get("lower") is not None else None,
        "upper": distance_mpc["upper"] * LY_PER_MPC if distance_mpc.get("upper") is not None else None,
        "display": f"{distance_mpc['display']} · about {distance_mpc['value'] * LY_PER_MPC / 1e9:.2f} billion light-years",
        "method": "Gravitational-wave luminosity-distance inference",
        "sourceIds": [source_id]
    }
    chi = params["chi_eff"]
    spin_display = "Effective binary spin not published"
    if chi:
        chi_measurement = gw_measurement(chi, "")
        spin_display = f"χeff {chi_measurement['display'].strip()} · system-level parameter"
    return {
        "id": source_id,
        "kind": "merger-event",
        "name": name,
        "aliases": [short_name, event.get("catalog", "GWTC")],
        "status": "confirmed-event",
        "population": "gravitational-wave",
        "detectionMethod": "gravitational-waves",
        "detectionLabel": "Gravitational waves",
        "evidenceTier": "A",
        "distanceLy": distance,
        "components": [
            {"role": "primary", "nature": "confirmed-black-hole", "massSolar": primary},
            {"role": "secondary", "nature": "confirmed-black-hole", "massSolar": secondary}
        ],
        "remnant": {"nature": "confirmed-black-hole", "massSolar": remnant},
        "spin": {
            "assessment": "weakly-constrained",
            "display": spin_display,
            "explanation": "χeff combines component spins projected along the orbit; it is not either black hole's rotation speed and never controls the render.",
            "sourceIds": [source_id]
        },
        "environment": {"mode": "merger", "companion": False, "disk": False},
        "reviewLevel": "catalog-thin",
        "uncertaintySummary": "Masses and luminosity distance are source-frame waveform-model estimates with asymmetric 90% credible intervals from GWOSC.",
        "evidenceSummary": "The detector network measured a gravitational-wave signal consistent with two black holes merging. The component and remnant properties are inferred jointly from waveform models.",
        "whyItMatters": "It is one event in the growing gravitational-wave population, revealing black holes that may never emit detectable light.",
        "sources": [
            {"id": source_id, "label": f"GWOSC {short_name} default parameters", "url": event["detail_url"]},
            {"id": "gwosc-attribution", "label": "GWOSC catalog attribution", "url": "https://gwosc.org/acknowledgement/"}
        ]
    }


def normalized_name(name: str) -> str:
    return re.sub(r"[^a-z0-9]", "", name.lower())


def identity_tokens(record: dict) -> set[str]:
    values: list[str] = []
    for value in [record.get("name", ""), *(record.get("aliases") or [])]:
        values.append(value)
        values.extend(re.split(r"\s*[=/]\s*", value))
    return {normalized_name(value) for value in values if normalized_name(value)}


def overlaps_curated(record: dict, curated_tokens: set[str]) -> bool:
    for token in identity_tokens(record):
        for curated in curated_tokens:
            if token == curated:
                return True
            if min(len(token), len(curated)) >= 7 and (token.startswith(curated) or curated.startswith(token)):
                return True
    return False


def main() -> None:
    curated = json.loads(CURATED_PATH.read_text())["records"]
    curated_tokens = set().union(*(identity_tokens(record) for record in curated))
    blackcat = [record for record in parse_blackcat() if not overlaps_curated(record, curated_tokens)]
    gw_candidates = [record for event in fetch_gwosc() if (record := gw_record(event)) is not None]
    gw_candidates = [record for record in gw_candidates if not overlaps_curated(record, curated_tokens)]
    gw_candidates.sort(key=lambda record: record.get("distanceLy", {}).get("value", math.inf))

    needed = max(0, 100 - len(curated) - len(blackcat))
    selected_gw = gw_candidates[:needed]
    expanded = blackcat + selected_gw
    payload = {
        "meta": {
            "version": "2026-07-20",
            "targetCount": 100,
            "curatedCount": len(curated),
            "blackcatCount": len(blackcat),
            "gwoscCount": len(selected_gw),
            "note": "Deadline snapshot. Supplemental records have catalog-level review; featured records in blackholes.json have deeper editorial review."
        },
        "records": expanded
    }
    OUTPUT_PATH.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps(payload["meta"], indent=2))
    if len(curated) + len(expanded) < 100:
        raise SystemExit("Could not assemble 100 radius-capable unique exhibits")


if __name__ == "__main__":
    main()
