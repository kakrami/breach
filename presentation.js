// Visibility of player labels is a UI query. It never feeds gameplay physics.
// Reuse one scratch buffer for every body, keeping the same triangle outlines.
export function createLabelPicker(T) {
  const cast = new T.Raycaster(),
    center = new T.Vector2(),
    hits = [];
  const local = new T.Ray(),
    inverse = new T.Matrix4(),
    sphere = new T.Sphere();
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    hit = new T.Vector3();
  const source = new T.Vector3(),
    part = new T.Vector3(),
    point = new T.Vector3();
  let vertices = new Float64Array(0);
  const matrices = [];
  function prepare(mesh) {
    const g = mesh.geometry,
      skin = mesh.skeleton,
      { position, skinIndex, skinWeight } = g.attributes;
    if (vertices.length < position.count * 3) vertices = new Float64Array(position.count * 3);
    for (let i = 0; i < skin.bones.length; i++) {
      const m = (matrices[i] ??= new T.Matrix4());
      m.multiplyMatrices(skin.bones[i].matrixWorld, skin.boneInverses[i]);
    }
    // An indexed vertex used to be skinned again for every adjacent triangle.
    for (let i = 0; i < position.count; i++) {
      source.fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix);
      point.set(0, 0, 0);
      for (let j = 4 * i; j < 4 * i + 4; j++) {
        const weight = skinWeight.array[j];
        if (weight) point.addScaledVector(part.copy(source).applyMatrix4(matrices[skinIndex.array[j]]), weight);
      }
      point.applyMatrix4(mesh.bindMatrixInverse).toArray(vertices, 3 * i);
    }
  }
  function localRay(mesh) {
    local.copy(cast.ray).applyMatrix4(inverse.copy(mesh.matrixWorld).invert());
  }
  function triangle(mesh) {
    if (!local.intersectTriangle(a, b, c, true, hit)) return Infinity;
    const distance = hit.applyMatrix4(mesh.matrixWorld).distanceTo(cast.ray.origin);
    return distance >= cast.near && distance <= cast.far ? distance : Infinity;
  }
  function bodyDistance(mesh) {
    if (!cast.ray.intersectsSphere(sphere.copy(mesh.boundingSphere).applyMatrix4(mesh.matrixWorld)))
      return Infinity;
    localRay(mesh);
    if (!local.intersectsBox(mesh.boundingBox)) return Infinity;
    prepare(mesh);
    const index = mesh.geometry.index.array;
    let near = Infinity;
    for (let i = 0; i < index.length; i += 3) {
      a.fromArray(vertices, 3 * index[i]);
      b.fromArray(vertices, 3 * index[i + 1]);
      c.fromArray(vertices, 3 * index[i + 2]);
      near = Math.min(near, triangle(mesh));
    }
    return near;
  }
  // Bound small rectangular sections of the existing indexed terrain grid.
  // The render mesh is not split. Replacing a map drops the old index.
  let ground = null,
    tiles = [],
    original = null;
  const projection = new T.Matrix4(),
    frustum = new T.Frustum();
  function setTerrain(mesh) {
    ground = mesh;
    tiles = [];
    const g = mesh.geometry,
      { widthSegments: w, heightSegments: h } = g.parameters;
    const pos = g.attributes.position;
    original = g.index;
    const visible = original.clone().setUsage(T.DynamicDrawUsage);
    g.setIndex(visible);
    // Builder and other scene queries must always see the full surface.
    const full = original,
      raycast = mesh.raycast;
    mesh.raycast = function (caster, list) {
      const count = g.drawRange.count;
      g.setIndex(full);
      g.drawRange.count = Infinity;
      try {
        return raycast.call(this, caster, list);
      } finally {
        g.setIndex(visible);
        g.drawRange.count = count;
      }
    };
    for (let z = 0; z < h; z += 8)
      for (let x = 0; x < w; x += 8) {
        const x1 = Math.min(w, x + 8),
          z1 = Math.min(h, z + 8),
          box = new T.Box3();
        for (let j = z; j <= z1; j++)
          for (let i = x; i <= x1; i++) box.expandByPoint(a.fromBufferAttribute(pos, j * (w + 1) + i));
        tiles.push({
          box: box.expandByScalar(0.035),
          start: 6 * (z * w + x),
          end: 6 * (z1 * w + x),
          row: 6 * w,
          length: 6 * (x1 - x),
        });
      }
  }
  // Keep the same triangles, winding and material. Upload a compact index
  // only when a tile enters or leaves the camera frustum. One terrain draw.
  function prepareTerrain(renderer, scene, camera) {
    if (!ground || !ground.visible) return;
    projection
      .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .multiply(ground.matrixWorld);
    frustum.setFromProjectionMatrix(projection);
    let changed = false;
    for (const tile of tiles) {
      const show = frustum.intersectsBox(tile.box);
      if (tile.show !== show) {
        tile.show = show;
        changed = true;
      }
    }
    if (!changed) return;
    const g = ground.geometry,
      index = g.index;
    let used = 0;
    for (const tile of tiles)
      if (tile.show) {
        for (let row = tile.start; row < tile.end; row += tile.row) {
          index.array.set(original.array.subarray(row, row + tile.length), used);
          used += tile.length;
        }
      }
    g.setDrawRange(0, used);
    if (used) {
      index.clearUpdateRanges();
      index.addUpdateRange(0, used);
      index.needsUpdate = true;
    }
  }
  function terrainInFront(limit) {
    const g = ground.geometry,
      pos = g.attributes.position,
      index = original.array;
    localRay(ground);
    for (const tile of tiles) {
      if (!local.intersectsBox(tile.box)) continue;
      for (let row = tile.start; row < tile.end; row += tile.row) {
        for (let i = row; i < row + tile.length; i += 3) {
          a.fromBufferAttribute(pos, index[i]);
          b.fromBufferAttribute(pos, index[i + 1]);
          c.fromBufferAttribute(pos, index[i + 2]);
          if (triangle(ground) <= limit) return true;
        }
      }
    }
    return false;
  }
  function ordinaryDistance(o) {
    hits.length = 0;
    cast.intersectObject(o, false, hits);
    const distance = hits[0]?.distance ?? Infinity;
    hits.length = 0;
    return distance;
  }
  function pick(camera, world, actors) {
    cast.setFromCamera(center, camera);
    cast.near = 0.05;
    cast.far = 180;
    let best = null,
      nearest = Infinity;
    for (const actor of actors) {
      if (actor.hp <= 0 || !actor.group.visible) continue;
      actor.model.traverseVisible((o) => {
        if (!o.isMesh || !o.layers.test(cast.layers)) return;
        const d =
          o === actor.rig.mesh && o.material.side === T.FrontSide ? bodyDistance(o) : ordinaryDistance(o);
        if (d < nearest) {
          best = actor;
          nearest = d;
          cast.far = d;
        }
      });
    }
    if (!best) return null;
    if (ground?.visible && terrainInFront(nearest)) return null;
    let blocked = false;
    world.traverseVisible((o) => {
      if (!blocked && o !== ground && o.isMesh && ordinaryDistance(o) <= nearest) blocked = true;
    });
    return blocked ? null : best;
  }
  return { pick, setTerrain, prepareTerrain };
}

// Animation still writes the current local transforms. Skip propagation down
// hidden presentation trees until the same frame in which they become visible.
function visibleUpdate(force) {
  if (this.visible) Object.getPrototypeOf(this).updateMatrixWorld.call(this, force);
}
export function deferHidden(group) {
  group.updateMatrixWorld = visibleUpdate;
}

// Optional decorative meshes use the same fixed geometry in every copy of
// the model. Only share identical data. Keep materials and transforms local.
const primitives = new Map();
function sameAttribute(a, b) {
  if (a === b) return true;
  if (
    !a ||
    !b ||
    a.itemSize !== b.itemSize ||
    a.normalized !== b.normalized ||
    a.array.constructor !== b.array.constructor ||
    a.array.length !== b.array.length
  )
    return false;
  for (let i = 0; i < a.array.length; i++) if (a.array[i] !== b.array[i]) return false;
  return true;
}
export function shareDecorations(root) {
  root.traverse((node) => {
    const g = node.geometry;
    if (
      !node.isMesh ||
      !g ||
      g.userData.sharedArt ||
      !g.parameters ||
      (g.groups.length && Array.isArray(node.material))
    )
      return;
    const key = g.type + JSON.stringify(g.parameters);
    const shared = primitives.get(key);
    if (!shared) {
      g.userData.sharedArt = true;
      primitives.set(key, g);
      return;
    }
    if (g === shared) return;
    const names = Object.keys(g.attributes);
    if (
      names.length !== Object.keys(shared.attributes).length ||
      !sameAttribute(g.index, shared.index) ||
      !names.every((name) => sameAttribute(g.attributes[name], shared.attributes[name]))
    )
      return;
    node.geometry = shared;
  });
}
