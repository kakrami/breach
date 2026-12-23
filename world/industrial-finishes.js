// Original, deterministic PBR-lite surfaces. One tile per material family,
// reused by the level renderer and builder. No per-object mesh additions.
const cache = new Map();
const families = {
  warehousePanel:'cladding', industrialPanel:'cladding', shed:'cladding',
  steelColumn:'steel', steelFrame:'steel', habitatFrame:'steel',
  concretePanel:'concrete', concrete:'concrete', brokenWall:'concrete',
  gratedDeck:'deck', metalParapet:'guard', loadingDoor:'shutter',
  dumpster:'steel', openingPier:'concrete', openingHeader:'steel', windowSill:'concrete',
  containerBlue:'cargo',containerRed:'cargo',containerGreen:'cargo',containerTan:'cargo',
};
function baked(T, name) {
  if(cache.has(name))return cache.get(name);
  const c=document.createElement('canvas');c.width=c.height=512;
  const x=c.getContext('2d');
  let seed=93791;
  const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const fill=(a,b,w,h,color)=>{x.fillStyle=color;x.fillRect(a,b,w,h);};
  fill(0,0,512,512,'#bbb8af');
  const raised=(x0,y0,w,h)=>{
    const g=x.createLinearGradient(x0,y0,x0+w,y0);
    ['#666763','#afaea5','#d2d2c9','#a2a39f','#616566'].forEach((v,i)=>g.addColorStop([0,.14,.32,.85,1][i],v));
    fill(x0,y0,w,h,g);
  };
  if(name==='cladding'||name==='cargo') {
    const pitch=name==='cargo'?64:32;
    for(let i=0;i<512;i+=pitch){raised(i,0,pitch-2,512);fill(i+pitch-3,0,2,512,'#4e5353');}
    for(let i=0;i<512;i+=128)for(let j=26;j<512;j+=pitch) {
      fill(j-2,i+10,5,5,'#555956');fill(j-2,i+10,3,2,'#e3ded1');
    }
  } else if(name==='concrete') {
    for(let y=0;y<512;y+=256)for(let a=0;a<512;a+=256){
      fill(a,y,256,256,'#b9b6ad');fill(a,y,256,2,'#757671');fill(a,y+3,256,2,'#d9d5c9');
      for(const u of [24,232])for(const v of [24,232]){fill(a+u,y+v,5,5,'#7b7b75');}
    }
    for(let i=0;i<70;i++){
      const xx=r()*512, yy=r()*512,w=8+r()*30,h=2+r()*12;
      fill(xx,yy,w,h,'rgba(78,79,74,.045)');
    }
  } else if(name==='shutter') {
    for(let y=0;y<512;y+=24){ const g=x.createLinearGradient(0,y,0,y+24);g.addColorStop(0,'#656965');g.addColorStop(.19,'#caccc4');g.addColorStop(.76,'#a7aaa3');g.addColorStop(1,'#70736e');fill(0,y,512,23,g);}
  } else if(name==='deck'){
    fill(0,0,512,512,'#888b87');
    for(let y=0;y<512;y+=16)for(let a=0;a<512;a+=32){
      const xx=a+((y/16)%2)*16;
      fill(xx,y+2,11,5,'#555953');fill(xx+1,y+2,9,2,'#c3c7be');
    }
  } else if(name==='guard'){
    fill(0,0,512,512,'#aaa9a0');
    for(let y=0;y<512;y+=128){fill(0,y,512,14,'#767b78');fill(0,y+1,512,4,'#c7c9ba');}
    for(let a=0;a<512;a+=128){fill(a,0,8,512,'#666b68');fill(a+1,0,3,512,'#d2d4c9');}
  } else {
    fill(0,0,512,512,'#a6aaab');
    for(let a=0;a<512;a+=128){fill(a,0,4,512,'#767975');fill(a+4,0,3,512,'#c8cbc3');}
  }
  // Subtle wear, pits and scratches. Low contrast so it reads as real material, not outlined blocks.
  for(let i=0;i<12000;i++){
    const a=r()*512,b=r()*512;
    fill(a,b,.7+r()*2.4,.6+r()*2.4,r()>.52?'rgba(255,250,230,.085)':'rgba(32,29,25,.09)');
  }
  for(let i=0;i<180;i++){
    fill(r()*512,r()*512,.4+r()*1.5,2+r()*22,r()>.55?'rgba(236,235,211,.14)':'rgba(49,42,33,.10)');
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=2;
  t.userData.preserveWorldTexture=true;cache.set(name,t);return t;
}
export function industrialFinish(T,mat,key) {
  const family=families[key];
  if(!family||typeof document==='undefined')return false;
  if(mat.userData.industrialFamily===family)return true;
  mat.userData.industrialFamily=family;
  mat.map=baked(T,family);
  // World-space texel scale. Works on both instanced runtime parts and
  // individual editor meshes, including the transformed long-axis faces.
  const tile=family==='cladding'?'.50':family==='cargo'?'.40':family==='shutter'?'.42':family==='deck'?'.42':'.40';
  mat.customProgramCacheKey=()=> 'breach-industrial-v1-'+family;
  mat.onBeforeCompile=(shader)=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      #ifdef USE_MAP
      vec4 partPos=vec4(position,1.);
      vec3 partNorm=normal;
      #ifdef USE_INSTANCING
      partPos=instanceMatrix*partPos;
      partNorm=normalize(mat3(instanceMatrix)*partNorm);
      #endif
      vec3 worldPos=(modelMatrix*partPos).xyz;
      vec3 worldNorm=normalize(mat3(modelMatrix)*partNorm);
      vec2 projected=abs(worldNorm.y)>.72?worldPos.xz:vec2(dot(worldPos.xz,normalize(vec2(worldNorm.z,-worldNorm.x))),worldPos.y);
      vMapUv=projected*${tile};
      #endif`);
  };
  mat.needsUpdate=true;
  return true;
}
