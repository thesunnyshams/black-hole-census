/* Scrolling the front page drops you into the black hole.

   The page scrolls the ordinary way, so a wheel, a finger, a keyboard and a
   screen reader all work as they do anywhere. What the scrolling moves is the
   camera, and every frame on the way down is worked out for where you are:
   see js/render/lensing/fall.js.

   Everything about the route is in the lists below, written against how far
   down the page you are, from 0 to 1. */

import { secondsOutside, through } from "../render/lensing/fall.js";
import { R_S } from "../render/lensing/geodesic.js";

const DEGREES = Math.PI / 180;

/* Distance left to the edge, in units of M, as its logarithm. The sections of
   the page sit at .185, .395, .605 and .815, and each one says something that
   is only true at the distance given here: at .605 you are on the circle where
   light orbits. The last stretch is all in the dark, where only the clock is
   still moving. */
export const gapFrom = start => through([
  [0, Math.log(start)], [.185, Math.log(27)], [.395, Math.log(7.4)], [.5, Math.log(3)], [.605, 0],
  [.7, Math.log(.36)], [.815, Math.log(.045)], [.88, Math.log(.003)], [.92, Math.log(1e-5)], [1, Math.log(2e-15)]
]);
/* Which way you face: 0 is straight at it, 180 straight back out. At .605 you
   are side on, so the black hole is exactly the lower half of everything. */
export const facing = through([[0, 0], [.42, 0], [.605, 90], [.76, 180], [1, 180]]);
/* How far above the gas, and how far round. */
const climb = through([[0, 0], [.185, 3], [.395, 1], [.605, 6], [1, 6]]);
const round = through([[0, 0], [.6, 62], [1, 80]]);
/* Wider as you near it. A lens this wide is what puts the black hole all
   around you instead of in front of you. */
const widen = through([[0, 0], [.185, .08], [.395, .7], [.55, 1], [1, 1]]);

/* Where on the screen the black hole is held, above the middle: high while there
   are words under it, and the same again for the last circle. */
const rise = through([[0, 1], [.2, 1.1], [.38, 0], [.68, 0], [.8, 1], [1, 1]]);

/* Where the words are, on that same scale. */
export const STOPS = [.185, .395, .605, .815];

const ease = value => value * value * (3 - 2 * value);
const between = (value, from, to) => Math.max(0, Math.min(1, (value - from) / (to - from)));

function distanceText(kilometres) {
  return `${Math.round(kilometres / 1e6).toLocaleString("en-US")} million km`;
}

const UNITS = [["year", 31557600], ["day", 86400], ["hour", 3600], ["minute", 60], ["second", 1]];
function timeText(seconds) {
  for (const [name, size] of UNITS) {
    const count = seconds / size;
    if (count < .995 && name !== "second") continue;
    const shown = name === "second" && count < 9.95 ? count.toFixed(count < 1.995 ? 2 : 1) : Math.round(count).toLocaleString("en-US");
    return `${shown} ${name}${Number(shown) === 1 ? "" : "s"}`;
  }
}

export function createFall(THREE, dom, { lensing, camera, openingAt, solarMasses, reduceMotion, wideFov }) {
  const { normal, a, b } = lensing.plane;
  /* A black hole's own yardstick: half its radius, in kilometres. */
  const kilometres = solarMasses * 1.476625;
  const start = lensing.physicalRadius(openingAt.length()), gapAt = gapFrom(start - R_S);
  const out = openingAt.clone().normalize();
  const height = Math.asin(out.dot(normal)), bearing = Math.atan2(out.dot(b), out.dot(a));
  const steps = [...dom.scroll.querySelectorAll(".fall-step")];

  const position = new THREE.Vector3(), across = new THREE.Vector3(), above = new THREE.Vector3(), forward = new THREE.Vector3();
  const world = new THREE.Vector3(0, 1, 0), matrix = new THREE.Matrix4(), origin = new THREE.Vector3();
  let down = 0, speed = 0, leaving = false, veil = 0, last = {};

  /* Measured from the words rather than from the length of the page. On a short
     screen the first and last sections grow to fit, and the page would other-
     wise be somewhere else on the way down when each line comes past. */
  const scrolled = () => {
    const tall = dom.scroll.clientHeight, room = dom.scroll.scrollHeight - tall, top = dom.scroll.scrollTop;
    if (room <= 0) return 0;
    let from = 0, fromAt = 0;
    for (let i = 0; i <= steps.length; i++) {
      const to = i < steps.length ? steps[i].offsetTop + (steps[i].offsetHeight - tall) / 2 : room, toAt = STOPS[i] ?? 1;
      if (top <= to || i === steps.length) return fromAt + (toAt - fromAt) * between(top, from, to);
      from = to; fromAt = toAt;
    }
  };

  function write(key, element, text) {
    if (last[key] === text) return;
    last[key] = text; element.textContent = text;
  }

  function fadeWords() {
    const tall = dom.scroll.clientHeight, top = dom.scroll.scrollTop;
    const first = Math.min(1, top / (tall * .42));
    if (last.first !== first) { last.first = first; dom.scroll.parentElement.style.setProperty("--start", String(1 - first)); }
    for (const [index, step] of steps.entries()) {
      const middle = (step.offsetTop + step.offsetHeight / 2 - top) / tall - .5;
      const seen = (1 - ease(between(Math.abs(middle), .16, .42))).toFixed(3);
      if (last[index] !== seen) { last[index] = seen; step.style.opacity = seen; }
    }
  }

  /* Keys scroll whatever has the focus, and on arriving nothing has. */
  document.addEventListener("keydown", event => {
    if (!dom.scroll.closest(".on") || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target !== document.body && !dom.scroll.contains(event.target)) return;
    if (event.key === " " && event.target.closest?.("button, a")) return;
    const tall = dom.scroll.clientHeight;
    const by = { ArrowDown: 90, ArrowUp: -90, PageDown: tall * .85, PageUp: -tall * .85, " ": (event.shiftKey ? -1 : 1) * tall * .85, Home: -1e6, End: 1e6 }[event.key];
    if (by == null) return;
    event.preventDefault();
    dom.scroll.scrollBy({ top: by, behavior: reduceMotion.matches ? "auto" : "smooth" });
  });

  return {
    get down() { return down; },
    /* Back to the top for the next time the front page opens. */
    reset() { dom.scroll.scrollTop = 0; down = speed = 0; leaving = false; },
    /* Rises back out by itself, for someone who chose the object from part way
       down. True once it is back where the front page began. */
    leave() { leaving = true; },
    get out() { return down < .002; },
    update(dt, drift) {
      const wanted = leaving ? 0 : scrolled();
      fadeWords();
      if (reduceMotion.matches) {
        /* The same places without the travelling: the picture goes dark, and
           comes back as a still one from the next stop. */
        const stop = [0, ...STOPS, 1].reduce((near, one) => Math.abs(one - wanted) < Math.abs(near - wanted) ? one : near);
        if (stop !== down && veil >= 1) down = stop;
        veil = Math.max(0, Math.min(1, veil + (stop === down ? -dt / .5 : dt / .25)));
        dom.dark.style.opacity = String(down === 1 ? 1 : veil);
      } else {
        /* A weight on a spring that never swings past, so a click of the wheel
           arrives as a push rather than a jump. */
        const stiff = 5.2;
        speed += ((wanted - down) * stiff * stiff - 2 * stiff * speed) * dt;
        down = Math.max(0, Math.min(1, down + speed * dt));
        dom.dark.style.opacity = String(ease(between(down, .905, .925)));
      }

      const gap = Math.exp(gapAt(down));
      /* Past this the sky is a dot, and the picture has nothing left to show. */
      const drawn = Math.max(gap, 1e-5);
      const loose = 1 - between(down, .6, .9);
      const tilt = height + (climb(down) + (reduceMotion.matches ? 0 : -drift.lean.y * 4.2 * loose)) * DEGREES;
      const turn = bearing + (round(down) - (reduceMotion.matches ? 0 : drift.lean.x * 8 * loose)) * DEGREES;
      position.copy(a).multiplyScalar(Math.cos(turn)).addScaledVector(b, Math.sin(turn)).multiplyScalar(Math.cos(tilt)).addScaledVector(normal, Math.sin(tilt));

      /* Upright to begin with, level with the gas once you are over it. */
      above.copy(world).lerp(normal, ease(between(down, .05, .35))).normalize();
      above.addScaledVector(position, -above.dot(position)).normalize();
      across.crossVectors(above, position).normalize();
      const look = facing(down) * DEGREES;
      forward.copy(position).multiplyScalar(-Math.cos(look)).addScaledVector(above, Math.sin(look));
      above.crossVectors(across, forward).normalize();
      matrix.lookAt(origin, forward, above);
      camera.quaternion.setFromRotationMatrix(matrix);
      camera.position.copy(position).multiplyScalar(openingAt.length());
      camera.updateMatrixWorld();

      lensing.from(R_S + drawn);
      write("distance", dom.distance, distanceText((R_S + gap) * kilometres));
      write("time", dom.time, timeText(secondsOutside(gap)));
      const shown = ease(between(down, .03, .1));
      if (last.shown !== shown) { last.shown = shown; dom.readout.style.opacity = String(shown); }
    },
    /* The rest of the pose, which the camera's own set-up has to fold in. */
    fov(base) { return base + (wideFov() - base) * widen(down); },
    lift(top) { return (down > .5 ? Math.min(top, .14) : top) * rise(down); }
  };
}
