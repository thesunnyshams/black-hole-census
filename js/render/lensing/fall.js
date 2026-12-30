/* Falling in, worked out for real.

   The table in lut.js covers the distances you can zoom between, 25 to 90 M.
   The front page goes from there to the edge of the black hole itself, where
   that table has nothing to say and where most of what is strange happens. So
   this file answers for one distance at a time, exactly, and the shader is
   handed a fresh row whenever the distance changes. Every pixel in a frame is
   looking from the same place, so one row is all a frame ever needs, and there
   is no blending between distances left to go wrong.

   The observer is hovering, not dropping. A visitor can stop scrolling
   anywhere, and someone who stays put near a black hole is held up by a rocket
   and sees exactly this. A freely falling one would see a smaller shadow.

   Same units as everywhere else here: G = c = 1, M = 1, so the edge is at 2. */

import { B_CRIT, R_PHOTON, R_S, impactParameter, shadowAngle } from "./geodesic.js";
import { azimuthToInfinity, ellipticF, ellipticK } from "./lut.js";

/* F(φ, k) for φ anywhere in [0, π]. Carlson's form is only good to a right
   angle, and past it the integral is the mirror image. */
function ellipticUpTo(phi, k) {
  return phi <= Math.PI / 2 ? ellipticF(phi, k) : 2 * ellipticK(k) - ellipticF(Math.PI - phi, k);
}

/* Azimuth between the sky and radius 1/u along a ray that never turns round,
   which is any ray with b below b_crit.

   The cubic 2u³ - u² + 1/b² has one real root there and a pair of complex
   ones, and with a the real root and p ± iq the pair,

     ∫ du / √(2 (u - a)((u - p)² + q²)) = F(φ, k) / √(2A),
     A² = (p - a)² + q²,  cos φ = (A - (u - a)) / (A + (u - a)),
     k² = (A + p - a) / 2A.

   lut.js does this with sixteen sample points, which is exact enough where it
   is used. It is not from close in: a ray leaving from beside the photon
   sphere runs along it for a while, and the integrand there has a spike that
   sixteen points step straight over. */
export function throughAzimuth(b, u) {
  const inverse = 1 / (b * b);
  /* The real root, negative, in closed form: put u = 1/6 + v and the cubic has
     no square term left. */
  const half = (1 / 108 - inverse / 2) / 2, spread = Math.sqrt(Math.max(0, half * half - 1 / 46656));
  const larger = Math.cbrt(half - spread);
  let a = 1 / 6 + larger + (larger ? 1 / (36 * larger) : 0);
  for (let pass = 0; pass < 2; pass++) a -= (2 * a * a * a - a * a + inverse) / (6 * a * a - 2 * a);
  const p = (.5 - a) / 2, square = Math.max(0, inverse / (-2 * a) - p * p);
  const reach = Math.sqrt((p - a) * (p - a) + square);
  const k = Math.min(Math.sqrt((reach + p - a) / (2 * reach)), 1 - 1e-15);
  const angle = at => Math.acos(Math.max(-1, Math.min(1, (reach - (at - a)) / (reach + (at - a)))));
  return (ellipticUpTo(angle(u), k) - ellipticUpTo(angle(0), k)) / Math.sqrt(2 * reach);
}

/* The same question lut.js answers, from any distance outside the edge: how
   far round the black hole is the piece of sky at sight angle ψ? Null in the
   shadow. */
export function azimuthFrom(rCam, psi) {
  if (psi <= shadowAngle(rCam)) return null;
  const b = impactParameter(rCam, psi);
  if (rCam > R_PHOTON && b >= B_CRIT) return azimuthToInfinity(rCam, psi);
  return throughAzimuth(Math.min(b, B_CRIT), 1 / rCam);
}

export const FALL_COLUMNS = 512, FALL_GAP = 1e-6;

/* One row of the shader's table, for one distance. The columns mean exactly
   what they mean in lut.js. */
export function fillRow(data, rCam, minGap = FALL_GAP) {
  const shadow = shadowAngle(rCam), ratio = (Math.PI - shadow) / minGap, last = data.length - 1;
  for (let column = 0; column <= last; column++) {
    /* The last column looks straight away from the black hole, where nothing
       bends and the plane of the bending is undefined. */
    const psi = column === last ? Math.PI : shadow + minGap * Math.pow(ratio, column / last);
    const azimuth = column === last ? 0 : azimuthFrom(rCam, psi);
    data[column] = azimuth == null ? 0 : azimuth - (Math.PI - psi);
  }
  return data;
}

/* How much slower a clock runs there than far away: seconds that pass outside
   for each one that passes for you. `gap` is the distance left to the edge, kept
   apart from the radius because the interesting values are far too close to 2
   for the subtraction to survive. */
export function secondsOutside(gap) {
  return Math.sqrt((R_S + gap) / gap);
}

/* A smooth curve through a short list of [at, value], never overshooting one of
   them, so that scrolling down can only ever take you closer. (Fritsch and
   Carlson's monotone cubic.) */
export function through(points) {
  const n = points.length, slope = [], tangent = [];
  for (let i = 0; i < n - 1; i++) slope.push((points[i + 1][1] - points[i][1]) / (points[i + 1][0] - points[i][0]));
  for (let i = 0; i < n; i++) {
    if (i === 0) tangent.push(slope[0]);
    else if (i === n - 1) tangent.push(slope[n - 2]);
    else tangent.push(slope[i - 1] * slope[i] <= 0 ? 0 : 2 * slope[i - 1] * slope[i] / (slope[i - 1] + slope[i]));
  }
  return at => {
    if (at <= points[0][0]) return points[0][1];
    if (at >= points[n - 1][0]) return points[n - 1][1];
    let i = 0;
    while (at > points[i + 1][0]) i++;
    const wide = points[i + 1][0] - points[i][0], t = (at - points[i][0]) / wide, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * points[i][1] + (t3 - 2 * t2 + t) * wide * tangent[i]
      + (3 * t2 - 2 * t3) * points[i + 1][1] + (t3 - t2) * wide * tangent[i + 1];
  };
}
