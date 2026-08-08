/* The colour of hot gas, shared by both views of it.

   The interpretive model in blackhole.js paints its disc from a canvas
   gradient and the computed view in lensing/ shades one per pixel, but they
   have to agree about what a black hole of a given mass looks like, or the
   cross-fade between them would read as two different objects. So the one
   thing they genuinely share, the temperature and the colour it implies,
   lives here.

   The black body curve is adapted from junhoyeo/blackhole's `tempToColor`
   (Apache-2.0, Copyright 2024 Junho Yeo), itself the widely used Tanner
   Helland approximation. It is used because it needs no lookup texture, which
   suits a repository with no build step. */

/* Peak temperature of a Shakura-Sunyaev thin disc, in kelvin.

   A thin disc radiating a fixed fraction of the Eddington limit peaks at a
   temperature going as M^(-1/4), so a ten-solar-mass disc runs about a hundred
   times hotter than one around a billion-solar-mass giant. That is the single
   most important way these objects differ to look at. The 10^7 K anchor at ten
   solar masses is the standard order of magnitude for a Galactic X-ray binary
   in outburst. */
export function discPeakKelvin(massSolar) {
  return 1e7 * Math.pow(Math.max(massSolar, 1) / 10, -.25);
}

/* The temperature actually fed to the colour curve, which is not the one
   above and says so.

   Both kinds of disc radiate almost entirely outside the visible, one in
   X-rays and one in the ultraviolet, so neither has a true colour a screen can
   show. Rendering the real numbers would make every disc in the census the
   same featureless white. What is compressed here is the range; what is kept
   is the ordering and the direction, smaller means hotter means bluer. The
   detail panel carries the real numbers. */
export function displayKelvin(massSolar) {
  const hotness = Math.min(1, Math.max(0, (Math.log10(discPeakKelvin(massSolar)) - 5) / 2));
  return 2200 + hotness * 17000;
}

export function blackbodyRGB(kelvin) {
  const t = Math.min(40000, Math.max(1000, kelvin)) / 100;
  const clamp = value => Math.round(Math.min(255, Math.max(0, value)));
  const red = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  const green = t <= 66
    ? 99.4708025861 * Math.log(t) - 161.1195681661
    : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  const blue = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return [clamp(red), clamp(green), clamp(blue)];
}

/* The same curve again, in GLSL, for the computed view. Kept beside the
   JavaScript one so the two cannot drift apart unnoticed: they are the same
   five constants and the same three branches, and the validator holds them
   against each other at a spread of temperatures. */
export const BLACKBODY_GLSL = `
  vec3 blackbodyColour(float kelvin) {
    float t = clamp(kelvin, 1000.0, 40000.0) / 100.0;
    float red = t <= 66.0 ? 255.0 : 329.698727446 * pow(t - 60.0, -0.1332047592);
    float green = t <= 66.0
      ? 99.4708025861 * log(t) - 161.1195681661
      : 288.1221695283 * pow(t - 60.0, -0.0755148492);
    float blue = t >= 66.0 ? 255.0 : t <= 19.0 ? 0.0 : 138.5177312231 * log(t - 10.0) - 305.0447927307;
    return clamp(vec3(red, green, blue), 0.0, 255.0) / 255.0;
  }
`;
