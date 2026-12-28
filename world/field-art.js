import { industrialFinish } from './industrial-finishes.js?v=4.14.120';
// Reusable, deterministic material maps. Keep solid surfaces on the collision mesh.
const maps = new Map();
function seeded(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function paint(T, key, width, height, fn) {
  if (maps.has(key)) return maps.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  fn(ctx, seeded(18913));
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.userData.preserveWorldTexture = true;
  tex.anisotropy = 2;
  maps.set(key, tex);
  return tex;
}
function streaks(c, r, count) {
  for (let i = 0; i < count; i++) {
    c.fillStyle = r() < 0.47 ? 'rgba(245,223,179,.16)' : 'rgba(22,21,20,.15)';
    c.fillRect(r() * c.canvas.width, r() * c.canvas.height, 1 + r() * 2, 1 + Math.pow(r(), 12) * 55);
  }
}
function panel(c, r, wood) {
  function rect(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  rect(0, 0, 512, 512, '#262827');
  for (let i = 0; i < 8; i++) {
    const x = i * 64;
    const g = c.createLinearGradient(x, 0, x + 64, 0);
    const colors = wood
      ? ['#674b34', '#c79f71', '#a78056', '#b98d5f', '#654937']
      : ['#484d50', '#b2b2ab', '#878887', '#757679', '#545961'];
    [0, 0.12, 0.24, 0.79, 1].forEach((p, j) => g.addColorStop(p, colors[j]));
    rect(x, 0, wood ? 61 : 64, 512, g);
    if (wood)
      for (let j = 0; j < 105; j++)
        rect(x + r() * 61, r() * 512, 0.5 + r() * 1.4, r() * 110, r() > 0.5 ? '#382d2026' : '#efd39733');
  }
  function beam(x, y, w, h) {
    rect(x, y, w + 5, h + 6, '#1c1e1edc');
    rect(x, y, w, h, '#383d3d');
    rect(x, y, w, 3, '#a09a8c');
    rect(x, y, 3, h, '#7d7b72');
    for (let i = 14; i < Math.max(w, h); i += 58) {
      let xx = x + (w > h ? i : w / 2),
        yy = y + (w > h ? h / 2 : i);
      rect(xx - 4, yy - 4, 9, 10, '#212422');
      rect(xx - 3, yy - 4, 6, 6, '#b5b5a5');
    }
  }
  if (wood) {
    c.save();
    c.translate(256, 256);
    c.rotate(-Math.PI * 0.25);
    rect(-26, -340, 55, 680, '#241e18a6');
    rect(-24, -340, 44, 680, '#ba9465');
    rect(-24, -340, 3, 680, '#efd4a1');
    c.restore();
  }
  for (const x of [0, 482]) beam(x, 0, 30, 512);
  for (const y of [0, 472]) beam(0, y, 512, 40);
  for (const x of [70, 423]) {
    rect(x - 3, 40, 25, 432, '#191b1ab0');
    rect(x, 40, 17, 432, '#555859');
    rect(x + 3, 40, 5, 432, '#969287');
    for (const y of [51, 416]) {
      beam(x - 9, y, 34, 44);
      rect(x - 6, y + 8, 27, 8, '#c7bfaa');
    }
  }
  for (const y of [7, 480])
    for (const x of [38, 373]) {
      rect(x, y, 101, 23, '#171b1e');
      c.fillStyle = '#e4a33e';
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(x + i * 31, y + 23);
        c.lineTo(x + i * 31 + 14, y);
        c.lineTo(x + i * 31 + 30, y);
        c.lineTo(x + i * 31 + 16, y + 23);
        c.fill();
      }
    }
  rect(111, 76, 127, 70, '#24292b');
  rect(111, 76, 6, 70, '#e9ac45');
  c.font = 'bold 32px sans-serif';
  c.fillStyle = '#eee6d4';
  c.fillText(wood ? 'BX 07' : 'C 14', 128, 112);
  for (let i = 0; i < 30; i++) rect(128 + i * 3, 120, 1 + r() * 2, 13, '#ccc2ac');
  rect(338, 359, 60, 68, '#d5c7a8');
  c.font = 'bold 37px sans-serif';
  c.fillStyle = '#30322e';
  c.fillText('↑↑', 339, 401, 57);
  rect(346, 410, 43, 5, '#30322e');
  streaks(c, r, 9200);
}
function revetment(c, r) {
  c.fillStyle = '#222831';
  c.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 8; j++)
    for (let i = -1; i < 5; i++) {
      const x = 128 * i + 64 * (j % 2),
        y = 64 * j;
      const g = c.createLinearGradient(x, y, x, y + 62);
      g.addColorStop(0, '#e1d0ac');
      g.addColorStop(0.09, '#a79e8c');
      g.addColorStop(0.87, r() > 0.5 ? '#797469' : '#898475');
      g.addColorStop(1, '#504c45');
      c.fillStyle = g;
      c.fillRect(x, y, 126, 61);
      for (let a of [10, 116])
        for (let b of [10, 51]) {
          c.fillStyle = '#494644';
          c.fillRect(x + a, y + b, 4, 4);
        }
    }
  for (const y of [92, 438]) {
    c.fillStyle = '#26353b';
    c.fillRect(0, y, 512, 46);
    c.fillStyle = '#efa33c';
    c.fillRect(0, y, 512, 8);
    c.fillStyle = '#6d7474';
    c.fillRect(0, y + 41, 512, 3);
    for (let i = 0; i < 512; i += 16) {
      c.fillStyle = '#161e25';
      c.fillRect(i, y + 15, 10, 19);
    }
  }
  streaks(c, r, 15500);
}
function granite(c, r) {
  c.fillStyle = '#928677';
  c.fillRect(0, 0, 512, 512);
  // Fractured faces and mineral seams at several scales.
  for (let step = 128; step >= 4; step /= 2) {
    const n = 512 / step;
    const nodes = Array.from({ length: n * n }, () => [r() - 0.5, r() - 0.5, r()]);
    function point(i, j) {
      const p = nodes[((i + n) % n) + n * ((j + n) % n)];
      return [(i + p[0] * 0.88) * step, (j + p[1] * 0.88) * step, p[2]];
    }
    for (let j = -1; j <= n; j++)
      for (let i = -1; i <= n; i++) {
        const a = point(i, j),
          b = point(i + 1, j),
          d = point(i, j + 1),
          e = point(i + 1, j + 1);
        for (const [u, v, w] of [
          [a, b, d],
          [b, e, d],
        ]) {
          c.beginPath();
          c.moveTo(u[0], u[1]);
          c.lineTo(v[0], v[1]);
          c.lineTo(w[0], w[1]);
          c.closePath();
          c.globalAlpha = 0.1 + 0.36 * u[2];
          c.fillStyle =
            v[2] < 0.33 ? '#2e3235' : v[2] < 0.72 ? '#878077' : w[2] > 0.32 ? '#d8cdba' : '#77724b';
          c.fill();
          if (step >= 16 && w[2] > 0.68) {
            c.lineWidth = step * 0.035;
            c.strokeStyle = '#21232a';
            c.stroke();
          }
        }
      }
  }
  c.globalAlpha = 1;
}
export function finishCover(T, batch, key) {
  if (!batch || typeof document === 'undefined') return;
  const mat = batch.material;
  if (industrialFinish(T, mat, key)) return;
  if (key === 'rock' || key === 'pyramid') {
    const rock = key === 'rock';
    mat.color.setHex(rock ? 0xbab9af : 0xe3d9c4);
    mat.flatShading = true;
    mat.map = paint(T, key, 512, 512, rock ? granite : revetment);
    // Side UVs are projected on each face so courses stay level all the way up.
    const g = batch.geometry,
      { uv, position } = g.attributes;
    if (rock) {
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 3);
    } else {
      const sides = g.parameters.radialSegments;
      for (let i = 0; i < 2 * (sides + 1); i++)
        uv.setX(i, uv.getX(i) * sides - (position.getY(i) > 0.49 ? 0.5 : 0));
    }
    return;
  }
  if (['plasterWall','stoneTrim','ochreWall','woodShutter','blueGate'].includes(key)) {
    // Map modular architecture onto continuous world coordinates. Stone courses
    // retain their scale and grain rather than repeating on every wall segment.
    const stone=key==='ochreWall'||key==='stoneTrim', wood=key==='woodShutter'||key==='blueGate';
    const variant=wood?'timber':stone?(key==='stoneTrim'?'cut-stone':'rough-stone'):'stucco';
    mat.map=paint(T,'architecture-'+variant,512,512,(c,r)=>{
      const base=wood?[151,120,87]:stone?[200,177,143]:[226,207,178];
      c.fillStyle='rgb('+base.join(',')+')';c.fillRect(0,0,512,512);
      const color=(k)=>'rgb('+base.map(v=>Math.max(0,Math.min(255,Math.round(v*k)))).join(',')+')';
      if(stone){
        const rows=8;
        for(let y=0;y<rows;y++)for(let x=-1;x<4;x++){
          const h=512/rows,w=128,xx=x*w+(y%2)*w/2,yy=y*h;
          c.fillStyle=color(.87+r()*.22);c.fillRect(xx+1.5,yy+1.5,w-3,h-3);
          c.strokeStyle='rgba(62,43,29,.27)';c.lineWidth=2;c.strokeRect(xx+1,yy+1,w-2,h-2);
          c.strokeStyle='rgba(255,237,194,.24)';c.beginPath();c.moveTo(xx+2,yy+h-2);c.lineTo(xx+2,yy+2);c.lineTo(xx+w-2,yy+2);c.stroke();
          for(let i=0;i<38;i++){
            c.fillStyle=r()>.48?'rgba(255,242,214,.12)':'rgba(67,52,39,.11)';
            c.fillRect(xx+4+r()*(w-12),yy+4+r()*(h-9),1+r()*12,.5+r()*2);
          }
        }
      }else if(wood){
        for(let i=0;i<8;i++){
          const xx=i*64;c.fillStyle=color(.78+r()*.28);c.fillRect(xx+1,0,62,512);
          c.fillStyle='rgba(31,21,17,.34)';c.fillRect(xx,0,2,512);
          for(let j=0;j<95;j++){
            c.fillStyle=r()>.5?'rgba(242,207,165,.16)':'rgba(43,30,22,.17)';
            c.fillRect(xx+3+r()*58,r()*512,.5+r()*1.6,4+r()*90);
          }
        }
        for(const yy of [97,415]){
          c.fillStyle='rgba(38,30,26,.68)';c.fillRect(0,yy,512,10);
          for(let xx=18;xx<512;xx+=64){c.fillStyle='#a18e72';c.fillRect(xx,yy+3,3,3);}
        }
      }else{
        for(let i=0;i<2200;i++){
          c.fillStyle=r()>.46?'rgba(255,244,222,.075)':'rgba(84,69,54,.06)';
          c.fillRect(r()*512,r()*512,.6+r()*9,.7+r()*6);
        }
      }
    });
    // All pieces use the same anchor, including door fills and bevels.
    mat.customProgramCacheKey = () => 'breach-architectural-world-uv-v3-'+variant;
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>',
      `#include <uv_vertex>
      #ifdef USE_MAP
      vec4 localP=vec4(position,1.);
      vec3 localN=normal;
      #ifdef USE_INSTANCING
      localP=instanceMatrix*localP;
      localN=normalize(mat3(instanceMatrix)*localN);
      #endif
      vec3 p=(modelMatrix*localP).xyz;
      vec3 n=normalize(mat3(modelMatrix)*localN);
      vec2 worldUv;
      if(abs(n.y)>.72)worldUv=p.xz;
      else {
        vec2 tangent=normalize(vec2(n.z,-n.x));
        worldUv=vec2(dot(p.xz,tangent),p.y);
      }
      vMapUv=worldUv*${wood?'.48':'.25'};
      #endif`);
    };
    return;
  }
  if(key==='woodenCrate'||key==='supplyCase'){
    const wood=key==='woodenCrate';
    mat.map=paint(T,key,512,512,(c,r)=>{
      const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
      rect(0,0,512,512,wood?'#82694c':'#686c58');
      if(wood){
        for(let x=0;x<512;x+=64){
          const v=Math.floor(117+r()*37);rect(x+2,0,60,512,`rgb(${v},${v-25},${v-47})`);
          for(let k=0;k<120;k++)rect(x+3+r()*57,r()*512,1+r()*1.6,4+r()*82,r()>.5?'#e8c49a24':'#3b261923');
        }
        const beam=(x,y,w,h)=>{
          rect(x,y,w,h,'#997e59');rect(x+3,y+3,w-6,h-6,'#ad9067');rect(x+3,y+3,w-6,2,'#dcc09a');
        };
        c.save();c.translate(256,256);c.rotate(-Math.PI/4);beam(-24,-370,48,740);c.restore();
        beam(0,0,512,37);beam(0,475,512,37);beam(0,0,37,512);beam(475,0,37,512);
      }else{
        rect(12,14,488,484,'#777c61');rect(19,21,474,470,'#889075');
        for(const x of [44,222,400]){rect(x,55,69,402,'#505743');rect(x+6,59,56,392,'#999b80');rect(x+13,66,38,377,'#6b735a');}
        for(const y of [16,463]){rect(0,y,512,33,'#474d40');rect(0,y,512,3,'#a7a78d');}
        for(const x of [94,384]){rect(x,28,34,41,'#353c32');rect(x+5,31,24,32,'#828978');}
      }
      for(let k=0;k<1800;k++)rect(r()*512,r()*512,.5+r()*3,.5+r()*3,r()>.5?'#ffffff10':'#17160f12');
    });
    return;
  }
  const wood = key === 'crate';
  if (!wood && !key.startsWith('container')) return;
  mat.map = paint(T, wood ? 'crate' : 'steel', 512, 512, (c, r) => panel(c, r, wood));
  if (wood) mat.color.setHex(0xd1d3d6);
  else mat.color.multiplyScalar(2.05);
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      `#include <uv_vertex>
    #ifdef USE_MAP
    
    #ifdef USE_INSTANCING
    float sideLength=abs(normal.x)>.5?length(instanceMatrix[2].xyz):length(instanceMatrix[0].xyz);
    vMapUv.x*=max(1.,floor(sideLength/4.+.5));
    if(abs(normal.y)>.5)vMapUv.y*=max(1.,floor(length(instanceMatrix[2].xyz)/4.+.5));
    #endif
    #endif`,
    );
  };
}

// Draw overlapping evergreen sprays. Tiling the same sprays on the solid inner
// surface and on short cutout skirts keeps the center opaque from every angle.
function cedar(c, r, fringe) {
  const w = c.canvas.width,
    h = c.canvas.height;
  if (!fringe) {
    c.fillStyle = '#142e27';
    c.fillRect(0, 0, w, h);
  }
  for (let layer = fringe ? 1 : 8; layer >= 0; layer--) {
    for (let i = -3; i <= 26; i++) {
      const x = ((i + r()) * w) / 24,
        y = fringe ? layer * 14 - 8 : (layer * h) / 8 - 45;
      const lift = r() * 19,
        reach = (fringe ? 82 : 80) + r() * 43;
      const tone = r();
      for (let j = 0; j < 65; j++) {
        const t = j / 65,
          side = j % 2 ? -1 : 1,
          dx = side * (1 - t) * (0.5 + r() * 0.6) * 40;
        const a = x + lift * t,
          b = y + reach * t;
        const shade = tone + 0.37 * r() - 0.35 * t;
        c.strokeStyle =
          shade < 0.25
            ? '#193a31'
            : shade < 0.51
              ? '#2a4b3a'
              : shade < 0.72
                ? '#405f47'
                : shade < 0.94
                  ? '#557354'
                  : '#849466';
        c.lineWidth = 1.8 + 2 * r();
        c.beginPath();
        c.moveTo(a, b);
        c.lineTo(a + dx, b + 18 + 17 * r());
        c.stroke();
      }
    }
  }
}
function skirt(T, batches, scenery) {
  const points = [],
    uv = [],
    indices = [];
  for (let row = 0; row < 5; row++)
    for (let i = 0; i < 18; i++) {
      const angle = (i * Math.PI) / 9;
      const start = 0.18 + row * 0.172;
      const k = points.length / 3;
      for (const lower of [0, 1])
        for (const j of [0, 1]) {
          const a = angle + (j * Math.PI) / 9;
          const dist = lower ? start + 0.19 : start - 0.05;
          const radius = (i + j) % 2 ? Math.cos(Math.PI / 9) : 1;
          const d = (dist + (lower ? 0.061 : -0.015)) * radius;
          points.push(Math.sin(a) * d, 0.5 - dist, Math.cos(a) * d);
          uv.push((i + j) / 18, 1 - lower);
        }
      indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  const mat = new T.MeshBasicMaterial({
    map: paint(T, 'sprigs', 1024, 128, (c, r) => cedar(c, r, true)),
    color: 0x9fae9f,
    alphaTest: 0.38,
    side: T.DoubleSide,
  });
  const mesh = scenery.addStaticInstancedMesh(g, mat, batches, { castShadow: false, receiveShadow: false });
  mesh.raycast = () => {};
}
export function dressPlants(T, batches, materials, scenery) {
  if (typeof document === 'undefined') return;
  for (let i of [1, 2])
    if (batches[i].length) {
      materials[i].map = paint(T, 'cedar', 1024, 512, (c, r) => cedar(c, r, false));
      materials[i].color.setHex(i === 1 ? 0xe9f4ec : 0xffefa5);
    }
  if (!batches[0].length) return;
  materials[0].color.setHex(0xb59679);
  skirt(T, batches[1], scenery);
}
function forestMap(c, r) {
  for (let tree = 0; tree < 4; tree++) {
    const x = tree * 128 + 64;
    c.fillStyle = '#fff';
    c.fillRect(x - 1, 9, 2, 247);
    for (let j = 0; j < 138; j++) {
      const side = j % 2 ? 1 : -1;
      const y = 6 + j * 1.48;
      const reach = side * (2 + Math.pow(j / 138, 0.8) * 53) * (0.38 + 0.62 * r());
      const fall = 6 + r() * (j / 5 + 5);
      for (let k = 0; k <= 22; k++) {
        const t = k / 22;
        c.beginPath();
        c.moveTo(x + t * reach, y + t * fall);
        c.lineTo(x + t * reach + side * (2 + 4 * r()), y + t * fall + 3 + r() * 11);
        c.lineTo(x + t * reach + side * 4, y + t * fall + 1);
        c.fill();
      }
    }
  }
}
export function addTreeLine(T, root, height, edge) {
  const rand = seeded(521),
    pos = [],
    uv = [],
    colors = [],
    ix = [];
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2,
      dx = Math.cos(a),
      dz = Math.sin(a);
    for (let i = 0; i < 240; i++) {
      const along = (rand() * 2 - 1) * (edge + 18);
      const outward = edge + 7 + rand() * 24;
      const x = outward * dx + along * dz,
        z = outward * dz - along * dx;
      const y = height((edge - 1) * dx + along * dz, (edge - 1) * dz - along * dx) - 5;
      const h = 7 + (12 + 5 * Math.sin(along * 0.16) + 5 * Math.sin(along * 0.057)) * (0.25 + rand());
      const w = h * (0.13 + rand() * 0.12),
        k = pos.length / 3,
        variant = Math.floor(rand() * 4);
      const tint = 0.65 + rand() * 0.6;
      for (let j = 0; j < 4; j++) {
        const shift = ((j % 2) * 2 - 1) * w;
        pos.push(x + shift * dz, y + (j > 1 ? h : 0), z - shift * dx);
        uv.push((variant + (j % 2) * 0.98 + 0.01) / 4, j > 1 ? 0.999 : 0.001);
        const v = tint * (j > 1 ? 1 : 0.26);
        colors.push(0.022 * v, 0.049 * v, 0.051 * v);
      }
      ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const geo = new T.BufferGeometry();
  for (const [key, arr, n] of [
    ['position', pos, 3],
    ['color', colors, 3],
    ['uv', uv, 2],
  ])
    geo.setAttribute(key, new T.Float32BufferAttribute(arr, n));
  geo.setIndex(ix);
  const mat = new T.MeshBasicMaterial({
    map: paint(T, 'treeline', 512, 256, forestMap),
    fog: false,
    vertexColors: true,
    alphaTest: 0.38,
    side: T.DoubleSide,
  });
  const forest = new T.Mesh(geo, mat);
  forest.raycast = () => {};
  root.add(forest);
}
