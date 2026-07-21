import { displayMass } from "../physics.js";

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

function diskTexture(THREE, seed = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  const cx = 512, cy = 512;
  ctx.clearRect(0, 0, 1024, 1024);
  for (let i = 0; i < 150; i++) {
    const random = Math.abs(Math.sin(seed * 91.17 + i * 22.31));
    const radius = 165 + i * 2.15 + random * 9;
    const alpha = .02 + random * .08;
    const hue = i < 34 ? "244,218,157" : i < 96 ? "206,137,66" : "135,54,28";
    ctx.strokeStyle = `rgba(${hue},${alpha})`;
    ctx.lineWidth = 2 + random * 5;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, random * .2, Math.PI * (1.58 + random * .4));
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

  const ringGeometry = new THREE.TorusGeometry(radius * 1.07, radius * .018, 16, 160);
  const ringMaterial = new THREE.MeshBasicMaterial({ color: 0xd8b16f, transparent: true, opacity: .4 * opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  const ring = new THREE.Mesh(ringGeometry, ringMaterial);
  ring.position.copy(sphere.position);
  parent.add(ring);
  return { sphere, ring, materials: [material, ringMaterial], geometries: [geometry, ringGeometry] };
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
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const sprite = new THREE.Sprite(material);
  sprite.position.set(x, y, -.1);
  sprite.scale.setScalar(radius * 5.2);
  parent.add(sprite);
  return { sprite, materials: [material], textures: [texture] };
}

function addDisk(THREE, parent, radius, record, opacity = 1) {
  const texture = diskTexture(THREE, hash(record.id));
  const geometry = new THREE.PlaneGeometry(radius * 6.4, radius * 6.4, 1, 1);
  const material = new THREE.MeshBasicMaterial({
    map: texture, transparent: true, opacity: .88 * opacity, side: THREE.DoubleSide,
    depthWrite: false, blending: THREE.AdditiveBlending
  });
  const disk = new THREE.Mesh(geometry, material);
  disk.rotation.x = 1.12;
  disk.rotation.z = -.17;
  disk.position.z = -.06;
  parent.add(disk);
  return { disk, materials: [material], geometries: [geometry], textures: [texture] };
}

function addCompanion(THREE, parent, radius) {
  const geometry = new THREE.SphereGeometry(radius * .24, 40, 40);
  const material = new THREE.MeshStandardMaterial({ color: 0xd9c6a1, emissive: 0x9e6d34, emissiveIntensity: 1.6, roughness: 1 });
  const star = new THREE.Mesh(geometry, material);
  star.position.set(radius * 2.9, radius * .72, -.7);
  parent.add(star);
  const light = new THREE.PointLight(0xd6aa68, 1.8, 12);
  light.position.copy(star.position);
  parent.add(light);
  return { star, light, materials: [material], geometries: [geometry] };
}

function addWaveField(THREE, parent, scale) {
  const materials = [], geometries = [];
  for (let i = 0; i < 7; i++) {
    const geometry = new THREE.TorusGeometry(scale * (1.45 + i * .27), scale * .008, 8, 96);
    const material = new THREE.MeshBasicMaterial({ color: 0x8d789e, transparent: true, opacity: .14 - i * .012, depthWrite: false });
    const ring = new THREE.Mesh(geometry, material);
    ring.rotation.x = 1.12;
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
      t: 0,
      update(dt) {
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
