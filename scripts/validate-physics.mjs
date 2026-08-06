/* The size sandbox lets a visitor put in any mass at all, so its arithmetic is
   pinned here against values that are checkable in any textbook. A regression
   in these constants would be invisible in the interface: the numbers would
   simply be wrong, confidently. */

import {
  EARTH_MASS_KG, RS_KM_PER_SOLAR_MASS, SOLAR_MASS_KG, evaporationYears,
  hawkingTemperature, horizonRadius, meanDensity, tidalStretch
} from "../js/physics.js";

const issues = [];

/* Agree within `tolerance` as a fraction, which is how published values for
   these quantities are themselves quoted. */
function close(label, actual, expected, tolerance = 0.01) {
  const off = Math.abs(actual - expected) / Math.abs(expected);
  if (!(off <= tolerance)) issues.push(`${label}: got ${actual.toPrecision(6)}, expected about ${expected.toPrecision(6)} (off by ${(off * 100).toFixed(2)}%)`);
}

// The two routes to a horizon radius must not disagree.
close("solar-mass horizon radius, SI route vs solar route",
  horizonRadius(SOLAR_MASS_KG), RS_KM_PER_SOLAR_MASS * 1000, 1e-6);

// Standard reference values.
close("Sun horizon radius", horizonRadius(SOLAR_MASS_KG), 2953.25);
close("Earth horizon radius", horizonRadius(EARTH_MASS_KG), 8.87e-3);
close("Sagittarius A* horizon radius", horizonRadius(4.297e6 * SOLAR_MASS_KG), 1.269e10);
close("solar-mass mean density", meanDensity(SOLAR_MASS_KG), 1.84e19, 0.02);

/* A supermassive black hole is less dense than the air in the room. This is the
   single most counterintuitive number in the section, so it is pinned. */
close("M87*-mass mean density", meanDensity(6.5e9 * SOLAR_MASS_KG), 0.436, 0.02);

close("solar-mass Hawking temperature", hawkingTemperature(SOLAR_MASS_KG), 6.17e-8, 0.01);
close("solar-mass evaporation time", evaporationYears(SOLAR_MASS_KG), 2.1e67, 0.02);
close("solar-mass tidal stretch at the horizon", tidalStretch(SOLAR_MASS_KG), 1.03e10, 0.02);

// Scaling laws: radius linear in mass, density and tidal stretch as 1/M².
close("radius scales linearly with mass",
  horizonRadius(1000 * SOLAR_MASS_KG) / horizonRadius(SOLAR_MASS_KG), 1000, 1e-9);
close("density scales as one over mass squared",
  meanDensity(SOLAR_MASS_KG) / meanDensity(1000 * SOLAR_MASS_KG), 1e6, 1e-9);
close("tidal stretch scales as one over mass squared",
  tidalStretch(SOLAR_MASS_KG) / tidalStretch(1000 * SOLAR_MASS_KG), 1e6, 1e-9);

if (issues.length) {
  console.error(issues.join("\n"));
  process.exit(1);
}
console.log("Validated 13 derived-physics values against published references.");
