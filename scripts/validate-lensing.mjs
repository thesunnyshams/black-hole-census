/* The lensing renderer's accuracy claim, checked rather than asserted.

   Schwarzschild light bending has an exact closed form in elliptic integrals
   (Darwin 1959), so the integrator in js/render/lensing/geodesic.js can be
   held against a solution that shares none of its machinery: no stepping, no
   step size, no accumulation of error. Nothing below imports the integrator's
   internals, and the two routes agree or this exits non-zero.

   Geometrized units, M = 1, matching the module under test. */

import { blackbodyRGB, discPeakKelvin, displayKelvin, BLACKBODY_GLSL } from "../js/render/blackbody.js";
import {
  B_CRIT, R_ISCO, R_PHOTON, R_S, deflection, impactParameter, invariant, shadowAngle, trace, traceFromCamera
} from "../js/render/lensing/geodesic.js";
import { azimuthToInfinity, buildLensingTable, sampleLensingTable, turningPoints } from "../js/render/lensing/lut.js";
import {
  DISC_INNER, DISC_OUTER, ORBIT_DEFAULTS, buildOrbitTable, jacobiSN, maxImpactFor,
  orbitSpans, plungeAzimuth, plungeRadius, sampleOrbitTable, scatteredAzimuth, scatteredOrbit, scatteredRadius
} from "../js/render/lensing/orbit.js";
import { FALL_COLUMNS, azimuthFrom, fillRow, secondsOutside } from "../js/render/lensing/fall.js";
import { STOPS, facing, gapFrom } from "../js/ui/fall.js";
import { PROFILE_INVERSE, PROFILE_PEAK_RADIUS, discProfile, discShift, orbitalSpeed } from "../js/render/lensing/disc.js";

const issues = [];
const reports = [];
let checks = 0;

function close(label, actual, expected, tolerance) {
  checks++;
  const off = Math.abs(actual - expected) / Math.max(Math.abs(expected), 1e-12);
  if (!(off <= tolerance)) {
    issues.push(`${label}: got ${actual.toPrecision(9)}, expected ${expected.toPrecision(9)} (off by ${(off * 100).toPrecision(3)}%, allowed ${(tolerance * 100).toPrecision(3)}%)`);
  }
}

function ok(label, condition) {
  checks++;
  if (!condition) issues.push(label);
}

/* ---- The oracle: an exact solution, built from scratch ---------------- */

/* Carlson's symmetric elliptic integral of the first kind,

     R_F(x,y,z) = ½ ∫₀^∞ dt / √((t+x)(t+y)(t+z))

   evaluated by his duplication algorithm. Every Legendre form needed here
   reduces to this one function, so this is the only numerical kernel the
   oracle contains, and it converges quadratically rather than accumulating
   error along a path. */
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

function ellipticF(phi, k) {
  const sine = Math.sin(phi), cosine = Math.cos(phi);
  return sine * carlsonRF(cosine * cosine, 1 - k * k * sine * sine, 1);
}

function ellipticK(k) {
  return carlsonRF(0, 1 - k * k, 1);
}

/* Exact total deflection of a ray whose closest approach to the black hole is
   `p`. Parameterising by the periapsis instead of by the impact parameter is
   what keeps this closed: b follows from p exactly, with no cubic to solve. */
function exactDeflection(p) {
  const q = Math.sqrt((p - 2) * (p + 6));
  const k = Math.sqrt((q - p + 6) / (2 * q));
  const zeta = Math.asin(Math.sqrt((q - p + 2) / (q - p + 6)));
  return 4 * Math.sqrt(p / q) * (ellipticK(k) - ellipticF(zeta, k)) - Math.PI;
}

function impactFromPeriapsis(p) {
  return p / Math.sqrt(1 - 2 / p);
}

/* The inverse, by iteration rather than by solving the cubic. Only the weak
   field asks for it, where the map is a gentle contraction and converges in a
   handful of passes. */
function periapsisFromImpact(b) {
  let p = b;
  for (let i = 0; i < 200; i++) p = b * Math.sqrt(1 - 2 / p);
  return p;
}

/* The oracle is only an oracle if it is right. R_F has closed forms at these
   arguments, and the periapsis of a grazing ray is the photon sphere. */
close("R_F(0,1,1) is π/2", carlsonRF(0, 1, 1), Math.PI / 2, 1e-12);
close("R_F(1,1,1) is 1", carlsonRF(1, 1, 1), 1, 1e-12);
close("complete integral at k=0 is π/2", ellipticK(0), Math.PI / 2, 1e-12);
close("incomplete integral at k=0 is the angle", ellipticF(.7, 0), .7, 1e-12);
close("grazing the photon sphere gives b_crit", impactFromPeriapsis(R_PHOTON), B_CRIT, 1e-12);

/* ---- 1. Weak field ---------------------------------------------------- */

/* Far from the black hole the exact answer collapses to Einstein's 4M/b, the
   number measured at the 1919 eclipse. Both routes have to land on it. */
for (const b of [1000, 1e4, 1e5]) {
  close(`weak field, oracle at b = ${b}`, exactDeflection(periapsisFromImpact(b)), 4 / b, .005);
  close(`weak field, integrator at b = ${b}`, deflection(b), 4 / b, .005);
}

/* Closer in, 4M/b alone is not good enough: at b = 100M the next term is
   already 3% of the answer, which is far larger than any error being hunted
   here. So the comparison is against the published expansion

     α = 4M/b + (15π/4)(M/b)² + (128/3)(M/b)³ + ...

   whose coefficients are textbook. Agreeing with all three of them to a part
   in ten thousand is a much stronger statement than agreeing with the first
   one loosely, and it pins the oracle itself, not just the integrator. */
for (const b of [100, 250, 1000]) {
  const series = 4 / b + 15 * Math.PI / (4 * b * b) + 128 / (3 * b ** 3);
  close(`weak-field series, oracle at b = ${b}`, exactDeflection(periapsisFromImpact(b)), series, 1e-4);
  close(`weak-field series, integrator at b = ${b}`, deflection(b), series, 1e-4);
}

/* ---- 2. Strong field -------------------------------------------------- */

/* The real test. Sweep the periapsis from just outside the photon sphere out
   to well past the disc, and hold the integrator against the exact solution
   the whole way. Near the photon sphere the ray wraps the black hole several
   times before it leaves, which is exactly where a naive integrator drifts. */
let worst = { off: 0, b: null };
for (let i = 0; i <= 80; i++) {
  const p = R_PHOTON * (1 + .01 * Math.pow(1.14, i));
  if (p > 200) break;
  const b = impactFromPeriapsis(p);
  const expected = exactDeflection(p);
  const actual = deflection(b);
  checks++;
  if (actual == null) { issues.push(`strong field: ray at b = ${b.toPrecision(8)} was captured, it should escape`); continue; }
  const off = Math.abs(actual - expected) / Math.abs(expected);
  if (off > worst.off) worst = { off, b, expected, actual };
  if (!(off < .001)) issues.push(`strong field at b = ${b.toPrecision(8)} (periapsis ${p.toPrecision(6)}): got ${actual.toPrecision(9)} rad, exact ${expected.toPrecision(9)} rad, off by ${(off * 100).toPrecision(3)}%`);
}

/* ---- 3. Photon sphere ------------------------------------------------- */

/* A ray aimed exactly at b_crit spirals onto r = 3M and stays there. It closes
   on the photon sphere from outside, exponentially in the azimuth swept, so
   the test is that the remaining gap keeps shrinking at that rate rather than
   that it is already zero.

   The orbit is unstable, which bounds how long this can be asked: the same
   exponential that closes the gap also magnifies floating-point roundoff, and
   far enough out the ray eventually falls off one side or the other. */
for (const [turns, tolerance] of [[2, 4e-3], [3, 4e-4], [5, 1e-5]]) {
  const grazing = trace(0, 1 / B_CRIT, { maxPhi: turns * Math.PI });
  ok(`a ray at b_crit neither escapes nor is captured over ${turns}π of azimuth`, !grazing.escaped && !grazing.captured);
  close(`a ray at b_crit is on the photon sphere after ${turns}π`, 1 / grazing.u, R_PHOTON, tolerance);
}

/* ---- 4. Capture -------------------------------------------------------- */

/* The one thing the image cannot get wrong: which pixels are black. The
   boundary is sharp and it is at b_crit, so both sides are tested right up
   against it. */
for (const factor of [.5, .9, .99, .999, .999999]) {
  ok(`b = ${factor} b_crit is captured`, trace(0, 1 / (B_CRIT * factor)).captured === true);
}
for (const factor of [1.000001, 1.001, 1.01, 1.1, 2, 10]) {
  ok(`b = ${factor} b_crit escapes`, trace(0, 1 / (B_CRIT * factor)).escaped === true);
}

/* ---- 5. Step size ------------------------------------------------------ */

/* If halving the step changes the answer, the answer was never the physics.
   Checked where it is hardest, on rays that wrap the black hole. */
for (const p of [3.03, 3.2, 4, 6, 20]) {
  const b = impactFromPeriapsis(p);
  close(`refining the step at periapsis ${p}`, deflection(b, { step: 5e-4 }), deflection(b, { step: 1e-3 }), 1e-4);
}

/* ---- 6. Conservation --------------------------------------------------- */

/* 1/b² is constant along a ray. How far it moves is a measure of integration
   error that needs no reference solution at all. */
{
  const b = impactFromPeriapsis(3.05);
  let drift = 0;
  trace(0, 1 / b, { onSample: (phi, u, du) => { drift = Math.max(drift, Math.abs(invariant(u, du) - 1 / (b * b)) * b * b); } });
  ok(`the constant of motion holds to 1e-9 on a wrapping ray (drifted ${drift.toExponential(2)})`, drift < 1e-9);
}

/* ---- 7. The camera ----------------------------------------------------- */

/* The renderer will not send rays from infinity, it will send them from
   OrbitControls' clamped radius band. That geometry has to agree with the
   from-infinity picture where the two overlap, and the shadow it sees has to
   be the shadow the exact solution predicts. */
for (const rCam of [5.4, 8, 13]) {
  const psi = shadowAngle(rCam);
  close(`the shadow edge at r = ${rCam} sits at b_crit`, impactParameter(rCam, psi), B_CRIT, 1e-12);

  ok(`looking just inside the shadow from r = ${rCam} hits the black hole`, traceFromCamera(rCam, psi * .99).captured === true);
  ok(`looking just outside the shadow from r = ${rCam} sees sky`, traceFromCamera(rCam, psi * 1.01).escaped === true);
  ok(`looking away from the black hole from r = ${rCam} sees sky`, traceFromCamera(rCam, Math.PI * .75).escaped === true);
}

/* A camera far enough away is an observer at infinity, and its rays have to
   reproduce the deflection the closed form gives. This is the join between
   the two ways of asking the same question. */
for (const p of [4, 10, 40]) {
  const rCam = 1e6;
  const b = impactFromPeriapsis(p);
  const psi = Math.asin(Math.min(1, b * Math.sqrt(1 - R_S / rCam) / rCam));
  const path = traceFromCamera(rCam, psi);
  close(`camera at r = ${rCam} reproduces the exact deflection at periapsis ${p}`,
    path.phi - Math.PI, exactDeflection(p), .002);
}

/* ---- 8. The closed form the table is actually built from --------------- */

/* The roots of the radial equation come out of a trigonometric solution whose
   three branches lut.js takes in a fixed order rather than sorting, because
   it runs tens of thousands of times at page load. That ordering is an
   assumption, so it is pinned here: the roots must satisfy the cubic they
   claim to solve, and must arrive smallest first, everywhere from a grazing
   ray out to a barely-bent one. */
for (const b of [B_CRIT, B_CRIT * 1.000001, B_CRIT * 1.01, 6, 8, 12, 30, 200, 5000]) {
  const [inner, turn, outer] = turningPoints(b);
  ok(`roots are ordered at b = ${b.toPrecision(6)}`, inner < turn && turn <= outer);
  ok(`the closest approach is outside the photon sphere at b = ${b.toPrecision(6)}`, 1 / turn >= R_PHOTON - 1e-9);
  for (const [name, root] of [["inner", inner], ["turn", turn], ["outer", outer]]) {
    close(`the ${name} root solves the radial equation at b = ${b.toPrecision(6)}`,
      2 * root ** 3 - root * root + 1 / (b * b) + 1, 1, 1e-9);
  }
}

/* js/render/lensing/lut.js does not integrate anything. It solves the same
   rays in closed form, by a different reduction to elliptic integrals than
   the Darwin form above, so the RK4 integrator now sits between two
   independent closed forms and has to agree with both.

   This is the check that lets the table be built the fast way without taking
   the fast way on trust. */
{
  let worstClosed = 0;
  for (const rCam of [5.4, 6.5, 8, 10.2, 13]) {
    const shadow = shadowAngle(rCam);
    for (const fraction of [.0001, .001, .01, .05, .2, .5, .8, .95, .999]) {
      /* Sight angles spanning the visible sky, from a hair outside the shadow
         edge round to looking directly away from the black hole. */
      const psi = shadow + (Math.PI - shadow) * fraction;
      const closed = azimuthToInfinity(rCam, psi);
      const integrated = traceFromCamera(rCam, psi, { step: 2e-4 }).phi;
      checks++;
      if (closed == null) { issues.push(`closed form lost a ray that escapes, r = ${rCam}, ψ = ${psi}`); continue; }
      const off = Math.abs(closed - integrated) / Math.abs(integrated);
      worstClosed = Math.max(worstClosed, off);
      if (!(off < 1e-4)) issues.push(`closed form vs integrator at r = ${rCam}, ψ = ${psi.toPrecision(6)}: ${closed.toPrecision(9)} vs ${integrated.toPrecision(9)} rad, off by ${(off * 100).toPrecision(3)}%`);
    }
  }

  /* Both sides of ψ = π/2, where the camera sits exactly at the ray's closest
     approach and the inward and outward branches of the closed form meet. The
     two expressions are different algebra and have to agree in the limit or
     there is a seam straight across the middle of the image. */
  for (const rCam of [5.4, 8, 13]) {
    const gap = 1e-7;
    close(`the closed form has no seam at ψ = π/2, r = ${rCam}`,
      azimuthToInfinity(rCam, Math.PI / 2 - gap), azimuthToInfinity(rCam, Math.PI / 2 + gap), 1e-6);
  }

  /* Looking directly away from the black hole is the one ray that cannot be
     bent: it is already radial. */
  for (const rCam of [5.4, 8, 13]) {
    close(`looking straight away from r = ${rCam} sweeps no azimuth`, azimuthToInfinity(rCam, Math.PI) + 1, 1, 1e-12);
  }

  /* The shadow the closed form draws has to be the shadow the geometry says.
     This is the boundary between a black pixel and a lit one. */
  for (const rCam of [5.4, 8, 13]) {
    const shadow = shadowAngle(rCam);
    ok(`the closed form keeps rays inside the shadow at r = ${rCam}`, azimuthToInfinity(rCam, shadow * .999) === null);
    ok(`the closed form releases rays outside the shadow at r = ${rCam}`, azimuthToInfinity(rCam, shadow * 1.001) != null);
  }
  reports.push(`closed form agrees with the integrator to ${(worstClosed * 100).toPrecision(2)}%`);
}

/* ---- 9. The table itself ----------------------------------------------- */

/* Everything above tests the physics. This tests the sampling: whether 64 by
   512 entries and a geometric column spacing are enough to reconstruct that
   physics between the points that were actually computed. The comparison is
   against the closed form at angles deliberately chosen to fall between
   columns, since landing on one would only prove the entry was stored. */
{
  const table = buildLensingTable();
  let worstTable = 0, worstAt = null;

  for (let i = 0; i < 8000; i++) {
    /* Camera radii and sight angles that are not on the grid, weighted toward
       the shadow edge where the answer moves fastest. */
    const rCam = table.rMin + (table.rMax - table.rMin) * ((i * 0.6180339887) % 1);
    const shadow = shadowAngle(rCam);
    const fraction = Math.pow((i * 0.7548776662) % 1, 3);
    const psi = shadow + table.minGap + (Math.PI - shadow - table.minGap) * fraction;

    const exact = azimuthToInfinity(rCam, psi);
    const sampled = sampleLensingTable(table, rCam, psi);
    checks++;
    if (exact == null || sampled == null) { issues.push(`table and closed form disagree about capture at r = ${rCam}, ψ = ${psi}`); continue; }
    const off = Math.abs(sampled - exact);
    if (off > worstTable) { worstTable = off; worstAt = { rCam, psi, exact, sampled }; }
  }

  /* A milliradian is about a fifth of a pixel across a 1000-pixel viewport at
     the field of view this scene uses. The table measures four times better
     than that, so the bar is set where it currently sits rather than where it
     would stop being visible: this is a regression test, and a table that
     quietly got worse should fail while it is still invisible. */
  ok(`the table reconstructs the closed form to 0.25 mrad (worst ${(worstTable * 1e3).toPrecision(3)} mrad at r = ${worstAt?.rCam.toPrecision(4)}, ψ = ${worstAt?.psi.toPrecision(4)})`, worstTable < 2.5e-4);
  reports.push(`table interpolates to ${(worstTable * 1e3).toPrecision(2)} mrad`);

  /* Refining the table must not move the picture. If it does, the coarse
     table was not resolving the physics and its accuracy was luck. */
  const fine = buildLensingTable({ rows: 128, columns: 1024 });
  let worstRefined = 0;
  for (let i = 0; i < 2000; i++) {
    const rCam = table.rMin + (table.rMax - table.rMin) * ((i * 0.6180339887) % 1);
    const shadow = shadowAngle(rCam);
    const psi = shadow + table.minGap + (Math.PI - shadow - table.minGap) * Math.pow((i * 0.7548776662) % 1, 3);
    const coarse = sampleLensingTable(table, rCam, psi);
    const refined = sampleLensingTable(fine, rCam, psi);
    if (coarse != null && refined != null) worstRefined = Math.max(worstRefined, Math.abs(coarse - refined));
  }
  ok(`doubling the table in both axes moves nothing by more than 1 mrad (worst ${(worstRefined * 1e3).toPrecision(3)} mrad)`, worstRefined < 1e-3);

  /* The budget. The table is built at page load on whatever hardware the
     visitor brought, so it has to be quick on the slowest thing it will meet. */
  ok(`the default table builds in under 100 ms in node (took ${table.buildMs.toFixed(1)} ms)`, table.buildMs < 100);
  reports.push(`${table.rows}x${table.columns} table builds in ${table.buildMs.toFixed(0)} ms`);
}

/* ---- 10. Inverting the orbit: r as a function of azimuth --------------- */

/* Everything above answers where a ray ends up. The disc needs the other
   question, where the ray is partway along, and that means inverting the
   integral rather than evaluating it. js/render/lensing/orbit.js does it two
   ways, in closed form above b_crit and by quadrature below it, and both are
   held here against the plain RK4 integrator, which shares nothing with
   either. */

/* The inverse of the elliptic integral of the first kind is what the Jacobi sn
   function is, so it is the whole of the closed form. Its own identities pin
   it before anything is asked of it. */
close("sn at zero modulus is a sine", jacobiSN(.7, 0), Math.sin(.7), 1e-12);
close("sn at zero modulus is a sine, past a quarter period", jacobiSN(2.4, 0), Math.sin(2.4), 1e-12);
close("sn at unit modulus is a hyperbolic tangent", jacobiSN(1.3, 1), Math.tanh(1.3), 1e-12);
ok("sn is odd", Math.abs(jacobiSN(.9, .4) + jacobiSN(-.9, .4)) < 1e-14);
for (const m of [.2, .6, .93]) {
  /* sn reaches one exactly at the quarter period, and reverses sign after a
     half period. Both are checked against the complete integral computed by
     the oracle's own Carlson kernel, so the two routines have to agree about
     where the period is as well as about the value. */
  const quarter = ellipticK(Math.sqrt(m));
  close(`sn reaches one at the quarter period, m = ${m}`, jacobiSN(quarter, m), 1, 1e-9);
  close(`sn reverses after a half period, m = ${m}`, jacobiSN(.6 + 2 * quarter, m), -jacobiSN(.6, m), 1e-9);
}

/* The two regimes against the integrator. Tracing from u = 0 with du/dφ = 1/b
   starts the ray at the sky, which is the reference the whole orbit table is
   measured from, so the azimuth the integrator reports is directly comparable
   with the table's own column coordinate. */
{
  let worstScattered = 0, worstPlunge = 0;
  for (const b of [B_CRIT * 1.0001, B_CRIT * 1.01, 6, 8, 12, maxImpactFor(DISC_OUTER)]) {
    const orbit = scatteredOrbit(b);
    trace(0, 1 / b, {
      step: 2e-4,
      onSample: (phi, u) => {
        if (phi === 0 || phi > orbit.chiSky || u < 1e-4) return;
        worstScattered = Math.max(worstScattered, Math.abs(scatteredRadius(orbit, phi) - u) / u);
      }
    });
    /* And that the closed form inverts its own forward map. */
    for (let i = 1; i <= 20; i++) {
      const u = orbit.u2 * i / 20;
      close(`the scattered orbit inverts itself at b = ${b.toPrecision(6)}`, scatteredRadius(orbit, scatteredAzimuth(orbit, u)), u, 1e-9);
    }
  }
  for (const b of [1, 3, 5, B_CRIT * .999, B_CRIT * .999999]) {
    trace(0, 1 / b, {
      step: 2e-4,
      onSample: (phi, u) => {
        if (phi === 0 || u > 1 / R_ISCO || u < 1e-4) return;
        worstPlunge = Math.max(worstPlunge, Math.abs(plungeRadius(b, phi, u) - u) / u);
      }
    });
  }
  ok(`r along a scattered ray matches the integrator to 1e-8 (worst ${worstScattered.toExponential(2)})`, worstScattered < 1e-8);
  ok(`r along a plunging ray matches the integrator to 1e-8 (worst ${worstPlunge.toExponential(2)})`, worstPlunge < 1e-8);
  reports.push(`r(χ) agrees with the integrator to ${(Math.max(worstScattered, worstPlunge) * 100).toPrecision(2)}%`);
}

/* The shader does not carry the sixteen-point rule that orbit.js uses for the
   camera's own azimuth; it carries four points, because that runs for every
   pixel inside the shadow. Four is enough for a reason that has to hold rather
   than be hoped for: the integrand is only awkward near u = 1/3 and the camera
   never sits past u = 1/25. This is that claim, tested. */
{
  const nodes = [.1388636884, .6600189564, 1.3399810436, 1.8611363116];
  const weights = [.3478548451, .6521451549, .6521451549, .3478548451];
  let worstShader = 0;
  for (const rCam of [25, 42.5, 60, 90]) {
    for (const b of [.2, 1, 3, 5, B_CRIT * .9999]) {
      const mid = .5 / rCam;
      let total = 0;
      for (let i = 0; i < 4; i++) {
        const u = mid * nodes[i];
        total += weights[i] / Math.sqrt(1 / (b * b) - u * u + 2 * u ** 3);
      }
      const coarse = total * mid;
      const fine = plungeAzimuth(b, 1 / rCam);
      worstShader = Math.max(worstShader, Math.abs(coarse - fine) / fine);
    }
  }
  ok(`four-point quadrature is enough for the camera's own azimuth (worst ${worstShader.toExponential(2)})`, worstShader < 1e-9);
}

/* ---- 11. The orbit table ----------------------------------------------- */

{
  const table = buildOrbitTable();
  let worstOrbit = 0, worstAt = null, misses = 0;
  for (let i = 0; i < 12000; i++) {
    const fraction = (i * 0.6180339887) % 1;
    const b = i % 3 === 0 ? ORBIT_DEFAULTS.minImpact + (B_CRIT - .02 - ORBIT_DEFAULTS.minImpact) * fraction
      : i % 3 === 1 ? B_CRIT * (1 - Math.pow(10, -1 - 4 * fraction))
        : B_CRIT + 1e-4 + (maxImpactFor(DISC_OUTER) - B_CRIT - 2e-4) * fraction;
    const spans = orbitSpans(b, ORBIT_DEFAULTS);
    const chi = spans.chiMin * Math.pow(spans.chiCut / spans.chiMin, (i * 0.7548776662) % 1);
    const exact = b >= B_CRIT ? scatteredRadius(spans.orbit, chi) : plungeRadius(b, chi, 0);
    /* Only where the disc is actually drawn. Outside the annulus the table is
       allowed to be vague, because nothing reads it there. */
    if (1 / exact < DISC_INNER || 1 / exact > DISC_OUTER) continue;
    const sampled = sampleOrbitTable(table, b, chi);
    checks++;
    if (sampled == null) { misses++; continue; }
    const off = Math.abs(1 / sampled - 1 / exact) * exact;
    if (off > worstOrbit) { worstOrbit = off; worstAt = { b, chi }; }
  }
  ok(`the orbit table places the disc to 0.3% (worst ${(worstOrbit * 100).toPrecision(3)}% at b = ${worstAt?.b.toPrecision(5)})`, worstOrbit < .003);
  /* A ray may be lost only right on the innermost edge, where the interpolated
     end of a row and the exact one can round to opposite sides of r = 6. The
     profile is zero there, so a pixel lost to it is a black pixel next to a
     black pixel. Anywhere else it would be a hole in the disc. */
  ok(`the orbit table loses no ray that lands anywhere but the innermost edge (${misses} lost)`, misses <= 3);
  reports.push(`orbit table places the disc to ${(worstOrbit * 100).toPrecision(2)}%`);

  /* Refining it must not move the disc. If it does, the coarse table was not
     resolving the geometry and its accuracy was luck. */
  const fine = buildOrbitTable({ rows: ORBIT_DEFAULTS.rows * 2, columns: ORBIT_DEFAULTS.columns * 2 });
  let worstRefined = 0;
  for (let i = 0; i < 4000; i++) {
    const fraction = (i * 0.6180339887) % 1;
    const b = i % 2 ? B_CRIT * (1 - Math.pow(10, -1 - 4 * fraction)) : B_CRIT + 1e-4 + (maxImpactFor(DISC_OUTER) - B_CRIT) * fraction;
    const spans = orbitSpans(b, ORBIT_DEFAULTS);
    const chi = spans.chiMin * Math.pow(spans.chiCut / spans.chiMin, (i * 0.7548776662) % 1);
    const coarse = sampleOrbitTable(table, b, chi), refined = sampleOrbitTable(fine, b, chi);
    if (coarse != null && refined != null && 1 / coarse <= DISC_OUTER && 1 / coarse >= DISC_INNER) {
      worstRefined = Math.max(worstRefined, Math.abs(1 / coarse - 1 / refined) * coarse);
    }
  }
  ok(`doubling the orbit table in both axes moves the disc by under 0.4% (worst ${(worstRefined * 100).toPrecision(3)}%)`, worstRefined < .004);
  ok(`the orbit table builds in under 200 ms in node (took ${table.buildMs.toFixed(1)} ms)`, table.buildMs < 200);
  reports.push(`${table.rows}x${table.columns} orbit table builds in ${table.buildMs.toFixed(0)} ms`);
}

/* ---- 12. Where a ray meets the disc, end to end ------------------------ */

/* The one test that exercises what the shader actually does. For a grid of
   rays covering the frame it runs the shader's algorithm, tables and all, and
   compares against integrating the same ray and watching for the moment it
   passes through the disc's plane. The two share the geodesic equation and
   nothing else: one looks the answer up, the other walks there.

   This is also the check on the piece of geometry the whole disc rests on.
   A ray stays in one plane for the whole of its bending, and two planes meet
   in a line, so the crossings are exactly π of azimuth apart no matter how
   hard the light is bent. If that were wrong, every crossing after the first
   would land somewhere invented. */
{
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = a => { const length = Math.hypot(...a); return [a[0] / length, a[1] / length, a[2] / length]; };
  const normal = unit([.31, .88, -.35]);
  const outward = [0, 0, 1];
  const table = buildLensingTable(), orbits = buildOrbitTable();

  function frame(ray) {
    const cosPsi = -dot(ray, outward);
    const psi = Math.acos(Math.max(-1, Math.min(1, cosPsi)));
    const sideways = ray.map((value, axis) => value + cosPsi * outward[axis]);
    const lean = Math.hypot(...sideways);
    return { psi, tangent: sideways.map(value => value / lean), lean };
  }

  function byTable(rCam, ray) {
    const { psi, tangent, lean } = frame(ray);
    if (lean < 1e-6) return null;
    const impact = rCam * Math.sin(psi) / Math.sqrt(1 - R_S / rCam);
    const falling = psi < shadowAngle(rCam);
    const chiCam = falling ? plungeAzimuth(impact, 1 / rCam) : sampleLensingTable(table, rCam, psi);
    if (chiCam == null) return null;
    let first = Math.atan2(-dot(outward, normal), dot(tangent, normal)) % Math.PI;
    if (first < 0) first += Math.PI;
    if (first < 1e-3) first += Math.PI;
    for (let image = 0; image < 4; image++) {
      const phi = first + image * Math.PI;
      const inverse = sampleOrbitTable(orbits, impact, chiCam + (falling ? 1 : -1) * phi);
      if (inverse == null) continue;
      const r = 1 / inverse;
      if (r >= DISC_INNER && r <= DISC_OUTER) return { r, phi };
    }
    return null;
  }

  function byIntegration(rCam, ray) {
    const { psi, tangent, lean } = frame(ray);
    if (lean < 1e-6) return null;
    const above = phi => Math.cos(phi) * dot(outward, normal) + Math.sin(phi) * dot(tangent, normal);
    let hit = null, lastPhi = 0, lastU = 1 / rCam, lastAbove = above(0);
    traceFromCamera(rCam, psi, {
      step: 2e-4,
      onSample: (phi, u) => {
        if (hit || phi === 0) return;
        const now = above(phi);
        if (now * lastAbove < 0) {
          const share = lastAbove / (lastAbove - now);
          const r = 1 / (lastU + share * (u - lastU));
          if (r >= DISC_INNER && r <= DISC_OUTER) hit = { r, phi: lastPhi + share * (phi - lastPhi) };
        }
        lastPhi = phi; lastU = u; lastAbove = now;
      }
    });
    return hit;
  }

  let agreed = 0, disagreed = 0, worstCrossing = 0, worstRay = null;
  for (const rCam of [30, 42.5, 70]) {
    for (let down = -12; down <= 12; down++) {
      for (let across = -16; across <= 16; across++) {
        const ray = unit([across / 16 * .49, down / 12 * .36, -1]);
        const looked = byTable(rCam, ray), walked = byIntegration(rCam, ray);
        checks++;
        if (!looked && !walked) continue;
        if (!looked || !walked) { disagreed++; continue; }
        agreed++;
        const off = Math.abs(looked.r - walked.r) / walked.r;
        if (off > worstCrossing) { worstCrossing = off; worstRay = { rCam, across, down, looked, walked }; }
      }
    }
  }
  ok(`the disc lands in the same place both ways over ${agreed} rays (worst ${(worstCrossing * 100).toPrecision(3)}% at r = ${worstRay?.walked.r.toPrecision(5)})`, worstCrossing < .01);
  /* A handful of rays sit exactly on the rim of the annulus, where the two
     routes can round to opposite sides of the edge. More than a few would mean
     the algorithms disagree about something real. */
  ok(`the two routes disagree about at most 1% of rays (${disagreed} of ${agreed + disagreed})`, disagreed <= Math.max(4, agreed * .01));
  reports.push(`disc crossings agree with the integrator to ${(worstCrossing * 100).toPrecision(2)}%`);
}

/* ---- 13. What the disc radiates ---------------------------------------- */

/* Landmarks anyone can look up, so the shading is anchored to published
   numbers rather than to how it looks. */
close("gas at the innermost stable orbit moves at half the speed of light", orbitalSpeed(R_ISCO), .5, 1e-12);
close("the thin-disc profile peaks at r = 49/6", PROFILE_PEAK_RADIUS, 49 / 6, 1e-12);
close("the profile is one at its peak", discProfile(PROFILE_PEAK_RADIUS), 1, 1e-12);
close("the normalisation is one over the peak value", PROFILE_INVERSE * (1 - Math.sqrt(R_ISCO / PROFILE_PEAK_RADIUS)) / PROFILE_PEAK_RADIUS ** 3, 1, 1e-12);
/* Nothing is radiated at the inner edge: no torque crosses it, so there is
   nothing there to heat. It climbs from that zero rather than starting part
   way up, which is why the disc has a dark rim inside its bright annulus. */
ok("the profile vanishes at the inner edge", discProfile(R_ISCO) === 0 && discProfile(R_ISCO * 1.0000001) < .05);
{
  /* The maximum is a maximum, not just a point someone named, and the rise to
     it has no dips in it. */
  let highest = 0, at = 0, rising = true, previous = 0;
  for (let r = R_ISCO + 1e-4; r < 60; r += 1e-3) {
    const value = discProfile(r);
    if (r < PROFILE_PEAK_RADIUS && value < previous) rising = false;
    previous = value;
    if (value > highest) { highest = value; at = r; }
  }
  close("sweeping the profile finds the same peak", at, PROFILE_PEAK_RADIUS, 1e-3);
  ok("the profile climbs without dipping from the inner edge to its peak", rising);
}

/* The Doppler and gravitational shift together. At the innermost stable orbit
   seen edge on, the gas is doing half the speed of light straight across the
   line of sight one way and straight back the other, and the two sides of the
   disc differ in brightness by the fourth power of the ratio. */
{
  const rCam = 1e9, r = R_ISCO;
  const impact = r / Math.sqrt(1 - R_S / r);          // a ray grazing that orbit
  const towards = discShift(r, impact, -1, rCam), away = discShift(r, impact, 1, rCam);
  ok(`the approaching side of the innermost orbit is brighter (${(towards / away) ** 4 > 1})`, towards > away);
  close("the two sides shift by the orbital speed the same way special relativity does",
    towards / away, (1 + .5) / (1 - .5), 1e-12);
  ok(`beaming makes the approaching side ${((towards / away) ** 4).toFixed(0)} times brighter`, (towards / away) ** 4 > 50);
  /* Straight across the line of sight there is no Doppler left, and what
     remains is the gravitational shift alone: the orbiting clock's √(1−3M/r),
     which is where the innermost stable orbit itself comes from. */
  close("with no motion along the line of sight only gravity is left",
    discShift(r, impact, 0, rCam), Math.sqrt(1 - 3 / r), 1e-8);
}

/* ---- 14. Colour --------------------------------------------------------- */

/* Two views of the same disc must not disagree about its colour, so both read
   the same curve, and the curve has to behave: hotter means bluer, and the
   mass of the black hole sets the temperature the right way round. */
{
  const [warmR, , warmB] = blackbodyRGB(2500), [hotR, , hotB] = blackbodyRGB(20000);
  ok("a hotter black body is bluer", hotB / hotR > warmB / warmR);
  close("a thin disc's peak temperature goes as the inverse fourth root of mass",
    discPeakKelvin(1e8) / discPeakKelvin(10), Math.pow(1e7, -.25), 1e-12);
  ok("a stellar-mass disc is shown hotter than a supermassive one", displayKelvin(10) > displayKelvin(1e9));
  ok("the displayed temperature stays inside the range the curve is valid over",
    displayKelvin(1) >= 1000 && displayKelvin(1e11) >= 1000 && displayKelvin(1) <= 40000);

  /* The shader carries its own copy of the curve, which node cannot run. What
     can be checked is that it is still the same curve: every constant in the
     GLSL has to appear in the JavaScript beside it. */
  const source = blackbodyRGB.toString();
  const constants = [...BLACKBODY_GLSL.matchAll(/\d+\.\d+/g)].map(match => match[0]);
  const missing = constants.filter(value => !source.includes(value) && !source.includes(value.replace(/\.0$/, "")));
  ok(`the shader's black body curve is the same curve as the JavaScript one (${missing.join(", ") || "matched"})`, missing.length === 0);
}

/* ---- 15. The fall ------------------------------------------------------- */

/* Scrolling the front page goes far closer in than the table does, on both
   sides of the photon sphere, so its light paths get the same treatment: held
   against the integrator, which has never heard of the closed form. */
{
  let off = 0;
  for (const r of [2.02, 2.1, 2.5, 2.9, 3.0001, 3.1, 3.5, 4.5, 6, 9, 14, 25, 40]) {
    const shadow = shadowAngle(r);
    for (const share of [1e-4, 1e-3, .01, .05, .2, .5, .9]) {
      const psi = shadow + share * (Math.PI - shadow);
      const path = traceFromCamera(r, psi, { step: 1e-3 });
      ok(`from ${r} M a ray ${share} of the way out from the shadow gets away`, path.escaped);
      off = Math.max(off, Math.abs(azimuthFrom(r, psi) - path.phi));
    }
    ok(`from ${r} M nothing comes back from inside the shadow`, azimuthFrom(r, shadow * .99) === null);
  }
  ok(`the way down agrees with the integrator to a microradian (${off.toPrecision(2)})`, off < 1e-6);

  /* The two files answer the same question on either side of 25 M. */
  close("both light-path files agree where they meet", azimuthFrom(25, 1.2), azimuthToInfinity(25, 1.2), 1e-9);

  for (const r of [2.00001, 2.1, 3, 8, 50]) {
    ok(`the row for ${r} M is all numbers`, fillRow(new Float32Array(FALL_COLUMNS), r).every(Number.isFinite));
  }

  /* What the page says at each stop has to be true at that stop. */
  const gap = gapFrom(38), at = stop => R_S + Math.exp(gap(stop));
  close("light can circle where the page says it can", at(STOPS[2]), R_PHOTON, 1e-9);
  close("half of everything is black there", shadowAngle(at(STOPS[2])), Math.PI / 2, 1e-6);
  close("and it is seen side on", facing(STOPS[2]), 90, 1e-9);
  ok("the sky has closed to a circle by the last stop", Math.PI - shadowAngle(at(STOPS[3])) < Math.PI / 6);
  close("a clock on the photon sphere runs at 1 over root three", secondsOutside(1), Math.sqrt(3), 1e-12);
  close("the clock on the last stretch reaches a year", secondsOutside(Math.exp(gap(1))) / 31557600, 1, .01);
  let sinking = true;
  for (let i = 1; i <= 2000; i++) sinking &&= gap(i / 2000) < gap((i - 1) / 2000);
  ok("scrolling down only ever takes you closer", sinking);
  reports.push(`the fall agrees with the integrator to ${(off * 1e6).toPrecision(2)} µrad down to 2.02 M`);
}

/* ---- Report ------------------------------------------------------------ */

if (issues.length) {
  console.error(issues.join("\n"));
  process.exit(1);
}
console.log(`Validated ${checks} lensing results against the exact Schwarzschild solution.`);
console.log(`  Strong field agrees to ${(worst.off * 100).toPrecision(2)}% at worst (b = ${worst.b.toPrecision(6)}); ${reports.join("; ")}.`);
