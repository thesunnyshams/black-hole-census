/* The table that makes accurate mode affordable.

   Lensing is expensive because every pixel is a differential equation. It is
   only expensive once, though: Schwarzschild spacetime is spherically
   symmetric, so where a ray ends up depends on just two numbers, the radius
   the camera sits at and the angle the ray leaves at. Everything else about
   the pixel is a rotation. So the equation is solved ahead of time on a grid
   and the shader does one lookup instead of hundreds of integration steps.

   Nothing here is solved by stepping. Each entry comes from the closed-form
   solution below, which costs a couple of quadratically-converging iterations
   rather than thousands of RK4 steps, and is what makes building the whole
   table at page load a non-event rather than a budget. geodesic.js integrates
   the same rays the slow, obvious way, and scripts/validate-lensing.mjs holds
   the two against each other.

   Same units as geodesic.js: G = c = 1, M = 1, so r_s = 2 and b_crit = 3√3. */

import { B_CRIT, impactParameter, shadowAngle } from "./geodesic.js";

/* Carlson's symmetric elliptic integral of the first kind, by his duplication
   algorithm. Every closed form below reduces to this one function.

   scripts/validate-lensing.mjs deliberately carries its own copy rather than
   importing this one. Sharing it would make the validator agree with this file
   by construction, which is not agreement at all. */
function carlsonRF(x, y, z) {
  let mean, dx, dy, dz;
  do {
    const lambda = Math.sqrt(x) * Math.sqrt(y) + Math.sqrt(y) * Math.sqrt(z) + Math.sqrt(z) * Math.sqrt(x);
    x = .25 * (x + lambda); y = .25 * (y + lambda); z = .25 * (z + lambda);
    mean = (x + y + z) / 3;
    dx = (mean - x) / mean; dy = (mean - y) / mean; dz = (mean - z) / mean;
  } while (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) > 1e-4);
  const e2 = dx * dy - dz * dz, e3 = dx * dy * dz;
  return (1 + (e2 / 24 - .1 - 3 * e3 / 44) * e2 + e3 / 14) / Math.sqrt(mean);
}

export function ellipticF(phi, k) {
  const sine = Math.sin(phi), cosine = Math.cos(phi);
  return sine * carlsonRF(cosine * cosine, 1 - k * k * sine * sine, 1);
}

export function ellipticK(k) {
  return carlsonRF(0, 1 - k * k, 1);
}

/* Gauss-Legendre nodes and weights, found by Newton's method on the Legendre
   polynomial rather than pasted in as a block of constants. Sixteen points
   are far more than the smooth integrand below needs, and there is no table
   of magic numbers to mistype. */
export function gaussLegendre(count) {
  const nodes = new Float64Array(count), weights = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    let x = Math.cos(Math.PI * (i + .75) / (count + .5)), slope = 0;
    for (let pass = 0; pass < 64; pass++) {
      let value = 1, previous = 0;
      for (let degree = 0; degree < count; degree++) {
        const older = previous; previous = value;
        value = ((2 * degree + 1) * x * previous - degree * older) / (degree + 1);
      }
      slope = count * (x * value - previous) / (x * x - 1);
      const shift = -value / slope;
      x += shift;
      if (Math.abs(shift) < 1e-15) break;
    }
    nodes[i] = x;
    weights[i] = 2 / ((1 - x * x) * slope * slope);
  }
  return { nodes, weights };
}

const QUADRATURE = gaussLegendre(16);
const SCRATCH_ROOTS = new Float64Array(3);

/* The three radii where a ray's radial motion would stop, as roots of

     (du/dφ)² = 1/b² − u² + 2u³ = 0,

   solved in closed form. Two of them are physical: the middle root is the
   ray's closest approach, and the largest sits inside the horizon. They meet
   at u = 1/3, the photon sphere, exactly when b reaches b_crit, which is the
   algebra behind the shadow having an edge at all. Real only for b ≥ b_crit;
   below that nothing stops the ray and it is on its way in.

   The three trigonometric branches come out in a fixed order for every b in
   range, so they are written into the caller's array in that order rather
   than allocated and sorted. This runs once per table entry, tens of
   thousands of times at page load, and the validator pins the ordering. */
export function turningPoints(b, out = new Float64Array(3)) {
  const third = Math.acos(Math.max(-1, Math.min(1, 1 - 54 / (b * b)))) / 3;
  out[0] = 1 / 6 + Math.cos(third - 4 * Math.PI / 3) / 3;   // negative, unphysical
  out[1] = 1 / 6 + Math.cos(third - 2 * Math.PI / 3) / 3;   // the ray's closest approach
  out[2] = 1 / 6 + Math.cos(third) / 3;                     // inside the horizon
  return out;
}

/* Azimuth swept by a ray between the camera and infinity: how far around the
   black hole the sky it lands on has been carried. Straight-line space would
   give π − ψ, so the excess over that is the whole of the lensing.

   Returns null when the black hole keeps the ray, which is the shadow. */
export function azimuthToInfinity(rCam, psi) {
  const uCam = 1 / rCam;
  const b = impactParameter(rCam, psi);
  const inward = psi < Math.PI / 2;

  /* Below b_crit there is no turning point, so an inward ray is already
     swallowed and an outward one is leaving without ever coming close. The
     integrand for the second case has no singularity anywhere on the path,
     which is exactly the case Gauss-Legendre is best at and elliptic
     integrals are worst at. */
  if (b < B_CRIT) {
    if (inward) return null;
    let total = 0;
    for (let i = 0; i < QUADRATURE.nodes.length; i++) {
      const u = uCam * (QUADRATURE.nodes[i] + 1) / 2;
      total += QUADRATURE.weights[i] / Math.sqrt(1 / (b * b) - u * u + 2 * u * u * u);
    }
    return total * uCam / 2;
  }

  const [inner, turn, outer] = turningPoints(b, SCRATCH_ROOTS);
  const modulus = Math.min(Math.sqrt((turn - inner) / (outer - inner)), 1 - 1e-15);
  const scale = Math.SQRT2 / Math.sqrt(outer - inner);
  const atSky = ellipticF(Math.asin(Math.sqrt(-inner / (turn - inner))), modulus);
  const atCamera = ellipticF(Math.asin(Math.sqrt(Math.min(1, (uCam - inner) / (turn - inner)))), modulus);

  /* An inward ray goes out to the turning point and back past the camera's
     radius on its way to the sky, so it sweeps that stretch twice. An outward
     one never reaches the turning point and sweeps the difference. */
  return inward
    ? scale * (2 * ellipticK(modulus) - atCamera - atSky)
    : scale * (atCamera - atSky);
}

/* Sight angle for a column of the table.

   The columns are spaced geometrically outward from the edge of the shadow,
   not evenly across the image, because that is where the whole difficulty
   lives: a ray grazing the shadow wraps the black hole again for every fixed
   factor it moves closer to the edge. Geometric spacing turns that
   logarithm into a straight line, so the table stays accurate right up
   against the photon ring instead of smearing it. `minGap` is the closest
   the table looks, and so decides how many wraps survive.

   The columns are measured from the shadow edge rather than in absolute
   angle, which also means the edge lands on column zero at every camera
   radius, and interpolating between rows cannot blur it. */
function columnAngle(shadow, fraction, minGap) {
  return shadow + minGap * Math.pow((Math.PI - shadow) / minGap, fraction);
}

function columnFraction(shadow, psi, minGap) {
  return Math.log((psi - shadow) / minGap) / Math.log((Math.PI - shadow) / minGap);
}

/* Camera radius for a row. The rows are spaced geometrically too, which is
   worth a factor of two in the whole table: measured against the closed form,
   32 rows spaced this way are more accurate than 64 spaced evenly in radius.
   Lensing tracks rs/r rather than r, so even spacing in radius over-samples
   the far end of the band and starves the near end, which is also the end
   where the shadow is largest and the image changes fastest. */
function rowRadius(rMin, rMax, fraction) {
  return rMin * Math.pow(rMax / rMin, fraction);
}

function rowFraction(rMin, rMax, rCam) {
  return Math.log(rCam / rMin) / Math.log(rMax / rMin);
}

/* 32 by 512 reconstructs the closed form to well under a tenth of a pixel
   anywhere this scene is likely to be drawn, in 64 KB.

   The radius band is where the camera actually is, in units of M, and it is
   not the 5.4 to 13 that OrbitControls clamps to. Those are scene units, and
   reading them as radii puts the eye about eight M from the centre, where the
   shadow is 32° across and swallows the entire field of view: correct, and
   useless to look at. From 25 to 90 M the shadow spans roughly 23° down to
   6°, so it is a black hole in a sky rather than a sky inside a black hole.
   lensing.js maps the zoom range onto this one. */
export const TABLE_DEFAULTS = { rMin: 25, rMax: 90, rows: 32, columns: 512, minGap: 1e-6 };

/* Build the whole table. `rMin` and `rMax` are the camera radii OrbitControls
   already clamps to, in units of M. */
export function buildLensingTable(options = {}) {
  const { rMin, rMax, rows, columns, minGap } = { ...TABLE_DEFAULTS, ...options };
  const data = new Float32Array(rows * columns);
  const started = (typeof performance === "object" ? performance : Date).now();

  for (let row = 0; row < rows; row++) {
    const rCam = rows === 1 ? rMin : rowRadius(rMin, rMax, row / (rows - 1));
    const shadow = shadowAngle(rCam);
    for (let column = 0; column < columns; column++) {
      const psi = columnAngle(shadow, columns === 1 ? 0 : column / (columns - 1), minGap);
      const azimuth = azimuthToInfinity(rCam, psi);
      /* Stored as the excess over the straight-line answer. It is the small
         quantity, so the float32 the GPU will read keeps more of its digits,
         and it goes to zero looking away from the black hole. */
      data[row * columns + column] = azimuth == null ? 0 : azimuth - (Math.PI - psi);
    }
  }

  return {
    rMin, rMax, rows, columns, minGap, data,
    buildMs: (typeof performance === "object" ? performance : Date).now() - started
  };
}

/* Read the table the way the shader will: bilinear in camera radius and in
   the column coordinate. Kept here, in plain JavaScript, so the interpolation
   the GPU performs is the interpolation the validator measures.

   The column coordinate is worked out once, from the shadow angle at the
   camera's actual radius rather than at the radii the two neighbouring rows
   were built at. Every row means the same thing by a given column: this far
   out from my own shadow edge. So the edge stays exactly where the closed
   form puts it, at every radius in between, instead of being smeared across
   the blend or landing inside one row's shadow and outside the other's. */
export function sampleLensingTable(table, rCam, psi) {
  const { rMin, rMax, rows, columns, minGap, data } = table;
  const shadow = shadowAngle(rCam);
  if (psi <= shadow) return null;

  const rowSpan = rMax === rMin ? 0 : Math.max(0, Math.min(1, rowFraction(rMin, rMax, rCam))) * (rows - 1);
  const rowLow = Math.max(0, Math.min(rows - 1, Math.floor(rowSpan)));
  const rowHigh = Math.min(rows - 1, rowLow + 1);
  const rowMix = Math.max(0, Math.min(1, rowSpan - rowLow));

  const span = Math.max(0, Math.min(1, columnFraction(shadow, psi, minGap))) * (columns - 1);
  const low = Math.max(0, Math.min(columns - 1, Math.floor(span)));
  const high = Math.min(columns - 1, low + 1);
  const mix = Math.max(0, Math.min(1, span - low));

  const atLow = data[rowLow * columns + low] * (1 - mix) + data[rowLow * columns + high] * mix;
  const atHigh = data[rowHigh * columns + low] * (1 - mix) + data[rowHigh * columns + high] * mix;

  return atLow * (1 - rowMix) + atHigh * rowMix + (Math.PI - psi);
}

/* Hand the table to three.js. One channel, full float: half precision visibly
   bands the deflection near the shadow edge, which is the one place anybody
   looks. Filtering is nearest because linear filtering of float textures needs
   an extension that is not everywhere; sampleLensingTable's arithmetic is
   what the shader will do by hand instead. */
export function toDataTexture(THREE, table) {
  const texture = new THREE.DataTexture(table.data, table.columns, table.rows, THREE.RedFormat, THREE.FloatType);
  texture.minFilter = texture.magFilter = THREE.NearestFilter;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}
