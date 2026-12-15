import * as T from '../vendor/three.module.min.js?v=4.0.0';
import { blocks, LIMIT } from '../duel/arena.js?v=4.0.0';

const cube = new T.BoxGeometry(),
  steel = 0x294454,
  white = 0xdbe5e3,
  orange = 0xff7338;
// Rigid parts move together. Only the independently animated flash gets a separate draw.
export function boxes(parts, lit = true) {
  const material = lit ? new T.MeshLambertMaterial() : new T.MeshBasicMaterial();
  const mesh = new T.InstancedMesh(cube, material, parts.length);
  const m = new T.Matrix4();
  parts.forEach(([color, x, y, z, w, h, d], i) => {
    mesh.setMatrixAt(i, m.makeScale(w, h, d).setPosition(x, y, z));
    mesh.setColorAt(i, new T.Color(color));
  });
  return mesh;
}
function paint(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'));
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function tint(geometry, sample) {
  const colors = new Float32Array(geometry.getAttribute('position').count * 3);
  for (let i = 0; i < colors.length / 3; i++) sample(i).toArray(colors, i * 3);
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
  return geometry;
}

// Interpolate the four sky colors across rings of latitude.
function backdrop() {
  const dome = new T.SphereGeometry(110, 32, 32);
  const uv = dome.getAttribute('uv');
  const stops = [0x185782, 0x79b9d1, 0xf6ead6, 0xacc4cf].map((c) => new T.Color(c));
  const color = new T.Color();
  tint(dome, (i) => {
    const t = T.MathUtils.clamp((0.902 - uv.getY(i)) / 0.459, 0, 1);
    if (t < 0.56) color.lerpColors(stops[0], stops[1], t / 0.56);
    else if (t < 0.87) color.lerpColors(stops[1], stops[2], (t - 0.56) / 0.31);
    else color.lerpColors(stops[2], stops[3], (t - 0.87) / 0.13);
    return color;
  });
  const sky = new T.Mesh(
    dome,
    new T.MeshBasicMaterial({
      side: T.BackSide,
      fog: false,
      vertexColors: true,
    }),
  );
  // Opaque geometry fills depth first so the backdrop only shades visible sky.
  sky.renderOrder = 3;
  return sky;
}

export function stage(scene) {
  scene.background = new T.Color(0xafd9e7);
  scene.fog = new T.FogExp2(0xb3d5e1, 0.019);
  scene.add(backdrop());
  const ambient = new T.HemisphereLight(0xf6fbff, 0xb3c0cc, 1.76);
  scene.add(ambient);
  const sun = new T.DirectionalLight(0xffefd5, 2.1);
  sun.position.set(-12, 20, 9);
  scene.add(sun);
  // All arena faces are axis-aligned. Evaluate diffuse light once per normal.
  // Instance colors still provide the paint and Three applies distance fog.
  const direction = sun.position.clone().normalize();
  function daylight(normal) {
    return ambient.groundColor
      .clone()
      .lerp(ambient.color, 0.5 + 0.5 * normal.y)
      .multiplyScalar(ambient.intensity)
      .add(sun.color.clone().multiplyScalar(sun.intensity * Math.max(0, normal.dot(direction))))
      .multiplyScalar(1 / Math.PI);
  }
  const normals = cube.getAttribute('normal');
  const tile = tint(cube.clone(), (i) => daylight(new T.Vector3().fromBufferAttribute(normals, i)));
  const batch = new T.InstancedMesh(tile, new T.MeshBasicMaterial({ vertexColors: true }), 1200);
  const dummy = new T.Object3D();
  let n = 0;
  function add(col, x, y, z, w, h, d) {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    batch.setMatrixAt(n, dummy.matrix);
    batch.setColorAt(n++, new T.Color(col));
  }
  const hills = new T.InstancedMesh(
    new T.ConeGeometry(1, 1, 5),
    new T.MeshLambertMaterial({ flatShading: true }),
    34,
  );
  for (let i = 0; i < hills.count; i++) {
    const a = i * 2.3999,
      r = 53 + Math.sin(i * 5) * 15,
      h = 11 + 8 * Math.cos(i * 1.4);
    const radius = 13 + (i % 7);
    dummy.position.set(Math.cos(a) * r, h / 2 - 3, Math.sin(a) * r);
    dummy.scale.set(radius, h, radius);
    dummy.updateMatrix();
    hills.setMatrixAt(i, dummy.matrix);
    hills.setColorAt(i, new T.Color(i % 2 ? 0x7494a4 : 0x9faeac));
  }
  hills.renderOrder = 2;
  scene.add(hills);
  const floor = new T.Mesh(
    new T.PlaneGeometry(33, 33),
    new T.MeshBasicMaterial({
      color: daylight(new T.Vector3(0, 1, 0)),
      map: paint(1024, 1024, (c) => {
        c.fillStyle = '#73888b';
        c.fillRect(0, 0, 1024, 1024);
        for (let i = 0; i < 32; i++) {
          c.fillStyle = i % 4 ? '#667f83' : '#566970';
          c.fillRect(i * 32, 0, i % 4 ? 1 : 2, 1024);
          c.fillRect(0, i * 32, 1024, i % 4 ? 1 : 2);
        }
        for (let i = 0; i < 55000; i++) {
          c.fillStyle = i % 2 ? '#ffffff10' : '#00000012';
          c.fillRect((i * 101.51) % 1024, (i * i * 61.17) % 1024, 2, 2);
        }
        c.translate(512, 512);
        for (const b of blocks) {
          c.save();
          c.translate(b.x * 31, b.z * 31);
          c.shadowColor = '#152e3f99';
          c.shadowBlur = 12;
          c.fillStyle = '#394c55';
          c.fillRect(-b.w * 15.5, -b.d * 15.5, b.w * 31, b.d * 31);
          c.fillStyle = '#1c30484d';
          c.beginPath();
          const x = b.w * 15.5,
            z = b.d * 15.5,
            dx = b.h * 19,
            dz = -b.h * 14;
          for (const [a, y] of [
            [-x, -z],
            [-x + dx, -z + dz],
            [x + dx, -z + dz],
            [x + dx, z + dz],
            [x, z],
            [-x, z],
          ])
            c.lineTo(a, y);
          c.fill();
          c.restore();
        }
        for (let i = 0; i < 2; i++) {
          c.rotate(Math.PI);
          c.fillStyle = '#e0d9c1';
          c.fillRect(-94, 22, 3, 360);
          c.fillRect(91, 22, 3, 360);
          c.fillStyle = '#fdb278';
          for (let j = 0; j < 12; j++) c.fillRect(-78 + j * 13, 312, 8, 4);
          c.fillStyle = '#dfe6d5';
          c.font = 'bold 28px monospace';
          c.textAlign = 'center';
          c.fillText('SECTOR 07', 0, 346);
        }
        c.strokeStyle = '#ffb767';
        c.lineWidth = 4;
        c.beginPath();
        c.arc(0, 0, 76, 0, 2 * Math.PI);
        c.stroke();
      }),
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = 1;
  scene.add(floor);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const cos = Math.round(Math.cos(a)),
      sin = Math.round(Math.sin(a));
    function wall(color, x, y, z, w, h, d) {
      // Rotate the layout by quarter turns but keep face lighting in world space.
      add(color, x * cos + z * sin, y, z * cos - x * sin, sin ? d : w, h, sin ? w : d);
    }
    const z = -LIMIT - 0.25;
    wall(steel, 0, 1, z, 33, 2, 0.5);
    for (let j = -14; j <= 14; j += 4) {
      wall(j === -2 || j === 2 ? 0x517785 : white, j, 1.54, z, 3.95, 2.72, 0.48);
      wall(steel, j, 2.94, z, 4, 0.12, 0.52);
      wall(orange, j, 0.56, z + 0.27, 3.98, 0.13, 0.02);
      wall(steel, j - 1.85, 1.5, z + 0.25, 0.15, 3, 0.04);
    }
    wall(white, -7, 3.7, -18, 9, 7, 3);
    wall(steel, -7, 5.8, -16.45, 9.2, 1.75, 0.2);
    wall(orange, -3.2, 4.5, -16.3, 1.1, 5.4, 0.35);
    for (let j = 0; j < 7; j++) wall(0x4a7b8a, -11 + j * 1.1, 5.82, -16.31, 1, 1.39, 0.05);
    wall(steel, -7, 7.38, -17, 10, 0.26, 3.4);
    wall(white, 10, 2.2, -19, 6, 5, 4);
    wall(orange, 10, 4.5, -19, 6.2, 0.6, 4.2);
    wall(steel, 8, 6.5, -18, 0.12, 6, 0.12);
    wall(steel, 8, 8, -18, 1.9, 0.13, 0.13);
    wall(orange, 8, 9.6, -18, 0.17, 0.3, 0.17);
    wall(steel, 0, 3, -18, 6, 0.4, 1);
  }
  for (const b of blocks) {
    const { x, z, w, d, h, color } = b;
    add(color, x, h / 2, z, w, h, d);
    add(steel, x, h * 0.08, z, w + 0.01, 0.16 * h, d + 0.01);
    add(steel, x, h - 0.06, z, w + 0.02, 0.12, d + 0.02);
    for (const side of [-1, 1]) {
      add(orange, x, h * 0.65, z + side * (d / 2 + 0.014), w, Math.min(0.13, h * 0.12), 0.012);
      for (const k of [-1, 1]) add(steel, x + k * (w / 2 - 0.09), h / 2, z + (side * d) / 2, 0.16, h, 0.025);
      if (h >= 1)
        for (let i = 0; i < 4; i++)
          add(0x3d5966, x + w * 0.21, h * 0.45 + 0.065 * i, z + (side * d) / 2, w * 0.25, 0.03, 0.02);
      add(orange, x + side * (w / 2 + 0.014), h * 0.65, z, 0.012, Math.min(0.13, h * 0.12), d);
    }
  }
  batch.count = n;
  scene.add(batch);
  const label = paint(512, 192, (c) => {
    c.fillStyle = '#182f3d';
    c.fillRect(0, 0, 512, 192);
    c.fillStyle = '#ff8a43';
    c.fillRect(0, 0, 14, 192);
    c.font = '900 112px monospace';
    c.textAlign = 'center';
    c.fillStyle = 'white';
    c.fillText('07', 267, 124);
    c.font = 'bold 24px monospace';
    c.fillText('B R E A C H', 265, 162);
  });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const plaque = new T.Mesh(new T.PlaneGeometry(3.6, 1.35), new T.MeshBasicMaterial({ map: label }));
    plaque.position.set(-15.95 * Math.sin(a), 1.9, -15.95 * Math.cos(a));
    plaque.rotation.y = a;
    scene.add(plaque);
  }
}
