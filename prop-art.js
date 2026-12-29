import { surfaceMaterial, TILE, uvTile } from './finishes.js?v=4.14.132';

// Cache only vertex buffers. Animation roots, flash, lights and transparent
// surfaces stay independent for every player and replay.
const buffers = new Map();
function artwork(name, kind, axis, wood, span, extra) {
  if (wood) return axis === 0 ? TILE.grain : TILE.plain;
  if (span < 0.028 || kind === 'TorusGeometry') return TILE.plain;
  if (kind === 'CylinderGeometry') return span > 0.08 ? (extra ? TILE.tube : TILE.wrap) : TILE.alloy;
  if (/pistol-grip|grip-panel/.test(name)) return TILE.grip;
  if (/magazine-body|ammunition-box/.test(name)) return TILE.pad;
  if (/slide-shell|receiver$/.test(name)) return axis === 0 ? TILE.case : axis === 1 ? TILE.shell : TILE.pad;
  if (/handguard|feed-cover-lid/.test(name)) return TILE.plain;
  if (/buttstock|stock-shell|stock-body|polymer-frame/.test(name)) return axis === 0 ? TILE.shell : TILE.spine;
  if (/recoil-pad|butt-pad|cheek-rest/.test(name)) return TILE.grip;
  if (extra) return span > 0.06 ? TILE.kit : TILE.alloy;
  return span > 0.14 ? TILE.pad : TILE.plain;
}
function bevel(T, source) {
  const p = source.parameters;
  if (source.type !== 'BoxGeometry' || Math.min(p.width, p.height, p.depth) < 0.012) return source;
  const x = p.width / 2,
    y = p.height / 2,
    z = p.depth / 2,
    k = Math.min(0.004, x * 0.26, y * 0.26, z * 0.26);
  const shape = new T.Shape();
  shape.moveTo(-x + 2 * k, -y + k);
  shape.lineTo(x - 2 * k, -y + k);
  shape.lineTo(x - k, -y + 2 * k);
  shape.lineTo(x - k, y - 2 * k);
  shape.lineTo(x - 2 * k, y - k);
  shape.lineTo(-x + 2 * k, y - k);
  shape.lineTo(-x + k, y - 2 * k);
  shape.lineTo(-x + k, -y + 2 * k);
  shape.closePath();
  return new T.ExtrudeGeometry(shape, {
    depth: 2 * (z - k),
    bevelThickness: k,
    bevelSize: k,
    bevelSegments: 1,
  }).translate(0, 0, -z + k);
}
function merged(T, list, extra, local, low) {
  const xyz = [],
    normal = [],
    rgb = [],
    uv = [],
    finish = [],
    index = [];
  const point = new T.Vector3(),
    dir = new T.Vector3(),
    normalMatrix = new T.Matrix3();
  for (const o of list) {
    const original = o.geometry;
    if (!original.boundingBox) original.computeBoundingBox();
    const size = original.boundingBox.getSize(point).toArray();
    const span = Math.max(...size);
    if (low && list.length > 1 && span < 0.041 && o !== list[0]) continue;
    let g = low ? original : bevel(T, original);
    if (low && original.type === 'CylinderGeometry') {
      const p = original.parameters;
      g = new T.CylinderGeometry(
        p.radiusTop,
        p.radiusBottom,
        p.height,
        7,
        1,
        p.openEnded,
        p.thetaStart,
        p.thetaLength,
      );
    } else if (low && original.type === 'TorusGeometry') {
      const p = original.parameters;
      g = new T.TorusGeometry(p.radius, p.tube, 3, 8, p.arc);
    }
    if (!g.boundingBox) g.computeBoundingBox();
    const min = g.boundingBox.min.toArray(),
      extent = g.boundingBox.getSize(point).toArray();
    const attr = g.attributes,
      mat = o.material,
      kind = original.type;
    const wood =
      mat.color.r < 0.5 && mat.color.r > mat.color.g * 1.75 && mat.color.b < 0.065 && mat.roughness > 0.56;
    const tint = mat.color.clone(),
      scale = extra ? 1.42 : 1;
    if (mat.color.getHex() === 0xe87520) tint.set(0x895236);
    if (mat.color.getHex() === 0x71bb13) tint.set(0x52634c);
    if (mat.color.getHex() === 0xaf263e) tint.set(0xb17543);
    if (/buttstock|stock-shell|polymer-frame/.test(o.name)) tint.multiplyScalar(0.67);
    if (tint.r + tint.g + tint.b < 0.28) tint.lerp(new T.Color(0x46545d), extra ? 0.39 : 0.22);
    if (!local) {
      o.updateMatrix();
      normalMatrix.getNormalMatrix(o.matrix);
    }
    // Color-code visually similar variants in every presentation.
    const cool = extra === 'thermalScope4x',
      warm = extra === 'thermalScope6x';
    if (cool || warm) {
      if (kind === 'TorusGeometry') tint.set(cool ? 0x51bed2 : 0xc96737);
      else if (span > 0.075) tint.set(cool ? 0x244352 : 0x4e3937);
    }
    const start = xyz.length / 3;
    for (let i = 0; i < attr.position.count; i++) {
      point.fromBufferAttribute(attr.position, i);
      dir.fromBufferAttribute(attr.normal, i);
      const x = Math.abs(dir.x),
        y = Math.abs(dir.y),
        z = Math.abs(dir.z);
      const axis = x >= y && x >= z ? 0 : y > z ? 1 : 2;
      const project = (j) => (point.getComponent(j) - min[j]) / Math.max(0.00001, extent[j]);
      let u = axis === 0 ? (dir.x > 0 ? 1 - project(2) : project(2)) : project(0);
      let v = axis === 1 ? project(2) : 1 - project(1);
      let tile = low ? TILE.plain : artwork(o.name, kind, axis, wood, span, extra);
      if (/receiver$|slide-shell/.test(o.name) && axis === 1) {
        u = project(2);
        v = project(0);
      }
      if (kind === 'ExtrudeGeometry' && axis !== 0 && Math.max(x, y, z) < 0.965) tile = TILE.plain;
      if (kind === 'CylinderGeometry' && attr.uv) {
        u = 1 - attr.uv.getY(i);
        v = attr.uv.getX(i);
        if (cool || warm) tile = TILE.wrap;
        if (y > 0.99) tile = TILE.alloy;
      }
      uvTile(uv, tile, u, v);
      const edge = kind === 'ExtrudeGeometry' && Math.max(x, y, z) < 0.9;
      const gain = scale * (edge ? 1.55 : 1),
        shine = edge ? 0.042 : 0;
      rgb.push(tint.r * gain + shine, tint.g * gain + shine, tint.b * gain + shine);
      finish.push(edge ? 0.35 : mat.roughness, edge ? 0.62 : mat.metalness);
      if (!local) {
        point.applyMatrix4(o.matrix);
        dir.applyNormalMatrix(normalMatrix);
      }
      xyz.push(point.x, point.y, point.z);
      normal.push(dir.x, dir.y, dir.z);
    }
    if (g.index) for (const i of g.index.array) index.push(start + i);
    else for (let i = 0; i < attr.position.count; i++) index.push(start + i);
    if (g !== original) g.dispose();
  }
  const g = new T.BufferGeometry();
  for (const [key, data, n] of [
    ['position', xyz, 3],
    ['normal', normal, 3],
    ['color', rgb, 3],
    ['uv', uv, 2],
    ['finish', finish, 2],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(data, n));
  g.setIndex(index);
  g.computeBoundingSphere();
  g.userData.sharedArt = true;
  return g;
}
export function dressProp(T, v) {
  const root = v.group,
    extras = new Map(Object.entries(root.userData.attachmentVisuals || {}).map(([id, mesh]) => [mesh, id]));
  const keep = new Set([
    ...Object.values(v),
    ...extras.keys(),
    ...Object.values(v.magSet || {}),
    ...Object.values(v.stockSet || {}),
  ]);
  const paint = surfaceMaterial(T),
    levels = [];
  function bake(parent, path, extra) {
    const children = [...parent.children],
      fixed = [];
    function bakePart(key, list, node) {
      const cacheKey = v.id + '/' + path + '/' + key;
      let pair = buffers.get(cacheKey);
      if (!pair) {
        const near = merged(T, list, extra, !!node, false);
        const far = merged(T, list, extra, !!node, true);
        pair = { near, far };
        buffers.set(cacheKey, pair);
      }
      const mesh = node || new T.Mesh(pair.near, paint);
      for (const item of list) {
        item.geometry.dispose();
        if (!node) parent.remove(item);
      }
      if (node) {
        node.material = paint;
        node.geometry = pair.near;
      } else {
        mesh.name = 'finish';
        parent.add(mesh);
      }
      levels.push({ mesh, ...pair });
    }
    children.forEach((child, i) => {
      const isExtra = extras.get(child) || extra;
      if (child.children.length) bake(child, path + '.' + i, isExtra);
      if (
        !child.isMesh ||
        !child.material?.isMeshStandardMaterial ||
        child.material.transparent ||
        child.material.side !== T.FrontSide ||
        child.userData.previewSkip ||
        child.material.emissive.getHex() !== 0 ||
        child.material.map
      )
        return;
      if (keep.has(child) || child.children.length || !child.visible || child.userData.baseSightZ != null)
        bakePart(i, [child], child);
      else fixed.push(child);
    });
    if (fixed.length) bakePart('static', fixed, null);
  }
  bake(root, 'base', false);
  let distant = false;
  v.detail = (far) => {
    if (far === distant) return;
    distant = far;
    for (const item of levels) item.mesh.geometry = far ? item.far : item.near;
  };
}
