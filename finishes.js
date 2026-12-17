// Shared surface atlas, generated once per client. Mid-grey leaves the
// underlying paint untouched. Green/blue accents are part of the artwork.
export const TILE = {
  plain: 0,
  case: 1,
  shell: 2,
  pad: 3,
  spine: 4,
  grip: 5,
  wrap: 6,
  kit: 7,
  alloy: 8,
  tube: 9,
  grain: 10,
  glass: 11,
  cloth: 12,
  web: 13,
  patch: 14,
  hide: 15,
};
let atlas;
function sheet(T) {
  if (atlas) return atlas;
  const paper = document.createElement('canvas');
  paper.width = 2048;
  paper.height = 1024;
  const c = paper.getContext('2d'),
    W = 512,
    H = 256;
  let seed = 178;
  const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  function line(x, y, a, b, color, w = 1) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(a, b);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  }
  function seam(x, y, w, h, r = 8) {
    for (const [n, col, z] of [
      [2, '#b7bdbe', 3],
      [0, '#424346', 4],
      [-3, '#98999a', 1],
    ]) {
      c.beginPath();
      c.roundRect(x, y + n, w, h, r);
      c.strokeStyle = col;
      c.lineWidth = z;
      c.stroke();
    }
  }
  function stud(x, y, r = 9) {
    for (const [dy, s, col] of [
      [2, r + 1, '#c2c4c5'],
      [0, r + 1, '#303234'],
      [0, r - 2, '#92969a'],
      [-1, r - 4, '#4f5051'],
    ]) {
      c.beginPath();
      c.arc(x, y + dy, s, 0, Math.PI * 2);
      c.fillStyle = col;
      c.fill();
    }
    line(x - r * 0.47, y + r * 0.35, x + r * 0.47, y - r * 0.35, '#26282c', 2);
  }
  function brand(x, y, scale = 1) {
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    for (let i = 0; i < 3; i++) line(i * 12, 20, 9 + i * 12, 0, '#ffc049', 7);
    c.font = '900 23px sans-serif';
    c.fillStyle = '#e0e3e0';
    c.fillText('BREACH', 46, 19);
    c.restore();
  }
  for (let i = 0; i < 16; i++) {
    c.save();
    c.translate((i % 4) * W, Math.floor(i / 4) * H);
    c.beginPath();
    c.rect(0, 0, W, H);
    c.clip();
    const wash = c.createLinearGradient(0, 0, 0, H);
    for (const [t, l] of [
      [0, 160],
      [0.08, 144],
      [0.28, 136],
      [0.73, 124],
      [0.99, 96],
    ])
      wash.addColorStop(t, 'rgb(' + l + ',' + l + ',' + l + ')');
    rect(0, 0, W, H, wash);
    if (i === 1) {
      seam(9, 10, 494, 235, 18);
      seam(23, 24, 466, 194);
      rect(28, 32, 455, 33, '#55575a');
      rect(29, 33, 452, 6, '#a9aba9');
      for (let j = 0; j < 25; j++) rect(37 + j * 18, 40, 11, 21, '#363839');
      for (const x of [51, 460]) for (const y of [94, 190]) stud(x, y, 11);
      seam(76, 82, 98, 122);
      rect(82, 88, 86, 109, '#66696b');
      for (let j = 0; j < 5; j++) line(91 + j * 14, 184, 104 + j * 14, 103, '#373837', 7);
      brand(192, 165, 0.8);
      for (let j = 0; j < 19; j++) rect(353 + 5 * j, 166, j % 3 === 0 ? 4 : 2, 27, '#4b4a47');
      rect(30, 229, 148, 7, '#d48633');
      rect(188, 229, 27, 7, '#d48633');
    }
    if (i === 2) {
      rect(0, 10, 512, 12, '#3c4246');
      rect(0, 23, 512, 4, '#e0e4e7');
      rect(0, 34, 512, 49, '#a7adae');
      line(0, 83, 512, 83, '#3f4649', 3);
      seam(69, 103, 285, 94);
      rect(78, 114, 269, 73, '#65696d');
      for (let j = 0; j < 11; j++) line(92 + j * 23, 175, 106 + j * 23, 125, '#424849', 9);
      for (const x of [37, 381, 470]) stud(x, 154, 10);
      rect(0, 223, 512, 7, '#44474b');
      rect(0, 231, 512, 3, '#c4cacc');
      for (let j = 0; j < 2; j++) line(419 + j * 16, 182, 432 + j * 16, 119, '#c49549', 8);
    }
    if (i === 3 || i === 7 || i === 4) {
      seam(10, 11, 492, 234, 20);
      seam(23, 24, 466, 206, 12);
      rect(32, 33, 448, 185, '#707577');
      for (let j = 0; j < 11; j++) {
        const x = 49 + 38 * j;
        line(x, 202, x + 14, 51, '#a7aaac', 18);
        line(x - 3, 200, x + 11, 49, '#404244', 16);
      }
      if (i !== 3) {
        rect(139, 64, 236, 128, '#414747');
        seam(137, 62, 237, 128);
        for (const x of [162, 350]) stud(x, 128, 11);
        rect(190, 106, 130, 7, '#a7acae');
        for (let j = 0; j < 3; j++) line(196 + 43 * j, 157, 217 + 43 * j, 125, '#bc8c48', 20);
      }
      if (i === 4) for (const x of [27, 470]) rect(x, 33, 13, 184, '#ed9c37');
    }
    if (i === 5 || i === 15) {
      for (let y = 0; y < 260; y += 11)
        for (let x = 0; x < 528; x += 13) {
          const a = x + (y % 22 ? 6 : 0);
          line(a - 4, y, a, y + 5, '#494e50', 3);
          line(a, y + 5, a + 4, y, '#a3a5a3', 2);
        }
      if (i === 5) {
        seam(12, 14, 488, 228);
        rect(30, 210, 445, 7, '#37393b');
      }
    }
    if (i === 6 || i === 9) {
      for (const x of [12, 36, 58, 404, 420, 455, 488]) {
        rect(x, 0, 8, 256, '#454749');
        rect(x + 8, 0, 3, 256, '#cbcecd');
      }
      for (let x = 85; x < 386; x += 9) line(x, 0, x + 12, 256, '#575a5b', 3);
      if (i === 9) rect(429, 0, 16, H, '#e99d41');
      if (i === 9)
        for (const y of [16, 145]) {
          rect(106, y, 232, 87, '#5e6060');
          seam(106, y, 232, 87);
          for (let j = 0; j < 10; j++) rect(127 + j * 19, y + 14, 6, 58, '#989d9e');
        }
    }
    if (i === 8) for (let j = 0; j < 210; j++) line(0, rnd() * 256, 512, rnd() * 256, 'rgba(192,201,210,.04)');
    if (i === 10) {
      for (let j = 0; j < 430; j++) {
        const y = rnd() * H;
        c.beginPath();
        c.moveTo(0, y);
        c.bezierCurveTo(128, y - 22, 220, y + 37, 512, y - 6);
        c.strokeStyle = rnd() < 0.62 ? 'rgba(38,28,17,.17)' : 'rgba(253,198,118,.16)';
        c.lineWidth = 0.4 + rnd() * 1.4;
        c.stroke();
      }
    }
    if (i === 11) {
      const sky = c.createLinearGradient(0, 0, 8, H);
      for (const [t, col] of [
        [0, '#1e272d'],
        [0.18, '#647986'],
        [0.32, '#eaf5f5'],
        [0.39, '#939da4'],
        [0.52, '#3c424a'],
        [0.6, '#1c2227'],
        [1, '#485157'],
      ])
        sky.addColorStop(t, col);
      rect(0, 0, W, H, sky);
      line(57, 240, 184, 0, '#e2ffff45', 69);
    }
    if (i === 12 || i === 13) {
      if (i === 12)
        for (let a = 0; a < 125; a++) {
          const x = rnd() * W,
            y = rnd() * H,
            col = ['#606266', '#aaa9a0', '#494d48', '#939694'][a % 4];
          for (let j = 0; j < 6; j++)
            rect(
              x + Math.floor(rnd() * 9) * 6,
              y + Math.floor(rnd() * 6) * 5,
              6 + Math.floor(rnd() * 6) * 6,
              5 + rnd() * 10,
              col,
            );
        }
      for (let y = 0; y < H; y += 4) line(0, y, W, y, 'rgba(25,27,29,.3)', 1.5);
      for (let x = 0; x < W; x += 6) line(x, 0, x, H, 'rgba(204,205,198,.22)', 1);
      if (i === 13)
        for (const y of [14, 239]) {
          line(0, y, 512, y, '#414648', 6);
          for (let x = 0; x < W; x += 16) line(x, y, x + 10, y, '#d0cfc8', 3);
        }
    }
    if (i === 14) {
      rect(0, 0, W, H, '#343738');
      seam(10, 10, 492, 236);
      brand(51, 96, 2.55);
    }
    if (i < 11)
      for (let j = 0; j < 170; j++) {
        const x = rnd() * W,
          y = rnd() * H;
        line(
          x,
          y,
          x + rnd() * 38,
          y + rnd() * 13 - 6,
          'rgba(229,236,237,' + (0.08 + rnd() * 0.24) + ')',
          rnd() * 1.5,
        );
      }
    c.restore();
  }
  const frame = c.getImageData(0, 0, paper.width, paper.height),
    px = frame.data;
  for (let i = 0; i < px.length; i += 4) {
    const g = (rnd() + rnd() - 1) * 29;
    for (let j = 0; j < 3; j++) px[i + j] += g;
  }
  c.putImageData(frame, 0, 0);
  atlas = new T.CanvasTexture(paper);
  atlas.flipY = false;
  atlas.anisotropy = 2;
  atlas.userData.preserveTransient = true;
  return atlas;
}
export function uvTile(uv, id, x, y) {
  uv.push(((id % 4) + 0.012 + 0.976 * x) / 4, ((id >> 2) + 0.018 + 0.964 * y) / 4);
}
export function surfaceMaterial(T, color = 0xffffff) {
  const mat = new T.MeshStandardMaterial({ color, vertexColors: true, roughness: 0.7, metalness: 0.16 });
  mat.userData.preservePreviewTone = true;
  mat.userData.surfaceArt = true;
  const map = sheet(T);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.artSheet = { value: map };
    shader.vertexShader =
      'attribute vec2 finish; varying vec4 vFinish;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvFinish=vec4(uv,finish);',
      );
    shader.fragmentShader =
      'uniform sampler2D artSheet;varying vec4 vFinish;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        vec3 ink=texture2D(artSheet,vFinish.xy).rgb;
        if(vFinish.y>.75 && vFinish.x<.25)ink=mix(ink,vec3(.51),.26);
        diffuseColor.rgb*=pow(ink*2.,vec3(1.45));
        diffuseColor.rgb+=max(ink.r-ink.b-.17,0.)*vec3(.83,.34,.04);`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
        roughnessFactor=clamp(vFinish.z+.27*(.5-ink.g),.21,1.);`,
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `#include <metalnessmap_fragment>
        metalnessFactor=vFinish.w;`,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        vec3 skyDir=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float skyLight=.33+.67*smoothstep(-.2,.4,skyDir.y);
        float rim=pow(1.-clamp(dot(normalize(vViewPosition),normal),.0,1.),3.);
        vec3 bounce=(vec3(.037,.049,.059)+diffuseColor.rgb*.45)*metalnessFactor;
        outgoingLight+=skyLight*(bounce+vec3(.115,.149,.18)*rim*(1.08-roughnessFactor));
        #include <opaque_fragment>`,
        );
  };
  mat.customProgramCacheKey = () => 'breach-finish-v1';
  return mat;
}
