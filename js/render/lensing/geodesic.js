/* Where light actually goes near a non-rotating black hole, integrated from
   the Schwarzschild geodesic equation.

   Nothing in this file touches the GPU or the DOM. That is deliberate: it runs
   under node, which is the only reason its accuracy can be checked against a
   closed-form solution rather than against how the picture looks. The check
   lives in scripts/validate-lensing.mjs and runs in `npm run check`.

   Geometrized units throughout: G = c = 1 and the mass M = 1. Schwarzschild
   spacetime is scale-free, so a single integration serves every record in the
   catalog. Mass sets only what one unit of length means, which is why the
   lensed image of a stellar-mass black hole and of a supermassive one are the
   same image at different sizes. */

export const R_S = 2;                      // horizon, r = 2M
export const R_PHOTON = 3;                 // photon sphere, the last place light can circle
export const R_ISCO = 6;                   // innermost stable circular orbit, so the disc's inner edge
export const B_CRIT = 3 * Math.sqrt(3);    // 5.19615..., the impact parameter that separates capture from escape

const HORIZON_U = 1 / R_S;
const DEFAULT_STEP = 1e-3;
const DEFAULT_MAX_PHI = 64 * Math.PI;

/* The photon orbit equation, written for u = 1/r as a function of the azimuth
   φ swept around the black hole:

     d²u/dφ² + u = 3M u²

   Without the right-hand side this draws a straight line in polar coordinates.
   The 3Mu² term is the entire lensing effect, and everything this project
   renders in accurate mode comes from it.

   Integrating in φ rather than in an affine parameter is what keeps this
   cheap and stable: the turning point of the orbit, where dr/dφ passes
   through zero, is an ordinary point of this equation. The radial form has a
   square-root singularity there and needs special-casing. This does not. */
function acceleration(u) {
  return 3 * u * u - u;
}

function rk4(u, du, h) {
  const l1 = acceleration(u);
  const k2 = du + h * l1 / 2, l2 = acceleration(u + h * du / 2);
  const k3 = du + h * l2 / 2, l3 = acceleration(u + h * k2 / 2);
  const k4 = du + h * l3, l4 = acceleration(u + h * k3);
  return [
    u + h * (du + 2 * k2 + 2 * k3 + k4) / 6,
    du + h * (l1 + 2 * l2 + 2 * l3 + l4) / 6
  ];
}

/* First integral of the equation above. Along any one ray this equals 1/b²
   and never changes, so the amount it drifts is a free measure of integration
   error that needs no reference solution to compare against. */
export function invariant(u, du) {
  return du * du + u * u - 2 * u * u * u;
}

/* Integrate one ray. `u0` and `du0` are the starting radius and its rate of
   change with φ; a positive `du0` means the ray is heading inward.

   Returns how it ended, the total azimuth swept, and the closest it came to
   the black hole. `onSample` receives every step, which is what the disc
   shading will need later to find where a ray crosses the equatorial plane. */
export function trace(u0, du0, options = {}) {
  const h = options.step ?? DEFAULT_STEP;
  const maxPhi = options.maxPhi ?? DEFAULT_MAX_PHI;
  const onSample = options.onSample;

  let u = u0, du = du0, phi = 0, maxU = u0;
  if (onSample) onSample(phi, u, du);

  while (phi < maxPhi) {
    const [nextU, nextDu] = rk4(u, du, h);

    if (nextU >= HORIZON_U) {
      return { captured: true, escaped: false, phi: phi + h, u: nextU, du: nextDu, maxU: nextU };
    }

    /* Escape. Right at u = 0 the acceleration vanishes too, so u is locally
       linear in φ to well past the accuracy of the step itself and plain
       interpolation costs nothing in precision. */
    if (nextU <= 0 && phi > 0) {
      const fraction = u / (u - nextU);
      return { captured: false, escaped: true, phi: phi + fraction * h, u: 0, du: nextDu, maxU };
    }

    u = nextU; du = nextDu; phi += h;
    if (u > maxU) maxU = u;
    if (onSample) onSample(phi, u, du);
  }

  /* Neither swallowed nor away: still circling near the photon sphere. Only
     rays within a hair of b_crit reach this, and physically they are the ones
     that wrap the black hole several times before choosing. */
  return { captured: false, escaped: false, phi, u, du, maxU };
}

/* Total light bending for a ray that comes in from far away with impact
   parameter `b` and leaves again. Returns null if the black hole keeps it.

   The straight-line case sweeps exactly π of azimuth between one infinity and
   the other, so the deflection is however much more than π this ray turns. */
export function deflection(b, options) {
  const path = trace(0, 1 / b, options);
  if (!path.escaped) return null;
  return path.phi - Math.PI;
}

/* Everything below takes ψ as the angle between the ray and the direction of
   the black hole itself, as an observer holding station at `rCam` measures it
   in their own frame. ψ = 0 looks straight at it and ψ = π looks directly
   away, so ψ is the angular distance from the centre of the image and maps
   onto screen radius without a further convention to get wrong.

   The impact parameter of such a ray. The √(1 − rs/r) is the observer's own
   gravitational time dilation: it is why the shadow swells as the camera
   closes in, faster than the naive r·sinψ suggests, and why the camera radius
   has to be an axis of the lookup table rather than folded into it. */
export function impactParameter(rCam, psi) {
  return rCam * Math.sin(psi) / Math.sqrt(1 - R_S / rCam);
}

/* Angular radius of the shadow for that same observer: the sight angle at
   which b crosses b_crit. Outside the photon sphere this is the familiar dark
   disc. Inside it the shadow covers more than half the sky, which is the far
   branch of the arcsine, and this project never puts a camera there. */
export function shadowAngle(rCam) {
  const sine = Math.min(1, B_CRIT * Math.sqrt(1 - R_S / rCam) / rCam);
  const angle = Math.asin(sine);
  return rCam >= R_PHOTON ? angle : Math.PI - angle;
}

/* One ray as the renderer will ask for it: leaving the camera at sight angle
   ψ from the black hole's direction. Rays within ψ < π/2 start out heading
   inward, and those are the only ones that can ever be captured. */
export function traceFromCamera(rCam, psi, options) {
  const u0 = 1 / rCam;
  const b = impactParameter(rCam, psi);

  /* Take du/dφ from the first integral rather than from the geometry, so the
     ray starts exactly on the same orbit the integrator will conserve. The
     sign is the only thing the geometry has to decide. */
  const speed = Math.sqrt(Math.max(0, 1 / (b * b) - invariant(u0, 0)));
  const inward = psi < Math.PI / 2;
  const path = trace(u0, inward ? speed : -speed, options);
  return { ...path, b, inward };
}
