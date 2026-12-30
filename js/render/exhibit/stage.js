/* What every moving part of an exhibit shares: how it leans, how fast time runs
   in it, how much room the page leaves it, and a few lines of shader. */

/* How the disc leans, in both views, so that switching between them never
   swings it. Leaning away from the camera: we look down on it from above, and
   the far side is the one that bends up over the top of the black hole. It used
   to lean the other way, which showed the same thing upside down. */
export const DISC_TILT = { x: -1.12, z: -.17 };

/* How fast something circles at one hole radius, in radians a second. It is
   not a real speed. Everything that circles the same hole takes its speed from
   this one number and Kepler's law, so what is compressed is the clock and never
   the comparison. */
export const PACE = .97;
export function circling(radius, holeRadius) {
  return PACE * Math.pow(radius / holeRadius, -1.5);
}

export function hash(text) {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return value >>> 0;
}

/* The same record always gets the same invented stars. */
export function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
export function smooth(from, to, value) {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
}

/* The page's colours are written the way the canvas and the stylesheet write
   them. Shaders add light, so they need the linear version. */
export function light(THREE, red, green, blue) {
  return new THREE.Color().setRGB(red / 255, green / 255, blue / 255, THREE.SRGBColorSpace);
}

/* pow() of a negative number is undefined in a shader, even when it is only being
   squared, and some phones take that literally. */
export const SQUARED = `
  float squared(float value) { return value * value; }
`;

/* A shader that adds light ends here. The least step of noise keeps a faint
   glow from breaking into bands, which on a sky this dark is all you see. */
export const FINISH = `
  gl_FragColor.a = max(0.0, gl_FragColor.a + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 320.0 * step(.0004, gl_FragColor.a));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/* How far a line of sight passes from a ball, in the ball's own radii. This is
   what lets a glow stay a true circle around a silhouette from anywhere the
   camera goes, and at any distance, without the glow being an object. */
export const NEAREST_PASS = `
  vec3 passing(vec3 centre, vec3 sight) { return dot(centre, sight) * sight - centre; }
`;

/* The light around a black hole's edge. A thin line of light that grazed the
   hole and came round, then a glow that falls away. "pixel" is how much
   the distance changes across one, so the line never gets thinner than that. */
export const RIM = `
  ${SQUARED}
  vec3 rimLight(float d, float pixel) {
    float width = max(.013, pixel * .9);
    float line = exp(-squared((d - 1.0 - width) / width));
    float out1 = max(d - 1.0, 0.0);
    return uRing * line * .62 + uGlow * exp(-out1 * 9.0) * .3 + uGlow * exp(-out1 * 3.2) * .085 + uEmber * exp(-out1 * 1.7) * .07;
  }
`;

export function rimColours(THREE) {
  return {
    uRing: { value: light(THREE, 238, 214, 167) },
    uGlow: { value: light(THREE, 221, 181, 111) },
    uEmber: { value: light(THREE, 145, 79, 38) }
  };
}

/* How much room the page leaves an exhibit.

   Read from the camera while a frame is being drawn, because the renderer is
   handed a scene and not a camera. Everything is measured for the distance the
   page starts at rather than wherever the visitor has zoomed to, so that an
   exhibit fits when it opens and zooming still does something. */
export function createRoom(THREE) {
  /* The same rule startWorld uses to choose where the camera begins. */
  const home = window.innerHeight > window.innerWidth ? 11.4 : 8.6;
  const size = new THREE.Vector2();
  const room = {
    home,
    /* Slopes of the lines of sight that bound the exhibit: to either side, up
       to the title, and down to the buttons. */
    across: .38, up: .18, down: .26,
    /* A ball this big still fits between the sides. */
    reach: 3,
    position: new THREE.Vector3(0, .15, home), above: new THREE.Vector3(0, 1, 0),
    /* What one CSS pixel covers at a distance of one, and what a point needs. */
    pixel: .00085, points: 1200,
    version: 0,
    look
  };
  let width = 0, height = 0, slope = 0, ratio = 0;
  function look(renderer, scene, camera) {
    room.position.setFromMatrixPosition(camera.matrixWorld);
    room.above.setFromMatrixColumn(camera.matrixWorld, 1);
    renderer.getSize(size);
    const nowSlope = 1 / camera.projectionMatrix.elements[5], nowRatio = renderer.getPixelRatio();
    if (size.x === width && size.y === height && nowSlope === slope && nowRatio === ratio) return;
    width = size.x; height = size.y; slope = nowSlope; ratio = nowRatio;
    room.across = 1 / camera.projectionMatrix.elements[0];
    /* The title ends about 235 pixels down at every width. On a very short
       window it overlaps the exhibit whatever this does, and an exhibit behind
       the title is better than one too small to see. */
    const short = height < 520 ? .21 : 0;
    room.up = Math.max(.1, short, slope * (1 - 2 * 240 / height));
    room.down = Math.max(short, slope * (1 - 2 * (width < 768 ? 190 : 110) / height));
    room.reach = home * Math.sin(Math.atan(room.across));
    room.pixel = 2 * slope / height;
    room.points = height * ratio / (2 * slope);
    room.version += 1;
  }
  return room;
}
