/* The black hole itself, or the outline of one nobody has found. */

import { glowBlending } from "../glow.js";
import { FINISH, NEAREST_PASS, RIM, light, rimColours } from "./stage.js";

/* A square that always faces the camera, carrying the light around a ball. The
   bright edge of a shadow is not a hoop hanging in space, it is light that
   grazed the hole and reached us from every direction at once, so it has to read
   as a circle from wherever the camera is. */
export const FACING = `
  uniform float uRadius;
  uniform float uSpread;
  varying vec3 vSight;
  varying vec3 vCentre;
  varying float vRadius;
  void main() {
    float scale = length(modelMatrix[0].xyz);
    vec4 centre = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vCentre = centre.xyz;
    vRadius = uRadius * scale;
    centre.xy += position.xy * vRadius * uSpread;
    vSight = centre.xyz;
    gl_Position = projectionMatrix * centre;
  }
`;

const FACING_IN = `
  uniform float uFade;
  varying vec3 vSight;
  varying vec3 vCentre;
  varying float vRadius;
  ${NEAREST_PASS}
`;

export function createHole(THREE, stage) {
  const group = new THREE.Group();
  const ball = new THREE.SphereGeometry(1, 64, 48);
  const square = new THREE.PlaneGeometry(2, 2);
  const radius = { value: 1 };

  /* Black, and solid enough to hide the far half of whatever goes round it. */
  const shadowMaterial = new THREE.MeshBasicMaterial({ color: 0x020201, transparent: true });
  const shadow = new THREE.Mesh(ball, shadowMaterial);
  shadow.renderOrder = 2;

  const rimMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, ...glowBlending(THREE),
    uniforms: { uFade: stage.fade, uRadius: radius, uSpread: { value: 3 }, ...rimColours(THREE) },
    vertexShader: FACING,
    fragmentShader: `${FACING_IN}
      uniform vec3 uRing, uGlow, uEmber;
      ${RIM}
      void main() {
        float d = length(passing(vCentre, normalize(vSight))) / vRadius;
        vec3 shine = rimLight(d, fwidth(d)) * smoothstep(3.0, 1.6, d);
        float strength = max(shine.r, max(shine.g, shine.b));
        gl_FragColor = vec4(shine / max(strength, 1e-4), strength * uFade);
        ${FINISH}
      }`
  });
  const rim = new THREE.Mesh(square, rimMaterial);
  rim.renderOrder = 1;

  /* For a mass that is only a ceiling. Nobody has found a black hole there, so
     there is nothing to fill in: a broken line, as big as one could be. */
  const outlineMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, ...glowBlending(THREE),
    uniforms: { uFade: stage.fade, uRadius: radius, uSpread: { value: 1.15 }, uInk: { value: light(THREE, 229, 216, 192) } },
    vertexShader: FACING,
    fragmentShader: `${FACING_IN}
      uniform vec3 uInk;
      void main() {
        vec3 away = passing(vCentre, normalize(vSight));
        float d = length(away) / vRadius, pixel = fwidth(d);
        float line = smoothstep(1.5, .4, abs(d - 1.0) / pixel);
        float around = atan(away.y, away.x) / 6.283185307 * 36.0;
        float dash = smoothstep(.29, .25, abs(fract(around) - .5));
        gl_FragColor = vec4(uInk, line * dash * .42 * uFade);
        ${FINISH}
      }`
  });
  const outline = new THREE.Mesh(square, outlineMaterial);
  outline.renderOrder = 6;

  for (const mesh of [rim, outline]) mesh.frustumCulled = false;
  group.add(shadow, rim, outline);
  shadow.onBeforeRender = outline.onBeforeRender = stage.room.look;

  return {
    object: group,
    show({ size, found }) {
      this.resize(size);
      group.position.y = 0;
      shadow.visible = rim.visible = found;
      outline.visible = !found;
    },
    resize(size) { radius.value = size; shadow.scale.setScalar(size); },
    update() { shadowMaterial.opacity = stage.fade.value; },
    dispose() {
      ball.dispose(); square.dispose();
      shadowMaterial.dispose(); rimMaterial.dispose(); outlineMaterial.dispose();
    }
  };
}
