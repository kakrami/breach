import { createMuzzle } from './muzzle.js?v=4.14.32';
// Shared physical models. Coordinates, component replacements and action poses
// are identical in the armory, first person, remote players and replay.
import { installWeaponIronSights } from './iron-sights.js?v=4.14.32';
import { WEAPON_SPECS, WEAPON_VARIANTS, weaponFamily } from './game-config.js?v=4.14.32';
import { createBattleRifle, battleRifleCycle, poseBattleRifle } from './battle-rifle.js?v=4.14.32';

const smooth = (p, a, b) => {
  const t = Math.max(0, Math.min(1, (p - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const pulse = (p, a, b, c, d) => smooth(p, a, b) * (1 - smooth(p, c, d));

export function createWeaponModel(T, id) {
  const variant = WEAPON_VARIANTS[id];
  if (variant) {
    const v = createWeaponModel(T, variant.family);
    v.id = id;
    v.group.name = id;
    // Independent fictional presentation kit; the inherited rig preserves
    // the working action, hand anchors, sight alignment and muzzle pose.
    const shell = new T.MeshStandardMaterial({ color: variant.palette, roughness: 0.65, metalness: 0.22 });
    shell.userData.preservePreviewTone = true;
    const accent = new T.MeshStandardMaterial({ color: variant.stripe, roughness: 0.59, metalness: 0.15 });
    accent.userData.preservePreviewTone = true;
    let panel = null;
    v.group.traverse((node) => {
      if (node.isMesh && /receiver|handguard|fore-end-shell|stock-body|slide|frame|stock-shell/.test(node.name)) {
        node.material = shell;
        if (!panel && /receiver|slide|frame/.test(node.name)) panel = node;
      }
    });
    if (panel) {
      panel.updateMatrixWorld(true);
      const bounds = new T.Box3().setFromObject(panel);
      const center = bounds.getCenter(new T.Vector3()), size = bounds.getSize(new T.Vector3());
      const count = Object.keys(WEAPON_VARIANTS).indexOf(id) % 3 + 1;
      for (const sign of [-1, 1]) {
        for (let i = 0; i < count; i++) {
          const badge = new T.Mesh(new T.BoxGeometry(0.004, Math.min(0.035, size.y * 0.30), 0.026), accent);
          badge.name = 'fictional-edition-badge';
          badge.position.copy(center);
          badge.position.x = sign > 0 ? bounds.max.x + 0.003 : bounds.min.x - 0.003;
          badge.position.z += (i - (count - 1) * 0.5) * 0.034;
          v.group.add(badge);
        }
      }
    }
    return v;
  }
  if (id === 'battleRifle') {
    const v = createBattleRifle(T);
    v.id = id;
    v.sight = {
      type: 'aperture',
      rearZ: -0.12,
      frontZ: -1.22,
      sightY: 0.232,
      rearMountY: 0.197,
      frontMountY: 0.16,
      eyeZ: -0.4,
    };
    v.hands = {
      right: { position: [0.038, -0.09, 0.17], rotation: [-0.28, -0.02, 0.06] },
      left: { position: [-0.038, -0.095, -0.53], rotation: [-0.14, 0.04, 0.02] },
      reloadLeft: { parent: v.mag, position: [-0.035, -0.025, 0], rotation: [-0.16, 0.08, 0.14] },
      reloadRight: { parent: v.bolt, position: [0.151, -0.014, 0.057], rotation: [-0.4, -0.1, 0.28] },
    };
    v.mount = { y: 0.202, z: -0.2, handZ: -0.53, handY: -0.095, laserX: 0.11 };
    v.magBase = v.mag.position.clone();
    installWeaponIronSights(T, v);
    return v;
  }
  const group = new T.Group();
  group.name = id;
  const v = { id, group },
    m = {};
  for (const [key, color, roughness, metalness] of [
    ['steel', 0x394147, 0.38, 0.68],
    ['dark', 0x20272b, 0.56, 0.36],
    ['poly', 0x343b3b, 0.84, 0.06],
    ['rubber', 0x151b1d, 0.92, 0.02],
    ['wood', 0x785037, 0.76, 0.02],
    ['tan', 0x9a8c68, 0.67, 0.18],
    ['olive', 0x606a49, 0.85, 0.04],
    ['silver', 0x879396, 0.3, 0.72],
    ['brass', 0xb99a55, 0.36, 0.66],
  ]) {
    m[key] = new T.MeshStandardMaterial({ color, roughness, metalness });
    m[key].userData.preservePreviewTone = true;
  }
  const mesh = (name, geometry, mat = m.steel, parent = group) => {
    const o = new T.Mesh(geometry, mat);
    o.name = name;
    parent.add(o);
    return o;
  };
  const box = (name, size, pos, mat = m.steel, parent = group) => {
    const o = mesh(name, new T.BoxGeometry(...size), mat, parent);
    o.position.set(...pos);
    return o;
  };
  const part = (name, pos = [0, 0, 0], parent = group) => {
    const o = new T.Group();
    o.name = name;
    o.position.set(...pos);
    parent.add(o);
    return o;
  };
  const profile = (name, points, width, mat = m.steel, parent = group, holes = []) => {
    const path = (points, Type) => {
      const s = new Type();
      points.forEach(([z, y], i) => (i ? s.lineTo(-z, y) : s.moveTo(-z, y)));
      s.closePath();
      return s;
    };
    const s = path(points, T.Shape);
    s.holes = holes.map((p) => path(p, T.Path));
    const bevel = Math.min(0.004, width * 0.09),
      g = new T.ExtrudeGeometry(s, {
        depth: width - bevel * 2,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 1,
        curveSegments: 8,
        steps: 1,
      });
    g.translate(0, 0, -(width - bevel * 2) / 2);
    g.rotateY(Math.PI / 2);
    return mesh(name, g, mat, parent);
  };
  const tube = (name, r, len, pos, mat = m.steel, parent = group, open = false) => {
    const o = mesh(name, new T.CylinderGeometry(r, r, len, 12, 1, open), mat, parent);
    o.rotation.x = Math.PI / 2;
    o.position.set(...pos);
    return o;
  };
  const ring = (name, r, t, pos, mat = m.steel, parent = group) => {
    const o = mesh(name, new T.TorusGeometry(r, t, 5, 16), mat, parent);
    o.position.set(...pos);
    return o;
  };
  const ribs = (parent, z0, z1, y, width, n = 8) => {
    for (let i = 0; i < n; i++)
      box('rail-tooth', [width, 0.008, 0.015], [0, y, z0 + ((z1 - z0) * i) / (n - 1)], m.dark, parent);
  };
  const pins = (z, y, width = 0.18, parent = group) => {
    for (const x of [-1, 1]) {
      const o = mesh('receiver-pin', new T.CylinderGeometry(0.007, 0.007, 0.003, 8), m.silver, parent);
      o.rotation.z = Math.PI / 2;
      o.position.set(x * (width / 2 + 0.002), y, z);
    }
  };
  const vents = (parent, z0, z1, y, width, n = 6) => {
    for (const side of [-1, 1])
      for (let i = 0; i < n; i++)
        box(
          'cooling-slot',
          [0.002, 0.026, 0.034],
          [side * (width / 2 + 0.001), y, z0 + ((z1 - z0) * i) / (n - 1)],
          m.rubber,
          parent,
        );
  };
  const grip = (z = 0.02, mat = m.poly) => {
    const g = profile(
      'pistol-grip',
      [
        [z - 0.055, -0.04],
        [z + 0.06, -0.035],
        [z + 0.125, -0.245],
        [z + 0.005, -0.255],
      ],
      0.105,
      mat,
    );
    for (let i = 0; i < 5; i++)
      box('grip-checkering', [0.108, 0.009, 0.085], [0, -0.11 - i * 0.025, z + 0.035 + i * 0.008], m.dark, g);
    return g;
  };
  const guard = (z = 0.02) =>
    profile(
      'trigger-guard',
      [
        [z - 0.14, -0.035],
        [z + 0.025, -0.035],
        [z + 0.018, -0.135],
        [z - 0.11, -0.137],
      ],
      0.025,
      m.dark,
      group,
      [
        [
          [z - 0.109, -0.059],
          [z - 0.09, -0.111],
          [z - 0.005, -0.109],
          [z + 0.001, -0.059],
        ],
      ],
    );
  const trigger = (z = 0.0) => {
    profile(
      'trigger',
      [
        [z - 0.006, -0.052],
        [z - 0.028, -0.08],
        [z - 0.012, -0.11],
        [z + 0.001, -0.095],
        [z + 0.007, -0.054],
      ],
      0.018,
      m.steel,
    );
  };
  const stock = (kind = 'solid', mat = m.poly, start = 0.1, end = 0.6) => {
    const g = part('stock');
    const outer = [
      [start, 0.04],
      [end - 0.03, 0.045],
      [end, -0.19],
      [end - 0.05, -0.22],
      [start + 0.16, -0.12],
      [start, -0.045],
    ];
    profile(
      'buttstock',
      outer,
      0.13,
      mat,
      g,
      kind === 'skeleton'
        ? [
            [
              [start + 0.1, 0.005],
              [start + 0.18, -0.075],
              [end - 0.07, -0.148],
              [end - 0.1, 0.001],
            ],
          ]
        : [],
    );
    box('recoil-pad', [0.145, 0.22, 0.027], [0, -0.09, end], m.rubber, g);
    v.stock = g;
    v.stockSet = { standard: g };
    for (const [key, length] of [
      ['lightweightStock', end - 0.06],
      ['fullStock', end + 0.035],
      ['compactStock', end - 0.17],
    ]) {
      const q = part(key),
        w = key === 'fullStock' ? 0.15 : 0.12;
      if (key === 'fullStock')
        profile(
          'stock-shell',
          [
            [start, 0.035],
            [length - 0.04, 0.055],
            [length, -0.175],
            [length - 0.06, -0.21],
            [start + 0.05, -0.09],
          ],
          w,
          mat,
          q,
        );
      else {
        for (const y of [0.016, -0.065])
          tube('stock-brace', 0.012, length - start, [0, y, (length + start) / 2], m.steel, q);
        box('stock-cheek', [0.09, 0.042, 0.13], [0, 0.034, length - 0.1], mat, q);
      }
      box('butt-pad', [w, 0.2, 0.032], [0, -0.07, length], m.rubber, q);
      q.visible = false;
      v.stockSet[key] = q;
    }
    return g;
  };
  const magazine = (pos, w, h, d, { curve = 0, mat = m.dark, boxFed = false } = {}) => {
    const g = part('magazine', pos);
    v.mag = g;
    v.magBase = g.position.clone();
    g.userData.magSize = [w, h, d];
    v.magSet = {};
    for (const [key, extra] of [
      ['standard', 0],
      ['extendedMag', boxFed ? 0.07 : h * 0.38],
    ]) {
      const q = part(key, [0, 0, 0], g),
        bottom = -h / 2 - extra,
        top = h / 2;
      profile(
        boxFed ? 'ammunition-box' : 'magazine-body',
        [
          [-d / 2, top],
          [d / 2, top],
          [d / 2 + curve, bottom + 0.025],
          [d / 2 + curve - 0.02, bottom],
          [-d / 2 + curve, bottom],
          [-d / 2 + 0.01, top - 0.035],
        ],
        w,
        mat,
        q,
      );
      box('magazine-floor', [w + 0.008, 0.015, d + 0.014], [0, bottom - 0.002, curve], m.rubber, q);
      for (const side of [-1, 1])
        for (let i = 0; i < (boxFed ? 2 : 3); i++)
          box(
            'pressed-channel',
            [0.003, h * 0.72 + extra, 0.012],
            [side * (w / 2 + 0.002), -extra / 2, -d * 0.28 + i * d * 0.28 + curve * 0.45],
            m.steel,
            q,
          );
      q.visible = !extra;
      v.magSet[key] = q;
    }
    return g;
  };
  const barrel = (rear, front, y = 0.025, r = 0.023, { long = false, short = false, heavy = false } = {}) => {
    v.barrelSet = {};
    for (const [key, length, radius] of [
      ['standard', rear - front, r],
      ...(long ? [['shotgunLongBarrel', (rear - front) * 1.2, r * 1.03]] : []),
      ...(short ? [['shortBarrel', (rear - front) * 0.76, r]] : []),
      ...(heavy ? [['heavyBarrel', (rear - front) * 1.16, r * 1.24]] : []),
    ]) {
      const g = part(key + '-barrel'),
        tip = rear - length,
        b = tube('barrel', radius, length, [0, y, rear - length / 2], m.steel, g, true);
      ring('muzzle-crown', radius * 0.91, radius * 0.12, [0, y, tip], m.dark, g);
      ring('chamber-collar', radius * 1.1, 0.006, [0, y, rear - 0.025], m.dark, g);
      g.visible = key === 'standard';
      v.barrelSet[key] = { mesh: g, front: tip };
      if (key === 'standard') v.barrel = g;
    }
    v.muzzle = [0, y, front - 0.012];
    return v.barrel;
  };
  const action = (pos, travel = 0.06) => {
    const g = part('bolt-carrier', pos);
    box('bolt-face', [0.019, 0.036, 0.09], [0, 0, 0], m.silver, g);
    tube('charging-handle', 0.01, 0.047, [0.023, -0.005, 0.025], m.dark, g).rotation.z = Math.PI / 2;
    v.bolt = g;
    v.actionBase = g.position.clone();
    v.actionTravel = travel;
    return g;
  };
  const shell = (name, parent = group) => {
    const g = part(name, [0, 0, 0], parent);
    tube('shell-hull', 0.017, 0.064, [0, 0, 0], m.olive, g);
    tube('shell-base', 0.018, 0.016, [0, 0, 0.038], m.brass, g);
    return g;
  };
  const conventionalStock = (mat = m.wood) => {
    v.stock = part('wood-stock');
    profile(
      'stock-body',
      [
        [0.06, -0.02],
        [0.26, 0.016],
        [0.57, 0.0],
        [0.61, -0.21],
        [0.53, -0.25],
        [0.23, -0.105],
        [0.14, -0.17],
        [0.045, -0.09],
      ],
      0.125,
      mat,
      v.stock,
    );
    box('butt-pad', [0.137, 0.225, 0.025], [0, -0.115, 0.605], m.rubber, v.stock);
  };

  if (id === 'pistol') {
    const slide = part('slide', [0, 0.055, -0.11]);
    profile(
      'slide-shell',
      [
        [-0.295, -0.048],
        [-0.31, 0.022],
        [-0.284, 0.055],
        [0.205, 0.055],
        [0.23, 0.035],
        [0.23, -0.045],
      ],
      0.164,
      m.steel,
      slide,
    );
    for (const side of [-1, 1])
      for (let i = 0; i < 6; i++)
        box('slide-serration', [0.003, 0.074, 0.006], [side * 0.084, 0.002, 0.12 + i * 0.012], m.dark, slide);
    box('ejection-port', [0.092, 0.003, 0.09], [0.018, 0.057, -0.036], m.rubber, slide);
    box('barrel-hood', [0.073, 0.004, 0.062], [0.013, 0.059, -0.046], m.silver, slide);
    profile(
      'polymer-frame',
      [
        [-0.36, -0.01],
        [-0.36, -0.06],
        [-0.14, -0.06],
        [-0.11, -0.09],
        [0.075, -0.09],
        [0.13, -0.035],
        [0.105, 0.025],
        [-0.15, 0.025],
      ],
      0.146,
      m.poly,
    );
    barrel(-0.19, -0.435, 0.047, 0.024);
    grip(0.015);
    guard(0.035);
    trigger(0.01);
    magazine([0, -0.16, 0.06], 0.085, 0.19, 0.105);
    v.mag.rotation.x = -0.3;
    v.bolt = slide;
    v.actionBase = slide.position.clone();
    v.actionTravel = 0.084;
    v.sight = {
      type: 'pistol',
      rearZ: 0.075,
      frontZ: -0.365,
      sightY: 0.137,
      rearMountY: 0.11,
      frontMountY: 0.11,
      eyeZ: -0.46,
    };
    v.mount = { y: 0.112, z: -0.02, handZ: -0.045, handY: -0.085, laserX: 0, laserZ: -0.27, laserY: -0.1 };
    v.hands = {
      right: { position: [0.026, -0.165, 0.048], rotation: [-0.3, -0.04, 0.04] },
      left: { position: [-0.05, -0.115, -0.012], rotation: [-0.34, 0.1, 0.2] },
    };
  } else if (id === 'akimbo1887' || id === 'shotgun') {
    const lever = id === 'akimbo1887';
    profile(
      'receiver',
      [
        [-0.32, 0.085],
        [-0.16, 0.096],
        [0.11, 0.062],
        [0.12, -0.05],
        [0.045, -0.09],
        [-0.27, -0.075],
      ],
      0.155,
      m.steel,
    );
    box('ejection-opening', [0.003, 0.056, 0.14], [0.08, 0.026, -0.14], m.rubber);
    pins(-0.24, -0.045, 0.16);
    pins(0.025, 0.015, 0.16);
    barrel(-0.26, lever ? -1.1 : -1.24, 0.036, 0.026, { long: true });
    tube('magazine-tube', 0.019, lever ? 0.76 : 0.86, [0, -0.019, lever ? -0.64 : -0.69], m.dark);
    conventionalStock();
    if (lever) {
      const light = part('compact-wood-stock');
      profile(
        'short-stock',
        [
          [0.06, -0.02],
          [0.24, 0.01],
          [0.44, -0.005],
          [0.46, -0.14],
          [0.39, -0.17],
          [0.22, -0.1],
          [0.14, -0.17],
          [0.045, -0.09],
        ],
        0.105,
        m.wood,
        light,
      );
      box('butt-pad', [0.12, 0.15, 0.023], [0, -0.07, 0.46], m.rubber, light);
      light.visible = false;
      v.stockSet = { standard: v.stock, lightweightStock: light };
    }
    v.pump = part(lever ? 'fore-end' : 'pump', [0, -0.024, -0.46]);
    profile(
      'fore-end-shell',
      [
        [-0.15, 0.051],
        [0.15, 0.051],
        [0.16, -0.022],
        [0.13, -0.059],
        [-0.12, -0.059],
        [-0.16, -0.021],
      ],
      0.123,
      m.wood,
      v.pump,
    );
    for (let i = 0; i < 8; i++)
      box('fore-end-groove', [0.126, 0.064, 0.005], [0, -0.009, -0.119 + i * 0.034], m.dark, v.pump);
    guard(0.045);
    trigger(0.018);
    if (lever) {
      v.lever = part('lever', [0, -0.06, 0.07]);
      profile(
        'lever-loop',
        [
          [-0.2, -0.007],
          [0.025, -0.006],
          [0.025, -0.075],
          [-0.1, -0.104],
          [-0.19, -0.068],
        ],
        0.027,
        m.dark,
        v.lever,
        [
          [
            [-0.172, -0.022],
            [-0.165, -0.053],
            [-0.096, -0.081],
            [0.006, -0.06],
            [0.006, -0.022],
          ],
        ],
      );
      box('hammer', [0.035, 0.045, 0.028], [0, 0.08, 0.094], m.dark);
    } else action([0.08, 0.026, -0.13], 0.135);
    v.shell = shell('loading-shell');
    v.shell.visible = false;
    v.sight = {
      type: 'bead',
      rearZ: 0.02,
      frontZ: lever ? -0.98 : -1.08,
      sightY: 0.118,
      rearMountY: 0.074,
      frontMountY: 0.06,
      eyeZ: -0.42,
    };
    v.mount = { y: 0.099, z: -0.13, handZ: -0.46, handY: -0.04, laserX: 0.076 };
    v.hands = {
      right: { position: [0.025, -0.09, 0.135], rotation: [-0.3, -0.03, 0.04] },
      left: { parent: v.pump, position: [-0.025, -0.025, 0], rotation: [-0.12, 0.04, 0.02] },
      reloadLeft: { parent: v.shell, position: [-0.023, 0, 0], rotation: [-0.6, 0.08, 0.15] },
    };
    if (lever) {
      v.hands.left = { position: [0, -0.09, 0.135], rotation: [-0.3, 0.03, -0.04] };
      v.hands.right = { position: [0, -0.09, 0.135], rotation: [-0.3, -0.03, 0.04] };
      v.hands.reloadRight = { parent: v.shell, position: [0.023, 0, 0], rotation: [-0.6, -0.08, -0.15] };
    }
  } else if (
    id === 'assault' ||
    id === 'ump' ||
    id === 'machineGun' ||
    id === 'semiShotgun' ||
    id === 'sniper'
  ) {
    const scar = id === 'assault',
      ump = id === 'ump',
      mg = id === 'machineGun',
      saiga = id === 'semiShotgun',
      svd = id === 'sniper',
      w = mg ? 0.21 : ump ? 0.175 : 0.165,
      front = ump ? -0.47 : mg ? -0.78 : saiga ? -0.64 : svd ? -0.72 : -0.68,
      skin = scar ? m.tan : mg ? m.olive : svd ? m.wood : m.poly;
    profile(
      'receiver',
      [
        [-0.43, 0.097],
        [0.04, 0.097],
        [0.12, 0.051],
        [0.11, -0.061],
        [-0.13, -0.076],
        [-0.4, -0.052],
      ],
      w,
      scar ? m.tan : m.steel,
    );
    const hand = profile(
      'handguard',
      [
        [front, 0.047],
        [-0.39, 0.058],
        [-0.38, -0.064],
        [front + 0.015, -0.064],
      ],
      w * 0.88,
      skin,
    );
    vents(group, front + 0.055, -0.44, 0.012, w * 0.88, ump ? 3 : 6);
    pins(-0.32, -0.024, w);
    pins(0.036, 0.01, w);
    // Raised side rails leave the bolt face and ejection slot visually exposed.
    box('ejection-slot', [0.004, 0.051, 0.18], [w / 2 + 0.002, 0.035, -0.16], m.rubber);
    action([w / 2 + 0.007, 0.04, -0.16], svd ? 0.1 : 0.068);
    const tip = ump ? -0.76 : mg ? -1.4 : svd ? -1.34 : saiga ? -1.17 : -1.21;
    barrel(front + 0.045, tip, 0.026, mg ? 0.026 : 0.022, {
      heavy: scar || ump || mg || svd,
      short: scar || ump,
      long: saiga,
    });
    if (!ump) tube('gas-system', 0.013, Math.abs(front + 0.39), [0, 0.062, (front - 0.39) / 2], m.dark);
    if (svd) {
      v.stock = part('thumbhole-stock');
      profile(
        'stock-body',
        [
          [0.08, 0.055],
          [0.55, 0.06],
          [0.63, -0.205],
          [0.55, -0.25],
          [0.1, -0.13],
        ],
        0.12,
        m.wood,
        v.stock,
        [
          [
            [0.18, 0.006],
            [0.19, -0.087],
            [0.49, -0.18],
            [0.46, -0.028],
          ],
        ],
      );
      box('cheek-rest', [0.123, 0.045, 0.22], [0, 0.083, 0.37], m.rubber, v.stock);
      box('butt-pad', [0.137, 0.235, 0.03], [0, -0.11, 0.625], m.rubber, v.stock);
    } else {
      grip(0.035);
      stock(ump ? 'skeleton' : 'solid', skin, 0.105, ump ? 0.57 : mg ? 0.67 : 0.62);
    }
    guard(0.042);
    trigger(0.018);
    if (mg) {
      magazine([-0.045, -0.19, -0.18], 0.225, 0.26, 0.245, { mat: m.olive, boxFed: true });
      v.cover = part('feed-cover', [0, 0.113, -0.43]);
      box('feed-cover-lid', [0.18, 0.028, 0.39], [0, 0, 0.195], m.dark, v.cover);
      ribs(v.cover, 0.03, 0.33, 0.017, 0.075, 10);
      v.belt = part('feed-belt', [-0.13, -0.025, -0.18]);
      for (let i = 0; i < 5; i++) {
        tube('belt-round', 0.01, 0.073, [-0.005 - i * 0.016, -i * 0.01, 0], m.brass, v.belt);
        box('belt-link', [0.018, 0.008, 0.028], [-0.005 - i * 0.016, -i * 0.01, 0.012], m.dark, v.belt);
      }
      v.bipod = part('folding-bipod', [0, -0.007, -0.8]);
      for (const x of [-1, 1]) {
        const leg = tube('bipod-leg', 0.009, 0.28, [x * 0.055, -0.12, 0.012], m.dark, v.bipod);
        leg.rotation.set(0.1, 0, x * -0.2);
        box('bipod-foot', [0.045, 0.018, 0.045], [x * 0.083, -0.25, 0.01], m.rubber, v.bipod);
      }
      const carry = part('carry-handle', [0.13, 0.09, -0.53]);
      profile(
        'handle-frame',
        [
          [-0.12, 0],
          [-0.12, 0.1],
          [0.08, 0.1],
          [0.08, 0],
        ],
        0.022,
        m.dark,
        carry,
        [
          [
            [-0.093, 0.022],
            [0.052, 0.022],
            [0.052, 0.074],
            [-0.093, 0.074],
          ],
        ],
      );
    } else {
      magazine(
        [0, ump ? -0.2 : saiga ? -0.16 : svd ? -0.13 : -0.19, ump ? -0.14 : saiga ? -0.16 : -0.17],
        ump ? 0.09 : saiga ? 0.118 : 0.102,
        ump ? 0.31 : saiga ? 0.235 : svd ? 0.18 : 0.29,
        ump ? 0.115 : saiga ? 0.18 : 0.148,
        { curve: scar ? 0.046 : saiga ? 0.065 : svd ? 0.025 : 0 },
      );
      if (!svd) {
        box('top-rail', [0.068, 0.015, Math.abs(front) + 0.07], [0, 0.11, (front + 0.01) / 2], m.dark);
        ribs(group, 0.024, front + 0.03, 0.122, 0.078, ump ? 10 : 15);
      }
    }
    if (svd) {
      const optic = part('pso-scope');
      box('side-mount', [0.024, 0.08, 0.12], [-0.09, 0.08, -0.16], m.dark, optic);
      box('scope-bridge', [0.1, 0.012, 0.025], [-0.036, 0.092, -0.27], m.dark, optic);
      box('scope-bridge', [0.1, 0.012, 0.025], [-0.036, 0.092, -0.02], m.dark, optic);
      const scope = tube('scope-tube', 0.042, 0.42, [0, 0.14, -0.16], m.dark, optic, true);
      ring('objective-ring', 0.043, 0.006, [0, 0.14, -0.37], m.dark, optic);
      ring('eyepiece', 0.043, 0.006, [0, 0.14, 0.05], m.rubber, optic);
      const lens = new T.MeshStandardMaterial({
        color: 0x9abbbd,
        roughness: 0.12,
        transparent: true,
        opacity: 0.22,
        side: T.DoubleSide,
        depthWrite: false,
      });
      mesh('scope-lens', new T.CircleGeometry(0.037, 20), lens, optic).position.set(0, 0.14, -0.365);
      tube('elevation-turret', 0.015, 0.025, [0, 0.195, -0.16], m.dark, optic).rotation.x = 0;
      v.scope = optic;
      v.scopeParts = [optic, optic, optic];
      v.mount = { y: 0.095, z: -0.16, handZ: -0.53, handY: -0.045, laserX: 0.087 };
    } else
      v.mount = {
        y: mg ? 0.153 : 0.132,
        z: mg ? -0.2 : -0.15,
        handZ: ump ? -0.42 : mg ? -0.63 : saiga ? -0.53 : -0.55,
        handY: -0.064,
        laserX: w / 2 + 0.018,
      };
    v.sight = {
      type: 'aperture',
      rearZ: 0.018,
      frontZ: front + 0.025,
      sightY: mg ? 0.194 : 0.172,
      rearMountY: mg ? 0.14 : svd ? 0.097 : 0.124,
      frontMountY: 0.065,
      eyeZ: -0.4,
    };
    v.hands = {
      right: { position: [0.025, -0.15, svd ? 0.15 : 0.055], rotation: [-0.28, -0.03, 0.05] },
      left: { position: [-0.03, -0.06, v.mount.handZ], rotation: [-0.14, 0.04, 0.02] },
      reloadRight: { parent: v.bolt, position: [0.03, 0, 0.018], rotation: [-0.35, -0.1, 0.18] },
    };
  } else if (id === 'grenadeLauncher') {
    conventionalStock();
    profile(
      'breech-receiver',
      [
        [-0.21, 0.094],
        [0.1, 0.065],
        [0.12, -0.065],
        [-0.21, -0.07],
      ],
      0.14,
      m.steel,
    );
    guard(0.04);
    trigger(0.015);
    v.hinge = part('break-action', [0, -0.052, -0.21]);
    tube('launcher-barrel', 0.064, 0.68, [0, 0.065, -0.34], m.dark, v.hinge, true);
    ring('launcher-muzzle', 0.059, 0.008, [0, 0.065, -0.68], m.steel, v.hinge);
    profile(
      'wood-fore-end',
      [
        [-0.35, 0.0],
        [-0.03, 0.0],
        [-0.03, -0.08],
        [-0.32, -0.08],
      ],
      0.137,
      m.wood,
      v.hinge,
    );
    v.round = part('40mm-round', [0, 0.016, -0.32]);
    tube('round-case', 0.048, 0.12, [0, 0, 0], m.brass, v.round);
    tube('round-nose', 0.047, 0.065, [0, 0, -0.07], m.olive, v.round);
    v.round.visible = false;
    v.sight = {
      rearZ: -0.12,
      frontZ: -0.82,
      sightY: 0.195,
      rearMountY: 0.094,
      frontMountY: 0.08,
      eyeZ: -0.46,
      pitch: (WEAPON_SPECS.grenadeLauncher.launchPitchDeg * Math.PI) / 180,
    };
    v.muzzle = [0, 0.013, -0.903];
    v.mount = { y: 0.11, z: -0.1, handZ: -0.46, handY: -0.11 };
    v.hands = {
      right: { position: [0.024, -0.09, 0.135], rotation: [-0.28, -0.03, 0.04] },
      left: { parent: v.hinge, position: [-0.03, -0.06, -0.27], rotation: [-0.14, 0.04, 0.02] },
      reloadLeft: { parent: v.round, position: [-0.028, -0.024, 0.02], rotation: [-0.2, 0.04, 0.1] },
    };
  } else if (id === 'rpg') {
    tube('launcher-tube', 0.06, 1.2, [0, 0.026, -0.2], m.olive, group, true);
    for (const z of [0.31, 0.22, -0.42, -0.71]) ring('tube-band', 0.062, 0.009, [0, 0.026, z], m.steel);
    const bell = mesh('rear-venturi', new T.CylinderGeometry(0.088, 0.06, 0.18, 16, 1, true), m.dark);
    bell.rotation.x = Math.PI / 2;
    bell.position.set(0, 0.026, 0.44);
    for (const side of [-1, 1]) box('heat-shield', [0.013, 0.09, 0.4], [side * 0.059, 0.017, 0.01], m.wood);
    grip(-0.04, m.wood);
    grip(-0.49, m.wood);
    guard(-0.025);
    trigger(-0.04);
    v.round = part('rocket', [0, 0.026, -0.86]);
    tube('rocket-motor', 0.033, 0.25, [0, 0, 0.01], m.dark, v.round);
    const head = mesh('warhead', new T.CylinderGeometry(0.037, 0.081, 0.19, 12), m.olive, v.round);
    head.rotation.x = Math.PI / 2;
    head.position.z = -0.16;
    const tip = mesh('warhead-ogive', new T.ConeGeometry(0.081, 0.19, 12), m.olive, v.round);
    tip.rotation.x = -Math.PI / 2;
    tip.position.z = -0.35;
    v.roundBase = v.round.position.clone();
    v.muzzle = [0, 0.026, -1.31];
    v.sight = {
      type: 'aperture',
      x: -0.084,
      rearZ: 0.07,
      frontZ: -0.63,
      sightY: 0.16,
      rearMountY: 0.09,
      frontMountY: 0.09,
      eyeZ: -0.42,
    };
    v.mount = { y: 0.105, z: -0.12, handZ: -0.49, handY: -0.17, laserX: 0.075 };
    v.hands = {
      right: { position: [0.026, -0.145, -0.005], rotation: [-0.28, -0.03, 0.05] },
      left: { position: [-0.027, -0.145, -0.46], rotation: [-0.24, 0.04, 0.02] },
      reloadLeft: { parent: v.round, position: [-0.045, 0, -0.12], rotation: [-0.14, 0.05, 0.06] },
    };
  } else throw new Error('Unknown weapon model: ' + id);
  v.sightMaterial = m.dark;
  v.flash = createMuzzle(T, mesh, id);
  v.flash.position.set(...v.muzzle);
  if (v.mag && !v.hands.reloadLeft)
    v.hands.reloadLeft = { parent: v.mag, position: [-0.036, -0.015, 0.01], rotation: [-0.14, 0.06, 0.15] };
  if (v.bolt) {
    group.userData.cyclePart = v.bolt;
    group.userData.cycleBaseZ = v.actionBase.z;
    group.userData.cycleTravel = v.actionTravel;
  }
  // The shared art pass batches surfaces after all optional parts exist.
  if (id === 'sniper') {
    v.sight.eyeZ = -0.85;
    v.scope.visible = false;
  }
  installWeaponIronSights(T, v);
  return v;
}

export function selectWeaponComponents(view, attachments = {}) {
  for (const [set, key] of [
    [view.magSet, attachments.magazine],
    [view.stockSet, attachments.stock],
  ])
    if (set) {
      const chosen = set[key] ? key : 'standard';
      for (const [id, obj] of Object.entries(set)) obj.visible = id === chosen;
    }
  const set = view.barrelSet;
  if (set) {
    const chosen = set[attachments.barrel] ? attachments.barrel : 'standard';
    for (const [id, value] of Object.entries(set)) value.mesh.visible = id === chosen;
    return set[chosen].front - set.standard.front;
  }
  return 0;
}

export function poseWeaponModel(
  view,
  { shot = 0, reload = 0, empty = false, loaded = true, cycle = null } = {},
) {
  const p = Math.max(0, Math.min(1, reload)),
    id = weaponFamily(view.id);
  if (id === 'battleRifle') {
    poseBattleRifle(view, cycle || battleRifleCycle(0, 0), p);
    return;
  }
  if (view.bolt) {
    view.bolt.position.copy(view.actionBase);
    let travel = shot;
    if (id === 'pistol' && empty) travel = Math.max(travel, 1 - smooth(p, 0.8, 0.91));
    if (p > 0 && empty) travel = Math.max(travel, pulse(p, 0.72, 0.8, 0.88, 0.96));
    view.bolt.position.z += travel * view.actionTravel;
  }
  if (view.mag) {
    const pull = pulse(p, 0.13, 0.32, 0.53, 0.76);
    view.mag.position.copy(view.magBase);
    view.mag.position.y -= pull * (id === 'machineGun' ? 0.3 : 0.27);
    view.mag.rotation.z = id === 'semiShotgun' || id === 'sniper' ? pull * -0.14 : 0;
  }
  if (view.cover) view.cover.rotation.x = -pulse(p, 0.08, 0.22, 0.76, 0.92) * 1.28;
  if (view.belt) view.belt.visible = !(p > 0.24 && p < 0.72);
  if (view.shell) {
    view.shell.visible = p > 0.13 && p < 0.84;
    const reach = smooth(p, 0.14, 0.58),
      withdraw = smooth(p, 0.72, 0.93);
    view.shell.position.set(-0.06 * (1 - reach), -0.24 + (reach - withdraw) * 0.12, -0.13);
    view.shell.rotation.x = 0.32;
  }
  if (id === 'shotgun') {
    const pump = shot;
    view.pump.position.z = -0.46 + pump * 0.135;
    if (view.bolt) view.bolt.position.z = view.actionBase.z + pump * 0.135;
  }
  if (id === 'grenadeLauncher') {
    const open = pulse(p, 0.07, 0.23, 0.74, 0.94);
    view.hinge.rotation.x = -open * 0.64;
    view.round.visible = p > 0.26 && p < 0.76;
    view.round.position.set(
      -0.035 * (1 - smooth(p, 0.3, 0.53)),
      0.02,
      -0.21 + 0.18 * (1 - smooth(p, 0.3, 0.68)),
    );
  }
  if (id === 'rpg') {
    view.round.visible = loaded || p > 0.27;
    view.round.position.copy(view.roundBase);
    view.round.position.z -= pulse(p, 0.24, 0.35, 0.61, 0.84) * 0.4;
    view.round.position.x -= pulse(p, 0.24, 0.35, 0.61, 0.84) * 0.14;
  }
}
