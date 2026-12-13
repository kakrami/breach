// Shared, seamless cloud field. Generate once at startup, never in the frame loop.
let clouds;
function noiseTexture(T) {
  if (clouds) return clouds;
  const n = 256,
    field = new Uint8Array(n * n);
  let seed = 331;
  const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  for (let grid = 4, weight = 126; grid <= 128; grid *= 2, weight *= 0.5) {
    const knots = Float32Array.from({ length: grid * grid }, rand);
    for (let y = 0; y < n; y++) {
      const v = (y * grid) / n,
        j = Math.floor(v),
        f = v - j,
        b = f * f * (3 - 2 * f);
      const row = j * grid,
        next = ((j + 1) % grid) * grid;
      for (let x = 0; x < n; x++) {
        const u = (x * grid) / n,
          i = Math.floor(u),
          g = u - i,
          a = g * g * (3 - 2 * g),
          k = (i + 1) % grid;
        const lo = knots[row + i] * (1 - a) + knots[row + k] * a;
        const hi = knots[next + i] * (1 - a) + knots[next + k] * a;
        field[y * n + x] += weight * (lo * (1 - b) + hi * b);
      }
    }
  }
  clouds = new T.DataTexture(field, n, n, T.RedFormat);
  clouds.wrapS = clouds.wrapT = T.RepeatWrapping;
  clouds.magFilter = T.LinearFilter;
  clouds.minFilter = T.LinearMipmapLinearFilter;
  clouds.generateMipmaps = true;
  clouds.needsUpdate = true;
  return clouds;
}
export function createSky(T, color, sun, amount = 0.45, dark = false) {
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      haze: { value: new T.Color(color) },
      keyDir: { value: sun.clone().normalize() },
      cloudOffset: { value: 0 },
      coverage: { value: Math.max(0, Math.min(1, amount)) },
      daylight: { value: dark ? 0 : 1 },
      cloudField: { value: noiseTexture(T) },
    },
    vertexShader: `varying vec3 ray;
      void main(){
        ray=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p.xyww;
      }`,
    fragmentShader: `varying vec3 ray;
      uniform vec3 haze,keyDir;
      uniform float coverage,daylight,cloudOffset;
      uniform sampler2D cloudField;
      void main(){
        vec3 d=normalize(ray);
        float h=max(.0,d.y);
        vec3 zenith=mix(haze*vec3(.21,.39,.63),vec3(.032,.17,.313),daylight*(1.-coverage*.62));
        vec3 rgb=mix(haze,zenith,1.-exp(-4.0*h));
        float facing=max(dot(d,keyDir),0.);
        vec2 uv=d.xz*.16/(h+.13)+vec2(cloudOffset,0.);
        float n=texture2D(cloudField,uv).r*.78+texture2D(cloudField,uv*3.2).r*.22;
        float density=smoothstep(.61-coverage*.29,.80-coverage*.29,n)*smoothstep(.0,.16,h);
        vec3 sunlight=vec3(1.,.80,.54)*daylight*(1.-coverage*.74);
        rgb+=sunlight*(.39*pow(facing,8.)+.72*pow(facing,85.)+2.*smoothstep(.99945,.99989,facing));
        vec3 shade=mix(haze*1.31,vec3(.97,.94,.88),daylight);
        shade*=mix(vec3(1.),vec3(.68,.77,.86),smoothstep(.50,.78,n)*daylight);
        shade+=sunlight*pow(facing,5.)*(1.-density)*.65;
        rgb=mix(rgb,shade,density*.87);
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`,
  });
  mat.userData.modSky = true;
  const mesh = new T.Mesh(new T.SphereGeometry(1, 16, 10), mat);
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  mesh.renderOrder = 40;
  return mesh;
}

// Bake projected static footprints into a single-channel mask for devices
// without shadow maps. Coordinates match the world XZ plane, including roads.
function outline(points) {
  points.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const half = (arr) => {
    const result = [];
    for (const p of arr) {
      while (result.length > 1) {
        const a = result.at(-2),
          b = result.at(-1);
        if ((b[0] - a[0]) * (p[1] - a[1]) > (b[1] - a[1]) * (p[0] - a[0])) break;
        result.pop();
      }
      result.push(p);
    }
    result.pop();
    return result;
  };
  return [...half(points), ...half(points.reverse())];
}
export function createGroundLight(T, size, colliders, height, sun) {
  const n = 1024,
    canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, n, n);
  ctx.translate(n / 2, n / 2);
  ctx.scale(n / size, n / size);
  function fill(points, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [x, z] of points) ctx.lineTo(x, z);
    ctx.closePath();
    ctx.fill();
  }
  const bases = [];
  if (sun.y > 0)
    for (const o of colliders) {
      if (o.type !== 'box' && o.type !== 'round') continue;
      const h = height(o.x, o.z),
        top = Math.min(16, o.maxY - h),
        bottom = Math.max(0, o.minY - h);
      if (!(top > 0.12 && bottom < top)) continue;
      const a = ((o.rot || 0) * Math.PI) / 180,
        c = Math.cos(a),
        s = Math.sin(a);
      const base =
        o.type === 'box'
          ? [
              [1, 1],
              [-1, 1],
              [-1, -1],
              [1, -1],
            ].map(([x, z]) => [
              o.x + 0.5 * (x * o.w * c - z * o.d * s),
              o.z + 0.5 * (x * o.w * s + z * o.d * c),
            ])
          : Array.from({ length: 8 }, (_, i) => [
              o.x + o.r * Math.cos((i * Math.PI) / 4),
              o.z + o.r * Math.sin((i * Math.PI) / 4),
            ]);
      const project = (y) =>
        base.map(([x, z]) => [x - (sun.x * y) / Math.max(14, sun.y), z - (sun.z * y) / Math.max(14, sun.y)]);
      fill(outline([...project(bottom), ...project(top)]), '#656565');
      if (bottom < 0.24) bases.push(base);
    }
  for (const base of bases) fill(base, '#343434');
  ctx.resetTransform();
  ctx.filter = 'blur(.82px)';
  ctx.drawImage(canvas, 0, 0);
  const pixels = ctx.getImageData(0, 0, n, n).data,
    mask = new Uint8Array(n * n);
  for (let i = 0; i < mask.length; i++) mask[i] = pixels[i * 4];
  const map = new T.DataTexture(mask, n, n, T.RedFormat);
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  const strength = { value: 1 };
  return {
    map,
    strength,
    apply(mat) {
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.floorMask = { value: map };
        shader.uniforms.floorStrength = strength;
        shader.uniforms.floorWidth = { value: size };
        shader.vertexShader =
          'varying vec2 floorPos; uniform float floorWidth;\n' +
          shader.vertexShader.replace(
            '#include <project_vertex>',
            '#include <project_vertex>\nfloorPos=(modelMatrix*vec4(transformed,1.)).xz/floorWidth+.5;',
          );
        shader.fragmentShader =
          'varying vec2 floorPos;uniform sampler2D floorMask;uniform float floorStrength;\n' +
          shader.fragmentShader.replace(
            '#include <map_fragment>',
            '#include <map_fragment>\ndiffuseColor.rgb*=1.-vec3(1.,.90,.72)*floorStrength*(1.-texture2D(floorMask,floorPos).r);',
          );
      };
      mat.customProgramCacheKey = () => 'breach-floor-1';
    },
  };
}
