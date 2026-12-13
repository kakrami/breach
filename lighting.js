// Static cover projected along the same sun vector as the ground bake.
// Grid membership includes the projected footprint so a moving actor only
// visits nearby occluders. Distances along the ray are in vertical metres.
const clamp = (x) => Math.max(0, Math.min(1, x));
const key = (x, z) => Math.floor(x / 8) + 4096 * Math.floor(z / 8);
export function sunlight(colliders, sun) {
  const cells = new Map(),
    sx = sun.x / Math.max(14, sun.y),
    sz = sun.z / Math.max(14, sun.y);
  if (sun.y > 0)
    for (const o of colliders) {
      if ((o.type !== 'box' && o.type !== 'round') || o.maxY - o.minY < 0.06) continue;
      const angle = ((o.rot || 0) * Math.PI) / 180,
        c = Math.cos(angle),
        s = Math.sin(angle);
      const w = o.type === 'round' ? o.r : o.w * 0.5,
        d = o.type === 'round' ? o.r : o.d * 0.5;
      const dx = Math.abs(c * w) + Math.abs(s * d) + 0.25,
        dz = Math.abs(s * w) + Math.abs(c * d) + 0.25;
      const item = { o, c, s, w, d, u: sx * c + sz * s, v: sz * c - sx * s };
      const x0 = Math.floor((o.x - dx - Math.max(0, sx * 16)) / 8),
        x1 = Math.floor((o.x + dx - Math.min(0, sx * 16)) / 8);
      const z0 = Math.floor((o.z - dz - Math.max(0, sz * 16)) / 8),
        z1 = Math.floor((o.z + dz - Math.min(0, sz * 16)) / 8);
      for (let i = x0; i <= x1; i++)
        for (let j = z0; j <= z1; j++) {
          const id = i + 4096 * j;
          if (!cells.has(id)) cells.set(id, []);
          cells.get(id).push(item);
        }
    }
  function exposure(x, y, z) {
    const items = cells.get(key(x, z));
    if (!items) return 1;
    let shade = 0;
    for (const { o, c, s, w, d, u, v } of items) {
      const bottom = Math.max(0.01, o.minY - y),
        top = Math.min(16, o.maxY - y);
      if (top <= bottom) continue;
      const a = (x - o.x) * c + (z - o.z) * s,
        b = (z - o.z) * c - (x - o.x) * s;
      const pad = 0.12;
      let lo = bottom,
        hi = top;
      if (o.type === 'round') {
        const t = Math.min(hi, Math.max(lo, -(a * u + b * v) / (u * u + v * v + 0.000001)));
        shade = Math.max(
          shade,
          clamp((w + pad - Math.hypot(a + t * u, b + t * v)) / (2 * pad)) * clamp((hi - lo) * 8),
        );
      } else {
        if (Math.abs(u) < 0.0001) {
          if (Math.abs(a) > w) continue;
        } else {
          const center = -a / u,
            half = (w + pad) / Math.abs(u);
          lo = Math.max(lo, center - half);
          hi = Math.min(hi, center + half);
        }
        if (hi <= lo) continue;
        if (Math.abs(v) < 0.0001) {
          if (Math.abs(b) > d) continue;
        } else {
          const center = -b / v,
            half = (d + pad) / Math.abs(v);
          lo = Math.max(lo, center - half);
          hi = Math.min(hi, center + half);
        }
        shade = Math.max(shade, clamp((hi - lo) * 3.4));
      }
      if (shade >= 1) return 0;
    }
    return 1 - shade;
  }
  return { sx, sz, exposure };
}

// Three height samples let the upper body emerge into light before the feet.
// Only the direct light is attenuated. Emissive and thermal effects stay separate.
export function dressLight(mat, levels) {
  if (!mat?.isMeshStandardMaterial || mat.userData.dressed) return;
  mat.userData.dressed = true;
  const old = mat.onBeforeCompile,
    cache = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => cache + '-actor-sun1';
  mat.onBeforeCompile = function (shader, ...args) {
    old.call(this, shader, ...args);
    shader.uniforms.bodySun = levels;
    shader.vertexShader =
      'varying float aboveGround;uniform vec4 bodySun;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\naboveGround=(modelMatrix*vec4(transformed,1.)).y-bodySun.w;',
      );
    shader.fragmentShader =
      'varying float aboveGround;uniform vec4 bodySun;\n' +
      shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
      float keyLight=mix(mix(bodySun.x,bodySun.y,smoothstep(.06,.84,aboveGround)),bodySun.z,smoothstep(.84,1.62,aboveGround));
      reflectedLight.directDiffuse*=.12+.88*keyLight;
      reflectedLight.directSpecular*=.08+.92*keyLight;
      reflectedLight.indirectDiffuse*=mix(vec3(.69,.78,.88),vec3(1.),keyLight)*(.57+.43*smoothstep(.0,.68,aboveGround));`,
      );
  };
}

// One billboard lying on each local support plane. The fragment shader unions
// projected limb segments before blending, so overlapping joints stay soft.
const attrs = ['anchor', 'plane', 'footprints', 'ankles', 'knees', 'spine', 'arms', 'light'];
const vertex = `
  attribute vec4 anchor,plane,footprints,ankles,knees,spine,arms,light;
  varying vec2 p;
  varying vec4 boots,feet,bend,body,hands,levels;
  void main(){
    p=mix(plane.xy,plane.zw,uv);
    vec3 world=anchor.xyz+vec3(p.x,dot(p,light.xy),p.y)*anchor.w;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    boots=footprints;feet=ankles;bend=knees;body=spine;hands=arms;levels=light;
  }`;
const fragment = `
  varying vec2 p;
  varying vec4 boots,feet,bend,body,hands,levels;
  float link(vec2 a,vec2 b,float r,float blur){
    vec2 v=b-a,q=p-a;
    q-=v*clamp(dot(q,v)/max(.0001,dot(v,v)),0.,1.);
    float core=max(0.,r-blur);
    return 1.-smoothstep(core*core,(r+blur)*(r+blur),dot(q,q));
  }
  float contact(vec2 pivot,float lift){
    vec2 q=p-pivot;
    return (1.-smoothstep(0.,.078,dot(q,q)))*lift;
  }
  void main(){
    float occlusion=(1.-smoothstep(0.,.54,dot(p,p)))*levels.z;
    float bootsAO=max(contact(boots.xy,hands.z),contact(boots.zw,hands.w));
    float shadow=0.;
    if(levels.w>.001){
      float blur=.06+.085*(1.-levels.z);
      vec2 chest=mix(body.xy,body.zw,.59);
      shadow=max(link(body.xy,chest,.235,blur),link(chest,body.zw,.154,blur));
      shadow=max(shadow,link(chest,hands.xy,.119,blur));
      shadow=max(shadow,max(link(body.xy,bend.xy,.117,blur),link(body.xy,bend.zw,.117,blur)));
      shadow=max(shadow,max(link(bend.xy,feet.xy,.095,blur),link(bend.zw,feet.zw,.095,blur)));
    }
    float alpha=1.-(1.-.31*occlusion)*(1.-.63*bootsAO)*(1.-levels.w*shadow);
    gl_FragColor=vec4(.036,.055,.084,alpha);
  }`;
export function createContacts(T, scene) {
  const limit = 128,
    geo = new T.InstancedBufferGeometry(),
    quad = new T.PlaneGeometry(1, 1);
  geo.setIndex(quad.index);
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('uv', quad.attributes.uv);
  const streams = attrs.map((name) => {
    const attr = new T.InstancedBufferAttribute(new Float32Array(limit * 4), 4);
    attr.setUsage(T.DynamicDrawUsage);
    geo.setAttribute(name, attr);
    return attr;
  });
  const [anchor, plane, boots, feet, bend, body, hands, light] = streams;
  const mat = new T.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    depthWrite: false,
    transparent: true,
    side: T.DoubleSide,
    forceSinglePass: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const batch = new T.Mesh(geo, mat);
  batch.name = 'Actor shadows';
  batch.visible = false;
  batch.frustumCulled = false;
  batch.raycast = () => {};
  batch.renderOrder = -2;
  scene.add(batch);
  const joints = Array.from({ length: 8 }, () => new T.Vector3());
  function update(actors, eye, height, local, support, sun, power, quality) {
    let count = 0;
    const maxReach = quality === 'low' ? 0 : quality === 'medium' ? 20 : 33;
    function add(r) {
      const g = r.group;
      if (!g.visible || !r.model.visible || !r.rig.mesh.visible) return;
      const pos = g.position,
        { x, z } = pos,
        k = r.model.scale.x,
        d2 = eye.distanceToSquared(pos);
      const levels = r.rig.sun.value;
      levels.set(1, 1, 1, pos.y);
      if (d2 > 2500 || count >= limit) return;
      const floor = height(x, z),
        y = r.rig.air ? support(x, z, pos.y) : pos.y;
      const fade = clamp((50 - Math.sqrt(d2)) / 8);
      const gap = Math.max(0, (pos.y - y) / k),
        ground = Math.abs(y - floor) < 0.08;
      if (power > 0) {
        const mid = sun.exposure(x, pos.y + 0.84, z);
        levels.set(
          d2 < 900 ? sun.exposure(x, pos.y + 0.06, z) : mid,
          mid,
          d2 < 900 ? sun.exposure(x, pos.y + 1.62, z) : mid,
          pos.y,
        );
        levels.x = 1 - (1 - levels.x) * fade;
        levels.y = 1 - (1 - levels.y) * fade;
        levels.z = 1 - (1 - levels.z) * fade;
      }
      if (gap > 3 || !Number.isFinite(y)) return;
      const dx = ground ? height(x + 0.5, z) - height(x - 0.5, z) : 0;
      const dz = ground ? height(x, z + 0.5) - height(x, z - 0.5) : 0;
      if (Math.abs(dx) + Math.abs(dz) > 1.25) return;
      const pitch = 1 - dx * sun.sx - dz * sun.sz;
      const reach = clamp((maxReach - Math.sqrt(d2)) / 5);
      let cast = power * reach * clamp((pitch - 0.32) * 3) * clamp((3 - gap) / 2);
      const rig = r.rig;
      anchor.setXYZW(count, x, y + 0.022, z, k);
      const ao = clamp(1 - gap * 1.25) * fade;
      if (d2 > 1156 || (!cast && gap > 0.82)) {
        if (!ao) return;
        plane.setXYZW(count, -0.76, -0.76, 0.76, 0.76);
        hands.setXYZW(count, 0, 0, 0, 0);
        light.setXYZW(count, dx, dz, ao, 0);
        count++;
        return;
      }
      // Update only the skeleton subtree, independent of the renderer's next traversal.
      rig.hips.updateWorldMatrix(true, true);
      function joint(i, b, offset = 0) {
        const p = joints[i].set(0, offset, 0).applyMatrix4(b.matrixWorld);
        p.x = (p.x - x) / k;
        p.z = (p.z - z) / k;
        p.y = (p.y - y) / k;
        return p;
      }
      const a = joint(0, rig.footL),
        b = joint(1, rig.footR);
      boots.setXYZW(count, a.x, a.z, b.x, b.z);
      const la = clamp(1 - (a.y - 0.08) * 5.4),
        lb = clamp(1 - (b.y - 0.08) * 5.4);
      let minX = Math.min(-0.76, a.x - 0.3, b.x - 0.3),
        minZ = Math.min(-0.76, a.z - 0.3, b.z - 0.3);
      let maxX = Math.max(0.76, a.x + 0.3, b.x + 0.3),
        maxZ = Math.max(0.76, a.z + 0.3, b.z + 0.3);
      if (cast > 0) {
        const l = joint(2, rig.kneeL),
          h = joint(3, rig.kneeR),
          hip = joint(4, rig.hips),
          head = joint(5, rig.head, 0.14);
        const arm = joint(6, rig.elbowL, -0.22).lerp(joint(7, rig.elbowR, -0.22), 0.5);
        for (let i = 0; i < 7; i++) {
          const p = joints[i],
            t = Math.max(0, (p.y - p.x * dx - p.z * dz) / pitch);
          p.x -= sun.sx * t;
          p.z -= sun.sz * t;
          minX = Math.min(minX, p.x - 0.42);
          maxX = Math.max(maxX, p.x + 0.42);
          minZ = Math.min(minZ, p.z - 0.42);
          maxZ = Math.max(maxZ, p.z + 0.42);
        }
        // Fade projections falling into existing shade or crossing a ledge.
        const tx = x + hip.x * k,
          tz = z + hip.z * k;
        const lit = sun.exposure(tx, y + 0.06 + dx * hip.x * k + dz * hip.z * k, tz);
        cast *= 0.4 * (0.24 * lit + 0.46 * levels.y + 0.3 * levels.z);
        if (!ground && Math.abs(support(x + head.x * k, z + head.z * k, y) - y) > 0.16) cast = 0;
        feet.setXYZW(count, a.x, a.z, b.x, b.z);
        bend.setXYZW(count, l.x, l.z, h.x, h.z);
        body.setXYZW(count, hip.x, hip.z, head.x, head.z);
        hands.setXYZW(count, arm.x, arm.z, la, lb);
      } else hands.setXYZW(count, 0, 0, la, lb);
      plane.setXYZW(count, minX, minZ, maxX, maxZ);
      light.setXYZW(count, dx, dz, ao, cast);
      count++;
    }
    for (const r of actors) add(r);
    if (local) add(local);
    geo.instanceCount = count;
    batch.visible = count > 0;
    if (count)
      for (const attr of streams) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, count * 4);
        attr.needsUpdate = true;
      }
  }
  update.batch = batch;
  return update;
}
