import {shadowCraft} from './shadow-craft.js?v=4.14.134';
import {createDevourerModel,poseDevourerPreview} from './devourer-visual.js?v=4.14.134';
import { TACTICAL_PULSES } from './tactical-pulses.js?v=4.14.134';
export function equipmentModel(G, id) {
  const group = new G.Group(),
    metal = new G.MeshStandardMaterial({ color: 0x424b46, metalness: 0.65, roughness: 0.36 }),
    dark = new G.MeshStandardMaterial({ color: 0x202821, metalness: 0.4, roughness: 0.6 }),
    olive = new G.MeshStandardMaterial({
      color: id === 'smoke' ? 0x5d6955 : 0x52633c,
      metalness: 0.16,
      roughness: 0.68,
    }),
    silver = new G.MeshStandardMaterial({ color: 0xa7b0ac, metalness: 0.72, roughness: 0.38 }),
    paint = new G.MeshStandardMaterial({ color: 0xc9c9a5, roughness: 0.74 });
  const add = (geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new G.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  const cylinder = (radius, height, material, y) =>
    add(new G.CylinderGeometry(radius, radius, height, 24), material, 0, y, 0);
  if (TACTICAL_PULSES[id]) {
    const spec = TACTICAL_PULSES[id];
    const glow = new G.MeshStandardMaterial({ color: spec.color, emissive: spec.color, emissiveIntensity: 0.4, roughness: 0.35 });
    const shapes = {
      repair: () => new G.CylinderGeometry(0.3, 0.3, 0.23, 12),
      cleanse: () => new G.SphereGeometry(0.29, 16, 12),
      supply: () => new G.BoxGeometry(0.47, 0.34, 0.47),
      disrupt: () => new G.OctahedronGeometry(0.36, 0),
    };
    add(shapes[id](), dark);
    const band = add(new G.TorusGeometry(0.31, 0.034, 8, 32), glow);
    band.rotation.x = Math.PI / 2;
    add(new G.CylinderGeometry(0.13, 0.13, 0.06, 16), glow, 0, 0.22);
    group.updateMatrixWorld(true);
    return group;
  }
  if (id === 'flash' || id === 'smoke') {
    const r = id === 'flash' ? 0.19 : 0.215,
      h = id === 'flash' ? 0.69 : 0.82;
    cylinder(r, h, id === 'flash' ? silver : olive, 0);
    cylinder(r * 1.04, 0.055, dark, -h / 2);
    cylinder(r * 1.04, 0.06, metal, h / 2);
    for (const y of [-h * 0.34, h * 0.33]) cylinder(r * 1.018, 0.036, id === 'flash' ? dark : paint, y);
    if (id === 'flash') {
      for (let k = 0; k < 8; k++)
        for (const y of [-0.2, 0.02, 0.2]) {
          const a = (k * Math.PI) / 4,
            port = add(
              new G.BoxGeometry(0.055, 0.095, 0.01),
              dark,
              Math.sin(a) * (r + 0.002),
              y,
              Math.cos(a) * (r + 0.002),
            );
          port.rotation.y = a;
        }
    } else {
      cylinder(r * 1.008, 0.08, paint, -0.17);
      cylinder(r * 1.008, 0.022, paint, 0.22);
    }
    const capY = h / 2 + 0.08;
    cylinder(0.095, 0.1, dark, capY);
    const lever = add(new G.BoxGeometry(0.07, h * 0.65, 0.035), metal, 0.18, capY - h * 0.28, 0.01);
    lever.rotation.z = -0.12;
    const bridge = add(new G.BoxGeometry(0.25, 0.03, 0.065), metal, 0.08, capY + 0.055, 0.01);
    bridge.rotation.z = -0.08;
    const ring = add(new G.TorusGeometry(0.085, 0.009, 8, 24), silver, -0.11, capY + 0.045, 0.06);
    ring.rotation.y = 0.4;
  } else if (id === 'frag') {
    const body = add(new G.SphereGeometry(0.31, 16, 12), olive);
    body.scale.y = 1.2;
    for (let row = 0; row < 4; row++) {
      const lat = -0.64 + row * 0.41;
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4,
          r = Math.cos(lat) * 0.315,
          y = Math.sin(lat) * 0.37,
          plate = add(new G.BoxGeometry(0.14, 0.115, 0.04), olive, Math.sin(a) * r, y, Math.cos(a) * r);
        plate.rotation.set(-lat, a, 0);
      }
    }
    cylinder(0.085, 0.09, dark, 0.385);
    const lever = add(new G.BoxGeometry(0.075, 0.44, 0.035), metal, 0.265, 0.21, 0.01);
    lever.rotation.z = 0.19;
    add(new G.BoxGeometry(0.32, 0.032, 0.07), metal, 0.12, 0.45, 0);
    add(new G.TorusGeometry(0.083, 0.009, 8, 24), silver, -0.1, 0.435, 0.07);
  } else {
    const body = add(new G.CapsuleGeometry(0.24, 0.25, 5, 16), olive);
    body.scale.z = 0.82;
    cylinder(0.135, 0.08, dark, 0.395);
    cylinder(0.09, 0.035, metal, 0.45);
    const band = add(new G.BoxGeometry(0.49, 0.066, 0.34), dark, 0, -0.11, 0);
    const latch = add(new G.BoxGeometry(0.14, 0.3, 0.045), metal, 0.1, 0.25, 0.21);
    latch.rotation.z = -0.13;
    add(
      new G.SphereGeometry(0.025, 12, 8),
      new G.MeshStandardMaterial({ color: 0xdb4927, emissive: 0xea3512, emissiveIntensity: 1.2 }),
      0.1,
      0.32,
      0.24,
    );
    add(new G.TorusGeometry(0.075, 0.009, 8, 24), silver, -0.09, 0.44, 0.1);
  }
  if (id !== 'frag') {
    const c = globalThis.document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = id === 'flash' ? '#424b46' : '#415137';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#e0e4c8';
    ctx.textAlign = 'center';
    ctx.font = 'bold 37px Arial';
    ctx.fillText(id === 'smoke' ? 'SMOKE' : id === 'flash' ? 'M84' : 'SEMTEX', 128, 55);
    ctx.font = '19px Arial';
    ctx.fillText(id === 'smoke' ? 'SCREENING' : id === 'flash' ? 'FLASH / STUN' : 'ADHESIVE', 128, 89);
    const texture = new G.CanvasTexture(c);
    texture.colorSpace = G.SRGBColorSpace;
    add(
      new G.PlaneGeometry(0.26, 0.13),
      new G.MeshStandardMaterial({ map: texture, roughness: 0.8, side: G.DoubleSide }),
      0,
      id === 'smoke' ? 0.04 : 0,
      id === 'flash' ? 0.197 : id === 'smoke' ? 0.222 : 0.205,
    );
  }
  group.updateMatrixWorld(true);
  return group;
}

export function streakModel(G, id) {
  const group = new G.Group(),
    metal = new G.MeshStandardMaterial({ color: 0x899184, metalness: 0.72, roughness: 0.35 }),
    dark = new G.MeshStandardMaterial({ color: 0x40513d, roughness: 0.85 }),
    glow = new G.MeshStandardMaterial({ color: 0xd6ea91, emissive: 0xc3eb68, emissiveIntensity: 0.45 }),
    rock = new G.MeshStandardMaterial({ color: 0x727264, roughness: 1 });
  const add = (g, m, x = 0, y = 0, z = 0) => {
    const mesh = new G.Mesh(g, m);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  if(id==='nullifier'){const craft=shadowCraft(G);craft.scale.setScalar(.42);group.add(craft);}
  else if(id==='devourer'){
    const f=createDevourerModel(G);
    poseDevourerPreview(f);
    f.root.scale.setScalar(.38);group.add(f.root);
  } else if (id === 'recon') {
    const base = add(new G.CylinderGeometry(0.24, 0.5, 0.13, 16), dark, 0, -0.42);
    add(new G.CylinderGeometry(0.085, 0.13, 0.62, 10), metal, 0, -0.1);
    const dish = add(new G.SphereGeometry(0.72, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.31), metal, 0, 0.22);
    dish.rotation.x = Math.PI * 0.82;
    const rim = add(new G.TorusGeometry(0.62, 0.025, 8, 40), glow, 0, 0.2);
    rim.rotation.x = -0.64;
    add(new G.SphereGeometry(0.065, 12, 8), glow, 0, 0.52, 0.33);
  } else if (id === 'resupply') {
    add(new G.BoxGeometry(1.35, 0.72, 0.85), dark, 0, -0.04);
    add(new G.BoxGeometry(1.4, 0.09, 0.9), metal, 0, 0.36);
    for (const x of [-0.46, 0.46]) add(new G.BoxGeometry(0.09, 0.78, 0.91), metal, x, -0.04);
    add(new G.BoxGeometry(0.45, 0.09, 0.028), glow, 0, -0.04, 0.445);
    add(new G.BoxGeometry(0.09, 0.45, 0.028), glow, 0, -0.04, 0.445);
  } else if (id === 'ufo') {
    const disc = add(new G.SphereGeometry(1, 24, 12), metal);
    disc.scale.set(1, 0.16, 1);
    const dome = add(new G.SphereGeometry(0.45, 20, 12), dark, 0, 0.17);
    dome.scale.y = 0.55;
    const rim = add(new G.TorusGeometry(0.77, 0.027, 8, 32), glow, 0, -0.04);
    rim.rotation.x = Math.PI / 2;
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      add(new G.SphereGeometry(0.045, 8, 8), glow, Math.sin(a) * 0.85, -0.09, Math.cos(a) * 0.85);
    }
  } else if (id === 'lightning') {
    add(new G.BoxGeometry(1.5, 0.12, 0.7), dark, 0, -0.7);
    for (let k = 0; k < 3; k++)
      add(new G.BoxGeometry(0.3, 0.35 + k * 0.13, 0.38), metal, -0.5 + k * 0.5, -0.4 + k * 0.065);
    const points = [
      [0.1, 1, 0],
      [-0.15, 0.4, 0],
      [0.13, 0.4, 0],
      [-0.08, -0.15, 0],
    ];
    for (let i = 0; i < 3; i++) {
      const a = new G.Vector3(...points[i]),
        b = new G.Vector3(...points[i + 1]),
        line = add(new G.CylinderGeometry(0.03, 0.055, a.distanceTo(b), 5), glow);
      line.position.copy(a.clone().add(b).multiplyScalar(0.5));
      line.quaternion.setFromUnitVectors(new G.Vector3(0, 1, 0), b.sub(a).normalize());
    }
  } else if (id === 'earthquake') {
    for (let k = 0; k < 5; k++) {
      const piece = add(
        new G.BoxGeometry(0.31, 0.17 + Math.abs(k - 2) * 0.05, 0.7),
        rock,
        (k - 2) * 0.34,
        (k % 2) * 0.14,
      );
      piece.rotation.z = (k - 2) * 0.12;
    }
    for (let k = 0; k < 3; k++) {
      const ring = add(new G.TorusGeometry(0.42 + k * 0.19, 0.018, 5, 40), glow, 0, -0.2);
      ring.rotation.x = Math.PI / 2;
    }
  } else if (id === 'asteroids') {
    for (let k = 0; k < 3; k++) {
      const r = 0.28 + k * 0.09,
        x = (k - 1) * 0.7,
        y = (k - 1) * 0.18;
      const meteor = add(new G.DodecahedronGeometry(r, 0), rock, x, y);
      meteor.rotation.set(k, 0.3, k);
      const tail = add(
        new G.ConeGeometry(r * 0.7, 0.95, 8),
        new G.MeshStandardMaterial({
          color: 0xd29e59,
          emissive: 0x86592a,
          emissiveIntensity: 0.4,
          transparent: true,
          opacity: 0.65,
        }),
        x + 0.35,
        y + 0.45,
      );
      tail.rotation.z = -0.65;
    }
  } else {
    add(
      new G.SphereGeometry(0.62, 24, 16),
      new G.MeshStandardMaterial({ color: 0xf0c76e, emissive: 0xedb333, emissiveIntensity: 0.7 }),
    );
    for (let k = 0; k < 3; k++) {
      const ring = add(new G.TorusGeometry(0.8 + k * 0.12, 0.018, 6, 48), glow);
      ring.rotation.set(0.3 + k * 0.5, k * 0.7, 0.3);
    }
  }
  return group;
}
