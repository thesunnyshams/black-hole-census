/* The accretion disc. It turns, and its inner parts turn faster than its outer
   ones, as Kepler's law requires. */

import { displayMass } from "../../physics.js";
import { blackbodyRGB, displayKelvin } from "../blackbody.js";
import { glowBlending } from "../glow.js";
import { DISC_TILT, FINISH, PACE, SQUARED, hash, light, seeded } from "./stage.js";

/* What colour this particular black hole's disc should be. The temperature and
   the curve both live in ../blackbody.js, because the computed view shades the
   same disc per pixel and the two have to agree or the cross-fade between them
   would read as two different objects. */
export function diskPalette(massSolar) {
  const inner = displayKelvin(massSolar);
  return [inner, inner * .72, inner * .5].map(blackbodyRGB);
}

/* How far out the disc goes, in hole radii, and how long one pattern in the gas
   lasts: two turns of its inner edge. */
const OUTER = 3.1;
const SPELL = 4 * Math.PI / PACE;

/* Streaks, drawn once and reused: long the way the gas moves and fine across
   it. The picture repeats in both directions, so a disc has no seam. */
function streakTexture(THREE) {
  const wide = 256, tall = 128, data = new Uint8Array(wide * tall);
  const random = seeded(7);
  const values = new Float32Array(wide * tall);
  let total = 0;
  for (const [across, down, weight] of [[5, 14, 1], [9, 30, .8], [17, 52, .55], [40, 64, .3]]) {
    const grid = Float32Array.from({ length: across * down }, random);
    const ease = t => t * t * (3 - 2 * t);
    for (let y = 0; y < tall; y += 1) {
      const v = y / tall * down, v0 = Math.floor(v), vMix = ease(v - v0);
      for (let x = 0; x < wide; x += 1) {
        const u = x / wide * across, u0 = Math.floor(u), uMix = ease(u - u0);
        const at = (column, row) => grid[(row % down) * across + column % across];
        const low = at(u0, v0) * (1 - uMix) + at(u0 + 1, v0) * uMix;
        const high = at(u0, v0 + 1) * (1 - uMix) + at(u0 + 1, v0 + 1) * uMix;
        values[y * wide + x] += weight * (low * (1 - vMix) + high * vMix);
      }
    }
    total += weight;
  }
  for (let i = 0; i < data.length; i += 1) data[i] = Math.round(255 * Math.min(1, Math.max(0, (values[i] / total - .24) / .52)));
  const texture = new THREE.DataTexture(data, wide, tall, THREE.RedFormat, THREE.UnsignedByteType);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function createDisc(THREE, stage) {
  const streaks = streakTexture(THREE);
  const geometry = new THREE.PlaneGeometry(2 * OUTER, 2 * OUTER);
  const colours = [0, 1, 2].map(() => new THREE.Color());
  const uniforms = {
    uFade: stage.fade, uStreaks: { value: streaks }, uColours: { value: colours },
    uSpell: { value: .25 }, uOffset: { value: 0 },
    /* Where the gas starts and where it ends. */
    uEdges: { value: new THREE.Vector2(1.03, OUTER) },
    uGain: { value: 1 },
    /* Over what distance it fades in at the inner edge. */
    uHollow: { value: .1 },
    /* How steeply the turning slows with distance: 1.5 is Kepler's law. */
    uLaw: { value: 1.5 },
    /* Where the gas from a donor star lands, and how strongly it shows. */
    uLanding: { value: new THREE.Vector2(0, 0) },
    uEcho: stage.echo
  };
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, ...glowBlending(THREE), uniforms,
    vertexShader: `
      varying vec2 vPlace;
      void main() {
        vPlace = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D uStreaks;
      uniform vec3 uColours[3];
      uniform vec2 uEdges, uLanding, uEcho;
      uniform float uFade, uSpell, uOffset, uGain, uLaw, uHollow;
      varying vec2 vPlace;
      ${SQUARED}

      float grain(float around, float r) {
        return texture2D(uStreaks, vec2(around / 6.283185307, log(r) * .86 + uOffset)).r;
      }

      void main() {
        float r = length(vPlace);
        if (r < uEdges.x || r > uEdges.y) discard;
        float theta = atan(vPlace.y, vPlace.x);

        /* Left to run, the inner gas gets ever further ahead and winds any
           pattern into rings. Real gas mixes and forms new streaks first. So
           there are two copies, half a spell apart, each wound for one spell
           and started afresh, and each fully in view only midway. */
        float spell = fract(uSpell), other = fract(uSpell + .5);
        float share = 1.0 - abs(2.0 * spell - 1.0);
        float turning = ${(PACE * SPELL).toFixed(4)} * pow(r, -uLaw);
        float pattern = share * grain(theta - turning * (spell - .5), r)
                      + (1.0 - share) * grain(theta - turning * (other - .5) + 2.0, r * 1.37);

        float into = smoothstep(uEdges.x, uEdges.x + uHollow, r);
        float out1 = 1.0 - smoothstep(uEdges.y * .62, uEdges.y, r);
        float body = pow(r, -1.35) * into * out1 * out1;
        float strength = body * (.16 + 1.05 * pattern * pattern + .12 * pattern);

        /* A flare in the middle, seen again further out a little later. */
        strength *= 1.0 + uEcho.y * (.3 * exp(-(r - 1.0) * 2.2) * exp(-uEcho.x * 1.6) + .38 * exp(-squared((r - 1.0 - uEcho.x) / .22)));

        /* The stream lands here and is carried round, spreading as it goes. */
        float after = mod(theta - uLanding.x, 6.283185307);
        float trail = exp(-after * 1.25) + exp(-(6.283185307 - after) * 3.2);
        float sunk = .16 * (1.0 - exp(-after)) * smoothstep(6.283185307, 5.0, after);
        strength += uLanding.y * trail * exp(-squared((r - uEdges.y * .86 + sunk) / .15)) * (.5 + .7 * pattern);

        vec3 colour = mix(mix(uColours[0], uColours[1], smoothstep(1.3, 1.7, r)), uColours[2], smoothstep(2.0, 2.6, r));
        gl_FragColor = vec4(colour, min(1.0, strength * uGain) * uFade);
        ${FINISH}
      }`
  });
  const disc = new THREE.Mesh(geometry, material);
  disc.rotation.set(DISC_TILT.x, 0, DISC_TILT.z);
  /* After the black hole, not before it, so that the near side of the disc is
     drawn across the front. The far side is still hidden: the sphere is nearer
     there. */
  disc.renderOrder = 3;

  return {
    object: disc,
    show({ record, size, edge = OUTER, found }) {
      diskPalette(displayMass(record)?.value || 10).forEach((rgb, index) => colours[index].copy(light(THREE, ...rgb)));
      disc.scale.setScalar(size);
      uniforms.uOffset.value = hash(record.id) % 97 / 97;
      uniforms.uLanding.value.set(0, 0);
      uniforms.uSpell.value = .25;
      /* Where only a ceiling was published, the gas was watched and did not
         hurry in the middle. So it turns nearly as one piece, further out, and
         stays clear of the outline. */
      uniforms.uEdges.value.set(found ? 1.03 : 1.2, edge);
      uniforms.uHollow.value = found ? .1 : .9;
      uniforms.uLaw.value = found ? 1.5 : .35;
      uniforms.uGain.value = found ? 1 : .6;
    },
    /* The outer edge, and where on it a stream comes in. */
    trim(edge, angle, strength) {
      uniforms.uEdges.value.y = edge;
      uniforms.uLanding.value.set(angle, strength);
    },
    update(dt, still) { if (!still) uniforms.uSpell.value = (uniforms.uSpell.value + dt / SPELL) % 1; },
    dispose() { geometry.dispose(); material.dispose(); streaks.dispose(); }
  };
}
