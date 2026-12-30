/* What circles in the middle of a galaxy or a star cluster, and gave the mass
   away. Which of these is drawn depends on how the object was weighed:

   stars       a few on stretched orbits, hurrying where they pass close
   masers      a thin ring of bright points of water vapour
   gas         clumps carried round in the outer disc
   clouds      gas that lights up a little after the middle flares
   cluster     many stars drifting through one another
   calm        the same few stars where only a ceiling was published

   All of them are invented, and there are far fewer than there really are. The way
   they move is not: around a black hole everything keeps Kepler's law, by the
   same clock. Where nobody found one, the stars swing through the middle
   without hurrying, because that is what was seen and why it is only a ceiling. */

import { glowBlending } from "../glow.js";
import { ORBIT_GLSL, fits } from "./orbit.js";
import { DISC_TILT, FINISH, SQUARED, circling, hash, light, seeded } from "./stage.js";

const MOST = 260, TAILS = 12, LINKS = 26;

export const FLARE_EVERY = 8.5;

export function swarmFor(record) {
  const limit = record.status === "mass-upper-limit";
  switch (record.detectionMethod) {
    case "cluster-dynamics": return "cluster";
    case "megamaser-dynamics": return "masers";
    case "reverberation-mapping": return "clouds";
    case "stellar-orbits-eht": return "stars";
    case "galaxy-centre-dynamics": return record.environment?.disk ? "gas" : limit ? "calm" : "stars";
    default: return null;
  }
}

export function createSwarm(THREE, stage) {
  const object = new THREE.Group();
  const uTime = { value: 0 }, uTail = { value: .7 }, uMaser = { value: 0 }, uSoft = { value: 0 }, uPoints = { value: 1200 };
  const uWarm = { value: light(THREE, 239, 216, 170) };

  const pointAttributes = ["along", "across", "orbit"].map((name, index) =>
    [name, new THREE.BufferAttribute(new Float32Array(MOST * (index === 2 ? 4 : 3)), index === 2 ? 4 : 3)]);
  const pointGeometry = new THREE.BufferGeometry();
  pointGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MOST * 3), 3));
  for (const [name, attribute] of pointAttributes) pointGeometry.setAttribute(name, attribute);

  /* An orbit's four numbers: how stretched, where it starts, how fast it goes
     round, and how big and bright the point is. */
  const WHERE = `
    attribute vec3 along;
    attribute vec3 across;
    attribute vec4 orbit;
    uniform float uTime;
    ${ORBIT_GLSL}
  `;
  const pointMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, ...glowBlending(THREE),
    uniforms: { uFade: stage.fade, uTime, uMaser, uSoft, uPoints, uWarm, uEcho: stage.echo, uUnit: { value: 1 } },
    vertexShader: `${WHERE}
      uniform float uMaser, uPoints, uUnit;
      uniform vec2 uEcho;
      varying float vShine;
      ${SQUARED}
      void main() {
        float E = eccentricAnomaly(orbit.y + orbit.z * uTime, orbit.x);
        vec3 at = along * (cos(E) - orbit.x) + across * sin(E);
        vec4 seen = modelViewMatrix * vec4(at, 1.0);
        vShine = 1.0;
        if (uMaser > .5) {
          /* A maser is a beam, brightest where we look a long way through gas
             that keeps one speed towards us: across the near side, and at
             either end where it comes straight at us or straight away. */
          vec3 heading = normalize((modelViewMatrix * vec4(across * cos(E) - along * sin(E), 0.0)).xyz);
          float facing = abs(dot(heading, normalize(seen.xyz)));
          float nearer = step(-seen.z, length((modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz));
          vShine = .38 + .8 * smoothstep(.8, .97, facing) + .85 * (1.0 - smoothstep(.08, .34, facing)) * nearer;
        }
        float out1 = length(at) / uUnit;
        vShine *= 1.0 + uEcho.y * 2.2 * exp(-squared((out1 - 1.0 - uEcho.x) / .2));
        gl_PointSize = max(2.0, orbit.w * uPoints * (.75 + .25 * vShine) / -seen.z);
        vShine *= min(1.0, orbit.w * uPoints / -seen.z / 2.0);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `
      uniform vec3 uWarm;
      uniform float uFade, uSoft;
      varying float vShine;
      void main() {
        float d = length(gl_PointCoord - .5) * 2.0;
        if (d > 1.0) discard;
        float star = (exp(-d * d * 14.0) + .3 * exp(-d * 3.6)) * (1.0 - d * d);
        float cloud = exp(-d * d * 3.2) * (1.0 - d * d) * .26;
        float shine = mix(star, cloud, uSoft);
        gl_FragColor = vec4(uWarm, min(1.0, shine * vShine) * uFade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const points = new THREE.Points(pointGeometry, pointMaterial);
  points.frustumCulled = false;
  points.renderOrder = 5;
  points.onBeforeRender = stage.room.look;

  /* Behind each of the few fast stars, where it was a moment ago. The tail is a
     length of time, so it draws out by itself where the star hurries. */
  const perTail = (LINKS + 1) * 2, tailCount = TAILS * perTail;
  const tailPlaces = new Float32Array(tailCount * 3), weave = [];
  const tailAttributes = [["along", 3], ["across", 3], ["orbit", 4]].map(([name, size]) =>
    [name, new THREE.BufferAttribute(new Float32Array(tailCount * size), size)]);
  for (let tail = 0; tail < TAILS; tail += 1) {
    for (let link = 0; link <= LINKS; link += 1) {
      const at = tail * perTail + link * 2;
      tailPlaces.set([link / LINKS, -1, 0, link / LINKS, 1, 0], at * 3);
      if (link < LINKS) weave.push(at, at + 1, at + 2, at + 1, at + 3, at + 2);
    }
  }
  const tailGeometry = new THREE.BufferGeometry();
  tailGeometry.setAttribute("position", new THREE.BufferAttribute(tailPlaces, 3));
  for (const [name, attribute] of tailAttributes) tailGeometry.setAttribute(name, attribute);
  tailGeometry.setIndex(weave);
  const tailMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, ...glowBlending(THREE),
    uniforms: { uFade: stage.fade, uTime, uTail, uWarm },
    vertexShader: `${WHERE}
      uniform float uTail;
      varying vec2 vAlong;
      void main() {
        float ago = position.x * uTail;
        float E = eccentricAnomaly(orbit.y + orbit.z * (uTime - ago), orbit.x);
        vec3 at = (modelViewMatrix * vec4(along * (cos(E) - orbit.x) + across * sin(E), 1.0)).xyz;
        vec3 heading = (modelViewMatrix * vec4(across * cos(E) - along * sin(E), 0.0)).xyz;
        vAlong = position.xy;
        float width = orbit.w * .13 * (1.0 - .6 * position.x);
        gl_Position = projectionMatrix * vec4(at + normalize(cross(heading, at)) * position.y * width, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uWarm;
      uniform float uFade;
      varying vec2 vAlong;
      void main() {
        float edge = 1.0 - vAlong.y * vAlong.y;
        gl_FragColor = vec4(uWarm, edge * pow(max(0.0, 1.0 - vAlong.x), 1.6) * .42 * uFade);
        ${FINISH}
      }`
  });
  const tails = new THREE.Mesh(tailGeometry, tailMaterial);
  tails.frustumCulled = false;
  tails.renderOrder = 4;
  object.add(points, tails);

  const along = new THREE.Vector3(), across = new THREE.Vector3(), turn = new THREE.Quaternion(), wobble = new THREE.Quaternion();
  const plane = new THREE.Quaternion().setFromEuler(new THREE.Euler(DISC_TILT.x, 0, DISC_TILT.z));
  /* The narrowest frame an exhibit is ever given, so that nothing here has to
     move when a panel opens. */
  const frame = { home: 8.6, across: .37, up: .172, down: .27 };

  let count = 0;
  function add(half, e, width, start, speed, size, tail) {
    along.set(half, 0, 0).applyQuaternion(turn);
    across.set(0, width, 0).applyQuaternion(turn);
    const row = [along.x, along.y, along.z], column = [across.x, across.y, across.z], numbers = [e, start, speed, size];
    pointAttributes[0][1].array.set(row, count * 3);
    pointAttributes[1][1].array.set(column, count * 3);
    pointAttributes[2][1].array.set(numbers, count * 4);
    if (tail) {
      for (let vertex = count * perTail; vertex < (count + 1) * perTail; vertex += 1) {
        tailAttributes[0][1].array.set(row, vertex * 3);
        tailAttributes[1][1].array.set(column, vertex * 3);
        tailAttributes[2][1].array.set(numbers, vertex * 4);
      }
    }
    count += 1;
  }

  /* Any direction at all, as long as the orbit stays clear of the page. */
  function anywhere(random, half, e, width, attempts = 60) {
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const a = random(), b = random() * 2 * Math.PI, c = random() * 2 * Math.PI;
      turn.set(Math.sqrt(1 - a) * Math.sin(b), Math.sqrt(1 - a) * Math.cos(b), Math.sqrt(a) * Math.sin(c), Math.sqrt(a) * Math.cos(c));
      along.set(half, 0, 0).applyQuaternion(turn);
      across.set(0, width, 0).applyQuaternion(turn);
      if (fits(along, across, e, frame, .07)) return true;
    }
    return false;
  }

  /* Around the disc's own plane, give or take. */
  function level(random, lean) {
    turn.copy(plane);
    wobble.setFromEuler(new THREE.Euler((random() - .5) * lean, (random() - .5) * lean, 0));
    turn.multiply(wobble);
  }

  const makers = {
    stars(random, hole) {
      for (let tries = 0; count < 9 && tries < 80; tries += 1) {
        const near = hole * (1.22 + .5 * random()), far = Math.min(2.95, near * (1.35 + 1.5 * random()));
        const half = (near + far) / 2, e = (far - near) / (far + near);
        if (!anywhere(random, half, e, half * Math.sqrt(1 - e * e))) continue;
        add(half, e, half * Math.sqrt(1 - e * e), random() * 2 * Math.PI, circling(half, .95), .17 + .08 * random(), true);
      }
    },
    calm(random) {
      for (let tries = 0; count < 12 && tries < 90; tries += 1) {
        const half = .8 + 1.9 * random(), width = half * (.15 + .6 * random());
        if (!anywhere(random, half, 0, width)) continue;
        add(half, 0, width, random() * 2 * Math.PI, .2 + .04 * random(), .17 + .08 * random(), true);
      }
    },
    cluster(random, hole, found) {
      for (let tries = 0; count < 240 && tries < 900; tries += 1) {
        const half = .3 + 2.5 * Math.pow(random(), .75), width = half * (.15 + .75 * random());
        if (!anywhere(random, half, 0, width, 14)) continue;
        /* The candidate's stars do speed up towards the middle, which is the whole
           argument for it. */
        const speed = found ? .2 * Math.pow(half / 2, -.7) : .17 + .05 * random();
        add(half, 0, width, random() * 2 * Math.PI, speed, .07 + .17 * Math.pow(random(), 5), false);
      }
    },
    masers(random, hole) {
      for (let i = 0; i < 64; i += 1) {
        const half = 2.58 + .3 * random();
        level(random, .035);
        /* Shared out around the ring, or chance leaves gaps in it. */
        add(half, 0, half, (i + random()) / 64 * 2 * Math.PI, circling(half, hole), .15 + .1 * random(), false);
      }
    },
    gas(random, hole, found) {
      for (let i = 0; i < 46; i += 1) {
        const half = hole * 1.7 + (2.95 - hole * 1.7) * Math.sqrt(random());
        level(random, .07);
        add(half, 0, half, random() * 2 * Math.PI, found ? circling(half, hole) : .19, .11 + .15 * random(), false);
      }
    },
    clouds(random, hole) {
      for (let i = 0; i < 80; i += 1) {
        const half = hole * 1.5 + (2.9 - hole * 1.5) * random();
        level(random, .55);
        add(half, 0, half, random() * 2 * Math.PI, circling(half, hole), .11 + .14 * random(), false);
      }
    }
  };

  return {
    object,
    show({ record, size, kind, found }) {
      count = 0;
      makers[kind](seeded(hash(record.id)), size, found);
      for (const [, attribute] of [...pointAttributes, ...tailAttributes]) attribute.needsUpdate = true;
      pointGeometry.setDrawRange(0, count);
      const tailed = kind === "stars" || kind === "calm";
      tails.visible = tailed;
      tailGeometry.setDrawRange(0, tailed ? count * LINKS * 6 : 0);
      uMaser.value = kind === "masers" ? 1 : 0;
      uSoft.value = kind === "gas" || kind === "clouds" ? 1 : 0;
      pointMaterial.uniforms.uUnit.value = size;
      uTime.value = 0;
    },
    update(dt, still) {
      if (!still) uTime.value += dt;
      uPoints.value = stage.room.points;
    },
    dispose() { pointGeometry.dispose(); pointMaterial.dispose(); tailGeometry.dispose(); tailMaterial.dispose(); }
  };
}
