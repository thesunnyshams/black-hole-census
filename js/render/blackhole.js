/* blackhole.js: the interpretive model of whatever record is on screen.

   A teaching picture, never a photograph and never to scale. What moves in it is
   the evidence: the two bodies of a merger, the star that gave a dormant hole
   away, the gas in a disc, the stars and clouds around a heavy one. Each is
   drawn only where the record supports it. Speeds are changed so that they can be
   watched: a merger is slowed down, an orbit of months is hurried. Spin is never shown as movement.

   The parts live in ./exhibit/. Each is made the first time a record needs it
   and then kept and re-aimed, so that leafing through the catalog builds nothing
   new and leaves nothing behind. */

import { displayMass } from "../physics.js";
import { createBinary } from "./exhibit/binary.js";
import { createDisc } from "./exhibit/disc.js";
import { createDormant } from "./exhibit/dormant.js";
import { createHole } from "./exhibit/hole.js";
import { createMerger } from "./exhibit/merger.js";
import { createRoom } from "./exhibit/stage.js";
import { FLARE_EVERY, createSwarm, swarmFor } from "./exhibit/swarm.js";

export { DISC_TILT } from "./exhibit/stage.js";

/* How long an exhibit takes to arrive. */
const ARRIVAL = 1.6;

export function createBlackHoleRenderer(THREE, scene) {
  const group = new THREE.Group();
  const stage = {
    room: createRoom(THREE),
    fade: { value: 0 },
    /* A flare in the middle: how far its light has got, in hole radii, and how
       strongly it shows. */
    echo: { value: new THREE.Vector2(0, 0) }
  };
  const makers = { hole: createHole, disc: createDisc, binary: createBinary, dormant: createDormant, merger: createMerger, swarm: createSwarm };
  const parts = {};
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let current = null, arrival = 0, active = [], flares = false, flareClock = 0;
  scene.add(group);

  function use(name, details) {
    if (!parts[name]) {
      parts[name] = makers[name](THREE, stage);
      group.add(parts[name].object);
    }
    parts[name].object.visible = true;
    active.push(parts[name]);
    parts[name].show(details);
    return parts[name];
  }

  function show(record) {
    for (const part of active) part.object.visible = false;
    active = [];
    current = record;
    if (!group.parent) scene.add(group);
    arrival = 0; flareClock = 0; flares = false;

    const mass = displayMass(record)?.value || 10;
    /* A heavier one is a little bigger, and only a little: a disc three times as
       wide has to fit across a phone. */
    const size = .96 + Math.min(.08, Math.max(0, Math.log10(Math.max(mass, 1)) * .008));
    if (record.kind === "merger-event") {
      use("merger", { record, size });
    } else {
      /* A published ceiling is the absence of a detection, so there is no hole
         to draw, only the outline of the largest one there could be. */
      const found = record.status !== "mass-upper-limit";
      const { disk, companion } = record.environment || {};
      const kind = companion ? null : swarmFor(record);
      /* With no disc to carry the eye, a smaller hole leaves the stars that
         weighed it some room. */
      const hole = use("hole", { size: found && !disk ? size * .7 : size, found });
      const disc = disk ? use("disc", { record, size, found, edge: { masers: 2.35, clouds: 2.6 }[kind] }) : null;
      if (companion) use(disk ? "binary" : "dormant", { record, size, hole, disc });
      else {
        if (kind) use("swarm", { record, size: found && !disk ? size * .7 : size, kind, found });
        flares = kind === "clouds";
      }
    }
    settle();
  }

  /* Heavy things are slow to start as well as slow to stop. */
  function settle() {
    const t = arrival, eased = t * t * t * (t * (6 * t - 15) + 10);
    stage.fade.value = eased;
    group.scale.setScalar(.86 + .14 * eased);
  }

  return {
    show,
    setVisible(visible) { group.visible = visible; },
    update(dt) {
      if (!current) return;
      const still = reduceMotion.matches;
      arrival = still ? 1 : Math.min(1, arrival + dt / ARRIVAL);
      settle();
      /* The middle flares, and what surrounds it answers in turn as the light
         gets there. That delay is what was timed. */
      if (flares && !still) flareClock = (flareClock + dt) % FLARE_EVERY;
      const lit = flares && !still ? Math.max(0, flareClock - 1.4) : 0;
      stage.echo.value.set(lit * .42, lit > 0 ? Math.min(1, lit * 1.6) * Math.max(0, 1 - lit / 6.2) : 0);
      for (const part of active) part.update(dt, still, arrival);
    },
    dispose() {
      scene.remove(group);
      for (const part of Object.values(parts)) part.dispose();
      for (const name of Object.keys(parts)) { group.remove(parts[name].object); delete parts[name]; }
      active = []; current = null;
    }
  };
}
