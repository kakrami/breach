import { headgear, fieldKit } from './operator-kit.js?v=4.14.102';
import { handTransfer, placeWeapon } from './carry.js?v=4.14.102';
import { surfaceMaterial, TILE, uvTile } from './finishes.js?v=4.14.102';
// One indexed skin per operator. Cloth blends across the joints. All
// operators using the same uniform and detail tier share immutable buffers.
const cache = new Map();
const joints = [
  ['hips', -1, 0, 0.9, 0],
  ['body', 0, 0, 0.06, 0],
  ['head', 1, 0, 0.57, 0],
  ['armL', 1, -0.261, 0.424, 0],
  ['elbowL', 3, 0, -0.312, 0],
  ['armR', 1, 0.261, 0.424, 0],
  ['elbowR', 5, 0, -0.312, 0],
  ['legL', 0, -0.122, 0, 0],
  ['kneeL', 7, 0, -0.416, 0],
  ['footL', 8, 0, -0.408, 0],
  ['legR', 0, 0.122, 0, 0],
  ['kneeR', 10, 0, -0.416, 0],
  ['footR', 11, 0, -0.408, 0],
  // Mid-bend frames preserve the cross section of a sleeve in a deep bend.
  ['cuffL', 3, 0, -0.312, 0],
  ['cuffR', 5, 0, -0.312, 0],
  ['capL', 7, 0, -0.416, 0],
  ['capR', 10, 0, -0.416, 0],
];
// A shared mesh builder for the operator and first person sleeves.
// Each cross section is [height, width, depth, forward offset, side offset].
function tailor(T, offsets, uniform, infected, far) {
  const positions = [],
    indices = [],
    colors = [],
    weights = [],
    bones = [],
    uv = [],
    finish = [];
  const character = offsets.length > 1;
  const palette = {
    hood: [uniform.base, TILE.cloth, 0.93, 0.01],
    twill: [uniform.base, TILE.cloth, 0.91, 0.01],
    reinforced: [uniform.dark, TILE.cloth, 0.83, 0.03],
    helmet: [uniform.dark, TILE.plain, 0.58, 0.22],
    lens: [
      infected ? 0xff7130 : uniform.pattern === 'woodland' ? 0x4f8c93 : 0xe7a251,
      infected ? TILE.plain : TILE.glass,
      0.16,
      0.34,
    ],
    carbon: [0x232c32, TILE.pad, 0.72, 0.08],
    inset: [0x121a21, TILE.hide, 0.89, 0.03],
    badge: [
      infected ? 0xff7d47 : uniform.pattern === 'woodland' ? 0xbcdb7a : 0xf3b054,
      TILE.plain,
      0.54,
      0.12,
    ],
    fabric: [uniform.base, TILE.cloth, 0.88, 0.01],
    shade: [uniform.dark, TILE.web, 0.81, 0.02],
    strap: [0x465051, TILE.web, 0.74, 0.05],
    trim: [uniform.light, TILE.web, 0.72, 0.04],
    rubber: [0x212830, TILE.hide, 0.92, 0.02],
    steel: [0x73818a, TILE.alloy, 0.38, 0.59],
    shell: [infected ? 0x566441 : 0x394349, TILE.plain, 0.56, 0.23],
    seal: [0x121c23, TILE.plain, 0.85, 0.06],
    web: [0x3c474b, TILE.web, 0.81, 0.06],
    sleeve: [0x888883, TILE.cloth, 0.92, 0.01],
    guard: [uniform.dark, TILE.plain, 0.61, 0.28],
    boot: [0x282d30, TILE.hide, 0.87, 0.06],
    band: [
      infected ? 0xff6934 : uniform.pattern === 'woodland' ? 0xb0d774 : 0xe9ac57,
      TILE.plain,
      0.53,
      0.18,
    ],
    insignia: [0xb8bec1, TILE.patch, 0.83, 0.04],
  };
  const base = new T.Color(uniform.base);
  for (const entry of Object.values(palette)) {
    const c = new T.Color(entry[0]);
    entry[0] = [c.r / base.r, c.g / base.g, c.b / base.b];
  }
  function loft(j, x, z, paint, rings, roundness = 1, segments = 0, bend = null) {
    const [tone, tile, r, m] = palette[paint],
      origin = offsets[j],
      start = positions.length / 3;
    const hood = paint === 'hood';
    const n = far ? (hood ? 12 : 6) : segments || (roundness === 1 ? 12 : 8);
    if (far && hood) rings = [rings[0], rings[2], rings[5], rings[7], rings.at(-1)];
    else if (far && bend) {
      const mid = rings.findIndex((r) => r[0] === bend[2]);
      rings = [rings[0], rings[mid - 2], rings[mid], rings[mid + 2], rings.at(-1)];
    } else if (far && rings.length > 4)
      rings = [rings[0], rings[Math.floor(rings.length * 0.5)], rings.at(-1)];
    const min = rings[0][0],
      span = rings.at(-1)[0] - min;
    const shape = (q) => Math.sign(q) * Math.pow(Math.abs(q), roundness);
    for (let k = 0; k < rings.length; k++) {
      const [y, w, d, dz = 0, dx = 0, shade = 1, crease = 0] = rings[k],
        v = (y - min) / span;
      // Bend is [child joint, middle frame, joint height, blend width].
      // Only cloth rings near the pivot use two weights.
      let from = j,
        to = 0,
        mix = 0;
      if (bend) {
        const [child, middle, pivot, span] = bend;
        const f = Math.max(-1, Math.min(1, (y - pivot) / span));
        from = f < 0 ? child : j;
        to = middle;
        mix = 1 - Math.abs(f);
      }
      for (let i = 0; i < n; i++) {
        const angle = ((i + 0.5) * Math.PI * 2) / n;
        const a = shape(-Math.sin(angle)),
          b = shape(-Math.cos(angle));
        const soft = paint === 'fabric' || paint === 'sleeve';
        let fold =
          soft && !far && k > 0 && k < rings.length - 1
            ? (character ? 0.003 : 0.009) * Math.sin(3 * angle + k * 2)
            : 0;
        if (character && !far) {
          fold += crease * (0.64 * a + 0.28 * b + 0.28 * Math.sin(angle * 3 + j));
          if (paint === 'lens') fold += 0.005 * a * a - 0.003 * Math.abs(b);
        }
        if (hood) {
          const u = Math.max(0, Math.min(1, (-b - 0.42) * 2.55));
          const hem = u * u * (3 - 2 * u);
          fold = fold * (1 - hem) + 0.238 * hem * (1 - v);
        }
        positions.push(origin.x + x + dx + a * w * 0.5, origin.y + y + fold, origin.z + z + dz + b * d * 0.5);
        let occlusion = (0.76 + 0.24 * Math.sin(0.38 + v * 2.2)) * shade;
        if (character && paint === 'twill') occlusion *= 0.86 + 0.14 * Math.cos(3 * angle + k * 0.5);
        colors.push(tone[0] * occlusion, tone[1] * occlusion, tone[2] * occlusion);
        const cloth = hood || paint === 'twill' || paint === 'reinforced';
        const u = cloth
          ? Math.acos(Math.cos(angle - 0.58)) / Math.PI
          : paint === 'sleeve'
            ? 0.5 + a * 0.23
            : 0.5 + a * 0.49;
        const course = bend ? Math.abs(y - bend[2]) / Math.max(bend[2] - min, min + span - bend[2]) : 1 - v;
        uvTile(uv, far ? TILE.plain : tile, paint === 'insignia' && z < 0 ? 1 - u : u, course);
        finish.push(r, m);
        bones.push(from, to, 0, 0);
        weights.push(1 - mix, mix, 0, 0);
      }
    }
    const last = start + (rings.length - 1) * n;
    for (let row = start; row < last; row += n)
      for (let i = 0; i < n; i++) {
        const a = row + i,
          b = row + ((i + 1) % n);
        indices.push(a, b, b + n, a, b + n, a + n);
      }
    for (let i = 1; i < n - 1; i++) {
      if (!hood) indices.push(start, start + i + 1, start + i);
      indices.push(last, last + i, last + i + 1);
    }
  }
  function panel(j, x, y, z, w, h, d, paint) {
    // Thin tabs need only four corners per face.
    const flat = character && !far && paint !== 'insignia';
    loft(
      j,
      x,
      z,
      paint,
      [
        [y - h / 2, w, d],
        [y + h / 2, w, d],
      ],
      flat ? 0.015 : 0.21,
      flat ? 4 : 8,
    );
  }
  function finishMesh(skinned = true) {
    const g = new T.BufferGeometry();
    g.setIndex(indices);
    for (const [name, array, n] of [
      ['position', positions, 3],
      ['color', colors, 3],
      ['uv', uv, 2],
      ['finish', finish, 2],
    ])
      g.setAttribute(name, new T.Float32BufferAttribute(array, n));
    if (skinned) {
      g.setAttribute('skinIndex', new T.Uint16BufferAttribute(bones, 4));
      g.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
      g.userData.operatorShared = true;
    }
    g.computeVertexNormals();
    return g;
  }
  return { loft, panel, finishMesh };
}
function skin(T, uniform, infected, far) {
  const key = uniform.pattern + ':' + infected + ':' + far;
  if (cache.has(key)) return cache.get(key);
  const offsets = [];
  for (const [, parent, x, y, z] of joints) {
    const origin = new T.Vector3(x, y, z);
    if (parent >= 0) origin.add(offsets[parent]);
    offsets.push(origin);
  }
  const { loft, panel, finishMesh } = tailor(T, offsets, uniform, infected, far);
  // The jacket pinches under the belt and widens across the upper back.
  loft(0, 0, 0.009, 'twill', [
    [-0.105, 0.275, 0.196, 0, 0, 0.6],
    [-0.062, 0.378, 0.263],
    [0.019, 0.393, 0.29],
    [0.086, 0.347, 0.245],
  ]);
  loft(
    1,
    0,
    0,
    'twill',
    [
      [-0.048, 0.34, 0.247],
      [0.04, 0.371, 0.274, 0, 0, 0.62, 0.014],
      [0.078, 0.348, 0.26, 0, 0, 0.82, -0.014],
      [0.22, 0.386, 0.274],
      [0.345, 0.467, 0.279],
      [0.408, 0.501, 0.259],
      [0.451, 0.421, 0.219],
      [0.49, 0.224, 0.165],
    ],
    0.83,
    12,
  );
  loft(
    1,
    0,
    0.004,
    'reinforced',
    [
      [0.064, 0.345, 0.283],
      [0.089, 0.382, 0.323],
      [0.23, 0.424, 0.33],
      [0.361, 0.45, 0.324],
      [0.419, 0.361, 0.283],
      [0.449, 0.227, 0.205],
    ],
    0.62,
    12,
  );
  loft(
    1,
    0,
    -0.142,
    'shell',
    [
      [0.113, 0.27, 0.077],
      [0.212, 0.331, 0.108],
      [0.33, 0.342, 0.108],
      [0.4, 0.253, 0.075],
      [0.421, 0.181, 0.049],
    ],
    0.39,
    10,
  );
  loft(
    1,
    0,
    0.151,
    'reinforced',
    [
      [0.077, 0.26, 0.116],
      [0.12, 0.32, 0.173],
      [0.348, 0.318, 0.166],
      [0.404, 0.262, 0.134],
      [0.441, 0.182, 0.075],
    ],
    0.46,
    10,
  );
  loft(
    0,
    0,
    0,
    'rubber',
    [
      [0.006, 0.408, 0.316],
      [0.075, 0.391, 0.292],
    ],
    0.65,
    12,
  );
  panel(0, 0, 0.044, -0.161, 0.09, 0.056, 0.022, 'shell');
  panel(1, 0, 0.346, -0.198, 0.143, 0.043, 0.013, far ? 'badge' : 'insignia');
  fieldKit(loft, panel, uniform.pattern === 'woodland', far);
  if (far) panel(1, 0, 0.294, 0.232, 0.152, 0.042, 0.012, 'badge');
  if (!far) {
    panel(0, 0, 0.043, -0.174, 0.048, 0.029, 0.008, 'steel');
    // Rear yoke, handle, bound pocket edges, stitched identity patch.
    panel(1, 0, 0.42, 0.204, 0.155, 0.032, 0.037, 'web');
    loft(
      1,
      0,
      0.221,
      'twill',
      [
        [0.208, 0.271, 0.058],
        [0.238, 0.29, 0.082],
        [0.348, 0.278, 0.077],
        [0.374, 0.245, 0.056],
      ],
      0.32,
      10,
    );

    panel(1, 0, 0.232, 0.266, 0.26, 0.012, 0.011, 'seal');
    panel(1, 0, 0.102, 0.228, 0.246, 0.021, 0.017, 'web');
    for (let i = 0; i < 3; i++) {
      panel(1, 0, 0.129 + i * 0.029, 0.238, 0.246, 0.019, 0.012, 'strap');
      panel(1, 0, 0.248 + i * 0.028, -0.197, 0.294, 0.017, 0.014, 'web');
      const u = (i - 1) * 0.1;
      loft(
        1,
        u,
        -0.188,
        'twill',
        [
          [0.072, 0.074, 0.051],
          [0.087, 0.092, 0.084],
          [0.208, 0.092, 0.09],
          [0.229, 0.079, 0.075],
        ],
        0.31,
      );
      panel(1, u, 0.201, -0.231, 0.094, 0.047, 0.012, 'shade');
      panel(1, u, 0.151, -0.235, 0.02, 0.072, 0.009, 'strap');
    }
    for (const s of [-1, 1]) {
      loft(
        1,
        s * 0.131,
        -0.122,
        'reinforced',
        [
          [0.236, 0.047, 0.064, -0.052],
          [0.38, 0.061, 0.071, -0.037],
          [0.461, 0.079, 0.096, 0.031],
          [0.487, 0.067, 0.101, 0.086],
        ],
        0.36,
      );
      panel(1, s * 0.152, 0.369, -0.198, 0.055, 0.042, 0.023, 'shell');
      panel(1, s * 0.152, 0.37, -0.212, 0.033, 0.018, 0.009, 'steel');
      panel(1, s * 0.098, 0.193, 0.246, 0.026, 0.177, 0.022, 'rubber');
      panel(1, s * 0.098, 0.188, 0.262, 0.041, 0.045, 0.019, 'shell');
      panel(1, s * 0.098, 0.187, 0.274, 0.021, 0.022, 0.006, 'steel');
      panel(1, s * 0.151, 0.26, 0.2, 0.027, 0.195, 0.037, 'web');
      loft(
        0,
        s * 0.193,
        0.02,
        'reinforced',
        [
          [-0.052, 0.056, 0.112],
          [-0.026, 0.093, 0.142],
          [0.058, 0.09, 0.145],
          [0.076, 0.064, 0.115],
        ],
        0.45,
      );
      panel(0, s * 0.23, 0.036, 0.016, 0.028, 0.046, 0.143, 'web');
    }
  }

  headgear(loft, panel, uniform.pattern, far);
  for (const s of [-1, 1]) {
    const arm = s < 0 ? 3 : 5,
      leg = s < 0 ? 7 : 10,
      elbow = s < 0 ? 13 : 14,
      knee = s < 0 ? 15 : 16;
    // Seamless cuffs run from the wrist through the elbow to the shoulder.
    loft(
      arm,
      0,
      0,
      'twill',
      [
        [-0.571, 0.094, 0.103],
        [-0.544, 0.117, 0.126, 0, 0, 0.61, 0.009],
        [-0.514, 0.12, 0.137, 0.003, 0, 0.94, -0.011],
        [-0.464, 0.137, 0.14, 0.008],
        [-0.418, 0.151, 0.158, 0.01, 0, 1, 0.011],
        [-0.387, 0.137, 0.128, 0.008, 0, 0.64, -0.014],
        [-0.363, 0.154, 0.151, 0.005, 0, 0.96, 0.013],
        [-0.344, 0.135, 0.134, 0, 0, 0.63, -0.01],
        [-0.312, 0.145, 0.145],
        [-0.279, 0.137, 0.135, 0, 0, 0.73, 0.007],
        [-0.244, 0.156, 0.163, -0.003, 0, 1, -0.014],
        [-0.222, 0.142, 0.155, 0, 0, 0.74, 0.01],
        [-0.181, 0.159, 0.17],
        [-0.139, 0.152, 0.165],
        [-0.073, 0.139, 0.152],
        [0.026, 0.107, 0.121],
      ],
      1,
      10,
      [arm + 1, elbow, -0.312, 0.096],
    );
    loft(
      arm,
      s * 0.009,
      0,
      'reinforced',
      [
        [-0.146, 0.181, 0.194],
        [-0.119, 0.19, 0.203],
        [-0.033, 0.188, 0.201],
        [0.015, 0.181, 0.185],
        [0.059, 0.143, 0.152],
        [0.078, 0.084, 0.092, 0, -s * 0.021],
      ],
      0.89,
      10,
    );
    // Rounded deltoid stays on the sleeve as the arm reaches across the chest.
    loft(
      arm,
      0,
      0,
      'web',
      [
        [-0.168, 0.172, 0.187],
        [-0.14, 0.17, 0.188],
      ],
      1,
      10,
    );
    loft(
      arm + 1,
      0,
      0,
      'rubber',
      [
        [-0.36, 0.062, 0.073],
        [-0.342, 0.098, 0.101],
        [-0.301, 0.105, 0.113],
        [-0.273, 0.083, 0.096],
        [-0.242, 0.088, 0.107],
      ],
      0.68,
      10,
    );
    loft(
      arm + 1,
      0,
      0,
      'web',
      [
        [-0.27, 0.103, 0.117],
        [-0.223, 0.121, 0.143],
      ],
      0.83,
    );
    // Shaped calf and thigh. Dark crease roots and offset rings break up
    // the straight cylinders while preserving one continuous skinned surface.
    loft(
      leg,
      0,
      0,
      'twill',
      [
        [-0.746, 0.126, 0.134],
        [-0.712, 0.144, 0.159, 0, 0, 0.64, 0.01],
        [-0.685, 0.153, 0.174, 0.006, 0, 1, -0.013],
        [-0.645, 0.138, 0.162, 0.009, 0, 0.76, 0.016],
        [-0.599, 0.165, 0.189, 0.02],
        [-0.542, 0.173, 0.192, 0.022, 0, 1, 0.013],
        [-0.507, 0.154, 0.17, 0.016, 0, 0.69, -0.012],
        [-0.484, 0.17, 0.172, 0.013, 0, 1, 0.009],
        [-0.451, 0.144, 0.149, 0.004, 0, 0.68],
        [-0.416, 0.153, 0.163],
        [-0.381, 0.161, 0.165, -0.006, 0, 0.86, 0.008],
        [-0.354, 0.176, 0.188, -0.004, 0, 1, -0.017],
        [-0.33, 0.16, 0.177, -0.004, 0, 0.66, 0.008],
        [-0.298, 0.181, 0.198, -0.007],
        [-0.244, 0.184, 0.213, -0.009],
        [-0.176, 0.205, 0.234, -0.008, -s * 0.006, 1, -0.015],
        [-0.111, 0.216, 0.245, 0, -s * 0.009, 1, 0.016],
        [-0.059, 0.219, 0.248, 0, -s * 0.018, 0.78],
        [0.027, 0.187, 0.207, 0, -s * 0.016],
      ],
      1,
      10,
      [leg + 1, knee, -0.416, 0.109],
    );
    loft(
      knee,
      0,
      -0.066,
      'rubber',
      [
        [-0.094, 0.077, 0.049, 0.02],
        [-0.055, 0.133, 0.09, 0.006],
        [0.021, 0.143, 0.095],
        [0.074, 0.101, 0.061, 0.013],
      ],
      0.69,
      8,
    );
    loft(
      leg + 2,
      0,
      -0.037,
      'boot',
      [
        [-0.075, 0.137, 0.278],
        [-0.047, 0.146, 0.293],
        [-0.012, 0.144, 0.282],
        [0.012, 0.134, 0.25, 0.012],
        [0.046, 0.121, 0.161, 0.031],
        [0.108, 0.138, 0.151, 0.04],
        [0.136, 0.144, 0.149, 0.039],
      ],
      0.67,
      10,
    );
    if (!far) {
      panel(arm, s * 0.096, -0.053, 0, 0.017, 0.099, 0.117, 'shell');
      panel(arm, s * 0.106, -0.054, 0, 0.006, 0.078, 0.098, 'rubber');
      for (let k = -1; k <= 1; k++) panel(arm, s * 0.11, -0.054, k * 0.022, 0.006, 0.043, 0.012, 'badge');
      panel(arm + 1, s * 0.056, -0.242, 0, 0.024, 0.047, 0.068, 'shell');
      panel(arm + 1, s * 0.069, -0.242, 0, 0.006, 0.036, 0.054, 'inset');
      panel(arm + 1, s * 0.073, -0.24, 0, 0.004, 0.009, 0.034, 'badge');
      loft(
        elbow,
        0,
        0.048,
        'reinforced',
        [
          [-0.072, 0.066, 0.058],
          [-0.033, 0.111, 0.091],
          [0.029, 0.107, 0.083],
          [0.069, 0.081, 0.042],
        ],
        0.76,
        6,
      );
      for (let k = 0; k < 4; k++) {
        const y = -0.343 + k * 0.021;
        loft(
          arm + 1,
          s * 0.036,
          -0.01,
          'boot',
          [
            [y - 0.01, 0.028, 0.066],
            [y - 0.006, 0.043, 0.094],
            [y + 0.006, 0.043, 0.092],
            [y + 0.01, 0.028, 0.073],
          ],
          0.46,
          6,
        );
      }
      panel(arm + 1, -s * 0.04, -0.302, -0.034, 0.038, 0.065, 0.045, 'rubber');
      loft(leg, 0, 0, 'web', [
        [-0.299, 0.19, 0.211, -0.006],
        [-0.266, 0.196, 0.223, -0.006],
      ]);
      loft(
        leg,
        s * 0.095,
        0,
        'reinforced',
        [
          [-0.247, 0.043, 0.12],
          [-0.22, 0.074, 0.151],
          [-0.119, 0.076, 0.162],
          [-0.092, 0.054, 0.149],
        ],
        0.4,
      );
      panel(leg, s * 0.129, -0.138, 0.009, 0.026, 0.047, 0.155, 'shade');
      panel(leg, s * 0.142, -0.149, 0.009, 0.012, 0.067, 0.029, 'strap');
      loft(
        knee,
        0,
        -0.102,
        'helmet',
        [
          [-0.067, 0.074, 0.028, 0.014],
          [-0.041, 0.113, 0.049],
          [0.031, 0.116, 0.05],
          [0.06, 0.085, 0.033, 0.01],
        ],
        0.45,
      );
      for (let i = 0; i < 3; i++) panel(knee, 0, -0.033 + i * 0.022, -0.128, 0.067, 0.006, 0.006, 'rubber');
      loft(leg + 1, 0, 0.008, 'web', [
        [-0.148, 0.18, 0.202, 0.011],
        [-0.12, 0.181, 0.2, 0.011],
      ]);
      loft(
        leg + 2,
        0,
        -0.047,
        'seal',
        [
          [-0.076, 0.147, 0.3],
          [-0.054, 0.155, 0.306],
        ],
        0.49,
        8,
      );
      loft(leg + 2, 0, 0.002, 'rubber', [
        [0.088, 0.146, 0.155],
        [0.121, 0.151, 0.159],
      ]);
      for (let k = 0; k < 3; k++)
        panel(leg + 2, 0, 0.012 + k * 0.022, -0.107 + k * 0.022, 0.093, 0.012, 0.032, 'strap');
    }
  }
  const g = finishMesh();
  cache.set(key, g);
  return g;
}

// Compact color-coded game token. Rings and inlays share the glove atlas.
export function createEquipmentToken(T) {
  const body = tailor(
    T,
    [new T.Vector3()],
    { base: 0xffffff, dark: 0x424a50, light: 0xced4cc },
    false,
    false,
  );
  body.loft(
    0,
    0,
    0,
    'steel',
    [
      [-0.057, 0.056, 0.056],
      [-0.047, 0.086, 0.086],
      [-0.034, 0.092, 0.092],
      [0.03, 0.092, 0.092],
      [0.044, 0.08, 0.08],
      [0.053, 0.052, 0.052],
    ],
    0.78,
  );
  body.loft(
    0,
    0,
    0,
    'seal',
    [
      [-0.017, 0.097, 0.097],
      [0.014, 0.097, 0.097],
    ],
    0.77,
  );
  body.loft(
    0,
    0,
    0,
    'band',
    [
      [0.015, 0.096, 0.096],
      [0.025, 0.096, 0.096],
    ],
    0.77,
  );
  body.loft(
    0,
    0,
    0,
    'shell',
    [
      [0.044, 0.083, 0.083],
      [0.057, 0.068, 0.068],
    ],
    0.77,
  );
  body.loft(0, 0, 0, 'trim', [
    [0.056, 0.038, 0.038],
    [0.059, 0.038, 0.038],
  ]);
  for (let i = -1; i <= 1; i++) body.panel(0, i * 0.014, -0.002, 0.048, 0.007, 0.014, 0.005, 'trim');
  return new T.Mesh(body.finishMesh(false), surfaceMaterial(T));
}
export function createHands(T, side) {
  const unit = { base: 0xffffff, dark: 0x2c3638, light: 0x94a28d, pattern: 'urban' };
  const tool = () => tailor(T, [new T.Vector3()], unit, false, false);
  const sleeve = tool(),
    hand = tool(),
    material = surfaceMaterial(T);
  sleeve.loft(0, 0, 0, 'sleeve', [
    [-0.51, 0.134, 0.127],
    [-0.4, 0.142, 0.134],
    [-0.28, 0.126, 0.13],
    [-0.23, 0.143, 0.141],
    [-0.13, 0.129, 0.127],
    [0.03, 0.122, 0.118],
    [0.08, 0.133, 0.132],
    [0.15, 0.109, 0.111],
    [0.21, 0.118, 0.119],
    [0.31, 0.091, 0.094],
    [0.45, 0.092, 0.094],
  ]);
  // Bound wrist cuff. Bevel the edges so light catches the fold during reload.
  sleeve.loft(0, 0, 0, 'reinforced', [
    [0.215, 0.108, 0.116],
    [0.248, 0.117, 0.119],
    [0.264, 0.103, 0.11],
    [0.289, 0.105, 0.109],
  ]);
  sleeve.loft(0, 0, 0, 'web', [
    [0.269, 0.108, 0.11],
    [0.276, 0.117, 0.115],
    [0.29, 0.11, 0.113],
    [0.347, 0.108, 0.112],
    [0.36, 0.114, 0.116],
    [0.371, 0.095, 0.099],
  ]);
  sleeve.loft(0, 0, 0, 'rubber', [
    [0.366, 0.091, 0.094],
    [0.496, 0.088, 0.087],
  ]);
  sleeve.loft(0, 0, 0, 'band', [
    [0.293, 0.111, 0.116],
    [0.311, 0.111, 0.116],
  ]);
  sleeve.loft(0, 0, 0, 'strap', [
    [-0.19, 0.134, 0.135],
    [-0.118, 0.137, 0.133],
  ]);
  sleeve.loft(0, 0, 0, 'strap', [
    [0.063, 0.135, 0.137],
    [0.113, 0.134, 0.132],
  ]);
  sleeve.panel(0, 0, 0.033, -0.052, 0.082, 0.345, 0.026, 'guard');
  sleeve.panel(0, 0, 0.042, -0.066, 0.062, 0.204, 0.008, 'strap');
  // The forearm axis points along +Y, with the outside of the wrist toward +Z.
  sleeve.panel(0, 0, 0.31, 0.05, 0.078, 0.106, 0.024, 'inset');
  sleeve.panel(0, 0, 0.31, 0.065, 0.066, 0.087, 0.012, 'shell');
  sleeve.panel(0, 0, 0.31, 0.072, 0.057, 0.066, 0.006, 'seal');
  for (const k of [-1, 0, 1]) sleeve.panel(0, k * 0.014, 0.31, 0.076, 0.007, 0.04, 0.003, 'band');
  hand.loft(
    0,
    0,
    -0.011,
    'rubber',
    [
      [-0.033, 0.06, 0.075],
      [-0.018, 0.087, 0.115],
      [0.014, 0.091, 0.111],
      [0.032, 0.069, 0.088],
    ],
    0.69,
  );
  // Keep the wrist seam, glove pads and curved fingers in the same draw.
  hand.loft(
    0,
    0,
    0.014,
    'strap',
    [
      [0.012, 0.086, 0.06],
      [0.026, 0.081, 0.058],
      [0.033, 0.065, 0.046],
    ],
    0.45,
  );
  hand.panel(0, 0, 0.034, 0.015, 0.052, 0.004, 0.029, 'web');
  hand.panel(0, side * 0.016, 0.037, 0.015, 0.005, 0.002, 0.024, 'band');
  hand.panel(0, side * 0.006, 0.037, 0.015, 0.005, 0.002, 0.024, 'band');
  for (let i = 0; i < 4; i++) {
    const x = side * (i - 1.5) * 0.021,
      z = -0.054 + [0.001, -0.004, 0, 0.009][i];
    const tip = [-0.031, -0.038, -0.035, -0.027][i];
    hand.loft(
      0,
      x,
      z,
      'boot',
      [
        [tip, 0.014, 0.021, 0.014],
        [tip + 0.008, 0.018, 0.023, 0.007],
        [-0.01, 0.02, 0.024, -0.006],
        [0.008, 0.021, 0.028, -0.008],
        [0.025, 0.021, 0.038],
        [0.032, 0.017, 0.028, 0.006],
      ],
      0.69,
    );
    hand.loft(
      0,
      x,
      z,
      'shell',
      [
        [0.024, 0.02, 0.034],
        [0.034, 0.017, 0.03],
        [0.037, 0.012, 0.019],
      ],
      0.52,
    );
    hand.panel(0, x, 0.002, z - 0.022, 0.016, 0.004, 0.004, 'web');
  }
  hand.loft(
    0,
    -side * 0.04,
    -0.011,
    'boot',
    [
      [-0.029, 0.018, 0.031, -0.039, -side * 0.003],
      [-0.016, 0.025, 0.037, -0.036, -side * 0.008],
      [0.004, 0.033, 0.053, -0.021, -side * 0.008],
      [0.02, 0.029, 0.043, -0.007],
    ],
    0.75,
  );
  hand.panel(0, -side * 0.046, 0.016, -0.032, 0.018, 0.009, 0.022, 'strap');
  const glove = new T.Mesh(hand.finishMesh(false), material),
    arm = new T.Mesh(sleeve.finishMesh(false), surfaceMaterial(T));
  glove.userData.side = side;
  return { glove, arm };
}
export function createOperator(T, model, uniform, infected) {
  const bones = [],
    rig = {
      goal: new T.Vector3(),
      axis: new T.Vector3(),
      pole: new T.Vector3(),
      upper: new T.Vector3(),
      down: new T.Vector3(0, -1, 0),
      inverse: new T.Quaternion(),
    };
  for (const [name, parent, x, y, z] of joints) {
    const bone = new T.Bone();
    bone.name = name;
    bone.position.set(x, y, z);
    if (parent >= 0) bones[parent].add(bone);
    bones.push(bone);
    rig[name] = bone;
  }
  const material = surfaceMaterial(T, uniform.base);
  const mesh = new T.SkinnedMesh(skin(T, uniform, infected, false), material);
  mesh.name = 'Operator';
  mesh.add(rig.hips);
  mesh.bind(new T.Skeleton(bones));
  mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 0.92, 0), 1.42);
  mesh.boundingBox = new T.Box3(new T.Vector3(-0.85, -0.35, -1.1), new T.Vector3(0.85, 2.2, 0.9));
  model.add(mesh);
  rig.phaseOffset = mesh.id % 7;
  rig.mesh = mesh;
  rig.material = material;
  rig.uniform = (meta, zombie, far) => {
    if (meta.pattern === rig.pattern && rig.far === far) return;
    rig.far = far;
    rig.pattern = meta.pattern;
    material.color.set(meta.base);
    material.userData.factionUniform = meta.pattern;
    mesh.geometry = skin(T, meta, zombie, far);
  };
  rig.uniform(uniform, infected, false);
  return rig;
}

// Solve the two rigid links in a plane tilted toward the boot. The ankle
// cancels both leg rotations, then applies the toe roll in model space.
function solveLeg(hip, knee, foot, dx, down, reach, toe, yaw) {
  const plane = Math.hypot(dx, down);
  const d = Math.min(0.8239, Math.max(0.08, Math.hypot(plane, reach)));
  const bend = Math.acos(Math.min(1, (d * d + 0.416 * 0.416 - 0.408 * 0.408) / (0.832 * d)));
  const upper = Math.atan2(reach, plane) + bend;
  const lower = Math.acos(Math.min(1, (d * d + 0.408 * 0.408 - 0.416 * 0.416) / (0.816 * d)));
  hip.rotation.set(upper, 0, Math.atan2(dx, down), 'ZXY');
  knee.rotation.set(-bend - lower, 0, 0);
  foot.quaternion.copy(hip.quaternion).multiply(knee.quaternion).invert();
  foot.rotateY(yaw);
  foot.rotateX(toe);
}
function reachHeight(f, offset, depth) {
  return 0.076 + f.h + Math.sqrt(Math.max(0.035, 0.822 ** 2 - (f.x - offset) ** 2 - (depth - f.z) ** 2));
}
// Two-link reach in torso space. The first-person art already has hand
// anchors. Reuse them for the remote skin, including moving child nodes.
function anchorPoint(out, anchor, model) {
  out.set(0, 0, 0);
  for (let node = anchor; node && node !== model; node = node.parent)
    out.multiply(node.scale).applyQuaternion(node.quaternion).add(node.position);
  return out;
}
function reachGrip(b, arm, elbow, anchor, model, side, held, transfer) {
  if (!anchor) return;
  const { goal, axis, pole, upper, down, inverse } = b;
  anchorPoint(goal, anchor, model);
  const target = side < 0 ? held.userData.fpReloadLeft : held.userData.fpReloadRight;
  if (target && transfer) {
    goal.lerp(anchorPoint(axis, target, model), transfer);
    const arc = 4 * transfer * (1 - transfer);
    goal.x += side * 0.051 * arc;
    goal.y -= 0.034 * arc;
  }
  goal
    .sub(b.hips.position)
    .sub(b.body.position)
    .applyQuaternion(inverse.copy(b.body.quaternion).invert())
    .divide(b.body.scale)
    .sub(arm.position);
  // Solve along the prop axis in torso space so a leaning character
  // can draw the supporting hand closer without lifting it off the prop.
  const reach = 0.613;
  if (side < 0 && goal.lengthSq() > reach * reach) {
    axis.set(0, 0, 1).applyQuaternion(held.quaternion).applyQuaternion(inverse).normalize();
    const along = goal.dot(axis);
    const disc = along * along + reach * reach - goal.lengthSq();
    if (along < 0)
      goal.addScaledVector(axis, Math.min(0.36, -along - Math.sqrt(Math.max(0, disc))) * (1 - transfer));
  }
  if (goal.lengthSq() < 1e-6) return;
  axis.copy(goal).normalize();
  const d = Math.min(0.629, Math.max(0.025, goal.length()));
  const along = (d * d + 0.312 * 0.312 - 0.318 * 0.318) / (2 * d);
  pole.set(side * 0.54, -1, 0.21);
  pole.addScaledVector(axis, -pole.dot(axis)).normalize();
  upper
    .copy(axis)
    .multiplyScalar(along)
    .addScaledVector(pole, Math.sqrt(Math.max(0, 0.312 * 0.312 - along * along)));
  goal.copy(axis).multiplyScalar(d).sub(upper).normalize();
  arm.quaternion.setFromUnitVectors(down, upper.normalize());
  goal.applyQuaternion(inverse.copy(arm.quaternion).invert());
  elbow.quaternion.setFromUnitVectors(down, goal);
}
export function poseOperator(
  r,
  now,
  {
    crouch,
    slide,
    run,
    speed,
    phase,
    action,
    air,
    special,
    climbing = null,
    pitch,
    zombie,
    dead,
    weapon,
    aim,
    drive,
    reload = 0,
    kick = 0,
    empty = false,
  },
) {
  const b = r.rig;
  if (dead) speed = 0;
  const climbL = special ? b.legL.rotation.x : 0,
    climbR = special ? b.legR.rotation.x : 0;
  const gait = dead || special ? null : drive;
  const armed = !(dead || special || zombie || weapon==='soccerBall');
  const loading = Math.sin(Math.PI * reload);
  const ads = armed ? Number(aim || 0) * (1 - loading) * (1 - Math.min(1, action * 4)) : 0;
  const carry = armed ? run * (1 - ads) * (1 - loading) : 0;
  const elevation = Math.max(-1.12, Math.min(1.12, pitch));
  const squat = Math.max(crouch, slide);
  const clock = gait ? gait.cycle * Math.PI * 2 : phase;
  const grounded = gait ? 1 - gait.air : air ? 0 : 1;
  const weight = gait ? gait.weight * grounded : 0,
    pace = gait?.pace || 0;
  const stride = Math.cos(clock) * weight,
    plant = Math.sin(clock) * weight;
  const side = gait?.side || 0,
    turn = gait?.turn || 0,
    forward = gait?.forward || 0;
  const landing = (gait?.land || 0) * (1 - 0.6 * squat);
  const lift = (0.5 - 0.5 * Math.sin(2 * clock)) * (0.03 + 0.045 * pace) * weight;
  // Static and special poses are also valid before the first network sample.
  const l = gait?.left || { x: -0.15, z: air ? -0.2 : -0.06, h: air ? 0.2 : 0, toe: 0 };
  const rFoot = gait?.right || { x: 0.15, z: air ? 0.15 : 0.06, h: air ? 0.13 : 0, toe: 0 };
  const settle = armed ? (1 - weight) * grounded * (1 - squat) : 0;
  const shift = -0.033 * plant + side * weight * 0.037 + 0.026 * settle;
  const depth = 0.153 * squat + 0.03 * landing - 0.03 * forward * weight;
  const base =
    0.876 -
    0.022 * settle -
    0.474 * squat - (climbing?.knee || 0) * .14 -
    (0.057 * weight + 0.049 * pace + 0.111 * landing) * (1 - 0.88 * squat) +
    lift;
  const height = Math.min(
    base,
    reachHeight(l, shift - 0.122, depth),
    reachHeight(rFoot, shift + 0.122, depth),
  );
  b.hips.position.set(shift, height, depth);
  const breath = Math.sin(now * 0.0024 + b.phaseOffset) * 0.012 * (1 - speed) * grounded;
  const lean = r.boss
    ? 0
    : -0.14 -
      0.396 * squat -
      0.18 * carry -
      0.074 * forward * weight -
      0.19 * landing +
      breath +
      0.035 * kick -
      0.07 * ads +
      0.19 * elevation +
      0.235 * slide;
  // Counterbalance a planted outside foot and absorb landing through the shoulders.
  const bank = -0.16 * side * weight + 0.074 * turn - (0.026 + 0.024 * pace) * plant;
  b.body.position.y = 0.06 - 0.025 * landing - 0.012 * weight * Math.cos(2 * clock);
  const twist =
    (armed ? -0.294 - 0.078 * ads + 0.175 * loading : 0) +
    (1 - 0.64 * ads) * ((0.113 + 0.084 * pace) * stride * forward + 0.14 * side * weight - 0.17 * turn);
  // Slide the clavicles rather than rotating both shoulders around a fixed point.
  b.armL.position.set(-0.231, 0.402 + 0.018 * ads, armed ? -0.043 - 0.036 * ads - 0.023 * loading : 0);
  b.armR.position.set(0.231, 0.402 + 0.022 * ads, armed ? -0.019 + 0.022 * kick : 0);
  b.head.position.set(0.034 * ads, 0.57 - 0.024 * ads - 0.01 * loading, -0.04 * ads - 0.014 * loading);
  b.body.rotation.set(lean + (climbing ? -climbing.lean : special ? -0.2 : 0), twist, bank, 'ZXY');
  b.head.rotation.set(
    0.87 * elevation - 0.032 - 0.35 * loading - 0.032 * landing,
    0.035 * turn,
    -0.137 * ads + bank * 0.18,
    'YXZ',
  );
  b.head.quaternion.premultiply(b.inverse.copy(b.body.quaternion).invert());
  const feetYaw = turn * 0.2 - side * 0.18 * weight;
  solveLeg(
    b.legL,
    b.kneeL,
    b.footL,
    l.x + 0.122 - shift,
    height - 0.076 - l.h - 0.033 * slide,
    depth - l.z + (0.735 - depth + l.z) * slide + 0.078 * settle,
    l.toe + (0.77 - l.toe) * slide,
    feetYaw + 0.105,
  );
  solveLeg(
    b.legR,
    b.kneeR,
    b.footR,
    rFoot.x - 0.122 - shift,
    height - 0.076 - rFoot.h,
    depth - rFoot.z - 0.053 * settle,
    rFoot.toe,
    feetYaw - 0.105,
  );
  if (special) {
    const bend = climbing ? climbing.knee : 1;
    b.legL.rotation.x = 0.68*bend + climbL;
    b.legR.rotation.x = 0.68*bend + climbR;
    b.kneeL.rotation.x = -0.9*bend - climbL;
    b.kneeR.rotation.x = -0.9*bend - climbR;
    b.footL.rotation.set(0.22, 0.12, 0);
    b.footR.rotation.set(0.22, -0.12, 0);
  }
  // The half rotations follow the shortest arc, even with a twisted sleeve.
  if (b.capL) {
    b.capL.quaternion.identity().slerp(b.kneeL.quaternion, 0.5);
    b.capR.quaternion.identity().slerp(b.kneeR.quaternion, 0.5);
  }
  const held = r[weapon],
    dual = weapon === 'akimbo1887';
  if (!armed) {
    for (const [arm, elbow, s] of [
      [b.armL, b.elbowL, -1],
      [b.armR, b.elbowR, 1],
    ]) {
      arm.rotation.set(dead ? 0.1 : Math.abs(arm.rotation.x), 0, s * 0.19);
      elbow.rotation.set(dead ? 0.31 : special ? 0.39 : 0.22, 0, 0);
    }
    if (held) held.visible = !special && !zombie && !dead;
  } else {
    if (held) held.visible = true;
    const view = r.weaponViews?.[weapon];
    if (held)
      placeWeapon(
        b,
        held,
        weapon,
        held.userData.aimHeight || view?.sight?.sightY || 0.172,
        elevation,
        ads,
        carry,
        slide,
        action,
        loading,
        kick,
        stride,
        lift,
      );
    const left = dual ? r.akimboLeft : held,
      right = dual ? r.akimboRight : held;
    reachGrip(
      b,
      b.armL,
      b.elbowL,
      left?.userData.fpLeftGrip,
      r.model,
      -1,
      left,
      handTransfer(weapon, reload, -1),
    );
    reachGrip(
      b,
      b.armR,
      b.elbowR,
      right?.userData.fpRightGrip,
      r.model,
      1,
      right,
      handTransfer(weapon, reload, 1, empty, view?.cycle?.hand),
    );
  }
  if (b.cuffL) {
    b.cuffL.quaternion.identity().slerp(b.elbowL.quaternion, 0.5);
    b.cuffR.quaternion.identity().slerp(b.elbowR.quaternion, 0.5);
  }
}
