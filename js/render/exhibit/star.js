/* One star, for the exhibits where a single companion gave the hole away: a
   ball that dims towards its edge, as the Sun does, and the glow around it. */

import { glowBlending } from "../glow.js";
import { FACING } from "./hole.js";
import { FINISH, NEAREST_PASS, light } from "./stage.js";

export function createStar(THREE, stage) {
  const object = new THREE.Group();
  const ballGeometry = new THREE.SphereGeometry(1, 40, 28);
  /* How far the star is drawn out towards the side of it that faces back along
     the arm it sits on. */
  const uPull = { value: 0 };
  const ballMaterial = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uFade: stage.fade, uPull,
      uCore: { value: light(THREE, 246, 226, 184) }, uLimb: { value: light(THREE, 158, 109, 52) }
    },
    vertexShader: `
      uniform float uPull;
      varying vec3 vFace;
      varying vec3 vSight;
      varying float vTip;
      void main() {
        vTip = uPull * pow(max(0.0, -position.x), 7.0);
        vec3 at = position * (1.0 + vTip);
        vec4 seen = modelViewMatrix * vec4(at, 1.0);
        vFace = normalize(normalMatrix * normal);
        vSight = seen.xyz;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `
      uniform vec3 uCore, uLimb;
      uniform float uFade;
      varying vec3 vFace;
      varying vec3 vSight;
      varying float vTip;
      void main() {
        float square = clamp(dot(normalize(vFace), -normalize(vSight)), 0.0, 1.0);
        /* The point is thin and lit through, not an edge seen side on. */
        square = mix(square, .8, min(1.0, vTip * 2.2));
        gl_FragColor = vec4(mix(uLimb, uCore, pow(square, 1.4)) * (.2 + .6 * square), uFade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const ball = new THREE.Mesh(ballGeometry, ballMaterial);

  const glowGeometry = new THREE.PlaneGeometry(2, 2);
  const uRadius = { value: 1 }, uStrength = { value: .5 };
  const glowMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, ...glowBlending(THREE),
    uniforms: { uFade: stage.fade, uRadius, uSpread: { value: 6 }, uStrength, uWarm: { value: light(THREE, 214, 170, 104) } },
    vertexShader: FACING,
    fragmentShader: `
      uniform vec3 uWarm;
      uniform float uFade, uStrength;
      varying vec3 vSight;
      varying vec3 vCentre;
      varying float vRadius;
      ${NEAREST_PASS}
      void main() {
        float d = length(passing(vCentre, normalize(vSight))) / vRadius;
        float beyond = max(0.0, d - 1.0);
        float glow = (.75 * exp(-beyond * 3.0) + .25 * exp(-beyond * .95)) * smoothstep(6.0, 2.5, d);
        gl_FragColor = vec4(uWarm, glow * uStrength * uFade);
        ${FINISH}
      }`
  });
  const glow = new THREE.Mesh(glowGeometry, glowMaterial);
  glow.frustumCulled = false;
  object.add(glow, ball);

  return {
    object,
    size(radius, strength = .5, pull = 0) {
      ball.scale.setScalar(radius);
      uRadius.value = radius; uStrength.value = strength; uPull.value = pull;
    },
    /* Drawn after or before whatever it might cross. */
    layer(order) { glow.renderOrder = order; ball.renderOrder = order + .1; },
    ignoreDepth() { ballMaterial.depthTest = glowMaterial.depthTest = false; },
    dispose() { ballGeometry.dispose(); ballMaterial.dispose(); glowGeometry.dispose(); glowMaterial.dispose(); }
  };
}
