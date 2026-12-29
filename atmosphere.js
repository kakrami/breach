import { naturalParts } from './collision-primitives.js?v=4.14.129';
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
export function createSky(T, color, sun, amount = 0.45, dark = false, panorama = null) {
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    defines: panorama ? { RIDGELINE: 1 } : {},
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      storm:{value:0},stormGlow:{value:0},skySign:{value:new T.Vector3()},
      solarAsh:{value:0},ridges: { value: panorama },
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
      uniform vec3 haze,keyDir,skySign;
      uniform float storm,stormGlow;
      uniform float solarAsh,coverage,daylight,cloudOffset;
      uniform sampler2D cloudField, ridges;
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
        float skyline=1.;
        #ifdef RIDGELINE
          float az=atan(d.z,d.x)/6.2831853+.5;
          float elevation=atan(d.y,length(d.xz));
          float halo=pow(facing,8.);
          vec3 dry=mix(vec3(.81,.46,.32),vec3(.075,.165,.275),smoothstep(.05,.68,h));
          dry=mix(dry,vec3(.017,.064,.145),smoothstep(.63,1.,h));
          float cloud=texture2D(cloudField,uv*vec2(1.1,2.2)+.18).r;
          float cloudBody=smoothstep(.42,.68,.6*n+.4*cloud)*smoothstep(.02,.24,h);
          vec3 bank=mix(vec3(.88,.57,.42),vec3(.19,.215,.30),smoothstep(.51,.65,n));
          bank+=vec3(1.,.37,.095)*halo*.78;
          vec3 sunset=mix(dry,bank,cloudBody*.95);
          sunset+=vec3(1.,.48,.14)*(.4*halo+.85*pow(facing,52.)+.8*pow(facing,600.));
          sunset+=vec3(1.,.88,.6)*2.*smoothstep(.99952,.99967,facing);
          rgb=mix(rgb,sunset,daylight);
          vec4 rangeColor=texture2D(ridges,vec2(az,clamp((elevation+.052)*1.56,.002,.998)));
          vec3 relief=rangeColor.rgb*mix(vec3(.14,.23,.34),vec3(1.),daylight);
          relief+=vec3(.29,.102,.032)*pow(facing,22.)*daylight;
          rgb=mix(rgb,relief,rangeColor.a);
          skyline=1.-rangeColor.a;
        #endif
        if(storm>0.){
          float bankDepth=smoothstep(.28,.71,n+.08*h);
          float front=smoothstep(.04,.40,h+.22*n);
          vec3 shelf=mix(vec3(.21,.29,.39),vec3(.026,.044,.081),bankDepth);
          shelf*=1.-.29*smoothstep(.12,.6,h);
          shelf+=vec3(.32,.51,.74)*stormGlow*(1.-.68*bankDepth);
          rgb=mix(rgb,shelf*mix(.27,1.,daylight),storm*mix(.49,.96,front)*skyline);
          rgb*=1.-.32*(1.-skyline)*storm;
        }
        rgb+=skySign*skyline*(1.-smoothstep(.0,.46,h));
        rgb=mix(rgb,mix(vec3(.76,.29,.052),vec3(.28,.072,.018),smoothstep(.02,.88,d.y)),solarAsh*.88);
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
export function createGroundLight(T, size, colliders, height, sun, world) {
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
  function project(points, y) {
    return points.map(([x, z]) => [
      x - (sun.x * y) / Math.max(14, sun.y),
      z - (sun.z * y) / Math.max(14, sun.y),
    ]);
  }
  if (sun.y > 0 && world) {
    for (const o of world.NATURAL_OBSTACLES) {
      if (o.type !== 'tree') continue;
      const ground = world.naturalGroundBase(o.type, o.x, o.z, o.r);
      for (const b of naturalParts(o, ground)) {
        if (b.shape !== 'crown') continue;
        const ring = Array.from({ length: 16 }, (_, i) => [
          b.x + b.sx * Math.cos((i * Math.PI) / 8),
          b.z + b.sz * Math.sin((i * Math.PI) / 8),
        ]);
        fill(
          outline([
            ...project(ring, b.y - ground - b.sy / 2),
            ...project([[o.x, o.z]], b.y - ground + b.sy / 2),
          ]),
          '#656565',
        );
      }
    }
    for (const p of world.PYRAMIDS) {
      const r = p.base / 2;
      const base = [
        [p.x - r, p.z - r],
        [p.x - r, p.z + r],
        [p.x + r, p.z - r],
        [p.x + r, p.z + r],
      ];
      fill(outline([...base, ...project([[p.x, p.z]], p.h)]), '#656565');
      bases.push(outline(base));
    }
  }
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
      fill(outline([...project(base, bottom), ...project(base, top)]), '#656565');
      if (bottom < 0.24) bases.push(base);
    }
  ctx.lineWidth = 0.55;
  ctx.strokeStyle = 'rgba(39,34,29,.42)';
  ctx.lineJoin = 'round';
  for (const base of bases) {
    fill(base, '#343434');
    ctx.stroke();
  }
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
    apply(mat, detail = null) {
      mat.onBeforeCompile = (shader) => {
        if (detail) {
          shader.uniforms.grit = { value: detail };
          shader.fragmentShader =
            'varying vec4 gritCoords; uniform sampler2D grit;\n' +
            shader.fragmentShader.replace(
              '#include <map_fragment>',
              `#include <map_fragment>
            vec2 field = gritCoords.xy;
            vec3 stone = texture2D(grit,field).rgb;
            float grain = texture2D(grit,gritCoords.zw).r;
            float bed = texture2D(grit,field*.37).g;
            float ochre = smoothstep(.32,.62,stone.r*.57+bed*.43+(grain-.5)*.18);
            diffuseColor.rgb*=mix(vec3(.35,.55,.66),vec3(1.38,1.02,.78),ochre)*(.34+grain*1.32);
            `,
            );
        }
        shader.uniforms.floorMask = { value: map };
        shader.uniforms.floorStrength = strength;
        shader.uniforms.floorWidth = { value: size };
        shader.vertexShader =
          (detail?'varying vec4 gritCoords;':'')+'varying vec2 floorPos; uniform float floorWidth;\n' +
          shader.vertexShader.replace(
            '#include <project_vertex>',
            '#include <project_vertex>\nfloorPos=(modelMatrix*vec4(transformed,1.)).xz/floorWidth+.5;'+(detail?'gritCoords.xy=floorPos*6.7;gritCoords.zw=mat2(.81,.59,-.59,.81)*gritCoords.xy*8.7;':''),
          );
        shader.fragmentShader =
          'varying vec2 floorPos;uniform sampler2D floorMask;uniform float floorStrength;\n' +
          shader.fragmentShader.replace(
            '#include <map_fragment>',
            '#include <map_fragment>\ndiffuseColor.rgb*=1.-vec3(1.,.90,.72)*floorStrength*(1.-texture2D(floorMask,floorPos).r);',
          );
      };
      mat.customProgramCacheKey = () => (detail ? 'breach-scree' : 'breach-floor-1');
    },
  };
}
