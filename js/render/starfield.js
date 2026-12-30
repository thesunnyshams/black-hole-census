/* starfield.js
   Layered starfield that sits behind every view: three point layers with a
   spread of sizes and colour temperatures, a few very faint nebula wisps, and
   a couple of distant galaxy smudges. Always visible, drifts slowly. */

import { glowBlending } from "./glow.js";

export function createStarfield(THREE, scene) {
  const group = new THREE.Group();
  scene.add(group);

  // soft round sprite so stars are points of light, not squares
  const dotCv = document.createElement("canvas"); dotCv.width = dotCv.height = 64;
  const dctx = dotCv.getContext("2d");
  const dg = dctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  dg.addColorStop(0, "rgba(255,255,255,1)");
  dg.addColorStop(0.35, "rgba(255,255,255,0.8)");
  dg.addColorStop(1, "rgba(255,255,255,0)");
  dctx.fillStyle = dg; dctx.beginPath(); dctx.arc(32, 32, 32, 0, Math.PI * 2); dctx.fill();
  const dotTex = new THREE.CanvasTexture(dotCv);

  function layer(count, spread, size, palette) {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = spread * (0.6 + Math.random() * 0.4);
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
      pos[i * 3 + 2] = r * Math.cos(ph);
      const c = palette[(Math.random() * palette.length) | 0];
      const b = 0.55 + Math.random() * 0.45;
      col[i * 3] = c[0] * b; col[i * 3 + 1] = c[1] * b; col[i * 3 + 2] = c[2] * b;
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const m = new THREE.PointsMaterial({
      size, sizeAttenuation: true, vertexColors: true, map: dotTex,
      transparent: true, opacity: 0.95, depthWrite: false, alphaTest: 0.02,
      blending: THREE.AdditiveBlending
    });
    const pts = new THREE.Points(g, m);
    group.add(pts);
    return pts;
  }

  const warm = [[1, .93, .82], [1, .86, .68]];
  const cool = [[.78, .86, 1], [.9, .94, 1]];
  const white = [[1, 1, 1]];
  layer(2600, 130, 0.5, white.concat(cool));
  layer(1400, 90, 0.85, white.concat(warm).concat(cool));
  layer(500, 60, 1.5, warm.concat(white));

  /* A soft white disc, tinted and dimmed by the material rather than in the
     picture. These clouds are only about a tenth opaque, and a canvas keeps
     eight bits of colour already multiplied by its alpha: painted at their real
     strength, a cloud had some twenty steps to fade across, and its hue was
     rounded to teal in one and magenta in the next. */
  const cloudCv = document.createElement("canvas"); cloudCv.width = cloudCv.height = 256;
  const cctx = cloudCv.getContext("2d");
  const cloud = cctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  /* Arriving at nothing gently. A straight ramp down to zero leaves a crease
     there, and the eye reads the crease as the rim of a disc. */
  for (let i = 0; i <= 16; i++) cloud.addColorStop(i / 16, `rgba(255,255,255,${(1 - i / 16) ** 1.5})`);
  cctx.fillStyle = cloud; cctx.fillRect(0, 0, 256, 256);
  const cloudTex = new THREE.CanvasTexture(cloudCv);

  /* What the clouds are, for the computed view, which works each one out per
     pixel from this list instead of looking at the sprites. */
  const clouds = [];

  function cloudAt(rgb, opacity, pos, sx, sy = sx) {
    const m = new THREE.SpriteMaterial({
      map: cloudTex, color: new THREE.Color().setRGB(...rgb.map(channel => channel / 255)), opacity,
      transparent: true, depthWrite: false, ...glowBlending(THREE)
    });
    const s = new THREE.Sprite(m);
    s.scale.set(sx, sy, 1);
    s.position.set(...pos);
    group.add(s);
    clouds.push({ light: rgb.map(channel => channel / 255 * opacity), position: pos, width: sx, height: sy });
  }
  cloudAt([70, 96, 150], 0.10, [-60, 30, -80], 120);
  cloudAt([120, 70, 120], 0.08, [70, -34, -70], 100);
  cloudAt([60, 110, 120], 0.07, [10, 60, -90], 90);
  cloudAt([180, 170, 140], 0.16, [50, 40, -50], 20, 8);      // distant galaxy
  cloudAt([150, 160, 190], 0.14, [-46, -30, -46], 14, 6);    // distant galaxy

  return {
    group,
    clouds,
    update(dt) { group.rotation.y += dt * 0.006; }
  };
}
