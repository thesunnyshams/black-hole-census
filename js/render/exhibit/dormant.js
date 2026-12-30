/* The star that gave a dormant black hole away, on the orbit Gaia measured. */

import { loadGaiaCases } from "../../data.js";
import { glowBlending } from "../glow.js";
import { eccentricAnomaly, fits, skyQuaternion } from "./orbit.js";
import { DISC_TILT, FINISH, clamp, light, smooth } from "./stage.js";
import { createStar } from "./star.js";

/* Asked for once, by the first record that needs it, and kept: the same file
   serves all 26. A failure is forgotten, so the next exhibit tries again. */
let cases = null;
function orbitOf(name) {
  cases ||= loadGaiaCases().then(payload => new Map(payload.cases.map(item => [item.name, item])));
  return cases.then(found => found.get(name) || null, () => { cases = null; return null; });
}

/* How long one lap takes to watch. The real ones run from two days to twelve
   years, so a longer year is shown as a longer lap, only not by as much. Within a
   lap nothing is evened out: the star hurries and lingers as Kepler's law says. */
const lapSeconds = days => 12 + 2.6 * Math.log10(days);

export function createDormant(THREE, stage) {
  const object = new THREE.Group();
  const star = createStar(THREE, stage);
  /* Placed in front of the hole or behind it by where its middle is. A few of
     these orbits pass so close that at this scale the two would cut through
     each other. */
  star.ignoreDepth();

  const uAlong = { value: new THREE.Vector3() }, uAcross = { value: new THREE.Vector3() };
  const uStretch = { value: 0 }, uAt = { value: 0 }, uPixel = { value: .00085 }, uBall = { value: .1 };

  /* The path, and the trail the star leaves on it. Vertices are spaced by angle
     and not by time, or a fast close pass would be drawn with three corners. */
  const steps = 240, places = new Float32Array((steps + 1) * 2 * 3), order = [];
  for (let i = 0; i <= steps; i += 1) {
    places.set([i / steps, -1, 0, i / steps, 1, 0], i * 6);
    if (i < steps) order.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(places, 3));
  geometry.setIndex(order);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, ...glowBlending(THREE),
    uniforms: { uFade: stage.fade, uAlong, uAcross, uStretch, uAt, uPixel, uBall, uWarm: { value: light(THREE, 216, 177, 111) } },
    vertexShader: `
      uniform vec3 uAlong, uAcross;
      uniform float uStretch, uAt, uPixel, uBall;
      varying float vSide;
      varying float vSince;
      varying float vClear;
      vec3 place(float E) { return uAlong * (cos(E) - uStretch) + uAcross * sin(E); }
      void main() {
        float E = uAt - position.x * 6.283185307;
        /* The line stops at the star instead of running over its face. */
        vClear = smoothstep(uBall * .9, uBall * 1.7, distance(place(E), place(uAt)));
        vec3 at = (modelViewMatrix * vec4(place(E), 1.0)).xyz;
        vec3 heading = (modelViewMatrix * vec4(uAcross * cos(E) - uAlong * sin(E), 0.0)).xyz;
        /* How long ago the star was here, in laps. */
        vSince = ((uAt - uStretch * sin(uAt)) - (E - uStretch * sin(E))) / 6.283185307;
        float fresh = pow(max(0.0, 1.0 - vSince / .42), 1.6);
        float width = max(mix(.009, .032, fresh), -at.z * uPixel * mix(.9, 1.4, fresh));
        vSide = position.y;
        gl_Position = projectionMatrix * vec4(at + normalize(cross(heading, at)) * position.y * width, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uWarm;
      uniform float uFade;
      varying float vSide;
      varying float vSince;
      varying float vClear;
      void main() {
        float fresh = pow(max(0.0, 1.0 - vSince / .42), 2.4);
        float edge = 1.0 - vSide * vSide;
        gl_FragColor = vec4(uWarm, edge * (.17 + .55 * fresh) * vClear * uFade);
        ${FINISH}
      }`
  });
  const path = new THREE.Mesh(geometry, material);
  path.renderOrder = 4;
  path.frustumCulled = false;
  object.add(path, star.object);

  /* What is drawn is always somewhere between two orbits: a plain circle, for
     as long as the measured one has not arrived, and the measured one. */
  const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler(DISC_TILT.x, 0, DISC_TILT.z));
  const circle = { turn: lean.clone(), stretch: 0, lap: 17, half: 2, goal: 2, low: 0, drop: 0 };
  const real = { turn: new THREE.Quaternion(), stretch: 0, lap: 17, half: 2, goal: 2, low: 0, drop: 0 };
  const both = [circle, real];
  const turn = new THREE.Quaternion(), twist = new THREE.Quaternion(), first = new THREE.Vector3(), second = new THREE.Vector3();
  let measured = false, blend = 0, mean = 0, hole = null, wanted = null, fitted = -1, ease = 1, asked = 0;

  /* The largest this orbit can be drawn on this screen. A long one that points
     up at the title is let down a little, if that buys it enough. */
  function fit(orbit) {
    orbit.drop = 0; orbit.goal = largest(orbit.turn, orbit.stretch, 0);
    for (const drop of [.35, .7]) {
      const size = largest(orbit.turn, orbit.stretch, drop);
      if (size > orbit.goal * 1.12) { orbit.goal = size; orbit.drop = drop; }
    }
  }

  function largest(facing, stretch, drop) {
    let low = .3, high = 3.3 / (1 + stretch);
    first.set(1, 0, 0).applyQuaternion(facing);
    second.set(0, Math.sqrt(1 - stretch * stretch), 0).applyQuaternion(facing);
    if (!fits(first.multiplyScalar(high), second.multiplyScalar(high), stretch, stage.room, .16, drop)) {
      for (let step = 0, size = high; step < 14; step += 1) {
        const middle = (low + high) / 2;
        first.multiplyScalar(middle / size); second.multiplyScalar(middle / size); size = middle;
        if (fits(first, second, stretch, stage.room, .16, drop)) low = middle; else high = middle;
      }
      return low;
    }
    return high;
  }

  /* A circle has no nearest point, so call the nearest point the one that has
     the least far to swing to become the measured one. The star stays put. */
  function line() {
    twist.copy(circle.turn).invert().multiply(real.turn);
    const about = 2 * Math.atan2(twist.z, twist.w);
    circle.turn.multiply(twist.set(0, 0, Math.sin(about / 2), Math.cos(about / 2)));
    mean -= about;
  }

  function place(rate) {
    if (fitted !== stage.room.version) {
      fitted = stage.room.version;
      fit(circle);
      circle.goal = Math.min(2.1, circle.goal);
      if (measured) fit(real);
    }
    for (const orbit of both) {
      orbit.half += (orbit.goal - orbit.half) * rate;
      orbit.low += (orbit.drop - orbit.low) * rate;
    }

    const k = smooth(0, 1, blend);
    const stretch = real.stretch * k, low = circle.low + (real.low - circle.low) * k;
    let half = circle.half + (real.half - circle.half) * k;
    turn.slerpQuaternions(circle.turn, real.turn, k);
    /* On the way over it can point straight up at the title. */
    if (k > 0 && k < 1) half = Math.min(half, largest(turn, stretch, low));
    object.position.y = hole.object.position.y = -low;
    uStretch.value = stretch;
    uAlong.value.set(half, 0, 0).applyQuaternion(turn);
    uAcross.value.set(0, half * Math.sqrt(1 - stretch * stretch), 0).applyQuaternion(turn);

    const E = eccentricAnomaly(mean, stretch);
    uAt.value = E;
    star.object.position.copy(uAlong.value).multiplyScalar(Math.cos(E) - stretch).addScaledVector(uAcross.value, Math.sin(E));
    star.layer(star.object.position.dot(stage.room.position) > 0 ? 5 : 1.4);
    uPixel.value = stage.room.pixel;

    /* Both bodies are drawn small enough for the star to get past. */
    const closest = half * (1 - stretch);
    hole.resize(clamp(closest * .5, .1, .42));
    uBall.value = clamp(closest * .34, .062, .125);
    star.size(uBall.value, .6);
  }

  return {
    object,
    show({ record, hole: middle }) {
      hole = middle; wanted = record.name; measured = false; blend = 0; mean = 4.2; circle.turn.copy(lean); fitted = -1; ease = 1;
      const ticket = asked += 1;
      place(1);
      orbitOf(record.name).then(orbit => {
        if (!orbit || ticket !== asked || wanted !== record.name) return;
        skyQuaternion(THREE, orbit, real.turn);
        real.stretch = orbit.eccentricity;
        real.lap = lapSeconds(orbit.periodDays);
        measured = true; fitted = -1; ease = 1;
        fit(real);
        real.half = real.goal; real.low = real.drop;
      });
    },
    update(dt, still, arriving) {
      /* Already in hand, or arriving behind a picture that has barely begun to
         appear: no need to be seen changing. */
      if (measured && blend < 1) {
        if (still || (!blend && arriving < .12)) blend = 1;
        else { if (!blend) line(); blend = Math.min(1, blend + dt / 5); }
      }
      const lap = circle.lap + (real.lap - circle.lap) * smooth(0, 1, blend);
      if (!still) mean = (mean + dt * 2 * Math.PI / lap) % (2 * Math.PI);
      place(ease || still ? 1 : 1 - Math.exp(-dt * 2.5));
      ease = 0;
    },
    dispose() { asked += 1; geometry.dispose(); material.dispose(); star.dispose(); }
  };
}
