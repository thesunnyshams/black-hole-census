/* What moves because you moved.

   Two things follow the cursor, or a finger on a phone. The view leans, so you
   can look round the black hole a little without having to take hold of it. And
   the light bends where you are pointing, as it would round a small mass of
   your own.

   The page is slow and heavy where it moves by itself, but a hand must never
   wait for it. So the ring does not follow the cursor, it sits on it, and aims
   a little ahead to make up for the time a frame takes to reach the screen.
   The lean is eased, because a whole view that jumps is hard to look at.

   Left alone, the view keeps swaying very slightly by itself. */

/* How quickly each answers: about nine tenths of the way in 2.3 of these. */
const LEAN_SECONDS = .11, APPEAR_SECONDS = .07, FADE_SECONDS = .3;
/* A moving hand is heard from every frame. One that has been silent this long,
   in ms, is slowing, and after the second it has stopped. */
const SLOWING = 18, STOPPED = 50;
/* The furthest ahead the ring ever aims, in ms: two slow frames. */
const FURTHEST = 50;

const TAU = Math.PI * 2;

export function createDrift(THREE, { stage, reduceMotion }) {
  const wanted = { x: 0, y: 0 }, at = { x: 0, y: 0 }, spot = { x: 0, y: 0 };
  let strength = 0, touching = false, present = false, clock = 0;
  const ray = new THREE.Vector3();
  /* The last few places the hand was, newest last, to tell how fast it goes. */
  let path = [], frameTime = 16;

  function speed() {
    const first = path[0], last = path.at(-1);
    if (path.length < 2 || last.t - first.t < 6) return null;
    return { x: (last.x - first.x) / (last.t - first.t), y: (last.y - first.y) / (last.t - first.t) };
  }

  function point(clientX, clientY, t) {
    const box = stage.getBoundingClientRect();
    const x = (clientX - box.left) / box.width * 2 - 1, y = 1 - (clientY - box.top) / box.height * 2;
    if (!present) path = [];
    path = path.filter(one => t - one.t < 60 && t >= one.t);
    path.push({ x, y, t });
    wanted.x = Math.max(-1, Math.min(1, x)); wanted.y = Math.max(-1, Math.min(1, y));
    present = Math.abs(x) <= 1 && Math.abs(y) <= 1;
  }
  window.addEventListener("pointermove", event => { if (event.pointerType === "mouse") point(event.clientX, event.clientY, event.timeStamp); }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => { present = false; });
  /* Touch events rather than pointer ones: a browser that takes a finger for
     scrolling cancels the pointer, and keeps sending these. */
  for (const type of ["touchstart", "touchmove"]) stage.addEventListener(type, event => {
    touching = true; point(event.touches[0].clientX, event.touches[0].clientY, event.timeStamp);
  }, { passive: true });
  for (const type of ["touchend", "touchcancel"]) stage.addEventListener(type, event => {
    if (event.touches.length) return;
    touching = present = false;
    /* A lifted finger is not pointing anywhere, so the view settles level. */
    wanted.x = wanted.y = 0;
  }, { passive: true });

  return {
    /* How far the view leans, from -1 to 1 each way, the sway included. */
    lean: { x: 0, y: 0 },
    update(dt) {
      if (reduceMotion.matches) { this.lean.x = this.lean.y = strength = 0; return; }
      clock += dt;
      const share = 1 - Math.exp(-dt / LEAN_SECONDS);
      at.x += (wanted.x - at.x) * share; at.y += (wanted.y - at.y) * share;
      const newest = path.at(-1);
      if (newest) {
        /* What is drawn now is seen about a frame from now. */
        frameTime += (Math.min(40, dt * 1000) - frameTime) * .1;
        const age = Math.max(0, performance.now() - newest.t);
        const going = age < STOPPED ? speed() : null;
        const ahead = Math.min(FURTHEST, age + frameTime) * Math.min(1, (STOPPED - age) / (STOPPED - SLOWING));
        spot.x = newest.x + (going ? going.x * ahead : 0);
        spot.y = newest.y + (going ? going.y * ahead : 0);
      }
      if (touching || present) strength += (1 - strength) * (1 - Math.exp(-dt / APPEAR_SECONDS));
      else strength *= Math.exp(-dt / FADE_SECONDS);
      this.lean.x = at.x + .22 * Math.sin(clock * TAU / 31);
      this.lean.y = at.y + .3 * Math.sin(clock * TAU / 23 + 1);
    },
    /* Where the cursor points, as the renderer wants it. The ring keeps to the
       same share of the screen however wide the view is. */
    pull(lensing, camera, amount = 1) {
      const ring = strength * amount * .052 * camera.fov * Math.PI / 180;
      if (ring < 1e-3) { lensing.pull(null); return; }
      ray.set(spot.x, spot.y, .5).applyMatrix4(camera.projectionMatrixInverse).applyMatrix4(camera.matrixWorld).sub(camera.position).normalize();
      lensing.pull(ray, ring);
    }
  };
}
