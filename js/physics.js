import { num, sigfmt } from "./util.js";

export const RS_KM_PER_SOLAR_MASS = 2.95325008;
export const LIGHT_KM_S = 299792.458;
export const EARTH_RADIUS_KM = 6371.0;
export const SUN_RADIUS_KM = 695700;
export const AU_KM = 149597870.7;

/* SI constants, for the parts of the interface that work in kilograms rather
   than solar masses. G and ħ are CODATA values; c and k_B are exact by
   definition. The solar mass is derived from the IAU nominal GM☉ so that the
   two routes to a horizon radius cannot disagree. */
export const G = 6.67430e-11;
export const C = 299792458;
export const HBAR = 1.054571817e-34;
export const K_B = 1.380649e-23;
export const SOLAR_MASS_KG = 1.32712440018e20 / G;
export const EARTH_MASS_KG = 5.9722e24;
export const SECONDS_PER_YEAR = 31557600;

/* Every quantity below is an exact consequence of the Schwarzschild solution
   for a non-rotating, uncharged black hole. None of them is a measurement. */

export function horizonRadius(massKg) {
  return 2 * G * massKg / (C * C);
}

/* Mass over the volume inside the horizon. It falls as 1/M², which is why the
   biggest black holes are the least dense things in this whole interface. */
export function meanDensity(massKg) {
  const radius = horizonRadius(massKg);
  return massKg / ((4 / 3) * Math.PI * radius ** 3);
}

export function hawkingTemperature(massKg) {
  return HBAR * C ** 3 / (8 * Math.PI * G * massKg * K_B);
}

export function evaporationYears(massKg) {
  return 5120 * Math.PI * G ** 2 * massKg ** 3 / (HBAR * C ** 4) / SECONDS_PER_YEAR;
}

/* Difference in gravitational acceleration between your head and your feet at
   the horizon, per metre of separation. This is what decides whether crossing
   one would kill you, and it is smaller for bigger black holes. */
export function tidalStretch(massKg) {
  return 2 * G * massKg / horizonRadius(massKg) ** 3;
}

/* Mass of an unseen companion, in solar masses, from an orbit's mass function
   and the mass of the star being pulled around. The mass function is
   M2³ / (M1 + M2)², which has no tidy inverse, so it is solved by repeating
   M2 = (f · (M1 + M2)²)^(1/3) until it stops moving. */
export function companionMass(massFunction, starMass) {
  let mass = massFunction + starMass;
  for (let step = 0; step < 200; step += 1) mass = Math.cbrt(massFunction * (starMass + mass) ** 2);
  return mass;
}

/* Where a star sits on the sky, relative to the point it and its companion
   both circle, at `turns` through one lap counted from closest approach.
   Uses the published orbit: size in milliarcseconds, eccentricity and three
   angles in degrees. `scale` redraws the same orbit larger or smaller. */
export function skyPosition(orbit, turns, scale = 1) {
  const rad = Math.PI / 180;
  const [i, w, o] = [orbit.inclination * rad, orbit.argPeriastron * rad, orbit.ascendingNode * rad];
  const e = orbit.eccentricity, a = orbit.wobbleMas * scale;
  /* Kepler's equation has no closed form. Halving the interval is slower than
     Newton's method but cannot fail near a parabola, and one of these orbits
     has an eccentricity of 0.99. */
  const mean = (turns - Math.floor(turns)) * 2 * Math.PI;
  let low = 0, high = 2 * Math.PI;
  for (let step = 0; step < 48; step += 1) {
    const middle = (low + high) / 2;
    if (middle - e * Math.sin(middle) < mean) low = middle; else high = middle;
  }
  const x = Math.cos(low) - e, y = Math.sqrt(1 - e * e) * Math.sin(low);
  return {
    north: a * (x * (Math.cos(w) * Math.cos(o) - Math.sin(w) * Math.sin(o) * Math.cos(i))
      - y * (Math.sin(w) * Math.cos(o) + Math.cos(w) * Math.sin(o) * Math.cos(i))),
    east: a * (x * (Math.cos(w) * Math.sin(o) + Math.sin(w) * Math.cos(o) * Math.cos(i))
      - y * (Math.sin(w) * Math.sin(o) - Math.cos(w) * Math.cos(o) * Math.cos(i)))
  };
}

export function displayMass(record) {
  if (record.kind === "merger-event") return record.remnant?.massSolar || record.components?.[0]?.massSolar;
  return record.massSolar;
}

/* A merger can hold a body that is not a black hole. Those masses are still
   published and still shown, but they are never counted or plotted as black
   holes. */
const NOT_BLACK_HOLES = new Set(["neutron-star", "uncertain-compact-object"]);

export function isBlackHole(nature) {
  return !NOT_BLACK_HOLES.has(nature);
}

export function natureLabel(nature) {
  return ({
    "neutron-star": "neutron star",
    "uncertain-compact-object": "neutron star or low-mass black hole"
  })[nature] || "black hole";
}

export function allMasses(record) {
  if (record.kind !== "merger-event") return [{ label: "Black hole", measurement: record.massSolar, nature: "confirmed-black-hole" }];
  const rows = (record.components || []).map((component, index) => ({
    label: component.role === "primary" ? "Primary" : component.role === "secondary" ? "Secondary" : `Component ${index + 1}`,
    measurement: component.massSolar,
    nature: component.nature
  }));
  if (record.remnant?.massSolar) rows.push({ label: "Remnant", measurement: record.remnant.massSolar, nature: record.remnant.nature });
  return rows;
}

/* How many black holes an exhibit actually claims. A merger's neutron star is
   not one, and neither is a ceiling published for a black hole nobody detected.
   The test is the status, not the mass: a confirmed black hole whose mass is
   only bounded from above is still a black hole. */
export function blackHolesIn(record) {
  if (record.kind === "merger-event") {
    return [...(record.components || []).map(component => component.nature), record.remnant?.nature]
      .filter(nature => nature && isBlackHole(nature)).length;
  }
  return record.status === "mass-upper-limit" ? 0 : 1;
}

export function schwarzschildRadius(measurement) {
  if (!measurement || !Number.isFinite(measurement.value)) return null;
  return {
    value: measurement.value * RS_KM_PER_SOLAR_MASS,
    lower: Number.isFinite(measurement.lower) ? measurement.lower * RS_KM_PER_SOLAR_MASS : null,
    upper: Number.isFinite(measurement.upper) ? measurement.upper * RS_KM_PER_SOLAR_MASS : null,
    unit: "km",
    origin: "derived",
    qualifier: measurement.qualifier,
    formula: "rₛ = 2GM/c²"
  };
}

export function formatRadius(radius) {
  if (!radius) return "Not available";
  const v = radius.value;
  const valueText = v >= 1e6 ? `${num(v / 1e6, v >= 1e8 ? 0 : 2)} million km` : `${sigfmt(v)} km`;
  if (radius.qualifier === "lower-limit") return `> ${valueText}`;
  if (radius.qualifier === "upper-limit") return `< ${valueText}`;
  if (radius.lower == null || radius.upper == null) return `about ${valueText}`;
  const minus = v - radius.lower;
  const plus = radius.upper - v;
  if (v >= 1e6) return `${valueText} (+${num(plus / 1e3, 0)}k/−${num(minus / 1e3, 0)}k km)`;
  if (Math.abs(plus - minus) < Math.max(0.02, v * .002)) return `${valueText} ± ${sigfmt((plus + minus) / 2)} km`;
  return `${valueText} (+${sigfmt(plus)}/−${sigfmt(minus)} km)`;
}

function rangeText(radius, divisor, unit, digits = 2) {
  const center = radius.value / divisor;
  if (radius.qualifier === "lower-limit") return `more than ${num(center, digits)} ${unit}`;
  if (radius.qualifier === "upper-limit") return `less than ${num(center, digits)} ${unit}`;
  if (radius.lower == null || radius.upper == null) return `${num(center, digits)} ${unit}`;
  const low = radius.lower / divisor;
  const high = radius.upper / divisor;
  return `${num(center, digits)} ${unit} (range ${num(low, digits)}–${num(high, digits)})`;
}

export function radiusFact(record, measurement = displayMass(record), label = "this black hole") {
  const radius = schwarzschildRadius(measurement);
  if (!radius) return null;
  const key = Array.from(record.id || "x").reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const seconds = radius.value / LIGHT_KM_S;
  const lowerLimit = radius.qualifier === "lower-limit";
  const upperLimit = radius.qualifier === "upper-limit";
  const timeQualifier = lowerLimit ? "more than" : upperLimit ? "less than" : "about";

  if (radius.value > AU_KM * .02) {
    return {
      label: "Scale analogy · derived",
      text: `Its non-spinning comparison radius is ${rangeText(radius, AU_KM, "AU", 3)}. Light needs ${timeQualifier} ${num(seconds, seconds < 100 ? 1 : 0)} seconds to cross that radius.`
    };
  }
  if (radius.value > SUN_RADIUS_KM * .5) {
    return {
      label: "Scale analogy · derived",
      text: `The full mass-equivalent horizon diameter would span ${rangeText({ value: radius.value * 2, lower: radius.lower == null ? null : radius.lower * 2, upper: radius.upper == null ? null : radius.upper * 2, qualifier: radius.qualifier }, SUN_RADIUS_KM * 2, "Sun diameters", 2)}.`
    };
  }
  if (radius.value > EARTH_RADIUS_KM * .5) {
    return {
      label: "Scale analogy · derived",
      text: `Its mass-equivalent radius is ${rangeText(radius, EARTH_RADIUS_KM, "Earth radii", 2)}. This comparison uses mass only; the 3D model is normalized to fit the screen.`
    };
  }

  const micros = seconds * 1e6;
  if (lowerLimit) {
    return {
      label: "Radius lower limit · derived",
      text: `The true non-spinning comparison radius must exceed ${formatRadius(radius).replace(/^>\s*/, "")} because the published mass is only a lower limit. Light would take more than ${num(micros, 0)} microseconds to cross it.`
    };
  }
  if (upperLimit) {
    return {
      label: "Radius upper limit · derived",
      text: `The published mass gives an upper bound: the non-spinning comparison radius is less than ${formatRadius(radius).replace(/^<\s*/, "")}.`
    };
  }
  const factTemplates = [
    `Light would cross ${label}'s ${formatRadius(radius).replace(/^about /, "")} comparison radius in about ${num(micros, 0)} microseconds.`,
    `${label[0].toUpperCase() + label.slice(1)} packs the displayed mass inside a non-spinning comparison radius of only ${formatRadius(radius).replace(/^about /, "")}.`,
    `Double the radius to picture the full horizon diameter: about ${sigfmt(radius.value * 2)} km, with the uncertainty inherited directly from the mass estimate.`
  ];
  return { label: "Radius fact · derived", text: factTemplates[key % factTemplates.length] };
}

export function formatDistanceShort(record) {
  const d = record.distanceLy?.value;
  if (!Number.isFinite(d)) return "Distance unknown";
  if (d >= 1e9) return `${num(d / 1e9, 2)} billion ly`;
  if (d >= 1e6) return `${num(d / 1e6, 1)} million ly`;
  return `${num(d, 0)} ly`;
}

/* How much of a black hole's mass was actually measured on that object, as
   opposed to inferred from a relation calibrated on other objects. This is
   orthogonal to `status`, which says how sure anyone is that a black hole is
   there at all, and to `reviewLevel`, which says how hard this project looked
   at the record. A confirmed black hole can sit in tier C and a non-detection
   can sit in tier A. */
export const EVIDENCE_TIERS = {
  A: {
    label: "Direct",
    short: "A",
    summary: "Weighed by its own gravity",
    explanation: "The mass comes from something this black hole moves: a companion star's orbit, stars or gas circling a galactic nucleus, maser clumps in a disk, or a fit to the gravitational waves the merger itself emitted. Nothing about the number depends on other black holes."
  },
  B: {
    label: "Calibrated",
    short: "B",
    summary: "Measured, then scaled by a population factor",
    explanation: "Something real was timed on this object: the delay between a flare and its echo in the broad emission lines, which gives the size of the responding region. Turning that size into a mass needs a virial factor calibrated across the whole reverberation-mapped population, and that step carries roughly a factor of three of systematic uncertainty the quoted interval does not show."
  },
  C: {
    label: "Statistical",
    short: "C",
    summary: "Inferred from a relation calibrated on tier B",
    explanation: "One property of this object, usually an emission-line width, is fed through a relation calibrated on the small number of black holes in tier B. It is a defensible estimate for a population and a weak claim about any single object, which is why these are kept out of the census by default."
  }
};

/* Every detection route this project knows maps to exactly one tier. The
   validator enforces the mapping so an ingest cannot quietly promote a
   catalog's estimates into direct measurements. */
export const TIER_BY_METHOD = {
  "astrometry": "A",
  "astrometry-radial-velocity": "A",
  "x-ray-binary-dynamics": "A",
  "stellar-orbits-eht": "A",
  "gravitational-waves": "A",
  "galaxy-centre-dynamics": "A",
  "megamaser-dynamics": "A",
  "cluster-dynamics": "A",
  "reverberation-mapping": "B",
  "single-epoch-virial": "C"
};

/* Astrometry with and without velocities are two different claims about how a
   mass was obtained, so they stay separate in the data and in the study guide.
   On the chart they are one kind of evidence, a star seen to move. */
export function methodGroup(method) {
  return method === "astrometry" ? "astrometry-radial-velocity" : method;
}

export function evidenceTier(record) {
  return EVIDENCE_TIERS[record.evidenceTier] || null;
}

export function populationLabel(value) {
  return ({
    dormant: "Dormant stellar-mass",
    "x-ray-binary": "X-ray binary",
    "intermediate-mass": "Intermediate-mass",
    supermassive: "Supermassive",
    "gravitational-wave": "Merger event"
  })[value] || value;
}

export function statusLabel(value) {
  return ({
    "confirmed-black-hole": "Confirmed black hole",
    "strongly-supported-black-hole": "Strongly supported",
    "confirmed-event": "Confident GW event",
    "black-hole-candidate": "Black-hole candidate",
    "mass-upper-limit": "Upper limit only, no detection"
  })[value] || value;
}

/* An upper limit is not a weaker detection, it is the absence of one. The
   census groups it with the candidates rather than with the measurements. */
export function confidenceTier(record) {
  return ["black-hole-candidate", "mass-upper-limit"].includes(record.status) ? "candidate" : "supported";
}
