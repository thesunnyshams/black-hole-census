/* What moves because you moved.

   Two things follow the cursor, or a finger on a phone. The view leans, so you
   can look round the black hole a little without having to take hold of it. And
   the light bends where you are pointing, as it would round a small mass of
   your own. Both trail behind and take their time, because everything here is
   meant to feel heavy.

   Left alone, the view keeps swaying very slightly by itself. */

const TAU = Math.PI * 2;

export function createDrift(THREE, { stage, reduceMotion }) {
  const wanted = { x: 0, y: 0 }, at = { x: 0, y: 0 }, spot = { x: 0, y: 0 };
  let strength = 0, touching = false, present = false, clock = 0;
  const ray = new THREE.Vector3();

  function point(clientX, clientY) {
    const box = stage.getBoundingClientRect();
    const x = (clientX - box.left) / box.width * 2 - 1, y = 1 - (clientY - box.top) / box.height * 2;
    /* The first touch starts the ring there. Sliding over from wherever the
       last one ended would drag a hole across the sky. */
    if (!present && strength < .02) { spot.x = x; spot.y = y; }
    wanted.x = Math.max(-1, Math.min(1, x)); wanted.y = Math.max(-1, Math.min(1, y));
    present = Math.abs(x) <= 1 && Math.abs(y) <= 1;
  }
  window.addEventListener("pointermove", event => { if (event.pointerType === "mouse") point(event.clientX, event.clientY); }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => { present = false; });
  /* Touch events rather than pointer ones: a browser that takes a finger for
     scrolling cancels the pointer, and keeps sending these. */
  for (const type of ["touchstart", "touchmove"]) stage.addEventListener(type, event => {
    touching = true; point(event.touches[0].clientX, event.touches[0].clientY);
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
      const slow = 1 - Math.exp(-dt * 1.7), quick = 1 - Math.exp(-dt * 5.5);
      at.x += (wanted.x - at.x) * slow; at.y += (wanted.y - at.y) * slow;
      spot.x += (wanted.x - spot.x) * quick; spot.y += (wanted.y - spot.y) * quick;
      if (touching || present) strength += (1 - strength) * (1 - Math.exp(-dt * 2.2));
      else strength *= Math.exp(-dt * 1.6);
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
