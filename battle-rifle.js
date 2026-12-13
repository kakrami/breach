// One model for the armory, the local weapon and other players. Forward is -Z.
export function createBattleRifle(T) {
  const group = new T.Group();
  group.name = 'battleRifle';
  const material = (color, roughness = 0.58, metalness = 0.08) =>
    new T.MeshStandardMaterial({ color, roughness, metalness });
  const orange = material(0xe87520),
    green = material(0x71bb13),
    dark = material(0x24272a, 0.72),
    rubber = material(0x101316, 0.9),
    red = material(0xaf263e),
    steel = material(0x555e63, 0.35, 0.7);
  dark.userData.preservePreviewTone = true;
  rubber.userData.preservePreviewTone = true;
  const mesh = (name, geometry, mat, parent = group) => {
    const m = new T.Mesh(geometry, mat);
    m.name = name;
    parent.add(m);
    return m;
  };
  const box = (name, size, pos, mat, parent) => {
    const m = mesh(name, new T.BoxGeometry(...size), mat, parent);
    m.position.set(...pos);
    return m;
  };
  const profile = (name, points, width, mat, bevel = 0.008) => {
    const s = new T.Shape();
    points.forEach(([z, y], i) => (i ? s.lineTo(-z, y) : s.moveTo(-z, y)));
    s.closePath();
    const g = new T.ExtrudeGeometry(s, {
      depth: width - 2 * bevel,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      steps: 1,
      curveSegments: 8,
    });
    g.translate(0, 0, -(width - 2 * bevel) / 2);
    g.rotateY(Math.PI / 2);
    return mesh(name, g, mat);
  };
  const tube = (name, radius, length, pos, mat, parent) => {
    const m = mesh(name, new T.CylinderGeometry(radius, radius, length, 16), mat, parent);
    m.rotation.x = Math.PI / 2;
    m.position.set(...pos);
    return m;
  };
  const stock = profile(
    'orange-stock',
    [
      [0.13, -0.021],
      [0.38, -0.021],
      [0.52, 0.022],
      [0.93, 0.022],
      [0.96, -0.285],
      [0.87, -0.32],
      [0.54, -0.205],
      [0.41, -0.26],
      [0.29, -0.19],
      [0.19, -0.09],
    ],
    0.145,
    orange,
    0.012,
  );
  profile(
    'rubber-butt-pad',
    [
      [0.932, 0.028],
      [0.977, 0.02],
      [0.995, -0.278],
      [0.953, -0.301],
    ],
    0.158,
    rubber,
    0.01,
  );
  // An open receiver bed, with a clear right-side ejection/handle channel.
  // The bore, bolt body and travel all share y=.042; the lowered stock wrist
  // leaves room for the bolt tail when the action is fully open.
  profile(
    'orange-receiver-bed',
    [
      [-0.27, 0.004],
      [0.2, 0.004],
      [0.23, -0.034],
      [0.1, -0.085],
      [-0.23, -0.074],
    ],
    0.165,
    orange,
    0.008,
  );
  box('receiver-left-wall', [0.02, 0.1, 0.37], [-0.076, 0.046, -0.055], orange);
  box('receiver-front-ring', [0.166, 0.12, 0.066], [0, 0.043, -0.24], orange);
  box('receiver-right-guide', [0.02, 0.028, 0.3], [0.076, -0.003, -0.044], orange);
  box('receiver-rear-guide', [0.02, 0.038, 0.055], [0.076, 0.006, 0.12], steel);
  // The slim orange trigger guard is a real opening, not a solid block.
  const guard = new T.Shape();
  guard.moveTo(-0.13, -0.06);
  guard.lineTo(0.13, -0.06);
  guard.lineTo(0.09, -0.2);
  guard.lineTo(-0.08, -0.2);
  guard.closePath();
  const hole = new T.Path();
  hole.moveTo(-0.085, -0.09);
  hole.lineTo(-0.057, -0.167);
  hole.lineTo(0.059, -0.167);
  hole.lineTo(0.083, -0.09);
  hole.closePath();
  guard.holes.push(hole);
  const gg = new T.ExtrudeGeometry(guard, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
    steps: 1,
  });
  gg.translate(0, 0, -0.013);
  gg.rotateY(Math.PI / 2);
  mesh('orange-trigger-guard', gg, orange);
  const trigger = profile(
    'red-trigger',
    [
      [0.014, -0.07],
      [0.002, -0.098],
      [-0.009, -0.143],
      [0.002, -0.159],
      [0.021, -0.135],
      [0.03, -0.073],
    ],
    0.023,
    red,
    0.003,
  );
  const barrel = tube('green-upper-shroud', 0.062, 1.02, [0, 0.042, -0.755], green);
  tube('green-lower-shroud', 0.049, 0.98, [0, -0.05, -0.772], green);
  profile(
    'green-top-rail',
    [
      [-0.11, 0.157],
      [-0.12, 0.19],
      [-0.35, 0.19],
      [-0.49, 0.16],
      [-1.24, 0.16],
      [-1.29, 0.144],
      [-1.29, 0.098],
      [-0.27, 0.108],
    ],
    0.112,
    green,
    0.006,
  );
  for (let i = 0; i < 9; i++)
    box('rail-tooth-' + i, [0.117, 0.007, 0.023], [0, 0.198, -0.15 - i * 0.021], green);
  // Recessed side vents retain the reference's long, uninterrupted green rail.
  for (const side of [-1, 1])
    for (let i = 0; i < 5; i++)
      box('rail-vent', [0.003, 0.016, 0.102], [side * 0.06, 0.133, -0.51 - i * 0.143], dark);
  profile(
    'black-fore-end',
    [
      [-0.28, 0.065],
      [-0.66, 0.066],
      [-0.78, 0.009],
      [-0.76, -0.09],
      [-0.68, -0.132],
      [-0.34, -0.125],
      [-0.26, -0.067],
    ],
    0.186,
    dark,
    0.016,
  );
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const rib = box(
        'fore-end-groove',
        [0.007, 0.047, 0.012],
        [side * 0.099, -0.084, -0.37 - i * 0.071],
        rubber,
      );
      rib.rotation.x = -0.38;
    }
    for (let i = 0; i < 3; i++)
      box('stock-vent', [0.004, 0.01, 0.12 - i * 0.02], [side * 0.081, -0.063 - i * 0.025, 0.73], dark);
    const panel = profile(
      'stock-grip-panel',
      [
        [0.18, -0.026],
        [0.31, 0.005],
        [0.44, -0.043],
        [0.37, -0.181],
        [0.29, -0.166],
      ],
      0.004,
      orange,
      0.002,
    );
    panel.position.x = side * 0.076;
    for (const [z, y] of [
      [0.86, -0.04],
      [0.35, -0.027],
      [-0.24, 0.042],
      [-0.53, -0.02],
    ]) {
      const screw = mesh('recessed-screw', new T.CylinderGeometry(0.008, 0.008, 0.003, 8), dark);
      screw.rotation.z = Math.PI / 2;
      screw.position.set(side * (z > 0 ? 0.083 : z < -0.28 ? 0.1 : 0.085), y, z);
    }
  }
  for (const [y, r] of [
    [0.042, 0.066],
    [-0.05, 0.053],
  ]) {
    tube('orange-muzzle-cap', r, 0.071, [0, y, -1.295], orange);
    const ring = mesh('orange-muzzle-rim', new T.TorusGeometry(r - 0.012, 0.01, 8, 20), orange);
    ring.position.set(0, y, -1.333);
    const bore = mesh('dark-muzzle-inset', new T.CircleGeometry(r - 0.02, 20), rubber);
    bore.rotation.y = Math.PI;
    bore.position.set(0, y, -1.334);
  }
  const mag = new T.Group();
  mag.name = 'magazine';
  mag.position.set(0, -0.105, -0.203);
  mag.userData.magSize = [0.1, 0.073, 0.125];
  group.add(mag);
  const magSet = {};
  for (const [id, h] of [
    ['standard', 0.073],
    ['extendedMag', 0.115],
  ]) {
    const shell = new T.Group();
    shell.name = id;
    mag.add(shell);
    box('compact-magazine', [0.1, h, 0.125], [0, -(h - 0.073) / 2, 0], dark, shell);
    box('orange-magazine-base', [0.108, 0.018, 0.131], [0, 0.0365 - h - 0.006, 0], orange, shell);
    shell.visible = id === 'standard';
    magSet[id] = shell;
  }
  // The bolt rotates about the bore before moving rearwards. Its knob stays on
  // the right, so the player's hand can follow the same moving anchor.
  const bolt = new T.Group();
  bolt.name = 'bolt';
  bolt.position.set(0, 0.042, -0.035);
  group.add(bolt);
  tube('bolt-body', 0.02, 0.22, [0, 0, 0], steel, bolt);
  const stem = mesh('bolt-handle', new T.CylinderGeometry(0.01, 0.012, 0.125, 10), steel, bolt);
  stem.rotation.z = -Math.PI / 2;
  stem.position.set(0.08, -0.014, 0.057);
  const knob = mesh('red-bolt-knob', new T.SphereGeometry(0.025, 12, 8), red, bolt);
  knob.scale.set(1, 0.83, 1.13);
  knob.position.set(0.151, -0.014, 0.057);
  const flash = mesh(
    'muzzle-flash',
    new T.SphereGeometry(0.07, 8, 6),
    new T.MeshBasicMaterial({ color: 0xffe6a6, transparent: true, opacity: 0 }),
  );
  flash.position.set(0, 0.042, -1.355);
  flash.userData.previewSkip = true;
  return { group, bolt, mag, magSet, barrel, stock, trigger, flash, sightMaterial: dark };
}

const smooth = (p, a, b) => {
  const t = Math.max(0, Math.min(1, (p - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export function battleRifleCycle(startedAt, now, duration = 1000) {
  if (!Number.isFinite(startedAt) || startedAt <= 0)
    return { active: false, p: 1, lift: 0, travel: 0, hand: 0 };
  const p = Math.max(0, Math.min(1, (now - startedAt) / Math.max(1, duration)));
  // The hand is fully on the handle before unlocking begins, and does not
  // leave it until the forward stroke and lock have both finished.
  return {
    active: p < 1,
    p,
    lift: smooth(p, 0.19, 0.3) * (1 - smooth(p, 0.75, 0.86)),
    travel: smooth(p, 0.32, 0.49) * (1 - smooth(p, 0.58, 0.73)),
    hand: smooth(p, 0.03, 0.17) * (1 - smooth(p, 0.88, 0.99)),
  };
}
export function poseBattleRifle(view, cycle, reload = 0) {
  view.cycle = cycle;
  view.bolt.rotation.z = cycle.lift * 1.12;
  view.bolt.position.z = -0.035 + cycle.travel * 0.195;
  const pull = smooth(reload, 0.13, 0.27) * (1 - smooth(reload, 0.4, 0.54));
  view.mag.position.y = -0.105 - pull * 0.23;
}
