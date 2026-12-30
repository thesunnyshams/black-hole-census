/* Two bodies circle each other, touch and become one.

   How they close in is not invented. Two masses losing energy to gravitational
   waves draw together as the fourth root of the time that is left, and circle
   faster by Kepler's law as they do, which is what makes the end so sudden.
   What is invented is the clock: the last turns of a real pair take a fraction
   of a second. */

import { allMasses, displayMass } from "../../physics.js";
import { DISC_TILT, NEAREST_PASS, RIM, clamp, light, rimColours, smooth } from "./stage.js";

/* In seconds: when they touch, how long they take to become one shape, when the
   result starts to fade, when it is gone, and when it all begins again. */
const TOUCH = 9.4, JOINING = .55, FADING = 13.9, GONE = 15.1, AGAIN = 16;
/* The moment shown to someone who has asked for less motion. */
const STILL = TOUCH - 1.5;
/* How fast a pair circles at a separation of one, before Kepler slows it. */
const HASTE = 4.2;
/* How fast the ripples travel outwards. */
const RIPPLE_SPEED = .8;
const KIND = { "neutron-star": 1, "uncertain-compact-object": 2 };

function createLabel(THREE, text) {
  const canvas = document.createElement("canvas");
  canvas.width = 512; canvas.height = 64;
  const ink = canvas.getContext("2d");
  ink.font = "500 34px Avenir Next, Avenir, Segoe UI, sans-serif";
  ink.textAlign = "center"; ink.textBaseline = "middle"; ink.fillStyle = "rgb(229,216,192)";
  ink.fillText(text.split("").join("\u200a\u200a"), 256, 34);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, depthTest: false });
  const sprite = new THREE.Sprite(material);
  sprite.renderOrder = 9;
  return { sprite, material, texture };
}

export function createMerger(THREE, stage) {
  const object = new THREE.Group();
  const plane = new THREE.Euler(DISC_TILT.x, 0, DISC_TILT.z);
  const axisA = new THREE.Vector3(1, 0, 0).applyEuler(plane), axisB = new THREE.Vector3(0, 1, 0).applyEuler(plane);

  /* ---- The bodies ---- */

  const bodies = {
    uFade: stage.fade, ...rimColours(THREE), uInk: { value: light(THREE, 229, 216, 192) },
    uFirst: { value: new THREE.Vector4(0, 0, 0, 1) }, uSecond: { value: new THREE.Vector4(0, 0, 0, 1) },
    /* How present each is, and what the second one is. */
    uShown: { value: new THREE.Vector3(1, 1, 0) },
    /* How far the two outlines run together, and how out of round the result
       is, along and across the line between them. */
    uJoined: { value: 0 }, uLong: { value: new THREE.Vector3(1, 0, 0) }, uWide: { value: new THREE.Vector3(0, 1, 0) }, uBent: { value: 0 },
    uSpan: { value: 3 }, uFlare: { value: 1 }
  };
  const square = new THREE.PlaneGeometry(2, 2);
  const bodyMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, uniforms: bodies,
    /* Light on top of what is there, and black over it, in one pass. */
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `
      uniform vec4 uFirst, uSecond;
      uniform vec3 uLong, uWide;
      uniform float uSpan;
      varying vec3 vSight, vFirst, vSecond, vMiddle, vLong, vWide;
      varying float vScale;
      void main() {
        vScale = length(modelMatrix[0].xyz);
        vFirst = (modelViewMatrix * vec4(uFirst.xyz, 1.0)).xyz;
        vSecond = (modelViewMatrix * vec4(uSecond.xyz, 1.0)).xyz;
        vMiddle = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vLong = (viewMatrix * vec4(uLong, 0.0)).xyz;
        vWide = (viewMatrix * vec4(uWide, 0.0)).xyz;
        vec3 at = vMiddle + vec3(position.xy * uSpan * vScale, 0.0);
        vSight = at;
        gl_Position = projectionMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `
      uniform vec4 uFirst, uSecond;
      uniform vec3 uShown, uRing, uGlow, uEmber, uInk;
      uniform float uFade, uJoined, uBent, uFlare;
      varying vec3 vSight, vFirst, vSecond, vMiddle, vLong, vWide;
      varying float vScale;
      ${NEAREST_PASS}
      ${RIM}

      /* Colour is light already multiplied out; alpha is how much of what is
         behind gets covered. */
      vec4 blackHole(float d, float pixel) {
        float inside = 1.0 - smoothstep(1.0 - pixel, 1.0 + pixel, d);
        vec3 shine = rimLight(d, pixel) * uFlare * (1.0 - inside);
        return vec4(shine + vec3(.004, .004, .002) * inside, inside);
      }
      /* Small and bright all over, with a glow of its own. */
      vec4 neutronStar(float d, float pixel) {
        float inside = 1.0 - smoothstep(1.0 - pixel, 1.0 + pixel, d);
        float out1 = max(0.0, d - 1.0);
        return vec4(uRing * inside * 1.7 + uRing * (.55 * exp(-out1 * 1.8) + .14 * exp(-out1 * .5)) * (1.0 - inside), inside);
      }
      /* Nobody knows which of the two it was. Neither black nor bright: an edge
         and nothing inside it. */
      vec4 unidentified(float d, float pixel) {
        float line = smoothstep(1.6, .5, abs(d - 1.0) / pixel);
        return vec4(uInk * line * .46, 0.0);
      }
      vec4 over(vec4 front, vec4 back) { return vec4(front.rgb + back.rgb * (1.0 - front.a), front.a + back.a * (1.0 - front.a)); }

      void main() {
        vec3 sight = normalize(vSight);
        float one = length(passing(vFirst, sight)) / (uFirst.w * vScale);
        float two = length(passing(vSecond, sight)) / (uSecond.w * vScale);

        vec3 away = passing(vMiddle, sight);
        vec3 toward = away / max(length(away), 1e-5);
        float bend = 1.0 + uBent * (squared(dot(toward, vLong)) - squared(dot(toward, vWide)));
        one /= bend;

        float pixelOne = fwidth(one), pixelTwo = fwidth(two);
        vec4 first = blackHole(one, pixelOne) * uShown.x;
        vec4 second = (uShown.z < .5 ? blackHole(two, pixelTwo) : uShown.z < 1.5 ? neutronStar(two, pixelTwo) : unidentified(two, pixelTwo)) * uShown.y;
        vec4 seen = vFirst.z > vSecond.z ? over(first, second) : over(second, first);

        if (uJoined > 0.0) {
          /* Two outlines close together swell towards each other and run into
             one, the way two drops do. */
          float pull = mix(14.0, 3.4, uJoined);
          float both = pow(pow(max(one, .05), -pull) + pow(max(two, .05), -pull), -1.0 / pull);
          seen = mix(seen, blackHole(both, fwidth(both)) * uShown.x, smoothstep(0.0, .4, uJoined));
        }

        /* A canvas throws away light stored where nothing is covered. */
        float strength = min(1.0, max(seen.r, max(seen.g, seen.b)));
        gl_FragColor = vec4(seen.rgb / max(strength, 1e-4), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * strength, max(seen.a, strength));
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.0 * step(.002, strength);
        gl_FragColor = max(gl_FragColor, 0.0) * uFade;
      }`
  });
  const pair = new THREE.Mesh(square, bodyMaterial);
  pair.renderOrder = 6;
  pair.frustumCulled = false;
  pair.onBeforeRender = stage.room.look;
  object.add(pair);

  /* ---- The ripples ---- */

  /* A flat sheet around them, lifted and dropped by the waves passing through.
     Each point shows what the pair was doing when the wave left it, so the spacing
     is the pair's own quickening, spread out in space. Two crests a turn, in two
     arms, which is the shape such waves really have in the plane of the orbit. */
  const rings = 76, spokes = 144, sheet = new Float32Array((rings + 1) * (spokes + 1) * 3), weave = [];
  for (let r = 0; r <= rings; r += 1) {
    for (let s = 0; s <= spokes; s += 1) {
      const at = r * (spokes + 1) + s;
      sheet.set([r / rings, s / spokes, 0], at * 3);
      if (r < rings && s < spokes) weave.push(at, at + 1, at + spokes + 1, at + 1, at + spokes + 2, at + spokes + 1);
    }
  }
  const sheetGeometry = new THREE.BufferGeometry();
  sheetGeometry.setAttribute("position", new THREE.BufferAttribute(sheet, 3));
  sheetGeometry.setIndex(weave);
  const ripples = {
    uFade: stage.fade, uViolet: { value: new THREE.Color(0x8d789e) },
    uNow: { value: 0 }, uReach: { value: 3.3 }, uGap: { value: 2 },
    /* When they would meet if they were points, when they touch, the angle they
       touch at, how fast they are turning by then. */
    uCourse: { value: new THREE.Vector4(9.5, TOUCH, 0, 5) },
    uTurns: { value: 1 }, uFirstGap: { value: 3.2 }, uLastGap: { value: 1 }
  };
  const sheetMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: ripples,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `
      uniform vec4 uCourse;
      uniform float uNow, uReach, uGap, uTurns, uFirstGap, uLastGap;
      varying float vPhase, vStrength;
      void main() {
        float r = mix(.18, 1.0, position.x) * uReach, around = position.y * 6.283185307;
        float left = uNow - r / ${RIPPLE_SPEED.toFixed(3)};
        float before = min(left, uCourse.y);
        float remains = 1.0 - before / uCourse.x;
        float angle = uCourse.z - uTurns * (pow(remains, .625) - pow(1.0 - uCourse.y / uCourse.x, .625))
                    + uCourse.w * max(0.0, left - uCourse.y);
        float gap = uFirstGap * pow(remains, .25);
        float strength = uLastGap / gap * exp(-max(0.0, left - uCourse.y - .1) / .5);
        /* Nothing before the pair is there to make it, and nothing on top of
           the pair itself. */
        strength *= smoothstep(-1.6, 1.2, left) * smoothstep(uGap * .4, uGap * .4 + 1.0, r);
        float thin = pow(uReach * .36 / max(r, uReach * .36), .8);
        vPhase = 2.0 * (angle - around);
        vStrength = strength * thin * (1.0 - smoothstep(.66, 1.0, r / uReach));
        vec3 at = vec3(r * cos(around), r * sin(around), .17 * vStrength * cos(vPhase));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uViolet;
      uniform float uFade;
      varying float vPhase, vStrength;
      void main() {
        float crest = .5 + .5 * cos(vPhase);
        float shine = .62 * pow(crest, 9.0) + .16 * crest * crest;
        gl_FragColor = vec4(uViolet * 1.25, min(1.0, shine * vStrength * 1.15) * uFade);
        gl_FragColor.a = max(0.0, gl_FragColor.a + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 320.0 * step(.0004, gl_FragColor.a));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const waves = new THREE.Mesh(sheetGeometry, sheetMaterial);
  waves.rotation.copy(plane);
  waves.renderOrder = 1;
  waves.frustumCulled = false;
  object.add(waves);

  const labels = ["PRIMARY", "SECONDARY", "REMNANT"].map(text => createLabel(THREE, text));
  for (const label of labels) object.add(label.sprite);

  /* ---- The course they take ---- */

  const pose = { gap: 1, angle: 0 };
  let sizes = [.4, .4, .8], shares = [.5, .5], widest = .5, kind = 0;
  let clock = 0, firstGap = 3.2, lastGap = .8, end = 9.5, turns = 1, angleAtTouch = 0, rate = 5;

  function follow(t) {
    if (t < TOUCH) {
      const remains = 1 - t / end;
      pose.gap = firstGap * Math.pow(remains, .25);
      pose.angle = angleAtTouch - turns * (Math.pow(remains, .625) - Math.pow(1 - TOUCH / end, .625));
    } else {
      const joined = clamp((t - TOUCH) / JOINING, 0, 1);
      pose.gap = lastGap * (1 - joined) ** 2;
      pose.angle = angleAtTouch + rate * (t - TOUCH);
    }
    return pose;
  }

  const where = new THREE.Vector3();
  function put(target, distance, angle, radius) {
    where.copy(axisA).multiplyScalar(Math.cos(angle) * distance).addScaledVector(axisB, Math.sin(angle) * distance);
    target.value.set(where.x, where.y, where.z, radius);
  }

  /* Names stay the same size on screen wherever the body has got to, and sit
     just under it from any side. */
  function name(label, body, radius, opacity) {
    const { sprite, material } = label;
    sprite.visible = opacity > .01;
    if (!sprite.visible) return;
    const room = stage.room;
    sprite.position.set(body.x, body.y, body.z);
    const pixel = sprite.position.distanceTo(room.position) * room.pixel;
    sprite.position.addScaledVector(room.above, -radius * 1.06 - pixel * 19);
    /* The lettering is 34 pixels tall on its canvas and 12 on the page. */
    const scale = pixel * 12.5 / 34;
    sprite.scale.set(512 * scale, 64 * scale, 1);
    material.opacity = opacity * stage.fade.value;
  }

  function draw(t) {
    const { gap, angle } = follow(t);
    const joined = clamp((t - TOUCH) / JOINING, 0, 1), settled = smooth(0, 1, joined);
    const arriving = t < 0 ? smooth(GONE - AGAIN, .25, t) : 1;
    const leaving = 1 - smooth(FADING, GONE, t);

    const grown = sizes[0] + (sizes[2] - sizes[0]) * settled;
    put(bodies.uFirst, -gap * shares[1], angle, grown);
    /* A second black hole is taken into the first; anything else goes in. */
    const swallowed = kind ? smooth(sizes[0] * .86, lastGap * 1.02, gap) : 1;
    put(bodies.uSecond, gap * shares[0], angle, Math.max(.001, sizes[1] * (kind ? .4 + .6 * swallowed : 1 - joined * joined)));
    bodies.uShown.value.set(arriving * leaving, joined >= 1 ? 0 : arriving * swallowed, kind);
    bodies.uJoined.value = kind || joined >= 1 ? 0 : 1 - smooth(lastGap * 1.2, lastGap * 2, gap);

    /* It rings once, and that is all: gone in about a second and a half. */
    const since = Math.max(0, t - TOUCH - JOINING * .5);
    bodies.uBent.value = (kind ? .05 : .17) * smooth(.35, 1, joined) * Math.exp(-since / .55);
    bodies.uLong.value.copy(axisA).multiplyScalar(Math.cos(angle)).addScaledVector(axisB, Math.sin(angle));
    bodies.uWide.value.copy(axisB).multiplyScalar(Math.cos(angle)).addScaledVector(axisA, -Math.sin(angle));
    bodies.uFlare.value = 1 + .45 * smooth(.2, 1, joined) * Math.exp(-since / .9);
    bodies.uSpan.value = Math.max(gap * widest + sizes[0], grown) + grown * 1.4 + .2;

    ripples.uNow.value = t;
    ripples.uGap.value = Math.max(gap, sizes[2]);
    ripples.uReach.value = Math.min(3.45, stage.room.reach * .99);

    /* The two names go before the pair is turning too fast to read them. */
    const named = arriving * smooth(TOUCH - .75, TOUCH - 1.35, t);
    name(labels[0], bodies.uFirst.value, sizes[0], named);
    name(labels[1], bodies.uSecond.value, sizes[1], named);
    name(labels[2], bodies.uFirst.value, sizes[2], smooth(TOUCH + 1.1, TOUCH + 2, t) * leaving);
  }

  return {
    object,
    show({ record, size }) {
      const [first, second] = allMasses(record).map(item => item.measurement.value);
      const total = first + second;
      /* A horizon's radius goes as its mass, so sizes do too, and what they
         become follows its own published mass. */
      const each = size * .8 / (displayMass(record)?.value || total);
      sizes = [first * each, second * each, size * .8];
      shares = [first / total, second / total];
      widest = Math.max(first, second) / total;
      kind = KIND[record.components?.[1]?.nature] || 0;
      lastGap = sizes[0] + sizes[1];
      firstGap = Math.min(3.35, (2.6 - sizes[1]) / shares[0]);
      end = TOUCH / (1 - Math.pow(lastGap / firstGap, 4));
      const slowest = HASTE * Math.pow(firstGap, -1.5);
      turns = 1.6 * slowest * end;
      rate = HASTE * Math.pow(lastGap, -1.5);
      /* Counted back from the still picture, where the two should lie well
         apart on the screen. */
      angleAtTouch = 0;
      angleAtTouch = -.32 - follow(STILL).angle;
      ripples.uCourse.value.set(end, TOUCH, angleAtTouch, rate);
      ripples.uTurns.value = turns;
      ripples.uFirstGap.value = firstGap; ripples.uLastGap.value = lastGap;
      clock = 0;
      draw(clock);
    },
    update(dt, still) {
      if (!still) { clock += dt; if (clock >= GONE) clock -= AGAIN; }
      draw(still ? STILL : clock);
    },
    dispose() {
      square.dispose(); bodyMaterial.dispose(); sheetGeometry.dispose(); sheetMaterial.dispose();
      for (const { material, texture } of labels) { material.dispose(); texture.dispose(); }
    }
  };
}
