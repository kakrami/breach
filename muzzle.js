// A compact end flare and two crossing jets share one mesh and texture.
// Local -Z is the barrel axis. Attachment code still owns the origin.
let plume;
function flareMap(T) {
  if (plume) return plume;
  const n = 128,
    pixels = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / 64 - 1,
        y = (j + 0.5) / 64 - 1,
        a = Math.atan2(y, x),
        r = Math.hypot(x, y),
        ray = Math.pow(0.5 + 0.5 * Math.cos(7 * a + Math.sin(3 * a) + 3 * r), 10),
        heat = Math.exp(-r * r * 17) + ray * Math.exp(-r * 3.2) * 1.6;
      const offset = (j * n + i) * 4;
      pixels[offset] = 255;
      pixels[offset + 1] = Math.min(255, 65 + heat * 243);
      pixels[offset + 2] = Math.min(255, 14 + heat * 216);
      pixels[offset + 3] = Math.min(
        255,
        (heat * 2.4 + 0.38 * Math.exp(-r * r * 4)) * Math.max(0, 1 - r) * 320,
      );
    }
  plume = new T.DataTexture(pixels, n, n);
  plume.magFilter = T.LinearFilter;
  plume.minFilter = T.LinearMipmapLinearFilter;
  plume.generateMipmaps = true;
  plume.userData.preserveWorldTexture = true;
  plume.needsUpdate = true;
  return plume;
}
export function createMuzzle(T, mesh, id) {
  const size = id === 'pistol' || id === 'ump' ? 0.13 : id === 'rpg' ? 0.29 : 0.19;
  const geometry = new T.BufferGeometry(),
    xyz = [],
    uv = [],
    index = [];
  for (let face = 0; face < 3; face++) {
    const k = face * 4;
    for (let i = 0; i < 4; i++) {
      const u = i % 2,
        v = i >> 1,
        x = (u * 2 - 1) * size,
        y = (v * 2 - 1) * size;
      if (face === 0) xyz.push(x, y, -0.021);
      else xyz.push(face === 1 ? 0.58 * x : 0, face === 2 ? 0.58 * x : 0, -v * size * 1.9);
      uv.push(u, face === 0 ? v : 0.39 + 0.61 * v);
    }
    index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  const material = new T.MeshBasicMaterial({
    map: flareMap(T),
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
    transparent: true,
    opacity: 0,
    visible: false,
  });
  material.forceSinglePass = true;
  const flash = mesh('muzzle-flash', geometry, material);
  flash.userData.previewSkip = true;
  return flash;
}
export function ignite(flash, suppressed = false, reduced = false) {
  if (!flash) return;
  flash.rotation.z += 2.4;
  flash.scale.setScalar(suppressed ? 0.42 : reduced ? 0.6 : 1);
  flash.material.opacity = (suppressed ? 0.18 : 0.92) * (reduced ? 0.28 : 1);
  flash.material.visible = true;
  flash.userData.firstFrame = true;
}
export function fadeFlash(flash, dt) {
  if (!flash?.material.visible) return;
  // A long simulation step preceding a shot must not consume its first frame.
  if (flash.userData.firstFrame) {
    flash.userData.firstFrame = false;
    return;
  }
  flash.material.opacity = Math.max(0, flash.material.opacity - dt * 21);
  flash.material.visible = flash.material.opacity > 0;
}

// World models follow the current clock, including slow motion and replay seeks.
export function syncFlash(flash, at, now, suppressed, reduced) {
  if (!flash) return;
  const elapsed = now - at;
  if (!at || elapsed < 0 || elapsed >= 100) {
    flash.material.visible = false;
    flash.material.opacity = 0;
    return;
  }
  if (flash.userData.shotTime !== at) {
    flash.userData.shotTime = at;
    ignite(flash, suppressed, reduced);
    flash.userData.peak = flash.material.opacity;
  } else {
    flash.material.opacity = flash.userData.peak * Math.max(0, 1 - elapsed / 48);
    flash.material.visible = flash.material.opacity > 0;
  }
}
