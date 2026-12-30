/* The donor star of an X-ray binary, and the gas it is losing.

   A companion is not a decoration hanging beside the black hole, it is in orbit
   around it, and that orbit is the entire reason this record has a measured mass
   at all. Every X-ray binary in the catalog was weighed by watching this star
   move. So it moves, in the same plane as the disc it is feeding and at the speed
   the same law gives it there. */

import { displayMass } from "../../physics.js";
import { glowBlending } from "../glow.js";
import { diskPalette } from "./disc.js";
import { DISC_TILT, FINISH, circling, clamp, light } from "./stage.js";
import { createStar } from "./star.js";

const STAR = .2;
/* How far ahead of the star the stream has got when it meets the disc. Gas that
   falls inwards keeps the sideways speed it left with, so it runs ahead. */
const LEAD = 1.25;

export function createBinary(THREE, stage) {
  const plane = new THREE.Group();
  plane.rotation.set(DISC_TILT.x, 0, DISC_TILT.z);
  /* Turning this carries the star and the stream round together. */
  const arm = new THREE.Group();
  plane.add(arm);

  const cool = new THREE.Color();
  const uOrbit = { value: 2.8 }, uEdge = { value: 2 }, uTime = { value: 0 };

  /* The star is drawn out into a point on the side that faces the black hole,
     where its own gravity only just holds on to it. */
  const star = createStar(THREE, stage);
  star.size(STAR, .55, .5);
  star.layer(5);
  arm.add(star.object);

  /* The stream: a ribbon that always shows the camera its width. */
  const steps = 72, places = new Float32Array((steps + 1) * 2 * 3), order = [];
  for (let i = 0; i <= steps; i += 1) {
    places.set([i / steps, -1, 0, i / steps, 1, 0], i * 6);
    if (i < steps) order.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const streamGeometry = new THREE.BufferGeometry();
  streamGeometry.setAttribute("position", new THREE.BufferAttribute(places, 3));
  streamGeometry.setIndex(order);
  const streamMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, ...glowBlending(THREE),
    uniforms: { uFade: stage.fade, uOrbit, uEdge, uTime, uWarm: { value: light(THREE, 217, 198, 161) }, uCool: { value: cool } },
    vertexShader: `
      uniform float uOrbit, uEdge;
      varying vec2 vAlong;
      vec3 path(float s) {
        float leaves = uOrbit - ${(STAR * 1.1).toFixed(3)};
        float r = mix(leaves, uEdge * .86, 1.0 - pow(max(0.0, 1.0 - s), 1.7));
        float angle = ${LEAD.toFixed(3)} * pow(s, 1.45);
        return vec3(r * cos(angle), r * sin(angle), 0.0);
      }
      void main() {
        float s = position.x;
        vec3 at = (modelViewMatrix * vec4(path(s), 1.0)).xyz;
        vec3 ahead = (modelViewMatrix * vec4(path(s + .01), 1.0)).xyz;
        vec3 across = normalize(cross(ahead - at, at));
        /* Narrow where it leaves, narrower as it falls, then it splashes. */
        float width = mix(.095, .042, smoothstep(0.0, .35, s)) + .06 * smoothstep(.72, 1.0, s);
        vAlong = vec2(s, position.y);
        gl_Position = projectionMatrix * vec4(at + across * position.y * width, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uWarm, uCool;
      uniform float uFade, uTime;
      varying vec2 vAlong;
      void main() {
        float s = clamp(vAlong.x, 0.0, 1.0);
        /* Falling, so it speeds up: the clumps draw apart on the way down. */
        float run = pow(s, .62) * 3.1 - uTime * .3;
        float clumps = .74 + .13 * sin(run * 6.283) + .08 * sin(run * 16.9 + 1.0) + .05 * sin(run * 29.0 + 2.0 + vAlong.y);
        float edge = 1.0 - vAlong.y * vAlong.y;
        float ends = smoothstep(0.0, .04, s) * (1.0 - smoothstep(.74, 1.0, s));
        gl_FragColor = vec4(mix(uWarm, uCool, smoothstep(.15, .85, s)), edge * edge * clumps * ends * .72 * uFade);
        ${FINISH}
      }`
  });
  const stream = new THREE.Mesh(streamGeometry, streamMaterial);
  stream.renderOrder = 4;
  stream.frustumCulled = false;
  arm.add(stream);

  let hole = 1, disc = null, angle = 0;

  /* As far out as the page has room for, so that the stream has somewhere to
     fall, and the disc stops short of it: in a real binary the star's own pull
     trims the disc well inside its orbit. */
  function place(ease) {
    const wanted = clamp(stage.room.reach - STAR - .12, 2.5, 3.35);
    uOrbit.value += (wanted - uOrbit.value) * ease;
    uEdge.value = uOrbit.value * .73;
    star.object.position.x = uOrbit.value;
    arm.rotation.z = angle;
    disc?.trim(uEdge.value / hole, angle + LEAD, .5);
  }

  return {
    object: plane,
    show({ record, size, disc: fed }) {
      hole = size; disc = fed; angle = .75;
      /* It takes on the colour of the disc's outer edge as it gets there. */
      cool.copy(light(THREE, ...diskPalette(displayMass(record)?.value || 10)[2]));
      place(1);
    },
    update(dt, still, arriving) {
      if (!still) { angle = (angle + dt * circling(uOrbit.value, hole)) % (2 * Math.PI); uTime.value += dt; }
      place(still || arriving ? 1 : 1 - Math.exp(-dt * 2.5));
    },
    dispose() {
      star.dispose(); streamGeometry.dispose(); streamMaterial.dispose();
    }
  };
}
