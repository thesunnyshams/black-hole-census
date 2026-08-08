/* What the accretion disc is doing at a given radius, and what that does to
   the light it sends us.

   The geometry of where a ray meets the disc lives in orbit.js. This is the
   other half: given that a ray has landed on the disc at radius r, how bright
   and what colour is the light that leaves, and what has happened to it by the
   time it arrives.

   Each quantity is written twice, once in JavaScript and once in GLSL, and the
   two sit next to each other on purpose. The shader cannot be run in node and
   the validator cannot be run on the GPU, so the only defence against the two
   drifting apart is that changing one and not the other is visibly wrong on
   the screen you are already looking at. scripts/validate-lensing.mjs tests the
   JavaScript, and pins the constants that both copies share.

   Geometrized units as everywhere else: G = c = 1, M = 1. */

import { R_ISCO, R_S } from "./geodesic.js";

/* The Shakura-Sunyaev thin disc has

     T(r) ∝ ((1 − √(r_in/r)) / r³)^¼

   which is zero at the inner edge, because there is no torque across it and so
   nothing there to heat, rises to a maximum a little further out and then
   falls away slowly. With the inner edge at the innermost stable circular
   orbit the maximum is at r = 49/6 exactly, and the value there is 216/823543,
   both of which fall out of the derivative in closed form. Dividing by that
   value puts the profile on a scale of nought to one, so a temperature can be
   attached to it by naming a single number: what the peak is. */
export const PROFILE_PEAK_RADIUS = 49 / 6;
export const PROFILE_INVERSE = 823543 / 216;

export function discProfile(r) {
  if (!(r > R_ISCO)) return 0;
  return Math.pow(Math.max(0, 1 - Math.sqrt(R_ISCO / r)) / (r * r * r) * PROFILE_INVERSE, .25);
}

/* Everything that happens to the light between leaving the gas and arriving,
   as one number: the ratio of the frequency received to the frequency emitted.

   The gas is on a circular geodesic, which fixes both how fast it is moving
   and how deep in the potential it sits. Its clock runs slow by √(1 − 3M/r),
   which is where the innermost stable orbit comes from in the first place, and
   its motion along the line of sight adds or removes the rest. The camera is
   not at infinity either, so its own √(1 − r_s/r) goes in as well.

   `alignment` is how much of the photon's angular momentum lies along the
   disc's axis, between −1 and 1. It is the only part of this that depends on
   which way round the picture the pixel is, and it is what makes one side of
   the disc bright and the other dim.

   For a black body this single number is the whole answer. A shifted black
   body is still a black body, at a temperature multiplied by the same factor,
   and its brightness then goes as the fourth power by Stefan's law. So the
   colour and the brightness of every pixel of the disc come from here. */
export function discShift(r, impact, alignment, rCam, spin = 1) {
  const omega = spin / Math.pow(r, 1.5);
  const carried = 1 + omega * impact * alignment;
  return Math.sqrt(Math.max(0, 1 - 3 / r)) / (Math.sqrt(1 - R_S / rCam) * Math.max(carried, .02));
}

/* Speed of the orbiting gas as a static observer beside it would measure,
   which is half the speed of light at the innermost stable orbit. Not used by
   the renderer; it is here because it is the quantity the validator can check
   against a number every textbook agrees on. */
export function orbitalSpeed(r) {
  return Math.sqrt(1 / r) / Math.sqrt(1 - R_S / r);
}

export const DISC_GLSL = `
  const float PROFILE_INVERSE = ${PROFILE_INVERSE.toPrecision(12)};
  const float DISC_INNER_EDGE = ${R_ISCO.toFixed(1)};

  float discProfile(float r) {
    return pow(max(0.0, 1.0 - sqrt(DISC_INNER_EDGE / r)) / (r * r * r) * PROFILE_INVERSE, 0.25);
  }

  float discShift(float r, float impact, float alignment, float rCam, float spin) {
    float omega = spin * inversesqrt(r * r * r);
    float carried = 1.0 + omega * impact * alignment;
    return sqrt(max(0.0, 1.0 - 3.0 / r)) / (sqrt(1.0 - ${R_S.toFixed(1)} / rCam) * max(carried, 0.02));
  }
`;
