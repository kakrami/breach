import { TACTICAL_PULSES } from './tactical-pulses.js?v=4.14.120';
import { coverPlanes, naturalParts } from './collision-primitives.js?v=4.14.120';
// Visual events only. Index authored surfaces once per world, in eight-unit cells.
const cell = (x) => Math.floor(x / 8);
const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
const TAU = Math.PI * 2;
export function indexSurfaces(parts, height, world) {
  const bins = new Map();
  function insert(p, planes = null, material = null) {
    if (p.projectileSolid === false) return;
    const a = ((p.rot || 0) * Math.PI) / 180,
      c = Math.cos(a),
      s = Math.sin(a);
    const w = p.w * 0.5,
      d = p.d * 0.5,
      r = planes || p.type === 'round' ? p.r : Math.hypot(w, d);
    if (!Number.isFinite(r)) return;
    const kind = /rail|trim|ladder|container|burnt|tank|pipe|dumpster|shed|checkpoint/i.test(p.role)
      ? 'metal'
      : /crate|wood/i.test(p.role)
        ? 'wood'
        : /sandbag/i.test(p.role)
          ? 'earth'
          : 'stone';
    const box = { p, c, s, w, d, kind: material ?? kind, planes };
    for (let i = cell(p.x - r - 0.25); i <= cell(p.x + r + 0.25); i++)
      for (let j = cell(p.z - r - 0.25); j <= cell(p.z + r + 0.25); j++) {
        const key = i + ',' + j;
        if (!bins.has(key)) bins.set(key, []);
        bins.get(key).push(box);
      }
  }
  for (const p of parts) insert(p);
  for (const p of world?.BUILDING_PARTS || []) insert({ ...p, minY: p.bottomY, maxY: p.topY });
  for (const p of world?.PYRAMIDS || []) {
    const extent = p.base / 2,
      slope = extent / p.h;
    insert(
      { ...p, r: extent, maxY: p.minY + p.h },
      {
        normals: [
          { x: 1, z: 0 },
          { x: -1, z: 0 },
          { x: 0, z: 1 },
          { x: 0, z: -1 },
        ],
        bands: [{ extent, slope, length: Math.hypot(1, slope) }],
      },
    );
  }
  for (const o of world?.NATURAL_OBSTACLES || []) {
    const base = world.naturalGroundBase(o.type, o.x, o.z, o.r);
    for (const b of naturalParts(o, base)) {
      insert(
        { x: b.x, z: b.z, r: b.sx, minY: b.y - b.sy / 2, maxY: b.y + b.sy / 2 },
        coverPlanes(b.shape, b.sx, b.sy),
        o.type === 'tree' ? 'wood' : o.type === 'bush' ? 'earth' : 'stone',
      );
    }
  }
  return (x, y, z) => {
    const floor = height(x, z);
    let best = Math.min(0.26, Math.abs(y - floor)),
      kind = y < floor + 0.26 ? 'earth' : 'stone';
    let nx = 0,
      ny = 1,
      nz = 0;
    for (const { p, c, s, w, d, kind: surface, planes } of bins.get(cell(x) + ',' + cell(z)) || []) {
      if (y < p.minY - 0.26 || y > p.maxY + 0.26) continue;
      const dx = x - p.x,
        dz = z - p.z,
        u = dx * c + dz * s,
        v = -dx * s + dz * c;
      if (planes) {
        // The support plane with the greatest signed distance is the exposed face.
        let gap = Math.max(p.minY - y, y - p.maxY),
          side = null,
          dot = -Infinity,
          face = null;
        for (const n of planes.normals) {
          const projection = dx * n.x + dz * n.z;
          if (projection > dot) {
            dot = projection;
            face = n;
          }
        }
        for (const band of planes.bands) {
          const distance = (dot + (y - p.minY) * band.slope - band.extent) / band.length;
          if (distance > gap) {
            gap = distance;
            side = band;
          }
        }
        if (Math.abs(gap) < best) {
          kind = surface;
          best = Math.abs(gap);
          nx = side ? face.x / side.length : 0;
          nz = side ? face.z / side.length : 0;
          ny = side ? side.slope / side.length : y > (p.minY + p.maxY) * 0.5 ? 1 : -1;
        }
        continue;
      }
      const round = p.type === 'round',
        len = round ? Math.hypot(dx, dz) : 0;
      const ax = round ? len - p.r : Math.abs(u) - w,
        az = round ? -Infinity : Math.abs(v) - d;
      const ay = Math.max(p.minY - y, y - p.maxY),
        gap = Math.max(ax, az, ay);
      if (Math.abs(gap) >= best) continue;
      kind = surface;
      best = Math.abs(gap);
      if (gap === ay) {
        nx = nz = 0;
        ny = y > (p.minY + p.maxY) * 0.5 ? 1 : -1;
      } else {
        ny = 0;
        if (round) {
          nx = dx / (len || 1);
          nz = dz / (len || 1);
        } else if (gap === ax) {
          nx = Math.sign(u) * c;
          nz = Math.sign(u) * s;
        } else {
          nx = -Math.sign(v) * s;
          nz = Math.sign(v) * c;
        }
      }
    }
    if (kind === 'earth' && best === Math.abs(y - floor)) {
      const dx = height(x - 0.08, z) - height(x + 0.08, z),
        dz = height(x, z - 0.08) - height(x, z + 0.08);
      const length = Math.hypot(dx, 0.16, dz);
      nx = dx / length;
      ny = 0.16 / length;
      nz = dz / length;
    }
    return { kind, nx, ny, nz };
  };
}

// A single fading wash in the existing world shaders. No shadow rendering,
// new point lights or material recompilation when events start or expire.
export function surfaceLight(T) {
  const origin = { value: new T.Vector4() },
    tint = { value: new T.Color(0) };
  return {
    origin,
    tint,
    attach(mat) {
      const old = mat.onBeforeCompile,
        key = mat.customProgramCacheKey();
      mat.customProgramCacheKey = () => key + '-wash1';
      mat.onBeforeCompile = function (shader, ...args) {
        old.call(this, shader, ...args);
        shader.uniforms.fxOrigin = origin;
        shader.uniforms.fxTint = tint;
        shader.fragmentShader =
          'uniform vec4 fxOrigin; uniform vec3 fxTint;\n' +
          shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
        if(fxOrigin.w>0.){
          vec3 delta=(viewMatrix*vec4(fxOrigin.xyz,1.)).xyz+vViewPosition;
          float d2=dot(delta,delta);
          float fall=max(0.,1.-d2*fxOrigin.w);
          float facing=max(0.,dot(normal,delta)*inversesqrt(d2+.001));
          outgoingLight+=fxTint*fall*fall*(.08+.92*facing)*(.10+diffuseColor.rgb*2.);
        }
        #include <opaque_fragment>`,
          );
      };
    },
  };
}

// R = soft bloom, G = turbulent dust, B = a broken, hot edge.
// This small deterministic texture is shared by live and replay batches.
function makeAtlas(T) {
  const n = 128,
    pixels = new Uint8Array(n * n * 4);
  let seed = 2417;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const noise = new Float32Array(n * n);
  for (let k = 4; k <= 64; k *= 2) {
    const grid = Float32Array.from({ length: (k + 1) ** 2 }, rand);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const u = (x * k) / n,
          v = (y * k) / n,
          i = Math.floor(u),
          j = Math.floor(v),
          a = u - i,
          b = v - j,
          l = j * (k + 1) + i;
        noise[y * n + x] +=
          ((((1 - a) * grid[l] + a * grid[l + 1]) * (1 - b) +
            ((1 - a) * grid[l + k + 1] + a * grid[l + k + 2]) * b -
            0.5) *
            1.3) /
          Math.sqrt(k);
      }
  }
  for (let i = 0; i < n * n; i++) {
    const x = (((i % n) + 0.5) / n) * 2 - 1,
      y = ((Math.floor(i / n) + 0.5) / n) * 2 - 1,
      r = Math.hypot(x, y);
    const f = clamp(1 - r, 0, 1),
      v = clamp(f * 1.25 + noise[i] * 0.92, 0, 1);
    pixels[i * 4] = 255 * f * f;
    pixels[i * 4 + 1] = 255 * v * Math.min(1, f * 4);
    pixels[i * 4 + 2] = 255 * clamp(1.55 * v - 0.3, 0, 1) * Math.min(1, f * 5);
    pixels[i * 4 + 3] = 255;
  }
  const map = new T.DataTexture(pixels, n, n);
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}
let atlas;
const vertexShader = `
attribute vec4 centerSize,shape,ink;
varying vec2 tex; varying float elevation; varying vec4 tint; varying float style;
void main(){
  vec4 p=viewMatrix*vec4(centerSize.xyz,1.);
  elevation=10.;tex=uv; tint=ink; style=shape.w;
  // Velocity is projected into camera space for streaks.
  vec2 axis=shape.xy;
  if(style>=4.){
    vec3 n=shape.xyz;
    vec3 tangent=normalize(cross(abs(n.y)>.95?vec3(0.,0.,1.):vec3(0.,1.,0.),n));
    p.xyz+=mat3(viewMatrix)*(position.x*tangent+position.y*cross(n,tangent))*centerSize.w;
  }else if(style==3.){
    vec2 v=(mat3(viewMatrix)*shape.xyz).xy;
    axis=v/max(.0001,length(v));
    p.xy+=axis*position.x*length(v)+vec2(-axis.y,axis.x)*position.y*centerSize.w;
  }else{
    vec2 local=mat2(axis.x,axis.y,-axis.y,axis.x)*position.xy*centerSize.w;
    p.xy+=local;
    elevation=local.y+shape.z;
  }
  tint.a*=smoothstep(.22,1.25,-p.z);
  gl_Position=projectionMatrix*p;
}`;
const fragmentShader = `
uniform sampler2D sheet;
varying vec2 tex; varying float elevation; varying vec4 tint; varying float style;
void main(){
  vec3 mask=texture2D(sheet,tex).rgb;
  float a=style==1.?mask.g:style==2.?mask.b:mask.r;
  if(style==3.)a=sqrt(a);
  vec3 color=tint.rgb;
  if(style>=4.){
    vec2 q=tex*2.-1.;
    if(style==5.)q.x*=1.55;
    float r=length(q)+.29*(mask.g-.35)+.06*sin(28.*q.x+7.*q.y);
    a=1.-smoothstep(.57,.96,r);
    color=mix(vec3(.008,.005,.004),tint.rgb,smoothstep(.36,.46,r)*(1.-smoothstep(.48,.86,r)));
  }
  if(style==1.)color*=.60+.60*mask.g+.24*tex.y;
  if(style==2.)color=mix(vec3(.72,.021,.001),vec3(1.,.32,.018),pow(mask.b,3.));
  a*=smoothstep(-.05,.24,elevation);
  gl_FragColor=vec4(color,a*tint.a);
  #include <colorspace_fragment>
}`;
function batch(T, additive, capacity) {
  const geo = new T.InstancedBufferGeometry();
  const plane = new T.PlaneGeometry(1, 1);
  geo.setIndex(plane.index);
  geo.setAttribute('position', plane.attributes.position);
  geo.setAttribute('uv', plane.attributes.uv);
  const data = new Float32Array(capacity * 12);
  const buffer = new T.InstancedInterleavedBuffer(data, 12).setUsage(T.DynamicDrawUsage);
  for (const [i, key] of ['centerSize', 'shape', 'ink'].entries())
    geo.setAttribute(key, new T.InterleavedBufferAttribute(buffer, 4, 4 * i));
  const material = new T.ShaderMaterial({
    uniforms: { sheet: { value: (atlas ??= makeAtlas(T)) } },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    toneMapped: false,
    vertexShader,
    fragmentShader,
    blending: additive ? T.AdditiveBlending : T.NormalBlending,
  });
  const mesh = new T.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = additive ? 6 : 5;
  mesh.raycast = () => {};
  return {
    mesh,
    data,
    finish(count) {
      mesh.visible = count > 0;
      geo.instanceCount = count;
      if (!count) return;
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, count * 12);
      buffer.needsUpdate = true;
    },
  };
}

const ember = [1, 0.32, 0.045],
  hot = [1, 0.72, 0.26],
  ice = [0.65, 0.86, 1],
  white = [1, 1, 0.93];
const soot = [0.045, 0.035, 0.03],
  ash = [0.18, 0.16, 0.14],
  sand = [0.48, 0.34, 0.19],
  red = [0.34, 0.018, 0.03];
const chips = {
  metal: [0.35, 0.38, 0.4],
  stone: [0.49, 0.46, 0.39],
  wood: [0.5, 0.28, 0.1],
  earth: [0.26, 0.18, 0.1],
};
const levels = { low: [24, 6, 128, 0.55], medium: [40, 10, 288, 0.8], high: [64, 16, 512, 1] };
export function createEffects(T) {
  const root = new T.Group(),
    base = batch(T, false, 512),
    glow = batch(T, true, 512);
  root.name = 'Atmospheric effects';
  root.add(base.mesh, glow.mesh);
  const impacts = [],
    bursts = [];
  let quality = 'medium',
    reduced = false,
    seed = 1,
    opaque = 0,
    bright = 0,
    maximum = 288;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const signed = () => rand() * 2 - 1;
  function add(list, m, kind, limit) {
    const x = Number(m.x),
      y = Number(m.y),
      z = Number(m.z);
    if (![x, y, z].every(Number.isFinite)) return;
    const key = String(m.id || kind);
    let hash = Math.floor(x * 128) ^ Math.floor(y * 347) ^ Math.floor(z * 541);
    for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 16777619);
    if (list.length >= limit) list.shift();
    list.push({
      x,
      y,
      z,
      kind,
      age: 0,
      seed: hash,
      radius: clamp(Number(m.radius) || 6, 1, 9),
      normal: m.normal,
    });
  }
  function draw(additive, type, color, x, y, z, size, alpha, angle = 0, vy = 0, vz = 10) {
    if (alpha < 0.008 || (additive ? bright : opaque) >= maximum) return;
    const a = additive ? glow.data : base.data,
      i = (additive ? bright++ : opaque++) * 12;
    a[i] = x;
    a[i + 1] = y;
    a[i + 2] = z;
    a[i + 3] = size;
    a[i + 4] = type >= 3 ? angle : Math.cos(angle);
    a[i + 5] = type >= 3 ? vy : Math.sin(angle);
    a[i + 6] = vz;
    a[i + 7] = type;
    a[i + 8] = color[0];
    a[i + 9] = color[1];
    a[i + 10] = color[2];
    a[i + 11] = alpha;
  }
  let winner = null,
    power = 0,
    range = 0,
    color = hot;
  function illuminate(e, strength, rgb, radius) {
    if (strength <= power) return;
    winner = e;
    power = strength;
    range = radius;
    color = rgb;
  }
  function surface(e, density) {
    const { age: t, kind, x, y, z } = e;
    if (kind === 'step') {
      const p = t / 0.38;
      draw(
        false,
        1,
        sand,
        x + 0.09 * p,
        y + 0.05 + 0.1 * p,
        z,
        0.21 + 0.34 * p,
        0.23 * (1 - p),
        rand() * TAU,
      );
      return;
    }
    const actor = kind === 'player',
      metal = kind === 'metal',
      dust = kind === 'earth';
    const { nx, ny, nz } = e.normal;
    if (!actor && nx * nx + ny * ny + nz * nz > 0.5) {
      draw(
        false,
        kind === 'wood' ? 5 : 4,
        metal ? ash : chips[kind],
        x + 0.006 * nx,
        y + 0.006 * ny,
        z + 0.006 * nz,
        dust ? 0.22 : metal ? 0.112 : 0.17,
        0.96 * clamp((e.life - t) / 0.65, 0, 1),
        nx,
        ny,
        nz,
      );
    }
    if (t > 0.58) return;
    if (!actor && t < 0.16) {
      const a = (1 - t / 0.16) ** 2 * (reduced ? 0.24 : 1);
      if (metal) illuminate(e, 4.4 * a, ember, 1.13);
      draw(
        true,
        0,
        metal ? hot : sand,
        x + nx * 0.04,
        y + ny * 0.04,
        z + nz * 0.04,
        metal ? 0.86 : 0.18,
        a * (metal ? 0.88 : 0.24),
      );
      if (metal) draw(true, 0, white, x + nx * 0.04, y + ny * 0.04, z + nz * 0.04, 0.25, a);
    }
    const flecks = Math.ceil((metal ? 14 : 9) * density);
    for (let i = 0; i < flecks; i++) {
      const v = 0.9 + rand() * (metal ? 5.6 : 2.1);
      let vx = (nx * 0.55 + signed()) * v;
      let vy = (0.36 + ny * 0.44 + signed() * 0.83) * v,
        vz = (nz * 0.55 + signed()) * v;
      if (!actor) {
        const recoil = Math.max(0, 0.35 * v - (nx * vx + ny * vy + nz * vz));
        vx += nx * recoil;
        vy += ny * recoil;
        vz += nz * recoil;
      }
      const life = (actor ? 0.17 : 0.26) * (0.72 + rand() * 0.8),
        p = t / life;
      if (p >= 1) continue;
      const px = x + vx * t,
        py = y + vy * t - 4.5 * t * t,
        pz = z + vz * t;
      const streak = metal && !reduced;
      const span = streak ? 0.065 : kind === 'wood' ? 0.049 : 0.021;
      draw(
        streak,
        3,
        actor ? red : metal ? (i % 2 ? hot : ember) : chips[kind],
        px,
        py,
        pz,
        streak ? 0.04 : 0.052,
        (1 - p) * (streak ? 1.42 : 0.99),
        vx * span,
        (vy - 9 * t) * span,
        vz * span,
      );
    }
    if (actor) return;
    const p = t / 0.58;
    for (let i = 0; i < Math.ceil(4 * density); i++) {
      const ease = 1 - (1 - p) ** 3,
        bias = 0.05 + ease * 0.24;
      draw(
        false,
        1,
        metal ? ash : dust ? sand : chips[kind],
        x + bias * nx + ease * signed() * 0.17,
        y + bias * ny + p * 0.29 + signed() * 0.13 * ease,
        z + bias * nz + ease * signed() * 0.17,
        0.14 + (0.45 + rand() * 0.36) * ease,
        (metal ? 0.22 : 0.52) * (1 - p) ** 1.6,
        rand() * TAU + p,
      );
    }
  }
  function bloom(e, density) {
    const { x, y, z, age: t } = e,
      flash = e.kind === 'flash',
      r = e.radius / 6;
    if (TACTICAL_PULSES[e.kind]) {
      const hex = TACTICAL_PULSES[e.kind].color;
      const color = [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
      const p = Math.min(1, t / 0.75), fade = 1 - p;
      for (let i = 0, count = reduced ? 12 : 24; i < count; i++) {
        const angle = i * TAU / count;
        draw(true, 0, color, x + Math.cos(angle) * e.radius * p, y + 0.25, z + Math.sin(angle) * e.radius * p,
          0.35 + 0.4 * fade, fade * (reduced ? 0.3 : 0.72), 0, 0, 0.2);
      }
      return;
    }
    const strength = reduced ? 0.18 : 1,
      a = Math.max(0, 1 - t / (flash ? 0.35 : 0.48)) ** 2 * strength;
    illuminate(e, 9 * a, flash ? ice : ember, 6 * r);
    const push = 1 - Math.exp(-9 * t);
    draw(true, 0, flash ? ice : ember, x, y + 0.4 * r, z, r * (3 + 5 * push), a * 0.79, 0, 0, 0.52 * r);
    draw(
      true,
      0,
      white,
      x,
      y + 0.38 * r,
      z,
      r * (1 + 2 * push),
      Math.min(1, a * 2) * Math.max(0, 1 - t / 0.19),
      0,
      0,
      0.5 * r,
    );
    if (flash) return;
    // Short-lived incandescent lobes cool into drifting plumes.
    for (let i = 0; i < Math.ceil(14 * density); i++) {
      const angle = rand() * TAU,
        h = 0.28 + rand() * 1.64,
        w = (2 - h) * rand() * 1.05;
      const p = t / (0.82 + rand() * 0.58),
        f = 1 - Math.exp(-t * 5);
      const px = x + r * (Math.cos(angle) * w * f + t * 0.46),
        py = y + r * (h * f + t * 0.72),
        pz = z + r * Math.sin(angle) * w * f;
      const roll = angle + t * (i % 2 ? 1 : -1),
        size = (1.28 + rand() * 1.34) * r;
      draw(
        false,
        1,
        i % 3 ? soot : ash,
        px,
        py,
        pz,
        size * (0.22 + f + p * 0.38),
        Math.min(0.84, 4 * t) * (1 - p),
        roll,
        0,
        py - y + 0.12,
      );
      const fire = clamp(1 - t / (0.28 + rand() * 0.33), 0, 1);
      draw(
        true,
        2,
        i % 3 ? ember : hot,
        px,
        py,
        pz,
        size * (0.34 + 0.77 * push),
        fire * strength * 0.58,
        roll,
        0,
        py - y + 0.12,
      );
    }
    for (let i = 0; i < Math.ceil(18 * density); i++) {
      const theta = i * 2.4,
        s = (1.6 + rand() * 1.68) * push * r;
      draw(
        false,
        1,
        ash,
        x + Math.cos(theta) * s,
        y + 0.08 + t * 0.23,
        z + Math.sin(theta) * s,
        r * (0.46 + push * 1.14),
        0.52 * Math.max(0, 1 - t / 0.77),
        theta + t,
        0,
        0.19 + t * 0.23,
      );
    }
    if (reduced) return;
    for (let i = 0; i < Math.ceil(42 * density); i++) {
      const theta = rand() * TAU,
        s = r * (2 + rand() * 7),
        vx = s * Math.sin(theta),
        vz = s * Math.cos(theta);
      const vy = (1 + rand() * 8) * r,
        life = 0.28 + rand() * 0.58;
      const k = (1 - Math.exp(-2.4 * t)) / 2.4,
        o = 0.054 * Math.exp(-2.4 * t);
      draw(
        true,
        3,
        i % 3 ? ember : hot,
        x + k * vx,
        y + k * vy - 3.5 * t * t,
        z + k * vz,
        0.056,
        (1 - t / life) * 1.37,
        vx * o,
        vy * o - 0.378 * t,
        vz * o,
      );
    }
  }
  function render(dt, light, eye) {
    opaque = bright = power = 0;
    winner = null;
    const [cap, burstCap, budget, factor] = levels[quality];
    maximum = budget;
    const density = factor * (reduced ? 0.5 : 1);
    function visit(list, limit, fn) {
      if (list.length > limit) list.splice(0, list.length - limit);
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i];
        e.age += dt;
        e.life =
          e.kind === 'step'
            ? 0.38
            : e.kind === 'player'
              ? 0.3
              : list === bursts
                ? e.kind === 'flash'
                  ? 0.36
                  : 1.4
                : quality === 'low'
                  ? 2.5
                  : quality === 'medium'
                    ? 3.4
                    : 4.6;
        if (e.age >= e.life) {
          list.splice(i, 1);
          continue;
        }
        if (!light) continue;
        const d2 = (e.x - eye.x) ** 2 + (e.y - eye.y) ** 2 + (e.z - eye.z) ** 2;
        if (d2 > (list === bursts ? 19600 : 3600)) continue;
        seed = e.seed;
        fn(e, density * (d2 > 676 ? 0.45 : 1));
      }
    }
    visit(bursts, burstCap, bloom);
    visit(impacts, cap, surface);
    base.finish(opaque);
    glow.finish(bright);
    if (light) {
      light.origin.value.w = 0;
      if (winner) {
        const { x, y, z, normal: n } = winner;
        light.origin.value.set(
          x + (n ? n.nx * 0.24 : 0),
          y + (n ? n.ny * 0.24 : 0.68),
          z + (n ? n.nz * 0.24 : 0),
          1 / (range * range),
        );
        light.tint.value.setRGB(color[0] * power, color[1] * power, color[2] * power);
      }
    }
  }
  return {
    root,
    impacts,
    bursts,
    render,
    configure(level, quiet) {
      quality = levels[level] ? level : 'medium';
      reduced = quiet;
    },
    impact(m, kind) {
      add(impacts, m, kind, levels[quality][0]);
    },
    burst(m, kind) {
      add(bursts, m, kind, levels[quality][1]);
    },
    clear() {
      impacts.length = bursts.length = 0;
      base.finish(0);
      glow.finish(0);
    },
  };
}
