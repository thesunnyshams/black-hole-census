/* Where along a light ray the accretion disc is.

   lut.js answers where a ray ends up. That is enough to bend a background sky
   and it is not enough to draw a disc, because a disc is not at infinity: it
   is a flat annulus sitting in the middle of the bending, and a ray can cross
   its plane two or three times on the way past. So this file answers the other
   question, the one P0 and P1 deliberately left alone:

     given a ray, how far from the black hole is it after sweeping azimuth χ?

   That is r(χ), the inverse of the integral lut.js evaluates. Inverting it is
   what makes the disc affordable, and there are two regimes:

   - b ≥ b_crit, the rays that pass by and leave. Inverting the elliptic
     integral here is exactly what the Jacobi sn function is, so this is closed
     form: u(χ) = u₁ + (u₂ − u₁)·sn²(w₀ + χ/scale, k). No iteration.
   - b < b_crit, the rays that fall in. Their orbit has no turning point, and
     the closed form would need the reduction for a cubic with two complex
     roots. It is not worth it: the disc stops at the innermost stable circular
     orbit, r = 6M, and on the stretch from infinity down to 6M the integrand
     has no singularity at all, so Gauss-Legendre plus Newton inverts it to
     machine precision in a couple of passes.

   This half of the physics is what puts the near side of the disc in front of
   the shadow. Those rays are captured, so lut.js has nothing to say about
   them, yet they are the ones carrying the most recognisable feature of the
   whole picture.

   Same units as everything else here: G = c = 1, M = 1, so r_s = 2, the photon
   sphere is 3, b_crit = 3√3 and the disc's inner edge is 6. */

import { B_CRIT, R_ISCO } from "./geodesic.js";
import { ellipticF, ellipticK, gaussLegendre, turningPoints } from "./lut.js";

const U_ISCO = 1 / R_ISCO;
const QUADRATURE = gaussLegendre(16);
const SCRATCH_ROOTS = new Float64Array(3);
const AGM_A = new Float64Array(20), AGM_B = new Float64Array(20);

/* How far out the disc is drawn.

   The inner edge is physics: inside the innermost stable circular orbit there
   is no orbit to hold gas in place, so the disc has to stop there. The outer
   edge is not. Real thin discs run out to thousands of M and fade rather than
   end, and for almost every record in the census nobody has measured where.
   14M is a framing choice and the render note says so. What it must not do is
   reach the camera, which sits at 25M at the closest zoom, and it must leave
   the frame: at the default zoom the field of view reaches 21° from centre and
   a disc of this radius reaches 18°, so the whole annulus is on screen with
   room around it. At 18M it ran off all four edges. */
export const DISC_INNER = R_ISCO;
export const DISC_OUTER = 14;

/* The largest impact parameter that can reach the disc at all. A ray never
   gets closer to the black hole than its own periapsis, and b and periapsis
   are locked together, so anything wider than this misses the annulus
   entirely and the shader can stop before it looks anything up. */
export function maxImpactFor(rOuter) {
  return rOuter / Math.sqrt(1 - 2 / rOuter);
}

export const ORBIT_DEFAULTS = {
  rOuter: DISC_OUTER,
  /* The table starts a little outside the disc's own edge so that the outer
     rim is interpolated between real entries rather than off the end. */
  outerMargin: 1.25,
  rows: 96,          // per branch, so twice this in the texture
  columns: 512,
  minGap: 1e-6,
  /* b = 0 is a ray falling straight in, whose azimuth never advances and whose
     1/b² overflows. Nothing is lost by stopping short of it: a radial ray
     cannot cross a plane it is not already in. */
  minImpact: 0.05
};

/* (du/dχ)², the radial equation written for u = 1/r. Positive everywhere the
   ray can be. */
function radialSquare(b, u) {
  return 1 / (b * b) - u * u + 2 * u * u * u;
}

/* ---- Jacobi sn, by the arithmetic-geometric mean ----------------------- */

/* sn is the inverse of the incomplete elliptic integral of the first kind,
   which is precisely the integral that gives the azimuth swept along the ray.
   So the whole of r(χ) in the scattered regime is one sn evaluation.

   Descending Landen, the classical algorithm: build the AGM sequence, take a
   sine at the bottom where the modulus has been driven to zero, then walk the
   sequence back up. It converges quadratically, which matters because this
   runs once per table entry. The scratch arrays are module level because
   tens of thousands of calls at page load should not each allocate.

   `m` is the parameter k², matching the usual numerical convention rather than
   the modulus. */
export function jacobiSN(x, m) {
  const complement = 1 - m;
  /* The limit case. m = 1 is a ray sitting exactly on the photon sphere, where
     the orbit stops being periodic and sn degenerates to a hyperbolic tangent:
     the ray circles forever instead of coming back out. */
  if (complement <= 1e-15) return Math.tanh(x);

  let a = 1, c = 1, remainder = complement, depth = 0;
  for (let i = 0; i < AGM_A.length; i++) {
    depth = i;
    AGM_A[i] = a;
    remainder = Math.sqrt(remainder);
    AGM_B[i] = remainder;
    c = .5 * (a + remainder);
    if (Math.abs(a - remainder) <= 1e-12 * a) break;
    remainder *= a;
    a = c;
  }

  const angle = x * c;
  let sine = Math.sin(angle);
  if (sine === 0) return 0;

  let ratio = Math.cos(angle) / sine, dn = 1;
  c *= ratio;
  for (let i = depth; i >= 0; i--) {
    const b = AGM_A[i];
    ratio *= c;
    c *= dn;
    dn = (AGM_B[i] + ratio) / (b + ratio);
    ratio = c / b;
  }
  const magnitude = 1 / Math.sqrt(c * c + 1);
  return sine >= 0 ? magnitude : -magnitude;
}

/* ---- The scattered regime, b ≥ b_crit ---------------------------------- */

/* Everything about the shape of one of these orbits, worked out once so that
   a whole row of the table costs one setup and then one sn per column.

   χ is measured from the end of the ray that reaches the sky, u = 0, and
   increases inward toward the periapsis. That reference is the one lut.js
   already uses, which is what lets the two tables be read together: the total
   azimuth lut.js returns for a pixel is exactly the camera's own χ. */
export function scatteredOrbit(b) {
  const [u1, u2, u3] = turningPoints(b, SCRATCH_ROOTS);
  const m = Math.min((u2 - u1) / (u3 - u1), 1);
  const modulus = Math.sqrt(m);
  const scale = Math.SQRT2 / Math.sqrt(u3 - u1);
  const atSky = ellipticF(Math.asin(Math.sqrt(Math.min(1, -u1 / (u2 - u1)))), modulus);
  return { u1, u2, u3, m, modulus, scale, atSky, chiSky: scale * (ellipticK(modulus) - atSky) };
}

export function scatteredAzimuth(orbit, u) {
  const sine = Math.min(1, Math.sqrt(Math.max(0, (u - orbit.u1) / (orbit.u2 - orbit.u1))));
  return orbit.scale * (ellipticF(Math.asin(sine), orbit.modulus) - orbit.atSky);
}

export function scatteredRadius(orbit, chi) {
  const sn = jacobiSN(orbit.atSky + chi / orbit.scale, orbit.m);
  return Math.min(orbit.u2, orbit.u1 + (orbit.u2 - orbit.u1) * sn * sn);
}

/* ---- The plunging regime, b < b_crit ----------------------------------- */

/* Azimuth swept between the sky end of the ray and radius 1/u, for a ray that
   has no turning point and is on its way through the horizon.

   Gauss-Legendre is exact enough to be called a closed form here, and this is
   the reason: the integrand only misbehaves near a double root of the radial
   equation, which for b < b_crit sits at u = 1/3, and the disc stops at
   u = 1/6. On the whole stretch this integral is ever asked about, the thing
   under the square root never drops below about 0.018. */
export function plungeAzimuth(b, u) {
  let total = 0;
  for (let i = 0; i < QUADRATURE.nodes.length; i++) {
    const at = u * (QUADRATURE.nodes[i] + 1) / 2;
    total += QUADRATURE.weights[i] / Math.sqrt(radialSquare(b, at));
  }
  return total * u / 2;
}

/* The inverse, by Newton. dχ/du is the integrand itself, so each pass costs
   one quadrature and one square root and the step is exact to second order.
   Building a row marches outward in χ and starts each column from the answer
   to the previous one, which is close enough that two passes usually finish
   it. */
export function plungeRadius(b, chi, guess = 0) {
  let u = Math.max(1e-9, guess || chi / b);
  for (let pass = 0; pass < 24; pass++) {
    const step = (chi - plungeAzimuth(b, u)) * Math.sqrt(radialSquare(b, u));
    u = Math.max(1e-12, Math.min(.5, u + step));
    if (Math.abs(step) < 1e-14) break;
  }
  return u;
}

/* ---- The table --------------------------------------------------------- */

/* Rows are impact parameters, and the two regimes are stacked into one
   texture: the lower half is the rays that fall in, the upper half the rays
   that pass by. They are never blended across, because b_crit is not a place
   where the two regimes meet smoothly, it is the place where a ray stops
   coming back.

   The two halves are not spaced the same way, and the difference was measured
   rather than assumed.

   Above b_crit, geometric in the gap from b_crit is right for the same reason
   it is right in lut.js: a ray wraps the black hole once more for every fixed
   factor it closes on the critical value.

   Below it, that spacing is a disaster. Running the same geometric ladder down
   from b_crit to zero puts consecutive rows a factor of twenty apart in b at
   the bottom, and everything about a nearly radial ray scales with b, so the
   table was reconstructing the outer rim of the disc 6% wrong. What works is a
   ladder that is geometric in the gap at one end and geometric in b itself at
   the other, which is what log(b / (b_crit − b)) is. It inverts in closed form,
   which the shader needs, and it took the same error to 0.2%. */
function lowImpact(fraction, settings) {
  const { minGap, minImpact } = settings;
  const from = Math.log(minImpact / (B_CRIT - minImpact));
  const to = Math.log((B_CRIT - minGap) / minGap);
  return B_CRIT / (1 + Math.exp(-(from + (to - from) * fraction)));
}

function lowFraction(b, settings) {
  const { minGap, minImpact } = settings;
  const from = Math.log(minImpact / (B_CRIT - minImpact));
  const to = Math.log((B_CRIT - minGap) / minGap);
  return (Math.log(b / (B_CRIT - b)) - from) / (to - from);
}

function rowImpact(row, settings) {
  const { rows, minGap } = settings;
  const gapHigh = maxImpactFor(settings.rOuter) - B_CRIT;
  if (row < rows) return lowImpact(rows === 1 ? 0 : row / (rows - 1), settings);
  const fraction = rows === 1 ? 0 : (row - rows) / (rows - 1);
  return B_CRIT + minGap * Math.pow(gapHigh / minGap, fraction);
}

/* Where a given impact parameter falls in that stack, as a fractional row. */
function rowSpan(b, settings) {
  const { rows, minGap, minImpact } = settings;
  const gapHigh = maxImpactFor(settings.rOuter) - B_CRIT;
  if (b < B_CRIT) {
    const clamped = Math.max(minImpact, Math.min(B_CRIT - minGap, b));
    return { low: 0, high: rows - 1, at: Math.max(0, Math.min(1, lowFraction(clamped, settings))) * (rows - 1) };
  }
  const gap = Math.max(minGap, Math.min(gapHigh, b - B_CRIT));
  return { low: rows, high: 2 * rows - 1, at: rows + Math.log(gap / minGap) / Math.log(gapHigh / minGap) * (rows - 1) };
}

/* The two numbers that describe a row, which the shader needs before it can
   read one:

   - `chiMin`, the azimuth at which the ray is just outside the disc's rim, so
     the column axis spends its resolution on the annulus that is actually
     drawn rather than on the empty sky beyond it;
   - `chiCut`, where the row ends. For a ray that passes by, that is its own
     closest approach, which is also where its orbit folds: it climbs back out
     through radii it has already visited, so half a table serves the whole ray
     and the fold costs one subtraction. For a ray that falls in there is no
     fold, and the row ends at the disc's inner edge, because inside the
     innermost stable circular orbit there is nothing left to draw.

   Stopping a scattered row at the disc's inner edge instead of at the fold was
   the obvious thing and was wrong. The two definitions cross at b = 7.348, the
   ray that grazes the innermost stable orbit exactly, and the crossing is a
   kink: rows either side of it disagree about what their last column means,
   and interpolating across it put the inner edge of the disc up to 1.6% out of
   place. Ending every scattered row at its own periapsis costs some columns to
   radii no disc occupies and removes the kink completely. */
export function orbitSpans(b, settings) {
  const uMin = 1 / (settings.outerMargin * settings.rOuter);
  if (b >= B_CRIT) {
    const orbit = scatteredOrbit(b);
    return { chiMin: scatteredAzimuth(orbit, uMin), chiCut: orbit.chiSky, orbit };
  }
  return { chiMin: plungeAzimuth(b, uMin), chiCut: plungeAzimuth(b, U_ISCO), orbit: null };
}

export function buildOrbitTable(options = {}) {
  const settings = { ...ORBIT_DEFAULTS, ...options };
  const { rows, columns } = settings;
  const total = rows * 2;
  const data = new Float32Array(total * columns);
  const spans = new Float32Array(total * 2);
  const started = (typeof performance === "object" ? performance : Date).now();

  for (let row = 0; row < total; row++) {
    const b = rowImpact(row, settings);
    const { chiMin, chiCut, orbit } = orbitSpans(b, settings);
    /* Both azimuths are stored as logarithms, because both run roughly
       proportional to b at the shallow end and interpolating a proportionality
       linearly is what put the outer rim of the disc in the wrong place. */
    spans[row * 2] = Math.log(chiMin);
    spans[row * 2 + 1] = Math.log(chiCut);

    const ratio = chiCut / chiMin;
    let previous = 0;
    for (let column = 0; column < columns; column++) {
      const fraction = columns === 1 ? 0 : column / (columns - 1);
      /* Geometric in χ, for the same reason lut.js is geometric in everything:
         what the eye reads on a disc is the ratio of one radius to another,
         not the difference, so constant relative resolution is the right
         resolution. */
      const chi = chiMin * Math.pow(ratio, fraction);
      const u = orbit ? scatteredRadius(orbit, chi) : plungeRadius(b, chi, previous);
      previous = u;
      data[row * columns + column] = u;
    }
  }

  return {
    ...settings, rows: total, columns, data, spans,
    bMax: maxImpactFor(settings.rOuter),
    buildMs: (typeof performance === "object" ? performance : Date).now() - started
  };
}

/* Read the table the way the shader will, so that whatever the validator
   measures is what the GPU will do.

   Returns 1/r at the requested azimuth, or null when the ray is not on the
   disc there: past the sky, still outside the rim, or already inside the
   innermost stable orbit. */
export function sampleOrbitTable(table, b, chi) {
  const { rows, columns, data, spans } = table;
  if (b < table.minImpact || b > table.bMax || chi <= 0) return null;

  const span = rowSpan(b, { ...table, rows: rows / 2 });
  const at = Math.max(0, Math.min(span.high - span.low, span.at - span.low));
  const rowLow = span.low + Math.max(0, Math.min(span.high - span.low, Math.floor(at)));
  const rowHigh = Math.min(span.high, rowLow + 1);
  const rowMix = Math.max(0, Math.min(1, span.low + at - rowLow));

  const chiMin = Math.exp(spans[rowLow * 2] * (1 - rowMix) + spans[rowHigh * 2] * rowMix);
  const chiCut = Math.exp(spans[rowLow * 2 + 1] * (1 - rowMix) + spans[rowHigh * 2 + 1] * rowMix);

  /* The fold. Past its closest approach the ray is climbing back out through
     radii it has already visited, so the same row serves it in reverse. Only
     rays that pass by have a closest approach; the ones that fall in run out of
     table at the disc's inner edge and stop there. */
  const folded = b >= B_CRIT && chi > chiCut ? 2 * chiCut - chi : chi;
  if (folded < chiMin || folded > chiCut) return null;

  const columnSpan = Math.log(folded / chiMin) / Math.log(chiCut / chiMin) * (columns - 1);
  const low = Math.max(0, Math.min(columns - 1, Math.floor(columnSpan)));
  const high = Math.min(columns - 1, low + 1);
  const mix = Math.max(0, Math.min(1, columnSpan - low));

  const atLow = data[rowLow * columns + low] * (1 - mix) + data[rowLow * columns + high] * mix;
  const atHigh = data[rowHigh * columns + low] * (1 - mix) + data[rowHigh * columns + high] * mix;
  return atLow * (1 - rowMix) + atHigh * rowMix;
}

/* Two textures rather than one. The radii are a picture and want bilinear
   arithmetic; the three per-row numbers are constants and must not be blurred
   into their neighbours, so they live in their own strip that is read exactly.
   Both are full float and nearest filtered for the reason lut.js is: linear
   filtering of float textures needs an extension that is not everywhere. */
export function toOrbitTextures(THREE, table) {
  const make = (data, width, height) => {
    const texture = new THREE.DataTexture(data, width, height, THREE.RedFormat, THREE.FloatType);
    texture.minFilter = texture.magFilter = THREE.NearestFilter;
    texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.generateMipmaps = false;
    texture.needsUpdate = true;
    return texture;
  };
  return { radii: make(table.data, table.columns, table.rows), spans: make(table.spans, 2, table.rows) };
}
