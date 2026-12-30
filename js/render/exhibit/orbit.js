/* Orbits: where a body is at a given moment, on the processor and in a shader.

   An orbit here is two arrows and a number. One arrow points from the centre to
   the closest approach and is as long as half the ellipse; the other is a
   quarter turn on, as long as half its width; the number is how stretched it is.
   With nothing at a focus and the arrows of different lengths, the same three
   describe a star swinging through the middle of a cluster. */

/* Kepler's equation, by Halley's method from a start that is safe at any
   stretch. Judge halves an interval instead, which cannot fail; this one runs
   for every star on every frame. */
export function eccentricAnomaly(mean, e) {
  const turn = 2 * Math.PI;
  const m = mean - turn * Math.round(mean / turn);
  let E = m + .85 * e * Math.sign(m);
  for (let step = 0; step < 6; step += 1) {
    const s = e * Math.sin(E), c = e * Math.cos(E), f = E - s - m, slope = 1 - c;
    E -= f / (slope + .5 * s * -f / slope);
  }
  return E;
}

export const ORBIT_GLSL = `
  float eccentricAnomaly(float mean, float e) {
    float m = mean - 6.283185307 * floor(mean / 6.283185307 + .5);
    float E = m + .85 * e * sign(m);
    for (int step = 0; step < 5; step++) {
      float s = e * sin(E), slope = 1.0 - e * cos(E), f = E - s - m;
      E -= f / (slope - .5 * s * f / slope);
    }
    return E;
  }
`;

/* The published angles, turned into which way the ellipse lies in the scene.

   Seen from the camera's starting place the orbit lies as it does on the sky:
   north up, east to the left. An orbit measured from positions alone cannot say
   which half of it is the nearer one, only one measured with speeds can; for the
   others the picture shows one of the two. */
export function skyQuaternion(THREE, { inclination, argPeriastron, ascendingNode }, target = new THREE.Quaternion()) {
  const [first, second] = [argPeriastron, argPeriastron + 90].map(degrees => {
    const u = degrees * Math.PI / 180, i = inclination * Math.PI / 180, node = ascendingNode * Math.PI / 180;
    const along = Math.cos(u), tilted = Math.sin(u) * Math.cos(i);
    return new THREE.Vector3(
      -(along * Math.sin(node) + tilted * Math.cos(node)),
      along * Math.cos(node) - tilted * Math.sin(node),
      -Math.sin(u) * Math.sin(i)
    );
  });
  const third = new THREE.Vector3().crossVectors(first, second);
  return target.setFromRotationMatrix(new THREE.Matrix4().makeBasis(first, second, third));
}

/* Whether an orbit stays between the sides, under the title and above the
   buttons, seen from where the page starts. "slack" is the size of the body and
   "drop" how far the whole picture is let down. */
export function fits(first, second, e, room, slack, drop = 0) {
  for (let step = 0; step < 72; step += 1) {
    const E = step * Math.PI / 36, c = Math.cos(E) - e, s = Math.sin(E);
    const x = first.x * c + second.x * s, y = first.y * c + second.y * s - drop, z = first.z * c + second.z * s;
    const depth = room.home - z;
    if (depth < room.home * .55) return false;
    if ((Math.abs(x) + slack) / depth > room.across) return false;
    if ((y + slack) / depth > room.up || (slack - y) / depth > room.down) return false;
  }
  return true;
}
