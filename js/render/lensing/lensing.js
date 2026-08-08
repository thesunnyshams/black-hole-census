/* Accurate mode: the sky as this black hole actually bends it.

   The interpretive exhibit in ../blackhole.js is untouched and stays the
   default. This is the second, opt-in view, and everything it draws comes
   from the Schwarzschild solution by way of the table in lut.js.

   How it fits the existing scene: the camera, OrbitControls and the starfield
   all stay exactly as they are. The starfield is baked once into a cubemap,
   the interpretive exhibit and the star geometry are hidden, and a single
   full-screen quad is drawn in their place. Every pixel of that quad asks the
   same question, which is the only question there is: leaving the camera at
   this angle, how far around the black hole does the sky it lands on sit?

   The shader is a template string rather than a .frag file on purpose. This
   repository has no build step, so a separate file would mean a fetch at
   runtime, another failure mode, and a frame of nothing while it lands.

   Adapted, with thanks, from Eric Bruneton's black_hole_shader
   (https://github.com/ebruneton/black_hole_shader, BSD-3-Clause,
   Copyright (c) 2020 Eric Bruneton; see arXiv:2010.08735 sections 3.3.2 and
   3.4). Three ideas, reimplemented rather than copied:
   - point sources and extended sources have to be lensed as different kinds
     of light, and this renderer originally baked both into one texture;
   - stars belong in a table of positions and intensities, reconstructed at
     the size of the pixel, rather than in an image whose resolution then caps
     how sharp a star can ever be;
   - the brightness of a reconstructed star scales with how much lensing has
     squeezed the beam, which is the ratio of two solid angles that screen
     derivatives give for almost nothing.

   Named approximations, which the policy note has to carry:
   - No spin. Schwarzschild, not Kerr, which is a deliberate editorial choice
     and not a shortcut. See docs/scientific-policy.md item 5.
   - Background stars are treated as infinitely far away. That is what the
     escaping-ray solution assumes, so the sky loses the parallax the
     interpretive starfield has as the camera moves.
   - No accretion disc yet, no motion blur, no view from inside the horizon. */

import { BLACKBODY_GLSL, displayKelvin } from "../blackbody.js";
import { DISC_GLSL } from "./disc.js";
import { B_CRIT, R_ISCO, R_S } from "./geodesic.js";
import { TABLE_DEFAULTS, buildLensingTable, toDataTexture } from "./lut.js";
import { DISC_OUTER, buildOrbitTable, toOrbitTextures } from "./orbit.js";

const VERTEX = `
  varying vec2 vClip;
  void main() {
    vClip = position.xy;
    /* Straight to the far plane in clip space. The quad is the whole screen
       and never moves, so none of the usual model or view transforms apply. */
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }
`;

const FRAGMENT = `
  /* highp is not optional. At mediump the deflection visibly bands and steps
     right at the edge of the shadow, which is the one place anybody looks. */
  precision highp float;

  varying vec2 vClip;

  uniform sampler2D uStars;
  uniform float uStarFaceSize;
  uniform samplerCube uNebulae;
  uniform sampler2D uTable;
  uniform vec2 uTableSize;      // columns, rows
  uniform vec3 uOutward;        // unit vector from the black hole to the camera
  uniform float uRadius;        // where the camera is, in units of M
  uniform mat4 uInverseProjection;
  uniform mat4 uCameraToWorld;
  uniform vec2 uRadiusRange;    // rMin, rMax
  uniform float uMinGap;
  uniform float uSkyRotation;   // how far the starfield has drifted since it was baked
  uniform float uFade;

  uniform sampler2D uOrbit;     // 1/r along a ray, by impact parameter and azimuth
  uniform sampler2D uOrbitSpans;
  uniform vec2 uOrbitSize;      // columns, rows
  uniform float uOrbitBranch;   // rows per branch, the falling-in half then the passing-by half
  uniform vec2 uOrbitLow;       // the row coordinate's range below b_crit
  uniform vec2 uOrbitHigh;      // smallest and largest gap above b_crit
  uniform vec2 uOrbitImpact;    // the impact parameters the table covers at all
  uniform vec3 uDiscNormal;
  uniform vec3 uDiscAxisA;      // an orthonormal frame in the disc's own plane,
  uniform vec3 uDiscAxisB;      // so the gas has an azimuth to be carried round
  uniform vec4 uDisc;           // inner radius, outer radius, rotation sense, how present
  uniform vec2 uDiscLook;       // temperature at the peak of the profile, and gain
  uniform float uDiscTime;
  uniform float uDiscImages;    // how many crossings of the disc's plane to test

  const float PI = 3.141592653589793;
  const float B_CRIT = ${B_CRIT};
  const float R_S = ${R_S.toFixed(1)};

  ${BLACKBODY_GLSL}
  ${DISC_GLSL}

  float tableAt(float column, float row) {
    return texture2D(uTable, vec2((column + 0.5) / uTableSize.x, (row + 0.5) / uTableSize.y)).r;
  }

  /* Bilinear by hand. The table is full-float so that the deflection keeps its
     digits, and linear filtering of float textures needs an extension that is
     not everywhere, so the filtering happens here instead. This is the same
     arithmetic sampleLensingTable does in JavaScript, which is what the
     validator measures. */
  float sampleTable(float radius, float psi, float shadow) {
    float rowSpan = clamp(log(radius / uRadiusRange.x) / log(uRadiusRange.y / uRadiusRange.x), 0.0, 1.0) * (uTableSize.y - 1.0);
    float columnSpan = clamp(log((psi - shadow) / uMinGap) / log((PI - shadow) / uMinGap), 0.0, 1.0) * (uTableSize.x - 1.0);

    float row0 = floor(rowSpan), column0 = floor(columnSpan);
    float row1 = min(row0 + 1.0, uTableSize.y - 1.0), column1 = min(column0 + 1.0, uTableSize.x - 1.0);
    float rowMix = rowSpan - row0, columnMix = columnSpan - column0;

    float low = mix(tableAt(column0, row0), tableAt(column1, row0), columnMix);
    float high = mix(tableAt(column0, row1), tableAt(column1, row1), columnMix);
    return mix(low, high, rowMix);
  }

  /* ---- The disc ------------------------------------------------------- */

  float orbitAt(float column, float row) {
    return texture2D(uOrbit, vec2((column + 0.5) / uOrbitSize.x, (row + 0.5) / uOrbitSize.y)).r;
  }

  float orbitSpanAt(float which, float row) {
    return texture2D(uOrbitSpans, vec2((which + 0.5) / 2.0, (row + 0.5) / uOrbitSize.y)).r;
  }

  /* Which row of the orbit table a given impact parameter sits in. The two
     halves are spaced differently and orbit.js explains why; what matters here
     is that this is the exact inverse of the spacing the table was built with,
     and that a row is never blended across the boundary between them. */
  float orbitRow(float b) {
    if (b < B_CRIT) {
      float coordinate = log(b / max(B_CRIT - b, 1e-9));
      return clamp((coordinate - uOrbitLow.x) / (uOrbitLow.y - uOrbitLow.x), 0.0, 1.0) * (uOrbitBranch - 1.0);
    }
    float gap = clamp(b - B_CRIT, uOrbitHigh.x, uOrbitHigh.y);
    return uOrbitBranch + clamp(log(gap / uOrbitHigh.x) / log(uOrbitHigh.y / uOrbitHigh.x), 0.0, 1.0) * (uOrbitBranch - 1.0);
  }

  /* How far the ray is from the black hole after sweeping azimuth χ, or zero
     where it is not on the annulus at all. The same arithmetic as
     sampleOrbitTable in orbit.js, which is what the validator measures. */
  float discRadius(float b, float chi) {
    if (chi <= 0.0 || b < uOrbitImpact.x || b > uOrbitImpact.y) return 0.0;

    float span = orbitRow(b);
    float base = b < B_CRIT ? 0.0 : uOrbitBranch;
    float top = base + uOrbitBranch - 1.0;
    float row0 = clamp(floor(span), base, top);
    float row1 = min(row0 + 1.0, top);
    float rowMix = clamp(span - row0, 0.0, 1.0);

    float chiMin = exp(mix(orbitSpanAt(0.0, row0), orbitSpanAt(0.0, row1), rowMix));
    float chiCut = exp(mix(orbitSpanAt(1.0, row0), orbitSpanAt(1.0, row1), rowMix));

    /* Past its closest approach a ray climbs back out through radii it has
       already visited, so half a table serves the whole of it. Rays that fall
       in never turn round and have no fold. */
    float folded = b >= B_CRIT && chi > chiCut ? 2.0 * chiCut - chi : chi;
    if (folded < chiMin || folded > chiCut) return 0.0;

    float columnSpan = clamp(log(folded / chiMin) / log(chiCut / chiMin), 0.0, 1.0) * (uOrbitSize.x - 1.0);
    float column0 = floor(columnSpan);
    float column1 = min(column0 + 1.0, uOrbitSize.x - 1.0);
    float columnMix = columnSpan - column0;

    float low = mix(orbitAt(column0, row0), orbitAt(column1, row0), columnMix);
    float high = mix(orbitAt(column0, row1), orbitAt(column1, row1), columnMix);
    float inverse = mix(low, high, rowMix);
    return inverse > 0.0 ? 1.0 / inverse : 0.0;
  }

  float radialRate(float energy, float u) {
    return inversesqrt(energy - u * u + 2.0 * u * u * u);
  }

  /* Azimuth the ray has already swept by the time it reaches the camera, for
     the pixels inside the shadow. The table in lut.js has nothing to say about
     those, because it only knows rays that reach the sky, and these end inside
     the horizon. They are not a corner case: they are where the near side of
     the disc passes in front of the black hole.

     Four-point Gauss-Legendre, and that is not a compromise. The integrand only
     misbehaves near u = 1/3 and the camera never sits past u = 1/25, so on the
     stretch this is ever asked about it is very nearly a polynomial. Unrolled
     because indexing a vector by a loop variable is not portable here. */
  float sweptToCamera(float b, float uCam) {
    float mid = 0.5 * uCam, energy = 1.0 / (b * b);
    return mid * (0.3478548451 * (radialRate(energy, mid * 0.1388636884) + radialRate(energy, mid * 1.8611363116))
                + 0.6521451549 * (radialRate(energy, mid * 0.6600189564) + radialRate(energy, mid * 1.3399810436)));
  }

  /* What one point of the disc sends to this pixel.

     Two things happen to that light on the way, and between them they are most
     of why a real lensed disc does not look like a painted ring.

     The gas is on a circular geodesic, so it is moving at half the speed of
     light at the inner edge, and it is deep in the black hole's own potential.
     Both shift the light, and both fold into a single factor: the ratio of the
     frequency that arrives to the frequency that left. For a black body that
     factor is all there is to know, because a shifted black body is still a
     black body, at a temperature multiplied by the same number. Its brightness
     then follows from Stefan's law and goes as the fourth power, which is why
     the side of the disc coming towards us is not slightly brighter but
     overwhelmingly so. */
  vec3 discLight(float r, float phi, float b, vec3 outward, vec3 tangent) {
    vec3 at = cos(phi) * outward + sin(phi) * tangent;
    /* The traced ray's angular momentum points along this. The photon travels
       the other way down the same path, which is where the sign comes from. */
    vec3 swept = normalize(cross(outward, tangent));
    float shift = discShift(r, b, dot(swept, uDiscNormal), uRadius, uDisc.z);
    float profile = discProfile(r);

    /* Structure in the gas, carried round at the orbital rate the radius
       itself sets, so the inner disc visibly laps the outer one. The pattern
       is invented; the rate it turns at is not.

       It has to be mostly azimuthal. An earlier version put strong radial
       terms in it and produced exactly the stack of concentric hoops that the
       interpretive model is criticised for elsewhere in this repository. Real
       structure in a differentially rotating disc is sheared into long
       filaments, so the phase drifts slowly with radius rather than ringing. */
    float theta = atan(dot(at, uDiscAxisB), dot(at, uDiscAxisA));
    float swirl = theta - uDisc.z * uDiscTime * inversesqrt(r * r * r);
    float across = log(r);
    float grain = 1.0 + 0.16 * (0.6 * sin(swirl * 3.0 + across * 2.0)
                              + 0.4 * sin(swirl * 7.0 - across * 3.0));

    float observed = profile * shift;
    return blackbodyColour(uDiscLook.x * observed) * pow(observed, 4.0) * grain * uDiscLook.y;
  }

  /* Every place this ray crosses the disc's plane, nearest first.

     A ray stays in one plane through the whole of its bending, and two planes
     meet in a line, so the crossings are exactly π of azimuth apart however
     hard the light is bent. That makes the whole search one arctangent and a
     march: no stepping along the ray, no intersection test. What the second and
     third crossings draw is the far side of the disc, bent up over the top of
     the shadow and round underneath it. */
  vec4 discAlong(float b, float chiCam, float direction, vec3 outward, vec3 tangent) {
    if (uDisc.w <= 0.0 || b > uOrbitImpact.y) return vec4(0.0);

    float toward = dot(outward, uDiscNormal);
    float across = dot(tangent, uDiscNormal);
    if (abs(toward) + abs(across) < 1e-6) return vec4(0.0);

    float first = mod(atan(-toward, across), PI);
    if (first < 1e-3) first += PI;

    for (int image = 0; image < 4; image++) {
      if (float(image) >= uDiscImages) break;
      float phi = first + float(image) * PI;
      float r = discRadius(b, chiCam + direction * phi);
      /* The disc is optically thick, so the first crossing that lands on it is
         the one that is seen and everything behind it is hidden. */
      if (r >= uDisc.x && r <= uDisc.y) {
        float coverage = (1.0 - smoothstep(uDisc.y * 0.82, uDisc.y, r)) * uDisc.w;
        return vec4(discLight(r, phi, b, outward, tangent), coverage);
      }
    }
    return vec4(0.0);
  }

  /* The same cube projection buildStarAtlas uses, and its inverse. swizzleToFace
     puts the largest component in z so the other two divide by it. */
  vec3 swizzleToFace(vec3 direction, vec3 magnitude) {
    if (magnitude.x >= magnitude.y && magnitude.x >= magnitude.z) return direction.zyx;
    if (magnitude.y >= magnitude.z) return direction.xzy;
    return direction;
  }

  float faceIndex(vec3 magnitude, float major) {
    float axis = magnitude.x >= magnitude.y && magnitude.x >= magnitude.z ? 0.0
               : magnitude.y >= magnitude.z ? 1.0 : 2.0;
    return axis * 2.0 + (major < 0.0 ? 1.0 : 0.0);
  }

  /* The light of the stars in this pixel, reconstructed from the atlas.

     Each of the nine texels around where the ray landed may hold one star. For
     any that does, the star's true direction is rebuilt from the texel and its
     stored sub-texel position, turned into an offset in screen pixels, and
     added in with a one-pixel footprint. So a star is always drawn the size of
     a pixel, however far the lensing has stretched the sky underneath it.

     The amplification is the part that makes the ring bright: lensing squeezes
     the beam, and a squeezed beam concentrates the same light into fewer
     pixels. It is the ratio of the solid angle of the pixel to the solid angle
     it maps to after bending, which two screen derivatives give directly. */
  vec3 starLight(vec3 lensed, vec3 dxLensed, vec3 dyLensed, float amplification) {
    vec3 magnitude = abs(lensed);
    vec3 onFace = swizzleToFace(lensed, magnitude);
    vec3 dxFace = swizzleToFace(dxLensed, magnitude);
    vec3 dyFace = swizzleToFace(dyLensed, magnitude);

    float facing = onFace.z < 0.0 ? -1.0 : 1.0;
    float inverseZ = 1.0 / onFace.z;
    vec2 uv = onFace.xy * inverseZ;

    /* Derivatives of the face coordinates worked out from the derivatives of
       the direction, which is continuous, rather than from the coordinates,
       which jump at the seams between faces. */
    vec2 dxUV = (dxFace.xy - uv * dxFace.z) * inverseZ;
    vec2 dyUV = (dyFace.xy - uv * dyFace.z) * inverseZ;

    /* Invert the 2x2 that carries screen pixels to face coordinates, so a
       star's offset can be measured in pixels. A degenerate one means the beam
       has collapsed and there is nothing sensible to draw. */
    float determinant = dxUV.x * dyUV.y - dxUV.y * dyUV.x;
    if (abs(determinant) < 1e-20) return vec3(0.0);
    mat2 toPixels = mat2(dyUV.y, -dxUV.y, -dyUV.x, dxUV.x) / determinant;

    vec2 texel = (uv * facing * 0.5 + 0.5) * uStarFaceSize;
    float index = faceIndex(magnitude, onFace.z);
    vec2 tile = vec2(mod(index, 3.0), floor(index / 3.0)) * uStarFaceSize;
    vec2 atlasSize = vec2(uStarFaceSize * 3.0, uStarFaceSize * 2.0);

    vec3 total = vec3(0.0);
    for (int dv = -1; dv <= 1; dv++) {
      for (int du = -1; du <= 1; du++) {
        vec2 cell = floor(texel) + vec2(float(du), float(dv));
        if (cell.x < 0.0 || cell.y < 0.0 || cell.x >= uStarFaceSize || cell.y >= uStarFaceSize) continue;

        vec4 stored = texture2D(uStars, (tile + cell + 0.5) / atlasSize);
        if (stored.a < 0.5) continue;

        float code = stored.a - 1.0;
        float subV = floor(code / 256.0);
        vec2 sub = vec2(code - subV * 256.0, subV) / 255.0;

        /* Back from the texel to the direction the star is really in, then to
           where that falls on screen relative to this pixel. */
        vec2 starUV = ((cell + sub) / uStarFaceSize * 2.0 - 1.0) * facing;
        vec2 offset = toPixels * (starUV - uv);
        vec2 overlap = max(vec2(1.0) - abs(offset), 0.0);
        total += stored.rgb * overlap.x * overlap.y;
      }
    }
    return total * amplification;
  }

  void main() {
    /* Rebuild this pixel's view ray in world space. */
    vec4 eye = uInverseProjection * vec4(vClip, -1.0, 1.0);
    vec3 ray = normalize((uCameraToWorld * vec4(eye.xy, -1.0, 0.0)).xyz);

    float radius = uRadius;
    vec3 outward = uOutward;

    /* ψ, the angle between this ray and the black hole itself, so ψ = 0 is the
       centre of the image. */
    float cosPsi = -dot(ray, outward);
    float psi = acos(clamp(cosPsi, -1.0, 1.0));

    /* The shadow edge is computed in closed form rather than read from the
       table. It is the sharpest thing in the picture and it is exact, so it
       should never be something an interpolation decides. */
    float shadow = asin(clamp(B_CRIT * sqrt(1.0 - R_S / radius) / radius, 0.0, 1.0));

    /* Pixels inside the shadow are held just outside it for the arithmetic and
       painted black at the end. Returning early here instead would be the
       obvious thing and would quietly break the star reconstruction: screen
       derivatives are taken across a 2x2 block of pixels, so a block straddling
       the shadow edge needs every pixel in it to have gone down the same path. */
    float psiSafe = max(psi, shadow + uMinGap);

    /* Total azimuth swept from the camera round to the sky. Flat space would
       give π − ψ; the table holds only the excess over that. */
    float sweep = sampleTable(radius, psiSafe, shadow) + (PI - psiSafe);

    /* The ray's orbital plane is spanned by the outward radial direction and
       the ray. Looking directly away from the black hole there is no such
       plane, but there is also no bending, so the ray is its own answer. */
    vec3 sideways = ray + cosPsi * outward;
    float lean = length(sideways);
    vec3 tangent = lean < 1e-6 ? vec3(0.0) : sideways / lean;
    vec3 lensed = lean < 1e-6 ? ray : cos(sweep) * outward + sin(sweep) * tangent;
    lensed = normalize(lensed);

    /* Undo the starfield's slow drift since the cubemap was baked, so the sky
       keeps turning without ever being baked again. */
    float sine = sin(-uSkyRotation), cosine = cos(-uSkyRotation);
    lensed = vec3(lensed.x * cosine + lensed.z * sine, lensed.y, -lensed.x * sine + lensed.z * cosine);

    /* Stars and nebulae are lensed by the same geometry but are not the same
       kind of light, which is Bruneton's point and the thing this renderer
       got wrong by baking them into one texture.

       A nebula is an extended source: lensing moves it and distorts its shape
       but cannot change its surface brightness, so resampling it by the bent
       direction is the whole answer. Stars are effectively unresolved, and
       what lensing does to them is concentrate or dilute their light by how
       much the beam has been squeezed. Kept in one texture, the nebulae swamp
       the stars and the ring reads as smoke rather than as light. */
    /* How much this pixel's patch of sky was squeezed on its way here: the
       solid angle it covers looking out, over the solid angle it covers after
       bending. Near the ring the second is far smaller than the first, and the
       stars there are correspondingly brighter. The clamp is for the caustic,
       where the ratio genuinely runs away. */
    vec3 dxLensed = dFdx(lensed), dyLensed = dFdy(lensed);
    float bentSolidAngle = length(cross(dxLensed, dyLensed));
    float viewSolidAngle = length(cross(dFdx(ray), dFdy(ray)));
    float amplification = bentSolidAngle < 1e-20 ? 0.0 : min(viewSolidAngle / bentSolidAngle, 1e4);

    vec3 nebulae = textureCube(uNebulae, lensed).rgb;
    vec3 stars = starLight(lensed, dxLensed, dyLensed, amplification);

    /* Everything inside the shadow was carried this far only to keep the
       derivatives above well defined. It emits nothing. */
    vec3 skyLight = psi <= shadow ? vec3(0.0) : nebulae + stars;

    /* The disc, in front of all of that.

       Both numbers it needs are the ray's own, and the pixels inside the
       shadow need them most: those rays end inside the horizon, so lut.js has
       no answer for them, and yet they carry the near side of the disc across
       the face of the black hole. The true ψ is used here rather than the
       clamped one, because inside the shadow the clamped value would report an
       impact parameter the ray does not have.

       The sign is the only thing that changes between the two cases. Every ray
       is measured from the far end of its own path, the one that reaches the
       sky, and along most of them the azimuth counts back down towards it. A
       ray falling in is the exception: it is running away from that end. */
    float impact = radius * sin(psi) / sqrt(1.0 - R_S / radius);
    bool falling = psi < shadow;
    float chiCam = falling ? sweptToCamera(impact, 1.0 / radius) : sweep;
    vec4 disc = discAlong(impact, chiCam, falling ? 1.0 : -1.0, outward, tangent);
    vec3 total = mix(skyLight, disc.rgb, disc.a);

    /* Something has to give here, because the range on screen is real.

       Between the side of the disc coming towards us and the side going away
       there is a factor of eighty in brightness, and no display has eighty to
       one to spend. Clipping the bright side to white would throw the whole
       point away: the asymmetry is the physics. So the light is compressed
       rather than clipped, by the mildest curve that never reaches one. It
       leaves the faint end untouched, so the stars look exactly as they did
       before there was a disc, and it keeps the ratios between colours, so the
       approaching side stays bluer as well as brighter. */
    float peak = max(total.r, max(total.g, total.b));
    vec3 shown = total / (1.0 + peak);

    /* The cubemaps hold linear light, and this shader writes straight to the
       framebuffer without the colour-space pass three.js gives its own
       materials, so the conversion happens here. Without it the sky comes out
       roughly a stop and a half too dark and the lensing is invisible. */
    gl_FragColor = vec4(pow(shown, vec3(1.0 / 2.2)), uFade);
  }
`;

/* The sky the shader reads. The starfield is real geometry in the scene, so
   it is rendered once into a cubemap and sampled by direction from then on.
   Baking at the origin rather than at the camera is the same assumption the
   physics makes: the sky is infinitely far away. */
/* Which of the six faces of a cube a direction points at, and where on it.

   This is an ordinary cube map projection, written out here rather than left
   to the GPU because the shader has to walk from a texel back to the exact
   direction the star sits in, and the two directions of that map have to agree
   exactly. The convention only has to be self-consistent, so it is the
   simplest one: swap the largest component into z, divide the other two by it.
   `faceUV` and its inverse in the shader are the same arithmetic twice. */
function faceOfDirection(x, y, z) {
  const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
  if (ax >= ay && ax >= az) return { axis: 0, major: x, u: z / x, v: y / x };
  if (ay >= az) return { axis: 1, major: y, u: x / y, v: z / y };
  return { axis: 2, major: z, u: x / z, v: y / z };
}

/* The stars, as a table rather than as a picture.

   A baked image can never show a star sharper than its own texels, and at the
   resolution a cube map can afford that is about three times blurrier than the
   screen. So each star is instead written into one texel of an atlas as its
   colour plus where inside that texel it actually falls, and the shader puts
   it back at whatever size the pixel is. Sharpness stops depending on the
   texture at all.

   One texel holds one star. With a few thousand stars across nearly four
   hundred thousand texels, two landing in the same one is rare, and when it
   happens the brighter one wins and the fainter is lost. That is a real
   approximation and it is invisible: the alternative is a per-texel list, for
   stars that were procedurally invented in the first place. */
function buildStarAtlas(THREE, starfield, faceSize) {
  const width = faceSize * 3, height = faceSize * 2;
  const data = new Float32Array(width * height * 4);
  let placed = 0, collided = 0;

  for (const child of starfield.children) {
    if (!child.isPoints) continue;
    const positions = child.geometry.attributes.position;
    const colors = child.geometry.attributes.color;
    /* The layers differ in point size, which is what makes some stars read as
       brighter than others, so it carries over as intensity. */
    const intensity = (child.material.size || 1) * 2.2;

    for (let i = 0; i < positions.count; i++) {
      const face = faceOfDirection(positions.getX(i), positions.getY(i), positions.getZ(i));
      const sign = face.major < 0 ? -1 : 1;
      /* u and v as computed are the signed face coordinates; the sign of the
         major axis folds into which of the two faces on that axis is used. */
      const u01 = (face.u * sign * 0.5 + 0.5) * faceSize;
      const v01 = (face.v * sign * 0.5 + 0.5) * faceSize;
      const column = Math.min(faceSize - 1, Math.max(0, Math.floor(u01)));
      const row = Math.min(faceSize - 1, Math.max(0, Math.floor(v01)));

      const index = face.axis * 2 + (sign < 0 ? 1 : 0);
      const tileX = (index % 3) * faceSize, tileY = Math.floor(index / 3) * faceSize;
      const at = ((tileY + row) * width + tileX + column) * 4;

      const brightness = (colors.getX(i) + colors.getY(i) + colors.getZ(i)) * intensity;
      if (data[at + 3] !== 0) {
        collided++;
        if (brightness <= data[at] + data[at + 1] + data[at + 2]) continue;
      } else placed++;

      /* The sub-texel position is quantised to a byte per axis and packed into
         one number, so a star lands where it belongs rather than snapping to
         the middle of its texel. A texel of zero alpha holds no star, which is
         why the packed value is stored one above zero. */
      const subU = Math.min(255, Math.max(0, Math.round((u01 - column) * 255)));
      const subV = Math.min(255, Math.max(0, Math.round((v01 - row) * 255)));
      data[at] = colors.getX(i) * intensity;
      data[at + 1] = colors.getY(i) * intensity;
      data[at + 2] = colors.getZ(i) * intensity;
      data[at + 3] = subU + 256 * subV + 1;
    }
  }

  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  texture.minFilter = texture.magFilter = THREE.NearestFilter;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return { texture, faceSize, placed, collided };
}

/* Bake one layer of the sky. `keep` decides which children of the starfield
   are in it, so the point sources and the extended ones end up in separate
   cubemaps at separate resolutions.

   They deserve different resolutions because they carry different detail. The
   stars are the high-frequency layer and the one the eye checks for sharpness.
   The nebulae are soft gradients that a small texture reproduces perfectly, so
   spending memory on them buys nothing. Splitting 1024 and 256 costs less than
   the single 1024 map it replaces and puts all of it where it shows. */
function bakeLayer(THREE, renderer, scene, starfield, hideExhibit, resolution, keep) {
  const target = new THREE.WebGLCubeRenderTarget(resolution, { generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const cubeCamera = new THREE.CubeCamera(.1, 4000, target);
  const wasChildVisible = starfield.children.map(child => child.visible);
  starfield.children.forEach(child => { child.visible = keep(child); });

  /* Bake at zero drift and record nothing else: the shader rotates the
     direction it samples instead of the sky ever being baked twice.

     Every piece of state this depends on is set here and restored afterwards,
     including the starfield's own visibility. Inheriting that from whatever
     the last frame happened to leave behind is how this silently baked an
     empty sky: a black cubemap is not an error, it is just a night with no
     stars in it, and nothing downstream can tell the difference. */
  const rotation = starfield.rotation.y;
  const wasVisible = starfield.visible;
  hideExhibit(true);
  starfield.visible = true;
  starfield.rotation.y = 0;
  cubeCamera.position.set(0, 0, 0);
  cubeCamera.update(renderer, scene);
  starfield.rotation.y = rotation;
  starfield.visible = wasVisible;
  starfield.children.forEach((child, index) => { child.visible = wasChildVisible[index]; });
  hideExhibit(false);

  /* Whether anything actually landed. A black cubemap is not an error, it is
     just a night with no stars in it, and nothing downstream can tell the
     difference, so the one chance to notice is here. */
  const face = new Uint8Array(4 * 64 * 64);
  renderer.readRenderTargetPixels(target, 0, 0, 64, 64, face, 0);
  target.userData = { lit: face.some(channel => channel > 2) };

  return target;
}

/* `starfield` is the group already in the scene, which gets baked and then
   covered. `hideExhibit` hides the interpretive model for the length of the
   bake and nothing more.

   This module never sets anybody else's `visible` flag past that. Mode
   switching in main.js already owns those, and a renderer that quietly
   reached in every frame would fight it. What it exposes instead is
   `covering`, which is true once the quad is opaque enough to hide what is
   behind it, and the caller folds that into the decision it was making
   anyway. */
export function createLensingRenderer(THREE, { renderer, scene, camera, starfield, hideExhibit, zoomRange = [5.4, 13] }) {
  let table = null, tableTexture = null, sky = null, stars = null, quad = null, material = null;
  let orbit = null, orbitTextures = null;
  let enabled = false, fade = 0, bakeAttempts = 0, discClock = 0;
  /* What the disc should look like for whatever record is on screen, kept here
     so that toggling into the computed view mid-record picks it up. `present`
     is a catalog fact, not a rendering choice: a record whose environment does
     not report a disc does not get one drawn, because inventing one is exactly
     the thing this project refuses to do elsewhere. */
  let disc = { present: false, kelvin: displayKelvin(10), amount: 0 };

  /* The plane the gas orbits in.

     It matches the tilt the interpretive model gives its disc, so that
     cross-fading between the two views does not swing the disc through space.
     The frame is fixed in the world rather than to the camera, which is the
     whole point: orbiting the scene really does carry you over the disc and
     back under it. */
  const stillness = window.matchMedia("(prefers-reduced-motion: reduce)");
  const discTilt = new THREE.Euler(1.12, 0, -.17);
  const discNormal = new THREE.Vector3(0, 0, 1).applyEuler(discTilt);
  const discAxisA = new THREE.Vector3(1, 0, 0).applyEuler(discTilt);
  const discAxisB = new THREE.Vector3(0, 1, 0).applyEuler(discTilt);

  /* Where the camera actually is, in units of M, from where OrbitControls has
     it in scene units.

     These are two different things and the whole framing of the picture
     depends on not confusing them. The scene puts the camera 5.4 to 13 units
     out because that is what frames the interpretive model; read as radii
     those would be a few M, close enough that the shadow covers the entire
     sky. The mapping is geometric to match the table's own row spacing, so
     zooming moves through the table evenly. */
  function physicalRadius(sceneDistance) {
    const [near, far] = zoomRange;
    const fraction = Math.max(0, Math.min(1, (sceneDistance - near) / (far - near)));
    return TABLE_DEFAULTS.rMin * Math.pow(TABLE_DEFAULTS.rMax / TABLE_DEFAULTS.rMin, fraction);
  }

  /* Points are the stars, sprites are the nebulae and the distant galaxies.
     That split is how starfield.js already builds the sky, so nothing there
     has to change to be lensed correctly. */
  function bakeSkies(coarse) {
    /* Only the extended sources are baked. The stars go into a table instead,
       where their sharpness does not depend on a resolution at all.

       That difference is visible, and it is the honest limit of this renderer.
       Right outside the shadow the lensing squeezes one direction of the sky by
       hundreds to one while leaving the other alone, so a few texels of this
       cube map get smeared across most of the screen and break into combs. The
       stars in the same place stay sharp, because P2 moved them out of a
       picture and into a table. Measured at the closest zoom, where the effect
       is worst: 256 combs badly, 1024 still combs and costs 25 MB, 512 is the
       point where it stops being the first thing the eye goes to. Removing it
       rather than reducing it needs Bruneton's LOD pyramid, which is a piece of
       work in its own right and is written up in HANDOFF.md.

       The quad is hidden for the duration. A retry bake happens after the quad
       exists, and the quad covers everything, so leaving it up would bake the
       sky into a picture of itself. */
    const wasCovering = quad?.visible;
    if (quad) quad.visible = false;
    const nebulae = bakeLayer(THREE, renderer, scene, starfield, hideExhibit, coarse ? 256 : 512, child => !child.isPoints);
    if (quad) quad.visible = wasCovering;
    return {
      nebulae,
      lit: nebulae.userData.lit,
      coarse,
      dispose() { nebulae.dispose(); }
    };
  }

  function build() {
    /* Built on first use rather than at page load. Accurate mode is something
       a visitor asks for, so a visitor who never asks pays nothing, and the
       cost lands on a deliberate press instead of during the load. */
    table = buildLensingTable();
    tableTexture = toDataTexture(THREE, table);
    orbit = buildOrbitTable();
    orbitTextures = toOrbitTextures(THREE, orbit);

    const coarse = window.matchMedia("(pointer: coarse)").matches;
    sky = bakeSkies(coarse);
    stars = buildStarAtlas(THREE, starfield, coarse ? 128 : 256);
    bakeAttempts = 1;

    /* The row coordinate below b_crit is a logit rather than a plain
       logarithm, so the shader needs the two ends of it. Read off the table
       rather than restated, so there is one definition of the spacing. */
    const lowFrom = Math.log(orbit.minImpact / (B_CRIT - orbit.minImpact));
    const lowTo = Math.log((B_CRIT - orbit.minGap) / orbit.minGap);

    material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      /* Screen derivatives are how a star learns how big a pixel is. */
      extensions: { derivatives: true },
      uniforms: {
        uStars: { value: stars.texture },
        uStarFaceSize: { value: stars.faceSize },
        uNebulae: { value: sky.nebulae.texture },
        uTable: { value: tableTexture },
        uTableSize: { value: new THREE.Vector2(table.columns, table.rows) },
        uOutward: { value: new THREE.Vector3(0, 0, 1) },
        uRadius: { value: table.rMin },
        uInverseProjection: { value: new THREE.Matrix4() },
        uCameraToWorld: { value: new THREE.Matrix4() },
        uRadiusRange: { value: new THREE.Vector2(table.rMin, table.rMax) },
        uMinGap: { value: table.minGap },
        uSkyRotation: { value: 0 },
        uFade: { value: 0 },
        uOrbit: { value: orbitTextures.radii },
        uOrbitSpans: { value: orbitTextures.spans },
        uOrbitSize: { value: new THREE.Vector2(orbit.columns, orbit.rows) },
        uOrbitBranch: { value: orbit.rows / 2 },
        uOrbitLow: { value: new THREE.Vector2(lowFrom, lowTo) },
        uOrbitHigh: { value: new THREE.Vector2(orbit.minGap, orbit.bMax - B_CRIT) },
        uOrbitImpact: { value: new THREE.Vector2(orbit.minImpact, orbit.bMax) },
        uDiscNormal: { value: discNormal },
        uDiscAxisA: { value: discAxisA },
        uDiscAxisB: { value: discAxisB },
        uDisc: { value: new THREE.Vector4(R_ISCO, DISC_OUTER, 1, 0) },
        /* The gain was set by measurement, not by taste: with the disc's own
           profile at its peak and no Doppler shift at all, a pixel lands near
           two thirds of the way up the display range, which leaves the
           approaching side room to be brighter without pinning to white and
           the receding side room to stay coloured rather than going black. */
        uDiscLook: { value: new THREE.Vector2(disc.kelvin, .6) },
        uDiscTime: { value: 0 },
        /* Four crossings on a desktop, two where the pointer is coarse. The
           third and fourth are the disc's own photon-ring images, thin and
           faint, and they are the first thing worth spending on a phone. */
        uDiscImages: { value: coarse ? 2 : 4 }
      }
    });

    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    quad.renderOrder = 999;
    quad.visible = false;
    scene.add(quad);
  }

  return {
    get enabled() { return enabled; },
    get buildMs() { return table ? table.buildMs + orbit.buildMs : null; },
    /* True once the quad is opaque enough that the starfield and the
       interpretive model behind it are wasted work. */
    get covering() { return fade >= 1; },

    /* Returns how long the table took to build the first time, so the caller
       can report a real number rather than a promise about one. */
    setEnabled(on) {
      if (on === enabled) return null;
      enabled = on;
      return table ? table.buildMs + orbit.buildMs : null;
    },

    /* Which disc, if any, this record has. Called on every record change, so
       it has to survive being called before the renderer has ever been
       built. */
    setDisc({ present, massSolar }) {
      disc.present = !!present;
      disc.kelvin = displayKelvin(massSolar || 10);
      if (material) material.uniforms.uDiscLook.value.x = disc.kelvin;
    },

    update(dt) {
      /* Everything is built here, on a frame tick, rather than in whatever
         event handler flipped the switch. Baking the sky means rendering the
         scene into a cubemap, and doing that from a click handler samples the
         scene at a moment no frame has been drawn at: textures the starfield
         needs may not be uploaded yet, its points get discarded by their own
         alpha test, and the bake silently returns an empty sky. Inside the
         loop, a frame has always just been drawn. */
      if (enabled && !quad) build();
      if (!quad) return;

      /* And if it still came out dark, try again on a later frame rather than
         leaving the visitor with a black screen and no explanation. */
      if (!sky.lit && bakeAttempts < 4) {
        bakeAttempts++;
        const coarse = sky.coarse;
        sky.dispose();
        sky = bakeSkies(coarse);
        material.uniforms.uNebulae.value = sky.nebulae.texture;
        if (!sky.lit && bakeAttempts >= 4) console.warn("Lensing: the background sky baked dark four times, so the computed view has nothing to bend.");
      }

      /* Cross-fade rather than cut, so switching modes reads as the same
         object seen a second way instead of as two different pictures. */
      fade = Math.max(0, Math.min(1, fade + (enabled ? dt : -dt) / .45));
      quad.visible = fade > 0;
      if (!quad.visible) return;

      /* The gas is carried round at the orbital rate its own radius sets, so
         the clock is in the same geometrized units as everything else and is
         scaled once, here, to put the innermost orbit at a few seconds a turn.
         Freezing it for a visitor who asked for less motion leaves the disc
         exactly where it is rather than removing it. */
      if (!stillness.matches) discClock += dt * 23;
      material.uniforms.uDiscTime.value = discClock;

      /* Records change under the visitor, so the disc arrives and leaves on a
         ramp instead of appearing between one frame and the next. */
      disc.amount = Math.max(0, Math.min(1, disc.amount + (disc.present ? dt : -dt) / .5));
      material.uniforms.uDisc.value.w = disc.amount;

      material.uniforms.uFade.value = fade;
      material.uniforms.uSkyRotation.value = starfield.rotation.y;
      material.uniforms.uOutward.value.copy(camera.position).normalize();
      material.uniforms.uRadius.value = physicalRadius(camera.position.length());
      material.uniforms.uInverseProjection.value.copy(camera.projectionMatrixInverse);
      material.uniforms.uCameraToWorld.value.copy(camera.matrixWorld);
    },

    dispose() {
      if (!quad) return;
      scene.remove(quad);
      quad.geometry.dispose();
      material.dispose();
      tableTexture.dispose();
      orbitTextures.radii.dispose();
      orbitTextures.spans.dispose();
      sky.dispose();
      quad = null;
    }
  };
}

export { TABLE_DEFAULTS };
