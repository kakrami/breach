import { deferHidden, shareDecorations } from '../presentation.js?v=4.14.115';
import { dressProp } from '../prop-art.js?v=4.14.115';
import { createWeaponModel, selectWeaponComponents } from '../weapon-models.js?v=4.14.115';
import {
  WEAPON_ORDER,
  weaponFamily,
  normalizeWeaponAttachments,
  attachmentOptionsForWeapon,
  weaponHasAttachment,
} from '../game-config.js?v=4.14.115';
export function installModelsSystem({
  replaysSystem,
  graphicsSystem,
  tuningSystem,
  loadoutSystem,
  playerSystem,
  opticsSystem,
  actorsSystem,
  lobbySystem,
  lifecycleSystem,
  modelsSystem,
}) {
  let laserRaycaster, laserWorldOrigin, laserWorldDirection, laserWorldQuaternion;
  laserRaycaster = null;
  laserWorldOrigin = null;
  laserWorldDirection = null;
  laserWorldQuaternion = null;
  function weaponUsesIronSights(weapon = playerSystem.currentWeapon) {
    return tuningSystem.IRON_SIGHT_WEAPONS.has(weaponFamily(weapon));
  }
  function attachmentVisualMaterial(color = 0x171c20, metalness = 0.34, roughness = 0.44) {
    return new graphicsSystem.THREE.MeshStandardMaterial({
      color,
      metalness,
      roughness,
    });
  }
  function bakedWeaponInsetMaterial() {
    return (
      bakedWeaponInsetMaterial.material ||
      (bakedWeaponInsetMaterial.material = attachmentVisualMaterial(0x101519, 0.36, 0.52))
    );
  }
  function addBakedGripRibs(mesh, { count = 4 } = {}) {
    const p = mesh?.geometry?.parameters,
      w = Number(p?.width),
      h = Number(p?.height),
      d = Number(p?.depth);
    if (!(w > 0 && h > 0 && d > 0)) return mesh;
    const mat = bakedWeaponInsetMaterial(),
      n = Math.max(2, Math.min(7, Math.round(count))),
      t = Math.max(0.0015, h * 0.025);
    for (let i = 0; i < n; i++) {
      const rib = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.BoxGeometry(w * 1.025, t, d * 1.025),
        mat,
      );
      rib.position.y = graphicsSystem.THREE.MathUtils.lerp(-h * 0.34, h * 0.3, n === 1 ? 0.5 : i / (n - 1));
      mesh.add(rib);
    }
    return mesh;
  }
  function addBakedRailRibs(mesh, { count = 7 } = {}) {
    const p = mesh?.geometry?.parameters,
      w = Number(p?.width),
      h = Number(p?.height),
      d = Number(p?.depth);
    if (!(w > 0 && h > 0 && d > 0)) return mesh;
    const mat = bakedWeaponInsetMaterial(),
      n = Math.max(3, Math.min(12, Math.round(count))),
      ridgeD = Math.max(0.002, d / (n * 4.2));
    for (let i = 0; i < n; i++) {
      const ridge = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.BoxGeometry(w * 1.08, Math.max(0.002, h * 0.28), ridgeD),
        mat,
      );
      ridge.position.set(
        0,
        h * 0.5 + Math.max(0.001, h * 0.12),
        graphicsSystem.THREE.MathUtils.lerp(-d * 0.42, d * 0.42, n === 1 ? 0.5 : i / (n - 1)),
      );
      mesh.add(ridge);
    }
    return mesh;
  }
  function registerAttachmentVisual(group, id, object) {
    if (!group || !object) return object;
    if (!group.userData.attachmentVisuals) group.userData.attachmentVisuals = {};
    group.userData.attachmentVisuals[id] = object;
    object.visible = false;
    group.add(object);
    return object;
  }
  function makeMuzzleAttachment({
    radius = 0.03,
    length = 0.22,
    color = 0x171c20,
    muzzle = {
      x: 0,
      y: 0,
      z: -1,
    },
    overlap = 0.018,
    ported = false,
  } = {}) {
    const g = new graphicsSystem.THREE.Group(),
      mx = Number(muzzle.x) || 0,
      my = Number(muzzle.y) || 0,
      mz = Number(muzzle.z) || 0,
      seat = Math.min(length * 0.35, Math.max(0, overlap)),
      centerZ = mz - length * 0.5 + seat,
      frontZ = mz - length + seat;
    const mat = attachmentVisualMaterial(ported ? 0x333c40 : color, 0.52, 0.36),
      dark = attachmentVisualMaterial(0x0c1012, 0.12, 0.74);
    let body;
    if (ported) {
      const shape = new graphicsSystem.THREE.Shape(),
        points = [
          [-0.65, -1],
          [0.65, -1],
          [1, -0.65],
          [1, 0.65],
          [0.65, 1],
          [-0.65, 1],
          [-1, 0.65],
          [-1, -0.65],
        ];
      points.forEach(([x, y], i) =>
        i ? shape.lineTo(x * radius, y * radius) : shape.moveTo(x * radius, y * radius),
      );
      shape.closePath();
      const bore = new graphicsSystem.THREE.Path();
      bore.absarc(0, 0, radius * 0.4, 0, Math.PI * 2, true);
      shape.holes.push(bore);
      body = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.ExtrudeGeometry(shape, {
          depth: length,
          bevelEnabled: true,
          bevelThickness: radius * 0.035,
          bevelSize: radius * 0.045,
          bevelSegments: 1,
          curveSegments: 16,
          steps: 1,
        }),
        mat,
      );
      body.position.set(mx, my, frontZ);
      g.add(body);
      for (const side of [-1, 1])
        for (const offset of [-0.2, 0.16]) {
          const port = new graphicsSystem.THREE.Mesh(
            new graphicsSystem.THREE.BoxGeometry(radius * 0.045, radius * 0.95, length * 0.2),
            dark,
          );
          port.position.set(mx + side * (radius + 0.0007), my, centerZ + length * offset);
          g.add(port);
        }
      for (const offset of [-0.18, 0.16]) {
        const vent = new graphicsSystem.THREE.Mesh(
          new graphicsSystem.THREE.BoxGeometry(radius * 0.7, radius * 0.04, length * 0.18),
          dark,
        );
        vent.position.set(mx, my + radius + 0.0008, centerZ + length * offset);
        g.add(vent);
      }
    } else {
      body = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.CylinderGeometry(radius * 0.96, radius, length, 24),
        mat,
      );
      body.rotation.x = Math.PI / 2;
      body.position.set(mx, my, centerZ);
      g.add(body);
      for (const dz of [-0.22, 0.1]) {
        const band = new graphicsSystem.THREE.Mesh(
          new graphicsSystem.THREE.TorusGeometry(radius * 0.985, Math.max(0.0015, radius * 0.055), 6, 24),
          dark,
        );
        band.position.set(mx, my, centerZ + length * dz);
        g.add(band);
      }
      const bore = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.CircleGeometry(radius * 0.46, 20),
        dark,
      );
      bore.rotation.y = Math.PI;
      bore.position.set(mx, my, frontZ - 0.0008);
      g.add(bore);
    }
    const collar = new graphicsSystem.THREE.Mesh(
      new graphicsSystem.THREE.CylinderGeometry(
        radius * 0.84,
        radius * 0.84,
        Math.min(0.04, length * 0.22),
        20,
      ),
      dark,
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(mx, my, mz + seat * 0.35);
    g.add(collar);
    g.userData.muzzleTip = new graphicsSystem.THREE.Vector3(mx, my, frontZ);
    g.userData.muzzleSeat = new graphicsSystem.THREE.Vector3(mx, my, mz);
    return g;
  }
  function opticReticleMaterials() {
    return {
      glow: new graphicsSystem.THREE.MeshBasicMaterial({
        color: 0xff312c,
        transparent: true,
        opacity: 0.2,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        side: graphicsSystem.THREE.DoubleSide,
      }),
      core: new graphicsSystem.THREE.MeshBasicMaterial({
        color: 0xff5149,
        transparent: true,
        opacity: 0.99,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        side: graphicsSystem.THREE.DoubleSide,
      }),
    };
  }
  function makeChevronReticle(material, { size = 0.0065, z = 0 } = {}) {
    const s = Math.max(0.002, Number(size) || 0.0065),
      shape = new graphicsSystem.THREE.Shape();
    shape.moveTo(-s, -s * 0.42);
    shape.lineTo(0, s * 0.38);
    shape.lineTo(s, -s * 0.42);
    shape.lineTo(s * 0.64, -s * 0.42);
    shape.lineTo(0, s * 0.04);
    shape.lineTo(-s * 0.64, -s * 0.42);
    shape.closePath();
    const mesh = new graphicsSystem.THREE.Mesh(new graphicsSystem.THREE.ShapeGeometry(shape), material);
    mesh.position.z = z;
    return mesh;
  }
  function makeRedDotAttachment({ sightY = 0.15, z = -0.18, mountY = 0.12, eyeZ = -0.38 } = {}) {
    const g = new graphicsSystem.THREE.Group(),
      mat = attachmentVisualMaterial(0x14191d, 0.34, 0.44),
      dark = attachmentVisualMaterial(0x0e1215, 0.28, 0.58),
      lens = new graphicsSystem.THREE.MeshStandardMaterial({
        color: 0x9ab8c1,
        roughness: 0.06,
        metalness: 0.05,
        transparent: true,
        opacity: 0.13,
        emissive: 0x142d34,
        emissiveIntensity: 0.07,
        depthWrite: false,
        side: graphicsSystem.THREE.DoubleSide,
      }),
      ret = opticReticleMaterials();
    const base = new graphicsSystem.THREE.Mesh(new graphicsSystem.THREE.BoxGeometry(0.06, 0.014, 0.072), mat);
    base.position.set(0, mountY + 0.007, z + 0.003);
    const riserH = Math.max(0.008, sightY - mountY - 0.028),
      riserL = new graphicsSystem.THREE.Mesh(new graphicsSystem.THREE.BoxGeometry(0.009, riserH, 0.024), mat),
      riserR = riserL.clone();
    riserL.position.set(-0.017, mountY + riserH * 0.5 + 0.002, z - 0.002);
    riserR.position.set(0.017, mountY + riserH * 0.5 + 0.002, z - 0.002);
    const frameW = 0.006,
      windowW = 0.05,
      windowH = 0.039,
      left = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.BoxGeometry(frameW, windowH + 0.006, 0.016),
        mat,
      ),
      right = left.clone(),
      top = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.BoxGeometry(windowW + 0.006, frameW, 0.016),
        mat,
      ),
      chin = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.BoxGeometry(windowW * 0.74, 0.006, 0.016),
        mat,
      );
    left.position.set(-windowW * 0.5, sightY, z - 0.014);
    right.position.set(windowW * 0.5, sightY, z - 0.014);
    top.position.set(0, sightY + windowH * 0.5, z - 0.014);
    chin.position.set(0, sightY - windowH * 0.49, z - 0.014);
    const glass = new graphicsSystem.THREE.Mesh(
      new graphicsSystem.THREE.BoxGeometry(windowW - 0.004, windowH - 0.004, 0.003),
      lens,
    );
    glass.position.set(0, sightY, z - 0.015);
    const dotGlow = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.CircleGeometry(0.0048, 18),
        ret.glow,
      ),
      dotCore = new graphicsSystem.THREE.Mesh(new graphicsSystem.THREE.CircleGeometry(0.0022, 18), ret.core);
    dotGlow.position.set(0, sightY, z - 0.017);
    dotCore.position.set(0, sightY, z - 0.0167);
    dotGlow.renderOrder = 8;
    dotCore.renderOrder = 9;
    const dial = new graphicsSystem.THREE.Mesh(
      new graphicsSystem.THREE.CylinderGeometry(0.008, 0.008, 0.01, 10),
      dark,
    );
    dial.rotation.z = Math.PI / 2;
    dial.position.set(0.034, sightY + 0.006, z - 0.006);
    const frontLip = new graphicsSystem.THREE.Mesh(
      new graphicsSystem.THREE.BoxGeometry(0.057, 0.007, 0.008),
      dark,
    );
    frontLip.position.set(0, mountY + 0.017, z - 0.034);
    g.add(base, riserL, riserR, left, right, top, chin, glass, dial, frontLip, dotGlow, dotCore);
    g.userData.aimPoint = dotCore;
    g.userData.adsPose = {
      x: 0,
      y: -sightY,
      z: Number(eyeZ) - Number(z - 0.015),
      rx: 0,
      ry: 0,
      rz: 0,
    };
    return g;
  }
  function makeHoloAttachment({ sightY = 0.15, z = -0.17, mountY = 0.12, eyeZ = -0.38 } = {}) {
    const g = new graphicsSystem.THREE.Group(),
      mat = attachmentVisualMaterial(0x171c20, 0.3, 0.47),
      dark = attachmentVisualMaterial(0x0d1114, 0.24, 0.62),
      lens = new graphicsSystem.THREE.MeshStandardMaterial({
        color: 0xa5bec4,
        roughness: 0.06,
        metalness: 0.05,
        transparent: true,
        opacity: 0.1,
        emissive: 0x13292e,
        emissiveIntensity: 0.05,
        depthWrite: false,
        side: graphicsSystem.THREE.DoubleSide,
      }),
      ret = opticReticleMaterials();
    const base = new graphicsSystem.THREE.Mesh(new graphicsSystem.THREE.BoxGeometry(0.098, 0.02, 0.102), mat);
    base.position.set(0, mountY + 0.01, z + 0.005);
    const frameW = 0.008,
      windowW = 0.086,
      windowH = 0.066,
      left = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.BoxGeometry(frameW, windowH + 0.01, 0.02),
        mat,
      ),
      right = left.clone(),
      top = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.BoxGeometry(windowW + 0.01, frameW, 0.02),
        mat,
      ),
      chin = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.BoxGeometry(windowW * 0.8, 0.008, 0.02),
        mat,
      );
    left.position.set(-windowW * 0.5, sightY, z - 0.02);
    right.position.set(windowW * 0.5, sightY, z - 0.02);
    top.position.set(0, sightY + windowH * 0.5, z - 0.02);
    chin.position.set(0, sightY - windowH * 0.48, z - 0.02);
    const guardL = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.BoxGeometry(0.01, 0.044, 0.074),
        mat,
      ),
      guardR = guardL.clone();
    guardL.position.set(-0.05, mountY + 0.038, z + 0.006);
    guardR.position.set(0.05, mountY + 0.038, z + 0.006);
    guardL.rotation.z = -0.09;
    guardR.rotation.z = 0.09;
    const glass = new graphicsSystem.THREE.Mesh(
      new graphicsSystem.THREE.BoxGeometry(windowW - 0.005, windowH - 0.005, 0.003),
      lens,
    );
    glass.position.set(0, sightY, z - 0.022);
    const ringGlow = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.RingGeometry(0.009, 0.0118, 32),
        ret.glow,
      ),
      ring = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.RingGeometry(0.0086, 0.0102, 32),
        ret.core,
      ),
      dot = new graphicsSystem.THREE.Mesh(new graphicsSystem.THREE.CircleGeometry(0.0021, 18), ret.core);
    for (const obj of [ringGlow, ring, dot]) obj.position.set(0, sightY, z - 0.024);
    ringGlow.renderOrder = 8;
    ring.renderOrder = 9;
    dot.renderOrder = 10;
    const buttonA = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.CylinderGeometry(0.005, 0.005, 0.005, 8),
        dark,
      ),
      buttonB = buttonA.clone();
    buttonA.rotation.z = buttonB.rotation.z = Math.PI / 2;
    buttonA.position.set(0.054, mountY + 0.026, z + 0.024);
    buttonB.position.set(0.054, mountY + 0.026, z + 0.008);
    const rearShelf = new graphicsSystem.THREE.Mesh(
      new graphicsSystem.THREE.BoxGeometry(0.072, 0.01, 0.026),
      dark,
    );
    rearShelf.position.set(0, mountY + 0.024, z + 0.047);
    g.add(
      base,
      guardL,
      guardR,
      left,
      right,
      top,
      chin,
      glass,
      buttonA,
      buttonB,
      rearShelf,
      ringGlow,
      ring,
      dot,
    );
    g.userData.aimPoint = dot;
    g.userData.adsPose = {
      x: 0,
      y: -sightY,
      z: Number(eyeZ) - Number(z - 0.022),
      rx: 0,
      ry: 0,
      rz: 0,
    };
    return g;
  }
  function makeCombatOptic({
    sightY = 0.15,
    z = -0.17,
    mountY = 0.12,
    eyeZ = -0.38,
    length = 0.19,
    scopeRadius = 0.037,
  } = {}) {
    const g = new graphicsSystem.THREE.Group(),
      mat = attachmentVisualMaterial(0x171b1e, 0.3, 0.48),
      dark = attachmentVisualMaterial(0x0c1012, 0.32, 0.5),
      innerMat = new graphicsSystem.THREE.MeshStandardMaterial({
        color: 0x07090b,
        roughness: 0.98,
        metalness: 0.01,
        side: graphicsSystem.THREE.BackSide,
      }),
      lensMat = new graphicsSystem.THREE.MeshStandardMaterial({
        color: 0xb9cdd2,
        roughness: 0.05,
        metalness: 0.04,
        transparent: true,
        opacity: 0.09,
        emissive: 0x102126,
        emissiveIntensity: 0.035,
        depthWrite: false,
        side: graphicsSystem.THREE.DoubleSide,
      }),
      ret = opticReticleMaterials(),
      radius = Math.max(0.026, Number(scopeRadius) || 0.037);
    const railBase = new graphicsSystem.THREE.Mesh(
      new graphicsSystem.THREE.BoxGeometry(0.07, 0.014, length * 0.68),
      mat,
    );
    railBase.position.set(0, mountY + 0.007, z + 0.01);
    const footH = Math.max(0.014, sightY - radius - (mountY + 0.014)),
      footA = new graphicsSystem.THREE.Mesh(new graphicsSystem.THREE.BoxGeometry(0.046, footH, 0.032), mat),
      footB = footA.clone();
    footA.position.set(0, mountY + 0.014 + footH * 0.5, z - length * 0.24);
    footB.position.set(0, mountY + 0.014 + footH * 0.5, z + length * 0.24);
    const body = new graphicsSystem.THREE.Mesh(
      new graphicsSystem.THREE.CylinderGeometry(radius * 0.92, radius, length, 20, 1, true),
      mat,
    );
    body.rotation.x = Math.PI / 2;
    body.position.set(0, sightY, z);
    const inner = new graphicsSystem.THREE.Mesh(
      new graphicsSystem.THREE.CylinderGeometry(radius * 0.72, radius * 0.76, length * 0.91, 20, 1, true),
      innerMat,
    );
    inner.rotation.x = Math.PI / 2;
    inner.position.copy(body.position);
    const objectiveRing = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.TorusGeometry(radius * 0.94, 0.0048, 8, 24),
        mat,
      ),
      eyeRing = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.TorusGeometry(radius * 0.82, 0.0045, 8, 24),
        mat,
      ),
      focusRing = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.TorusGeometry(radius * 0.93, 0.0036, 7, 22),
        dark,
      );
    objectiveRing.position.set(0, sightY, z - length * 0.5);
    eyeRing.position.set(0, sightY, z + length * 0.5);
    focusRing.position.set(0, sightY, z + length * 0.26);
    const front = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.CircleGeometry(radius * 0.78, 24),
        lensMat,
      ),
      rear = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.CircleGeometry(radius * 0.68, 24),
        lensMat,
      );
    front.position.set(0, sightY, z - length * 0.485);
    rear.position.set(0, sightY, z + length * 0.485);
    const topRail = new graphicsSystem.THREE.Mesh(
      new graphicsSystem.THREE.BoxGeometry(0.03, 0.01, length * 0.33),
      mat,
    );
    topRail.position.set(0, sightY + radius * 0.92, z - 0.018);
    addBakedRailRibs(topRail, {
      count: 4,
    });
    const turret = new graphicsSystem.THREE.Mesh(
      new graphicsSystem.THREE.CylinderGeometry(0.01, 0.01, 0.016, 10),
      dark,
    );
    turret.position.set(0, sightY + radius + 0.01, z);
    const sideDial = new graphicsSystem.THREE.Mesh(
      new graphicsSystem.THREE.CylinderGeometry(0.009, 0.009, 0.013, 10),
      dark,
    );
    sideDial.rotation.z = Math.PI / 2;
    sideDial.position.set(radius + 0.007, sightY, z + 0.008);
    const reticle = new graphicsSystem.THREE.Group(),
      chevron = makeChevronReticle(ret.core, {
        size: 0.008,
      }),
      centerDot = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.CircleGeometry(0.00135, 14),
        ret.core,
      );
    reticle.add(chevron, centerDot);
    for (let i = 1; i <= 4; i++) {
      const tick = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.BoxGeometry(0.006 - i * 0.0007, 0.0008, 0.0001),
        ret.core,
      );
      tick.position.set(0, -0.008 - i * 0.0054, 0);
      reticle.add(tick);
    }
    reticle.position.set(0, sightY, z + length * 0.492);
    reticle.traverse((o) => {
      if (o.isMesh) o.renderOrder = 10;
    });
    g.add(
      railBase,
      footA,
      footB,
      body,
      inner,
      objectiveRing,
      eyeRing,
      focusRing,
      front,
      rear,
      topRail,
      turret,
      sideDial,
      reticle,
    );
    g.userData.aimPoint = centerDot;
    g.userData.adsPose = {
      x: 0,
      y: -sightY,
      z: Number(eyeZ) - Number(z + length * 0.485),
      rx: 0,
      ry: 0,
      rz: 0,
    };
    return g;
  }
  function makeThermalOpticAttachment({
    sightY = 0.17,
    z = -0.12,
    mountY = 0.12,
    eyeZ = -0.4,
    length = 0.2,
    radius = 0.04,
    long = false,
  } = {}) {
    const g = makeCombatOptic({
        sightY,
        z,
        mountY,
        eyeZ,
        length,
        scopeRadius: radius,
      }),
      mat = attachmentVisualMaterial(0x252d31, 0.18, 0.6),
      dark = attachmentVisualMaterial(0x101518, 0.2, 0.68),
      sensorMat = attachmentVisualMaterial(0x647d82, 0.08, 0.28);
    const module = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.BoxGeometry(radius * 0.72, radius * 0.62, length * 0.3),
        mat,
      ),
      battery = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.BoxGeometry(radius * 0.36, radius * 0.34, length * 0.22),
        dark,
      ),
      sensor = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.CircleGeometry(radius * 0.15, 14),
        sensorMat,
      ),
      wire = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.CylinderGeometry(radius * 0.035, radius * 0.035, length * 0.22, 8),
        dark,
      );
    module.position.set(-radius * 1.22, sightY - radius * 0.08, z + length * 0.05);
    battery.position.set(-radius * 1.22, sightY - radius * 0.55, z + length * 0.06);
    sensor.rotation.y = Math.PI / 2;
    sensor.position.set(-radius * 1.59, sightY - radius * 0.06, z + length * 0.01);
    wire.rotation.x = Math.PI / 2;
    wire.position.set(-radius * 0.92, sightY - radius * 0.4, z + length * 0.1);
    g.add(module, battery, sensor, wire);
    if (long) {
      const rearPack = new graphicsSystem.THREE.Mesh(
          new graphicsSystem.THREE.BoxGeometry(radius * 0.58, radius * 0.44, length * 0.18),
          mat,
        ),
        cap = new graphicsSystem.THREE.Mesh(
          new graphicsSystem.THREE.BoxGeometry(radius * 0.42, radius * 0.28, length * 0.12),
          dark,
        );
      rearPack.position.set(radius * 1.06, sightY - radius * 0.12, z + length * 0.24);
      cap.position.set(radius * 1.05, sightY - radius * 0.47, z + length * 0.24);
      g.add(rearPack, cap);
    }
    return g;
  }
  function makeSniperScopeAttachment({ z = -0.16, y = 0.14, radius = 0.042, kind = 'precision' } = {}) {
    const opts = {
      z,
      sightY: y,
      mountY: 0.07,
      eyeZ: -0.4,
      length: kind.includes('long') ? 0.48 : 0.42,
      scopeRadius: radius,
    };
    return kind.startsWith('thermal')
      ? makeThermalOpticAttachment({
          ...opts,
          radius,
          long: kind.includes('long'),
        })
      : makeCombatOptic(opts);
  }
  function makeVerticalGrip({ z = -0.45, y = -0.12 } = {}) {
    const g = new graphicsSystem.THREE.Group(),
      mat = attachmentVisualMaterial(0x1a1f22, 0.14, 0.72),
      dark = attachmentVisualMaterial(0x0f1417, 0.18, 0.62),
      stem = new graphicsSystem.THREE.Mesh(new graphicsSystem.THREE.BoxGeometry(0.055, 0.155, 0.065), mat),
      mount = new graphicsSystem.THREE.Mesh(new graphicsSystem.THREE.BoxGeometry(0.074, 0.022, 0.094), mat),
      cap = new graphicsSystem.THREE.Mesh(new graphicsSystem.THREE.BoxGeometry(0.06, 0.016, 0.07), dark);
    mount.position.set(0, y + 0.075, z);
    stem.position.set(0, y, z);
    stem.rotation.x = -0.08;
    cap.position.set(0, y - 0.08, z);
    addBakedGripRibs(stem, {
      count: 4,
    });
    g.add(mount, stem, cap);
    return g;
  }
  function makeAngledGrip({ z = -0.45, y = -0.105 } = {}) {
    const g = new graphicsSystem.THREE.Group(),
      mat = attachmentVisualMaterial(0x20262a, 0.16, 0.68),
      dark = attachmentVisualMaterial(0x111619, 0.18, 0.6),
      mount = new graphicsSystem.THREE.Mesh(new graphicsSystem.THREE.BoxGeometry(0.086, 0.02, 0.118), mat),
      wedge = new graphicsSystem.THREE.Mesh(new graphicsSystem.THREE.BoxGeometry(0.072, 0.075, 0.108), mat),
      heel = new graphicsSystem.THREE.Mesh(new graphicsSystem.THREE.BoxGeometry(0.074, 0.018, 0.07), dark);
    mount.position.set(0, y + 0.055, z);
    wedge.position.set(0, y + 0.005, z - 0.018);
    wedge.rotation.x = -0.48;
    heel.position.set(0, y - 0.03, z + 0.03);
    heel.rotation.x = -0.48;
    addBakedGripRibs(wedge, {
      count: 3,
    });
    g.add(mount, wedge, heel);
    return g;
  }
  function makeBipodAttachment({ z = -0.6, y = -0.13, scale = 1 } = {}) {
    const g = new graphicsSystem.THREE.Group(),
      mat = attachmentVisualMaterial(0x171c1f, 0.2, 0.56),
      dark = attachmentVisualMaterial(0x0d1215, 0.24, 0.58),
      mount = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.BoxGeometry(0.06 * scale, 0.028 * scale, 0.06 * scale),
        mat,
      ),
      hinge = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.CylinderGeometry(0.015 * scale, 0.015 * scale, 0.075 * scale, 10),
        dark,
      ),
      left = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.CylinderGeometry(0.008 * scale, 0.008 * scale, 0.2 * scale, 8),
        mat,
      ),
      right = left.clone(),
      footL = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.BoxGeometry(0.036 * scale, 0.012 * scale, 0.026 * scale),
        dark,
      ),
      footR = footL.clone();
    mount.position.set(0, y + 0.1 * scale, z);
    hinge.rotation.z = Math.PI / 2;
    hinge.position.set(0, y + 0.072 * scale, z);
    left.position.set(-0.05 * scale, y, z);
    right.position.set(0.05 * scale, y, z);
    left.rotation.z = 0.19;
    right.rotation.z = -0.19;
    left.rotation.x = right.rotation.x = 0.12;
    footL.position.set(-0.068 * scale, y - 0.097 * scale, z + 0.01 * scale);
    footR.position.set(0.068 * scale, y - 0.097 * scale, z + 0.01 * scale);
    g.add(mount, hinge, left, right, footL, footR);
    return g;
  }
  function laserHousingGeometry(scale) {
    const shape = new graphicsSystem.THREE.Shape(),
      w = 0.024 * scale,
      h = 0.0175 * scale,
      c = 0.004 * scale;
    const corners = [
      [-w + c, -h],
      [w - c, -h],
      [w, -h + c],
      [w, h - c],
      [w - c, h],
      [-w + c, h],
      [-w, h - c],
      [-w, -h + c],
    ];
    shape.moveTo(...corners[0]);
    for (const p of corners.slice(1)) shape.lineTo(...p);
    shape.closePath();
    const geometry = new graphicsSystem.THREE.ExtrudeGeometry(shape, {
      depth: 0.092 * scale,
      bevelEnabled: true,
      bevelThickness: 0.003 * scale,
      bevelSize: 0.003 * scale,
      bevelSegments: 1,
      steps: 1,
    });
    geometry.translate(0, 0, -0.046 * scale);
    return geometry;
  }
  function detailLaserHousing(g, { x, y, z, scale, mat, dark }) {
    const metal = attachmentVisualMaterial(0x67706c, 0.5, 0.35),
      rubber = attachmentVisualMaterial(0x101614, 0.04, 0.88);
    const add = (geometry, material, dx, dy, dz) => {
      const mesh = new graphicsSystem.THREE.Mesh(geometry, material);
      mesh.position.set(x + dx * scale, y + dy * scale, z + dz * scale);
      g.add(mesh);
      return mesh;
    };
    const ring = add(
      new graphicsSystem.THREE.TorusGeometry(0.013 * scale, 0.0025 * scale, 6, 16),
      metal,
      0,
      0,
      -0.061,
    );
    ring.rotation.y = Math.PI;
    add(
      new graphicsSystem.THREE.BoxGeometry(0.038 * scale, 0.005 * scale, 0.039 * scale),
      rubber,
      0,
      0.022,
      0.01,
    );
    for (const side of [-1, 1]) {
      add(
        new graphicsSystem.THREE.BoxGeometry(0.002 * scale, 0.021 * scale, 0.055 * scale),
        dark,
        side * 0.027,
        0,
        0.006,
      );
      for (const dz of [-0.029, 0.032]) {
        const screw = add(
          new graphicsSystem.THREE.CylinderGeometry(0.0035 * scale, 0.0035 * scale, 0.003 * scale, 8),
          metal,
          side * 0.029,
          0,
          dz,
        );
        screw.rotation.z = Math.PI / 2;
      }
      const clamp = add(
        new graphicsSystem.THREE.CylinderGeometry(0.006 * scale, 0.006 * scale, 0.008 * scale, 10),
        metal,
        side * 0.035,
        0.029,
        0.018,
      );
      clamp.rotation.z = Math.PI / 2;
    }
    for (let i = 0; i < 3; i++)
      add(
        new graphicsSystem.THREE.BoxGeometry(0.029 * scale, 0.002 * scale, 0.002 * scale),
        mat,
        0,
        0.025,
        -0.002 + i * 0.008,
      );
    const label = add(
      new graphicsSystem.THREE.BoxGeometry(0.001 * scale, 0.008 * scale, 0.017 * scale),
      attachmentVisualMaterial(0xbbaa61, 0.08, 0.7),
      0.029,
      -0.002,
      -0.004,
    );
  }
  function makeLaserAttachment({ x = 0.035, z = -0.4, y = -0.09, scale = 1 } = {}) {
    const g = new graphicsSystem.THREE.Group(),
      mat = attachmentVisualMaterial(0x191e21, 0.22, 0.54),
      dark = attachmentVisualMaterial(0x0e1316, 0.26, 0.52),
      green = 0x39ff70,
      lensMat = new graphicsSystem.THREE.MeshBasicMaterial({
        color: green,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        toneMapped: false,
      }),
      beamMat = new graphicsSystem.THREE.MeshBasicMaterial({
        color: green,
        transparent: true,
        opacity: 0.34,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
        blending: graphicsSystem.THREE.AdditiveBlending,
      }),
      coreMat = new graphicsSystem.THREE.MeshBasicMaterial({
        color: 0xb9ffd0,
        transparent: true,
        opacity: 0.78,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
        blending: graphicsSystem.THREE.AdditiveBlending,
      }),
      body = new graphicsSystem.THREE.Mesh(laserHousingGeometry(scale), mat),
      mount = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.BoxGeometry(0.068 * scale, 0.018 * scale, 0.07 * scale),
        dark,
      ),
      bezel = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.CylinderGeometry(0.014 * scale, 0.014 * scale, 0.016 * scale, 12),
        dark,
      ),
      lens = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.CircleGeometry(0.01 * scale, 14),
        lensMat,
      ),
      beam = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.CylinderGeometry(0.0024 * scale, 0.0024 * scale, 1, 6, 1, true),
        beamMat,
      ),
      core = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.CylinderGeometry(0.0009 * scale, 0.0009 * scale, 1, 5, 1, true),
        coreMat,
      ),
      emitter = new graphicsSystem.THREE.Vector3(x, y, z - 0.061 * scale);
    body.position.set(x, y, z);
    mount.position.set(x, y + 0.029 * scale, z + 0.012 * scale);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.copy(emitter).add(new graphicsSystem.THREE.Vector3(0, 0, 0.008 * scale));
    lens.position.copy(emitter);
    lens.rotation.y = Math.PI;
    detailLaserHousing(g, {
      x,
      y,
      z,
      scale,
      mat,
      dark,
    });
    beam.rotation.x = core.rotation.x = Math.PI / 2;
    beam.renderOrder = core.renderOrder = 35;
    beam.userData.previewSkip = true;
    core.userData.previewSkip = true;
    g.userData.laserBeam = {
      beam,
      core,
      emitter,
      maxLength: 24,
      length: 24,
      nextRaycastAt: 0,
    };
    g.add(body, mount, bezel, lens, beam, core);
    setLaserBeamLength(g, 24);
    return g;
  }
  function setLaserBeamLength(visual, length) {
    const data = visual?.userData?.laserBeam;
    if (!data) return;
    const len = Math.max(0.04, Math.min(data.maxLength || 24, Number(length) || 0)),
      emitter = data.emitter;
    data.length = len;
    for (const mesh of [data.beam, data.core]) {
      mesh.scale.y = len;
      mesh.position.set(emitter.x, emitter.y, emitter.z - len * 0.5);
    }
  }
  function updateLaserAttachmentBeam(visual, now = performance.now(), raycastInterval = 0) {
    const data = visual?.userData?.laserBeam;
    if (!data || !visual.visible || !graphicsSystem.worldRoot) return;
    if (now >= data.nextRaycastAt) {
      laserRaycaster = laserRaycaster || new graphicsSystem.THREE.Raycaster();
      laserWorldOrigin = laserWorldOrigin || new graphicsSystem.THREE.Vector3();
      laserWorldDirection = laserWorldDirection || new graphicsSystem.THREE.Vector3();
      laserWorldQuaternion = laserWorldQuaternion || new graphicsSystem.THREE.Quaternion();
      visual.localToWorld(laserWorldOrigin.copy(data.emitter));
      visual.getWorldQuaternion(laserWorldQuaternion);
      laserWorldDirection.set(0, 0, -1).applyQuaternion(laserWorldQuaternion).normalize();
      laserRaycaster.set(laserWorldOrigin, laserWorldDirection);
      laserRaycaster.near = 0.02;
      laserRaycaster.far = data.maxLength;
      const hit = laserRaycaster.intersectObject(graphicsSystem.worldRoot, true)[0],
        distance = hit ? Math.max(0.04, hit.distance - 0.012) : data.maxLength;
      setLaserBeamLength(visual, distance);
      data.nextRaycastAt = now + Math.max(0, raycastInterval);
    }
  }
  function updateGameplayLaserBeams(now = performance.now()) {
    const local = [];
    for (const group of [
      graphicsSystem.pistolGroup,
      graphicsSystem.akimboLeftGroup,
      graphicsSystem.akimboRightGroup,
      graphicsSystem.assaultGroup,
      graphicsSystem.umpGroup,
      graphicsSystem.machineGunGroup,
      graphicsSystem.shotgunGroup,
      graphicsSystem.semiShotgunGroup,
      graphicsSystem.battleRifleGroup,
      graphicsSystem.sniperGroup,
      graphicsSystem.rpgGroup,
    ]) {
      const laser = group?.userData?.attachmentVisuals?.laser;
      if (laser?.visible && group.visible) local.push(laser);
    }
    for (const laser of local) updateLaserAttachmentBeam(laser, now, 0);
    for (const r of actorsSystem.remotes.values()) {
      if (!r || r.hp <= 0) continue;
      if (r.weapon === 'akimbo1887') {
        for (const gun of [r.akimboLeft, r.akimboRight]) {
          const laser = gun?.userData?.attachmentVisuals?.laser;
          if (laser?.visible && gun.visible) updateLaserAttachmentBeam(laser, now, 42);
        }
      } else {
        const gun = r[r.weapon],
          laser = gun?.userData?.attachmentVisuals?.laser;
        if (laser?.visible && gun?.visible) updateLaserAttachmentBeam(laser, now, 42);
      }
    }
  }
  function makeShellCarrier() {
    const g = new graphicsSystem.THREE.Group(),
      strap = attachmentVisualMaterial(0x202925, 0.03, 0.86),
      hull = attachmentVisualMaterial(0x764533, 0.12, 0.65),
      brass = attachmentVisualMaterial(0xb49a58, 0.65, 0.35);
    const plate = new graphicsSystem.THREE.Mesh(
      new graphicsSystem.THREE.BoxGeometry(0.012, 0.088, 0.15),
      strap,
    );
    plate.position.set(-0.069, -0.052, 0.3);
    g.add(plate);
    for (let i = 0; i < 4; i++) {
      const z = 0.244 + i * 0.036,
        caseBody = new graphicsSystem.THREE.Mesh(
          new graphicsSystem.THREE.CylinderGeometry(0.013, 0.013, 0.066, 10),
          hull,
        ),
        base = new graphicsSystem.THREE.Mesh(
          new graphicsSystem.THREE.CylinderGeometry(0.014, 0.014, 0.015, 10),
          brass,
        );
      caseBody.position.set(-0.08, -0.057, z);
      base.position.set(-0.08, -0.016, z);
      g.add(caseBody, base);
    }
    return g;
  }
  function makeFastMagBand(mag) {
    const size = new graphicsSystem.THREE.Vector3(...mag.userData.magSize),
      bottom = -size.y / 2;
    const rubber = attachmentVisualMaterial(0x232a27, 0.03, 0.88),
      rim = attachmentVisualMaterial(0x5b645c, 0.2, 0.55),
      g = new graphicsSystem.THREE.Group();
    const cuff = new graphicsSystem.THREE.Mesh(
      new graphicsSystem.THREE.BoxGeometry(size.x * 1.04, 0.02, size.z * 1.04),
      rubber,
    );
    cuff.position.y = bottom + 0.008;
    g.add(cuff);
    const plate = new graphicsSystem.THREE.Mesh(
      new graphicsSystem.THREE.BoxGeometry(size.x * 1.1, 0.008, size.z * 1.06),
      rim,
    );
    plate.position.y = bottom - 0.005;
    g.add(plate);
    const radius = Math.max(0.012, size.x * 0.28),
      loop = new graphicsSystem.THREE.Mesh(
        new graphicsSystem.THREE.TorusGeometry(radius, Math.max(0.003, size.x * 0.07), 6, 18),
        rubber,
      );
    loop.scale.x = 1.22;
    loop.position.set(0, bottom - radius * 0.78, 0);
    g.add(loop);
    g.visible = false;
    return g;
  }
  // Abstract holographic game art. These modules are visually distinct
  // from existing real-style attachment art and share the usual aim anchors.
  function makeArcadeLens({sightY,z,mountY,eyeZ},prism=false) {
    const T=graphicsSystem.THREE,g=new T.Group(),
      shell=attachmentVisualMaterial(0x293640,.16,.48),
      trim=attachmentVisualMaterial(prism?0xa891ff:0x54e0cd,.25,.4),
      clear=new T.MeshBasicMaterial({color:prism?0xc4a8ff:0x8effdf,transparent:true,opacity:.10,depthWrite:false}),
      ret=opticReticleMaterials();
    const put=(geometry,mat,x,y,zz)=>{const a=new T.Mesh(geometry,mat);a.position.set(x,y,zz);g.add(a);return a;};
    put(new T.BoxGeometry(.067,.018,.080),shell,0,mountY+.009,z);
    if(prism){
      const rim=put(new T.TorusGeometry(.035,.005,6,6),trim,0,sightY,z);
      rim.rotation.z=Math.PI/6;
      const rear=put(new T.TorusGeometry(.035,.005,6,6),shell,0,sightY,z-.04);
      rear.rotation.z=Math.PI/6;
      for(let k=0;k<6;k++){
        const theta=k*Math.PI/3+Math.PI/6;
        put(new T.BoxGeometry(.012,.012,.05),shell,Math.cos(theta)*.033,sightY+Math.sin(theta)*.033,z-.02);
      }
    }else{
      // Two floating half-arcs create a distinct, open silhouette.
      for(const a of [0,Math.PI]){
        const ring=put(new T.TorusGeometry(.030,.004,6,24,Math.PI*.72),trim,0,sightY,z);
        ring.rotation.z=a+Math.PI*.15;
      }
      for(const side of [-1,1])put(new T.BoxGeometry(.008,.045,.014),shell,side*.029,sightY-.018,z);
    }
    put(new T.CircleGeometry(prism?.030:.027,24),clear,0,sightY,z-.003);
    const aim=put(new T.CircleGeometry(.0023,18),ret.core,0,sightY,z-.005);
    if(prism){
      const diamond=put(new T.RingGeometry(.006,.007,4),ret.core,0,sightY,z-.0055);
      diamond.rotation.z=Math.PI/4;
    }
    aim.renderOrder=10;
    g.userData.aimPoint=aim;
    g.userData.adsPose={x:0,y:-sightY,z:Number(eyeZ)-Number(z-.003),rx:0,ry:0,rz:0};
    return g;
  }
  function makeArcadeCell(mag,surge=false) {
    const T=graphicsSystem.THREE,g=new T.Group(),[w,h,d]=mag.userData.magSize,
      shell=attachmentVisualMaterial(0x313b45,.2,.58),
      glow=new T.MeshBasicMaterial({color:surge?0xff975b:0x50ddf2});
    const put=(geo,mat,x,y,z)=>{const a=new T.Mesh(geo,mat);a.position.set(x,y,z);g.add(a);};
    // The visible pod is an arcade power cell, not firearm internals.
    for(const side of [-1,1]){
      put(new T.BoxGeometry(w*.24,h*.55,d*.55),shell,side*w*.62,-h*.08,0);
      if(surge){
        for(let i=0;i<3;i++)put(new T.BoxGeometry(w*.035,h*.11,d*.35),glow,side*w*.75,h*(i*.15-.21),0);
      }else{
        for(let i=0;i<2;i++)put(new T.BoxGeometry(w*.04,h*.38,d*.11),glow,side*w*.75,-h*.08,(i-.5)*d*.27);
      }
    }
    g.visible=false;
    return g;
  }
  function makeArcadeModule({z,y},dash=false){
    const T=graphicsSystem.THREE,g=new T.Group(),
      shell=attachmentVisualMaterial(0x27313e,.2,.48),
      glow=new T.MeshBasicMaterial({color:dash?0xf9d35f:0x61e3aa});
    const put=(geo,mat,x,yy,zz)=>{const a=new T.Mesh(geo,mat);a.position.set(x,yy,zz);g.add(a);return a;};
    put(new T.BoxGeometry(.075,.02,.09),shell,0,y+.028,z);
    if(dash){
      for(const side of [-1,1]){
        const a=put(new T.BoxGeometry(.022,.053,.095),shell,side*.032,y,z);a.rotation.z=side*.25;
        const strip=put(new T.BoxGeometry(.008,.038,.067),glow,side*.046,y,z);strip.rotation.z=side*.25;
      }
    }else{
      const drum=put(new T.CylinderGeometry(.031,.031,.082,8),shell,0,y,z);drum.rotation.x=Math.PI/2;
      const a=put(new T.TorusGeometry(.030,.003,6,8),glow,0,y,z-.04);a.rotation.z=Math.PI/8;
      put(new T.BoxGeometry(.012,.009,.045),glow,0,y-.029,z);
    }
    return g;
  }
  function setupWeaponAttachmentVisuals(group, weapon, opts = {}) {
    if (!group) return;
    const flash = opts.flash || null,
      muzzle = opts.muzzle
        ? {
            x: Number(opts.muzzle.x) || 0,
            y: Number(opts.muzzle.y) || 0,
            z: Number(opts.muzzle.z) || 0,
          }
        : flash
          ? {
              x: flash.position.x,
              y: flash.position.y,
              z: flash.position.z,
            }
          : null;
    group.userData.attachmentWeapon = weapon;
    group.userData.attachmentFlash = flash;
    group.userData.attachmentBaseFlash = flash ? flash.position.clone() : null;
    group.userData.attachmentMuzzle = muzzle;
    group.userData.attachmentMagazine = opts.mag || null;
    group.userData.attachmentStockBaseParts = (opts.stockBaseParts || []).filter(Boolean);
    group.userData.attachmentBipodBaseParts = (opts.bipodBaseParts || []).filter(Boolean);
    if (opts.redDot) registerAttachmentVisual(group, 'redDot', makeRedDotAttachment(opts.redDot));
    if (opts.riftLens) registerAttachmentVisual(group,'riftLens',makeArcadeLens(opts.riftLens));
    if (opts.prismLens) registerAttachmentVisual(group,'prismLens',makeArcadeLens(opts.prismLens,true));
    if (opts.relayModule) registerAttachmentVisual(group,'relayModule',makeArcadeModule(opts.relayModule));
    if (opts.dashModule) registerAttachmentVisual(group,'dashModule',makeArcadeModule(opts.dashModule,true));
    if(opts.mag?.userData?.magSize){
      for(const id of ['tempoCell','surgeCell'])if(opts[id]){
        const cell=makeArcadeCell(opts.mag,id==='surgeCell');
        (group.userData.attachmentVisuals ||= {})[id]=cell;
        opts.mag.add(cell);
      }
    }
    if (opts.holoSight) registerAttachmentVisual(group, 'holoSight', makeHoloAttachment(opts.holoSight));
    if (opts.combatOptic) registerAttachmentVisual(group, 'combatOptic', makeCombatOptic(opts.combatOptic));
    for (const id of ['precisionScope6x', 'longRangeScope8x'])
      if (opts[id]) registerAttachmentVisual(group, id, makeSniperScopeAttachment(opts[id]));
    for (const id of ['thermalScope4x', 'thermalScope6x'])
      if (opts[id])
        registerAttachmentVisual(
          group,
          id,
          weaponFamily(weapon) === 'sniper' ? makeSniperScopeAttachment(opts[id]) : makeThermalOpticAttachment(opts[id]),
        );
    if (opts.suppressor && muzzle)
      registerAttachmentVisual(
        group,
        'suppressor',
        makeMuzzleAttachment({
          ...opts.suppressor,
          muzzle,
          ported: false,
        }),
      );
    if (opts.compensator && muzzle)
      registerAttachmentVisual(
        group,
        'compensator',
        makeMuzzleAttachment({
          ...opts.compensator,
          muzzle,
          ported: true,
        }),
      );
    if (opts.shotgunChoke && muzzle)
      registerAttachmentVisual(
        group,
        'shotgunChoke',
        makeMuzzleAttachment({
          ...opts.shotgunChoke,
          muzzle,
          ported: false,
        }),
      );
    if (opts.verticalGrip)
      registerAttachmentVisual(group, 'verticalGrip', makeVerticalGrip(opts.verticalGrip));
    if (opts.angledGrip) registerAttachmentVisual(group, 'angledGrip', makeAngledGrip(opts.angledGrip));
    if (opts.bipod && !group.userData.attachmentBipodBaseParts.length)
      registerAttachmentVisual(group, 'bipod', makeBipodAttachment(opts.bipod));
    if (opts.laser) registerAttachmentVisual(group, 'laser', makeLaserAttachment(opts.laser));
    if(opts.fmj && opts.mag) {
      const g=new graphicsSystem.THREE.Group(), size=opts.mag.userData.magSize;
      const mark=new graphicsSystem.THREE.Mesh(new graphicsSystem.THREE.BoxGeometry(size[0]*1.03,size[1]*.12,size[2]*1.03),
        attachmentVisualMaterial(0xa17b35,.2,.65));
      mark.position.y=-size[1]*.26;
      g.add(mark);g.visible=false;opts.mag.add(g);
      group.userData.attachmentVisuals=group.userData.attachmentVisuals||{};
      group.userData.attachmentVisuals.fmj=g;
    }
    if (opts.fastMag) {
      if (opts.mag) {
        const band = makeFastMagBand(opts.mag);
        group.userData.attachmentVisuals = group.userData.attachmentVisuals || {};
        group.userData.attachmentVisuals.fastMag = band;
        opts.mag.add(band);
      } else registerAttachmentVisual(group, 'fastMag', makeShellCarrier());
    }
  }
  function syncWeaponAttachmentVisuals(group, weapon, attachments) {
    if (!group) return;
    if(weapon==='soccerBall'){
      const foot=normalizeWeaponAttachments(weapon,attachments).foot;
      for(const [id,obj] of Object.entries(group.userData.attachmentVisuals||{}))obj.visible=id===(foot||'plain');
      return;
    }
    const normalized = normalizeWeaponAttachments(weapon, attachments),
      visuals = group.userData.attachmentVisuals || {};
    for (const [id, obj] of Object.entries(visuals))
      obj.visible = weaponHasAttachment(weapon, normalized, id);
    const opticId = String(normalized.optic || '');
    group.userData.aimHeight = -visuals[opticId]?.userData?.adsPose?.y || 0;
    for (const part of group.userData.ironSightParts || []) part.visible = !opticId;
    const view = group.userData.componentView,
      muzzleDeltaZ = view ? selectWeaponComponents(view, normalized) : 0;
    if (view?.scope) view.scope.visible = false;
    for (const part of group.userData.attachmentBipodBaseParts || []) {
      part.visible = true;
      part.rotation.x = weaponHasAttachment(weapon, normalized, 'bipod') ? 0 : -1.35;
    }
    if (view?.barrelSet)
      group.userData.attachmentBarrel = {
        mesh: (view.barrelSet[normalized.barrel] || view.barrelSet.standard).mesh,
      };
    for (const part of group.userData.frontSightParts || [])
      part.position.z = part.userData.baseSightZ + muzzleDeltaZ;
    if (view?.sight && group.userData.adsSightTip)
      group.userData.adsSightTip.z = view.sight.frontZ + muzzleDeltaZ;
    // A hand grips the selected foregrip instead of passing through it.
    const left = group.userData.fpLeftGrip;
    if (left && view?.hands?.left && !view.hands.left.parent) {
      left.position.set(...view.hands.left.position);
      if (normalized.underbarrel === 'verticalGrip')
        left.position.set(-0.018, view.mount.handY - 0.078, view.mount.handZ);
      else if (normalized.underbarrel === 'angledGrip')
        left.position.set(-0.018, view.mount.handY - 0.045, view.mount.handZ);
    }
    for (const id of ['suppressor', 'compensator', 'shotgunChoke'])
      if (visuals[id]) visuals[id].position.z = muzzleDeltaZ;
    const flash = group.userData.attachmentFlash,
      baseFlash = group.userData.attachmentBaseFlash;
    if (flash && baseFlash) {
      flash.position.copy(baseFlash);
      flash.position.z += muzzleDeltaZ;
      const activeMuzzleId = weaponHasAttachment(weapon, normalized, 'suppressor')
        ? 'suppressor'
        : weaponHasAttachment(weapon, normalized, 'compensator')
          ? 'compensator'
          : weaponHasAttachment(weapon, normalized, 'shotgunChoke')
            ? 'shotgunChoke'
            : '';
      flash.userData.suppressed = activeMuzzleId === 'suppressor';
      const visual = activeMuzzleId ? visuals[activeMuzzleId] : null,
        tip = visual?.userData?.muzzleTip;
      if (tip) {
        flash.position.copy(tip);
        flash.position.add(visual.position);
      }
    }
  }
  function syncLocalAttachmentVisuals() {
    const loadout = replaysSystem.replayPlayback?.actor || loadoutSystem.selectedLoadout();
    for (const weapon of WEAPON_ORDER) {
      const attachments = loadoutSystem.attachmentsForWeapon(weapon, loadout);
      if (weapon === 'akimbo1887') {
        for (const group of [graphicsSystem.akimboLeftGroup, graphicsSystem.akimboRightGroup])
          if (group) syncWeaponAttachmentVisuals(group, weapon, attachments);
        continue;
      }
      const group = activeFirstPersonWeaponGroup(weapon);
      if (group) syncWeaponAttachmentVisuals(group, weapon, attachments);
    }
  }
  function addViewAnchor(root, key, parent, position, rotation = [0, 0, 0]) {
    const anchor = new graphicsSystem.THREE.Object3D(),
      host = parent || root;
    anchor.position.set(position[0], position[1], position[2]);
    anchor.rotation.set(rotation[0] || 0, rotation[1] || 0, rotation[2] || 0);
    host.add(anchor);
    root.userData[key] = anchor;
    return anchor;
  }
  function registerWeaponHandAnchors(root, { right, left, reloadLeft, reloadRight } = {}) {
    if (right) addViewAnchor(root, 'fpRightGrip', right.parent || root, right.position, right.rotation);
    if (left) addViewAnchor(root, 'fpLeftGrip', left.parent || root, left.position, left.rotation);
    if (reloadLeft)
      addViewAnchor(
        root,
        'fpReloadLeft',
        reloadLeft.parent || root,
        reloadLeft.position,
        reloadLeft.rotation,
      );
    if (reloadRight)
      addViewAnchor(
        root,
        'fpReloadRight',
        reloadRight.parent || root,
        reloadRight.position,
        reloadRight.rotation,
      );
  }
  function buildArsenalWeapon(weapon, scale = 1) {
    const v = createWeaponModel(graphicsSystem.THREE, weapon),
      g = v.group,
      m = v.mount;
    if(weapon==='soccerBall'){
      g.userData.attachmentVisuals=v.legs;g.userData.componentView=v;
      g.scale.setScalar(scale);
      return v;
    }
    const options = {
        flash: v.flash,
        mag: v.mag,
        barrelMesh: v.barrel,
        barrelSet: v.barrelSet,
        stockBaseParts: v.stock ? [v.stock] : [],
        bipodBaseParts: v.bipod ? [v.bipod] : [],
      };
    if (v.scope) g.userData.previewScopeParts = v.scopeParts;
    registerWeaponHandAnchors(g, v.hands);
    const optic = {
      mountY: m.y,
      z: m.z,
      eyeZ: weaponFamily(weapon) === 'pistol' ? -0.46 : -0.4,
    };
    for (const item of attachmentOptionsForWeapon(weapon)) {
      const id = item.id;
      if (id === 'riftLens' || id === 'prismLens')
        options[id] = {...optic,sightY:m.y+(id==='riftLens'?.050:.065)};
      else if(id==='relayModule'||id==='dashModule')
        options[id]={z:m.handZ-.11,y:m.handY-.055};
      else if(id==='tempoCell'||id==='surgeCell')options[id]=true;
      else if (id === 'redDot')
        options[id] = {
          ...optic,
          sightY: m.y + 0.041,
        };
      else if (id === 'holoSight')
        options[id] = {
          ...optic,
          sightY: m.y + 0.06,
        };
      else if (id === 'combatOptic')
        options[id] = {
          ...optic,
          sightY: m.y + 0.065,
          length: 0.22,
        };
      else if (item.slot === 'optic')
        options[id] =
          weaponFamily(weapon) === 'sniper'
            ? {
                z: -0.16,
                y: 0.14,
                radius: 0.042,
                kind: id.includes('thermal')
                  ? id.endsWith('6x')
                    ? 'thermal-long'
                    : 'thermal'
                  : id.includes('8x')
                    ? 'long'
                    : 'precision',
              }
            : {
                ...optic,
                sightY: m.y + 0.067,
                length: id.endsWith('6x') ? 0.24 : 0.21,
                radius: 0.039,
                long: id.endsWith('6x'),
              };
      else if (id === 'suppressor')
        options[id] = {
          radius: weaponFamily(weapon) === 'battleRifle' ? 0.045 : weaponFamily(weapon) === 'shotgun' ? 0.035 : 0.031,
          length: weaponFamily(weapon) === 'pistol' ? 0.2 : 0.27,
          overlap: 0.02,
        };
      else if (id === 'compensator' || id === 'shotgunChoke')
        options[id] = {
          radius: 0.032,
          length: 0.1,
          overlap: 0.015,
        };
      else if (id === 'laser')
        options[id] = {
          x: m.laserX ?? 0.08,
          y: m.laserY ?? -0.015,
          z: m.laserZ ?? m.handZ,
          scale: weaponFamily(weapon) === 'pistol' ? 0.78 : 1,
        };
      else if (id === 'verticalGrip')
        options[id] = {
          z: m.handZ,
          y: m.handY - 0.075,
        };
      else if (id === 'angledGrip')
        options[id] = {
          z: m.handZ,
          y: m.handY - 0.055,
        };
      else if (id === 'bipod')
        options[id] = {
          z: m.handZ - 0.16,
          y: m.handY - 0.1,
        };
      else if (id === 'fmj') options[id] = true;
      else if (id === 'fastMag')
        options[id] = {
          z: 0.26,
          y: -0.04,
          width: 0.1,
        };
    }
    setupWeaponAttachmentVisuals(g, weapon, options);
    g.userData.componentView = v;
    if (weaponFamily(weapon) === 'pistol') {
      // Both sights and the slide-mounted reflex optic reciprocate together.
      g.updateMatrixWorld(true);
      for (const part of ['redDot','riftLens'].map(id=>g.userData.attachmentVisuals?.[id]).filter(Boolean)) v.bolt.attach(part);
      for (const part of g.userData.frontSightParts || []) part.userData.baseSightZ = part.position.z;
    }
    dressProp(graphicsSystem.THREE, v);
    shareDecorations(g);
    deferHidden(g);
    for (const option of Object.values(g.userData.attachmentVisuals || {})) if (option) deferHidden(option);
    g.scale.setScalar(scale);
    for (const node of [g, ...Object.values(g.userData.attachmentVisuals || {})]) {
      const pose = node.userData.adsPose;
      if (pose) {
        pose.x *= scale;
        pose.y *= scale;
        pose.z = (pose.z + 0.4) * scale - 0.4;
      }
    }
    return v;
  }
  function activeFirstPersonWeaponGroup(weapon = playerSystem.currentWeapon) {
    return weapon === 'akimbo1887' ? null : graphicsSystem.weaponViews?.[weapon]?.group || null;
  }
  function syncLocalWeaponModel() {
    for (const [id, view] of Object.entries(graphicsSystem.weaponViews)) {
      view.group.visible = view.id === playerSystem.currentWeapon &&
        !opticsSystem.weaponHiddenForScope(view.id);
    }
    syncLocalAttachmentVisuals();
    if (lifecycleSystem.shell.owner === "pause") lobbySystem.syncPauseContext();
  }
  Object.assign(modelsSystem, {
    weaponUsesIronSights,
    updateGameplayLaserBeams,
    syncWeaponAttachmentVisuals,
    syncLocalAttachmentVisuals,
    buildArsenalWeapon,
    activeFirstPersonWeaponGroup,
    syncLocalWeaponModel,
  });
}
