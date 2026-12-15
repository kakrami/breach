import * as T from '../vendor/three.module.min.js?v=4.0.0';
import { EYE } from '../duel/arena.js?v=4.0.0';

// A bounded pool shared by both players. Depth testing keeps contacts
// behind the same walls that obscure the rest of the scene.
export function contacts(scene) {
  const count = 12,
    groups = 4;
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), count * groups);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(mesh);
  const pose = new T.Object3D(),
    normal = new T.Vector3(),
    axis = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  const white = new T.Color(0xfff7d6),
    amber = new T.Color(0xff7916),
    dust = new T.Color(0xffd49a);
  const pool = Array.from({ length: groups * count }, () => ({
    position: new T.Vector3(),
    velocity: new T.Vector3(),
    life: 0,
    start: -Infinity,
  }));
  const tangent = new T.Vector3(),
    vertical = new T.Vector3();
  let cursor = 0;
  function emit({ at, from, kind }, now) {
    const floor = kind === 'floor';
    const [x, y, z] = at;
    normal.set(from.x - x, from.y + EYE - y, from.z - z);
    const extent = Math.min(2.4, Math.max(0.42, normal.length() / 6));
    normal.normalize();
    tangent.crossVectors(up, normal).normalize();
    if (tangent.lengthSq() < 0.001) tangent.set(1, 0, 0);
    vertical.crossVectors(normal, tangent);
    for (let i = 0; i < count; i++) {
      const particle = pool[cursor++ % pool.length];
      const a = i * 2.4;
      particle.position.set(x, y, z).addScaledVector(normal, 0.045);
      particle.extent = extent;
      const speed = (2.25 + (i % 4) * 0.52) * extent;
      particle.velocity
        .copy(tangent)
        .multiplyScalar(Math.cos(a) * speed)
        .addScaledVector(vertical, Math.sin(a) * speed);
      particle.velocity.y += 0.48;
      particle.velocity.addScaledVector(normal, 1.3 + i * 0.09);
      if (floor) particle.velocity.y = Math.abs(particle.velocity.y) * 0.55;
      particle.start = now;
      particle.life = 0.21 + (i % 5) * 0.024;
      particle.color = floor ? dust : i % 2 ? white : amber;
    }
  }
  return (events, now, reset) => {
    if (!events.length && !mesh.visible) return 0;
    if (reset) for (const particle of pool) particle.start = -Infinity;
    for (const event of events) emit(event, now);
    let n = 0;
    for (const p of pool) {
      const t = (now - p.start) / 1000;
      if (t >= p.life) continue;
      const size = 0.057 * p.extent * (1 - (t / p.life) ** 2);
      pose.position.copy(p.position).addScaledVector(p.velocity, t);
      pose.position.y -= 4.9 * t * t;
      if (pose.position.y < 0) continue;
      axis.copy(p.velocity);
      axis.y -= 9.8 * t;
      pose.quaternion.setFromUnitVectors(up, axis.normalize());
      pose.scale.set(size, size * 3.6, size);
      pose.updateMatrix();
      mesh.setMatrixAt(n, pose.matrix);
      mesh.setColorAt(n++, p.color);
    }
    mesh.visible = n > 0;
    mesh.count = n;
    if (n) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
    return n;
  };
}
