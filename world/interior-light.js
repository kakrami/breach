/** Bake shelter and warm fixture falloff from editable ceiling slabs.
 * A small static texture supplies the same indoor/outdoor contrast on every graphics preset.
 * Only the space below each slab is darkened; the upper walkable level remains outdoors.
 */
export function bakeInteriorLight(boxes, terrainHeight, extent, size=256) {
  const roofs=boxes.filter(p=>(p.kind==='ceilingSlab' && p.yOffset>=2) || p.kind.startsWith('openContainer') || ['stoneShelter','loadingShelter','serviceShelter','lunarHabitat'].includes(p.kind));
  if (!roofs.length) return null;
  const lights=boxes.filter(p=>p.kind==='wallLantern');
  const step=2*extent/size, rgba=new Uint8Array(size*size*4), heights=new Float32Array(size*size);
  const footprints=roofs.map(o=>({...o,c:Math.cos(o.rot*Math.PI/180),s:Math.sin(o.rot*Math.PI/180),base:terrainHeight(o.x,o.z)+o.yOffset+(o.kind==='ceilingSlab'?0:o.h-.20)}));
  for(let iz=0;iz<size;iz++)for(let ix=0;ix<size;ix++){
    const x=(ix+.5)*step-extent,z=(iz+.5)*step-extent;
    for(const o of footprints){
      const dx=x-o.x,dz=z-o.z;
      if(Math.abs(dx*o.c+dz*o.s)>o.w/2 || Math.abs(dz*o.c-dx*o.s)>o.d/2)continue;
      const i=iz*size+ix;
      if(!heights[i]||o.base<heights[i])heights[i]=o.base;
    }
  }
  for(let iz=0;iz<size;iz++)for(let ix=0;ix<size;ix++){
    const i=iz*size+ix,k=i*4,h=heights[i];
    if(!h)continue;
    const x=(ix+.5)*step-extent,z=(iz+.5)*step-extent;
    let distance=5;
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){
      for(let j=1;j<=Math.ceil(5/step);j++){
        const xx=ix+dx*j,zz=iz+dz*j;
        if(xx<0||zz<0||xx>=size||zz>=size||Math.abs(heights[zz*size+xx]-h)>.8){
          distance=Math.min(distance,j*step*Math.hypot(dx,dz));break;
        }
      }
    }
    let glow=0;
    for(const l of lights){
      const ly=l.yOffset+terrainHeight(l.x,l.z);
      if(ly>h+.05)continue;
      const d=Math.hypot(x-l.x,z-l.z);
      glow=Math.max(glow,Math.max(0,1-d/6)**2);
    }
    rgba[k]=Math.round(Math.min(1,h/32)*255);
    rgba[k+1]=Math.round(Math.min(1,distance/4)*255);
    rgba[k+2]=Math.round(glow*255);
    rgba[k+3]=255;
  }
  return {rgba,size,extent};
}
export function interiorLight(T, data) {
  if(!data)return null;
  const map=new T.DataTexture(data.rgba,data.size,data.size,T.RGBAFormat);
  map.minFilter=map.magFilter=T.NearestFilter;map.needsUpdate=true;
  return {map,attach(mat){
    const old=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+'-shelter-v1';
    mat.onBeforeCompile=function(shader,...args){
      old.call(this,shader,...args);
      shader.uniforms.shelterMap={value:map};
      shader.uniforms.shelterExtent={value:data.extent};
      shader.vertexShader='uniform float shelterExtent;varying vec3 vShelterWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nvec4 shelterPosition=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nshelterPosition=instanceMatrix*shelterPosition;\n#endif\nvShelterWorld=(modelMatrix*shelterPosition).xyz;vShelterWorld.xz=vShelterWorld.xz/(2.*shelterExtent)+.5;');
      shader.fragmentShader='uniform sampler2D shelterMap;varying vec3 vShelterWorld;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
        `
        vec4 shelter=texture2D(shelterMap,vShelterWorld.xz);
        float sheltered=step(.5,shelter.a)*(1.-smoothstep(shelter.r*32.-.14,shelter.r*32.+.18,vShelterWorld.y));
        float depth=smoothstep(0.,1.,shelter.g);
        vec3 indoorTint=mix(vec3(.79,.76,.73),vec3(.40,.43,.48),depth);
        vec3 lamp=vec3(.48,.28,.11)*shelter.b;
        outgoingLight=mix(outgoingLight,outgoingLight*indoorTint+diffuseColor.rgb*lamp,sheltered);
        #include <opaque_fragment>`);
    };
  }};
}
