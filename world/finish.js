// Overlay markings on the solid wall pieces, never across an opening. One
// atlas covers all sectors and the depth pass still uses the original mesh.
let signs;
function sectorAtlas(T) {
  if (signs) return signs;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d');
  for (let i = 0; i < 16; i++) {
    c.save();
    c.translate((i % 4) * 128, Math.floor(i / 4) * 128);
    c.fillStyle = ['#e4a33f', '#d95831', '#428697', '#c89449'][i % 4];
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = '#202e33';
    c.fillRect(8, 9, 112, 110);
    c.fillStyle = '#fbf3de';
    c.textAlign = 'center';
    c.font = '900 13px sans-serif';
    c.fillText('S E C T O R', 64, 32);
    c.font = '900 75px sans-serif';
    c.fillText(String(i + 1).padStart(2, '0'), 64, 99, 99);
    c.restore();
  }
  signs = new T.CanvasTexture(canvas);
  signs.colorSpace = T.SRGBColorSpace;
  signs.userData.preserveWorldTexture = true;
  return signs;
}
export function finishWalls(T, material, index, base, storey) {
  const atlas = sectorAtlas(T);
  material.customProgramCacheKey = () => 'breach-facade';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.sectorAtlas = { value: atlas };
    shader.uniforms.sector = {
      value: new T.Vector4(index % 4, 3 - Math.floor((index % 16) / 4), base, storey),
    };
    shader.vertexShader =
      'varying vec4 wallCoord; varying vec2 panel;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
      vec3 extent = vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      float width=abs(normal.x)>.5?extent.z:extent.x;
      vec3 center=instanceMatrix[3].xyz;
      wallCoord=vec4((uv.x-.5)*width,center.y+position.y*extent.y,width,abs(normal.y));
      panel=vec2(center.y,extent.y);`,
      );
    shader.fragmentShader =
      'varying vec4 wallCoord; varying vec2 panel; uniform sampler2D sectorAtlas;uniform vec4 sector;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      if(wallCoord.w<.5){
        float storey=(wallCoord.y-sector.z)/sector.w;
        float course=fract(storey);
        float joints=abs(fract(wallCoord.x*.7+.5)-.5);
        float grime=smoothstep(.0,.25,course)*smoothstep(.0,.12,1.-course);
        vec3 concrete=diffuseColor.rgb*vec3(1.67,1.55,1.42)+vec3(.05,.046,.043);
        float paint=1.-smoothstep(.18,.2,course);
        concrete=mix(concrete,vec3(.048,.083,.101),.79*paint);
        if(course>.193&&course<.232)concrete=vec3(.99,.35,.064);
        concrete*=mix(.75,1.,grime)*mix(.63,1.,smoothstep(.0,.018,joints));
        // Set the openings in a dark steel frame on the opaque wall pieces.
        float edge=min(wallCoord.z*.5-abs(wallCoord.x),panel.y*.5-abs(wallCoord.y-panel.x));
        if(edge<.107)concrete=mix(vec3(.022,.033,.041),vec3(.225,.25,.26),smoothstep(.063,.105,edge));
        if(wallCoord.z>2.4&&panel.y>2.1){
          float brace=wallCoord.z*.5-abs(wallCoord.x);
          if(brace>.12&&brace<.38){
            concrete=vec3(.062,.087,.098)*mix(.52,1.47,smoothstep(.14,.28,brace));
            if(course>.29&&course<.49&&fract(course*20.+wallCoord.x*2.)<.5)concrete=vec3(.96,.38,.069);
          }
        }
        if(panel.y>2.1 && wallCoord.z>3.65 && wallCoord.z<6. && abs(panel.x-sector.z-1.44*sector.w)<1.35){
          vec2 uvSign=vec2(wallCoord.x,wallCoord.y-panel.x)/2.22+.5;
          if(all(lessThan(abs(uvSign-.5),vec2(.5))))
            concrete=texture2D(sectorAtlas,(sector.xy+uvSign*.96+.02)/4.).rgb;
        }
        diffuseColor.rgb=concrete;
      }`,
      );
  };
}

// Short tufts share one draw call. They are visual only, below ankle height.
export function addMeadow(T, root, height, limit, light) {
  let seed = 47;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const tiles = new Map();
  for (let i = 0; i < 6200; i++) {
    const x = (rand() * 2 - 1) * limit,
      z = (rand() * 2 - 1) * limit;
    if (Math.sin(x * 0.45 + z * 0.121) + Math.cos(z * 0.24 - x * 0.23) < -0.15) continue;
    const cell=Math.floor((x/limit+1)*2)+4*Math.floor((z/limit+1)*2);
    if(!tiles.has(cell))tiles.set(cell,{vertices:[],tints:[]});
    const {vertices,tints}=tiles.get(cell);
    const shade = 0.5 + rand() * 0.5;
    for (let j = 0; j < 6; j++) {
      const u = x + rand() * 0.64,
        v = z + rand() * 0.58,
        y = height(u, v) - 0.02,
        angle = rand() * 6.28,
        dx = 0.032 * Math.cos(angle),
        dz = 0.032 * Math.sin(angle);
      vertices.push(
        u - dx,
        y,
        v - dz,
        u + dx,
        y,
        v + dz,
        u + 0.055 + dx * 2,
        y + 0.08 + rand() * 0.12,
        v + dz * 2,
      );
      tints.push(0.085, 0.059, 0.017, 0.12, 0.082, 0.022, 0.79 * shade, 0.52 * shade, 0.19 * shade);
    }
  }
  const grass=new T.Group(), mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  light.apply(mat);
  for(const {vertices,tints} of tiles.values()){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(tints,3));
    geometry.computeBoundingSphere();
    const patch=new T.Mesh(geometry,mat);
    patch.raycast=()=>{};
    patch.updateMatrix();patch.matrixAutoUpdate=false;
    grass.add(patch);
  }
  root.add(grass);
  return grass;
}
