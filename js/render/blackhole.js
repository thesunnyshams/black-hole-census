import { displayMass } from "../physics.js";
import { blackbodyRGB, displayKelvin } from "./blackbody.js";
import { glowBlending } from "./glow.js";

function radialTexture(THREE, stops, size = 512) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* What colour this particular black hole's disc should be. The temperature and
   the curve both live in ../blackbody.js, because the computed view shades the
   same disc per pixel and the two have to agree or the cross-fade between them
   would read as two different objects. */
function diskPalette(massSolar) {
  const inner = displayKelvin(massSolar);
  return [inner, inner * .72, inner * .5].map(kelvin => blackbodyRGB(kelvin).join(","));
}

function diskTexture(THREE, seed = 1, massSolar = 10) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  const cx = 512, cy = 512;
  const palette = diskPalette(massSolar);
  ctx.clearRect(0, 0, 1024, 1024);
  for (let i = 0; i < 150; i++) {
    const random = Math.abs(Math.sin(seed * 91.17 + i * 22.31));
    const radius = 165 + i * 2.15 + random * 9;
    const alpha = .02 + random * .08;
    const hue = i < 34 ? palette[0] : i < 96 ? palette[1] : palette[2];
    ctx.strokeStyle = `rgba(${hue},${alpha})`;
    ctx.lineWidth = 2 + random * 5;
    /* Each stroke is a partial arc, which is what gives the disc its streaked
       texture. They used to all start near zero and stop near the same place,
       so all 150 gaps stacked up into one wedge and the disc looked like it
       had a bite taken out of it. Starting each one at its own angle scatters
       the gaps around the ring, where they read as structure. */
    const start = random * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, start, start + Math.PI * (1.58 + random * .4));
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

function hash(text) {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return value >>> 0;
}

function addShadow(THREE, parent, radius, x = 0, y = 0, opacity = 1) {
  const geometry = new THREE.SphereGeometry(radius, 96, 96);
  const material = new THREE.MeshBasicMaterial({ color: 0x020201, transparent: true, opacity });
  const sphere = new THREE.Mesh(geometry, material);
  sphere.position.set(x, y, 0);
  parent.add(sphere);

  /* The bright edge of a shadow is not a hoop hanging in space, it is light
     that grazed the hole and reached us from every direction at once, so it
     has to read as a circle around the silhouette from wherever the camera
     is. A torus in a fixed plane does not: orbit it and you watch an ellipse
     cut diagonally through the sphere, which is what this used to do. A
     sprite always faces the viewer, so the circle stays a circle. */
  const ringTexture = radialTexture(THREE, [
    [0, "rgba(216,177,111,0)"],
    [.455, "rgba(216,177,111,0)"],
    [.475, `rgba(238,214,167,${.85 * opacity})`],
    [.495, `rgba(216,177,111,${.5 * opacity})`],
    [.52, "rgba(216,177,111,0)"],
    [1, "rgba(216,177,111,0)"]
  ], 1024);
  const ringMaterial = new THREE.SpriteMaterial({ map: ringTexture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const ring = new THREE.Sprite(ringMaterial);
  ring.position.copy(sphere.position);
  ring.scale.setScalar(radius * 2.25);
  parent.add(ring);
  return { sphere, ring, materials: [material, ringMaterial], geometries: [geometry], textures: [ringTexture] };
}

function addHalo(THREE, parent, radius, x = 0, y = 0, opacity = 1) {
  const texture = radialTexture(THREE, [
    [0, "rgba(4,4,3,0)"],
    [.28, "rgba(4,4,3,0)"],
    [.39, `rgba(221,181,111,${.32 * opacity})`],
    [.43, `rgba(239,216,170,${.11 * opacity})`],
    [.53, "rgba(145,79,38,.035)"],
    [1, "rgba(4,4,3,0)"]
  ]);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, ...glowBlending(THREE) });
  const sprite = new THREE.Sprite(material);
  sprite.position.set(x, y, -.1);
  sprite.scale.setScalar(radius * 5.2);
  parent.add(sprite);
  return { sprite, materials: [material], textures: [texture] };
}

function addDisk(THREE, parent, radius, record, opacity = 1) {
  const texture = diskTexture(THREE, hash(record.id), displayMass(record)?.value || 10);
  const geometry = new THREE.PlaneGeometry(radius * 6.4, radius * 6.4, 1, 1);
  const material = new THREE.MeshBasicMaterial({
    map: texture, transparent: true, opacity: .88 * opacity, side: THREE.DoubleSide,
    depthWrite: false, blending: THREE.AdditiveBlending
  });
  const disk = new THREE.Mesh(geometry, material);
  disk.rotation.x = DISC_TILT.x;
  disk.rotation.z = DISC_TILT.z;
  /* After the black hole, not before it, so that the near side of the disc is
     drawn across the front. The far side is still hidden: the sphere is nearer
     there. */
  disk.renderOrder = 1;
  parent.add(disk);
  return { disk, materials: [material], geometries: [geometry], textures: [texture] };
}

/* The donor star of an X-ray binary.

   It used to be pinned in one spot, which said the wrong thing twice: a
   companion is not a decoration hanging beside the black hole, it is in orbit
   around it, and that orbit is the entire reason this record has a measured
   mass at all. Every X-ray binary in the catalog was weighed by watching this
   star move. So it moves, in the same plane as the disc it is feeding. */
function addCompanion(THREE, parent, radius) {
  const pivot = new THREE.Group();
  pivot.rotation.x = DISC_TILT.x;
  pivot.rotation.z = DISC_TILT.z;
  parent.add(pivot);

  const geometry = new THREE.SphereGeometry(radius * .24, 40, 40);
  const material = new THREE.MeshStandardMaterial({ color: 0xd9c6a1, emissive: 0x9e6d34, emissiveIntensity: 1.6, roughness: 1 });
  const star = new THREE.Mesh(geometry, material);
  const light = new THREE.PointLight(0xd6aa68, 1.8, 12);
  pivot.add(star);
  pivot.add(light);

  /* Far enough out to read as a separate body rather than part of the disc,
     but inside the frame: at this camera distance and field of view, anything
     past about three times this radius spends most of its orbit off-screen,
     which is how the donor previously managed to be invisible. */
  const orbit = radius * 2.75;
  function place(angle) {
    star.position.set(Math.cos(angle) * orbit, Math.sin(angle) * orbit, 0);
    light.position.copy(star.position);
  }
  place(0.6);

  return {
    star, light, materials: [material], geometries: [geometry],
    animate(elapsed) { place(0.6 + elapsed * .22); }
  };
}

function addWaveField(THREE, parent, scale) {
  const materials = [], geometries = [];
  for (let i = 0; i < 7; i++) {
    const geometry = new THREE.TorusGeometry(scale * (1.45 + i * .27), scale * .008, 8, 96);
    const material = new THREE.MeshBasicMaterial({ color: 0x8d789e, transparent: true, opacity: .14 - i * .012, depthWrite: false });
    const ring = new THREE.Mesh(geometry, material);
    ring.rotation.x = DISC_TILT.x;
    ring.position.z = -.8;
    parent.add(ring);
    materials.push(material); geometries.push(geometry);
  }
  return { materials, geometries };
}

function addMergerLabels(parent, THREE, scale) {
  const items = [
    { label: "PRIMARY", x: -1.35 },
    { label: "REMNANT", x: 0 },
    { label: "SECONDARY", x: 1.35 }
  ];
  const sprites = [], materials = [], textures = [];
  for (const item of items) {
    const canvas = document.createElement("canvas"); canvas.width = 256; canvas.height = 64;
    const ctx = canvas.getContext("2d");
    ctx.font = "500 22px Avenir Next, sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "rgba(229,216,192,.72)";
    ctx.fillText(item.label, 128, 40);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
    const sprite = new THREE.Sprite(material);
    sprite.position.set(item.x * scale, -1.5 * scale, .2); sprite.scale.set(1.55 * scale, .39 * scale, 1);
    parent.add(sprite); sprites.push(sprite); materials.push(material); textures.push(texture);
  }
  return { sprites, materials, textures };
}

function flatten(parts, key) { return parts.flatMap(part => part[key] || []); }

/* How the disc leans, in both views, so that switching between them never
   swings it. Leaning away from the camera: we look down on it from above, and
   the far side is the one that bends up over the top of the black hole. It used
   to lean the other way, which showed the same thing upside down. */
export const DISC_TILT = { x: -1.12, z: -.17 };

export function createBlackHoleRenderer(THREE, scene) {
  let current = null;

  function dispose(exhibit) {
    if (!exhibit) return;
    scene.remove(exhibit.group);
    exhibit.geometries.forEach(item => item.dispose());
    exhibit.materials.forEach(item => item.dispose());
    exhibit.textures.forEach(item => item.dispose());
  }

  function build(record) {
    const group = new THREE.Group();
    const parts = [];
    const mass = displayMass(record)?.value || 10;
    const normalized = .92 + Math.min(.42, Math.max(0, Math.log10(Math.max(mass, 1)) * .075));

    if (record.kind === "merger-event") {
      const primary = addShadow(THREE, group, normalized * .62, -1.28 * normalized, .16 * normalized);
      const secondary = addShadow(THREE, group, normalized * .52, 1.35 * normalized, -.12 * normalized);
      const remnant = addShadow(THREE, group, normalized * .78, 0, 0, .24);
      remnant.sphere.material.depthWrite = false;
      parts.push(primary, secondary, remnant, addWaveField(THREE, group, normalized), addMergerLabels(group, THREE, normalized));
    } else {
      parts.push(addHalo(THREE, group, normalized));
      if (record.environment?.disk) parts.push(addDisk(THREE, group, normalized, record));
      parts.push(addShadow(THREE, group, normalized));
      if (record.environment?.companion) parts.push(addCompanion(THREE, group, normalized));
    }

    group.scale.setScalar(.9);
    scene.add(group);
    return {
      group,
      geometries: flatten(parts, "geometries"),
      materials: flatten(parts, "materials"),
      textures: flatten(parts, "textures"),
      /* Parts that keep moving after the entrance is over. */
      animations: parts.filter(part => part.animate).map(part => part.animate),
      t: 0,
      elapsed: 0,
      update(dt) {
        this.elapsed += dt;
        for (const animate of this.animations) animate(this.elapsed);
        this.t = Math.min(1, this.t + dt / .7);
        const eased = 1 - Math.pow(1 - this.t, 4);
        group.scale.setScalar(.9 + .1 * eased);
        for (const material of this.materials) {
          if (material.userData.baseOpacity == null) material.userData.baseOpacity = material.opacity;
          material.opacity = material.userData.baseOpacity * eased;
        }
      }
    };
  }

  return {
    show(record) {
      const previous = current;
      current = build(record);
      if (previous) dispose(previous);
    },
    setVisible(visible) { if (current) current.group.visible = visible; },
    update(dt) { if (current) current.update(dt); },
    dispose() { dispose(current); current = null; }
  };
}
