import { mapDetails } from '../map-detail.js?v=4.14.122';

const words={
 highlands:['GENERAL STORE','POST OFFICE','NORTH ROAD','LOCAL MARKET','REPAIR SHOP','KEEP CLEAR'],
 depot:['FREIGHT  /  04','LOADING BAY','SERVICE ACCESS','WAREHOUSE','NO PARKING','AUTHORIZED ONLY'],
 yard:['NORTHLINE','PACIFIC CARGO','HARBOR / 07','STACK LIMIT','CUSTOMS','CARGO  /  42'],
 rig:['PUMP STATION','VALVE ACCESS','CAUTION / HOT','PROCESS LINE','HIGH PRESSURE','CONTROL ROOM'],
 moon:['LUNAR / 07','HABITAT','AIRLOCK','OXYGEN','RELAY STATION','MAINTENANCE'],
 flat:['OLD MARKET','ARCHIVE','WATER COURT','STONE WORKS','WEST GATE','TRADERS'],
};
const colors={highlands:'#687466',depot:'#c4a558',yard:'#d5dbcf',rig:'#dbb45f',moon:'#a8c1ca',flat:'#967d58'};
function makeAtlas(T,theme) {
  const c=document.createElement('canvas');c.width=1024;c.height=512;
  const g=c.getContext('2d'),labels=words[theme]||words.flat;
  for(let i=0;i<8;i++){
    const x=(i%4)*256,y=Math.floor(i/4)*256;
    g.save();g.translate(x,y);
    if(i===6||i===7){
      g.translate(127,132);g.rotate(i===6?-.11:.09);
      g.font='italic 900 102px sans-serif';g.textAlign='center';g.textBaseline='middle';
      g.strokeStyle='#1e2c2c';g.lineWidth=7;g.strokeText(i===6?'NOVA':'RIFT',0,0);
      g.fillStyle=i===6?'#b45d36':'#668a96';g.fillText(i===6?'NOVA':'RIFT',0,0);
      g.lineWidth=4;g.beginPath();g.moveTo(-90,34);g.quadraticCurveTo(10,45,92,25);g.stroke();
    }else{
      g.fillStyle=colors[theme]||colors.flat;
      g.fillRect(6,46,244,164);
      g.strokeStyle='#252c2b';g.lineWidth=3;g.strokeRect(11,51,234,154);
      g.fillStyle='#253237';g.fillRect(16,59,224,99);
      g.fillStyle='#ede5ca';g.font='bold 42px sans-serif';g.textAlign='center';g.textBaseline='middle';
      g.fillText(labels[i],128,110,210);
      g.fillStyle='#2f373a';g.font='bold 25px monospace';
      g.fillText('♦  '+String(i+1).padStart(2,'0')+'  •  AREA',128,182);
      if(theme==='rig'||theme==='depot'){
        for(let j=0;j<5;j++){g.fillStyle=j%2?'#322923':'#e7b64c';g.fillRect(17+j*11,164,10,33);}
      }
    }
    // Small wear marks, transparency rather than a baked solid background.
    g.globalCompositeOperation='destination-out';
    for(let k=0;k<150;k++){const px=(k*73+13*i)%256,py=(k*43+17*i)%256;g.globalAlpha=.15+(k%5)*.12;g.fillRect(px,py,1+(k%7),1+(k%2));}
    g.restore();
  }
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;texture.userData.preserveWorldTexture=false;
  return texture;
}
function placed(T,group,geom,mat,def){
  const mesh=new T.Mesh(geom,mat);
  mesh.position.set(def.x,def.y,def.z);mesh.rotation.y=def.yaw||0;
  mesh.scale.set(def.w,def.h,def.d??1);group.add(mesh);return mesh;
}
// Bake box transforms into material batches. Each destructible keeps its own
// visibility group, so break/reset and cover rendering remain independent.
function batchBoxes(T, parent, roots, geometry) {
  parent.updateMatrixWorld(true);
  const inverse = new T.Matrix4().copy(parent.matrixWorld).invert();
  const batches = new Map();
  for (const root of roots) root.traverse(m => {
    if (!m.isMesh || m.geometry !== geometry) return;
    if (!batches.has(m.material)) batches.set(m.material, []);
    batches.get(m.material).push(new T.Matrix4().multiplyMatrices(inverse, m.matrixWorld));
  });
  for (const root of roots) parent.remove(root);
  for (const [material, matrices] of batches) {
    const mesh = new T.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    parent.add(mesh);
  }
}
export function buildMapDetails(T,root,world,state={}) {
  const data=mapDetails(world),group=new T.Group();group.name='Map details';root.add(group);
  const pieces=new Map(),fragments=[],theme=world.TERRAIN_THEME||'flat';
  const atlas=makeAtlas(T,theme),plane=new T.PlaneGeometry(1,1);
  const decalMat=new T.MeshStandardMaterial({map:atlas,transparent:false,alphaTest:.2,depthWrite:true,roughness:.95,polygonOffset:true,polygonOffsetFactor:-2});
  // All signs grouped by atlas tile so draw calls are bounded.
  const byTile=Array.from({length:8},()=>[]);
  data.signs.forEach((s,i)=>byTile[theme!=='moon'&&i%11===6?6+(i%2):s.index].push(s));
  for(let tile=0;tile<8;tile++){
    const defs=byTile[tile];if(!defs.length)continue;
    const geometry=plane.clone(),uv=geometry.attributes.uv;
    for(let j=0;j<uv.count;j++)uv.setXY(j,(tile%4+uv.getX(j))/4,(1-Math.floor(tile/4)+uv.getY(j))/2);
    const mesh=new T.InstancedMesh(geometry,decalMat,defs.length),dummy=new T.Object3D();
    for(const [i,d] of defs.entries()){
      dummy.position.set(d.x,d.y,d.z);dummy.rotation.set(0,d.yaw,0);
      dummy.scale.set(d.w,d.h,1);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
    }mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);
  }
  plane.dispose();
  const box=new T.BoxGeometry(1,1,1);
  const shardGeo=new T.BufferGeometry();
  shardGeo.setAttribute('position',new T.Float32BufferAttribute([-.5,-.3,0,.5,-.5,0,.1,.5,0],3));shardGeo.computeVertexNormals();
  const shardKeeper=new T.Mesh(shardGeo,new T.MeshBasicMaterial());shardKeeper.visible=false;group.add(shardKeeper);
  const plankMat=new T.MeshStandardMaterial({color:theme==='moon'?0x8297a0:0x8f6944,roughness:.95}),beamMat=new T.MeshStandardMaterial({color:theme==='moon'?0xc1cacc:0xb29267,roughness:.9});
  const packMat=new T.MeshStandardMaterial({color:theme==='moon'?0xb3bec1:0x9c805a,roughness:.92});
  const tapeMat=new T.MeshStandardMaterial({color:theme==='moon'?0x425a65:0xbca789,roughness:.85});
  const glassMat=new T.MeshStandardMaterial({color:0x96bdc5,transparent:true,opacity:.42,roughness:.17,metalness:.09,depthWrite:false,side:T.DoubleSide});
  const metal=new T.MeshStandardMaterial({color:theme==='moon'?0xb8c0c3:0x5d6668,roughness:.7,metalness:.28});
  const slatMat=new T.MeshStandardMaterial({color:0x343c3e,roughness:.88});
  // Keep ownership per prop, but submit nearby pieces of the same material together.
  const cells=new Map(), hidden=new T.Matrix4().makeScale(0,0,0);
  for(const d of data.props){
    const obj=new T.Group();obj.position.set(d.x,d.y,d.z);obj.rotation.y=d.yaw;
    if(d.kind==='glass'){
      const pane=new T.Mesh(box,glassMat);pane.scale.set(d.w,d.h,d.d);obj.add(pane);
    }else if(d.kind==='cover'){
      const frame=(x,y,z,w,h,depth,mat)=>{const m=new T.Mesh(box,mat);m.position.set(x,y,z);m.scale.set(w,h,depth);obj.add(m);};
      frame(0,0,0,d.w*.98,d.h*.97,d.d*.98,plankMat);
      // Raised battens/pallet frame stay inside the canonical collision dimensions.
      const tw=Math.min(.12,d.w*.045),th=Math.min(.12,d.h*.12),td=Math.min(.035,d.d*.12);
      for(const sign of [-1,1]){
        for(const x of [-1,1])frame(x*(d.w/2-tw/2),0,sign*(d.d/2-td/2),tw,d.h,td,beamMat);
        for(const y of [-1,1])frame(0,y*(d.h/2-th/2),sign*(d.d/2-td/2),d.w,th,td,beamMat);
        for(let i=1;i<Math.min(14,Math.ceil(d.w/.40));i++)frame(-d.w/2+i*d.w/Math.min(14,Math.ceil(d.w/.40)),0,sign*(d.d/2-td/2),.028,d.h*.76,td*.8,beamMat);
      }
    }else{
      const pack=new T.Mesh(box,packMat);pack.scale.set(d.w,d.h,d.d);obj.add(pack);
      for(const x of [-d.w*.28,d.w*.28]){
        const tape=new T.Mesh(box,tapeMat);tape.position.x=x;tape.scale.set(d.w*.12,d.h*1.015,d.d*1.015);obj.add(tape);
      }
    }
    obj.updateMatrixWorld(true);
    obj.visible=state[d.id]!==0&&state[d.parentEdibleId]!==0;
    const entry={obj,def:d,slots:[]};
    pieces.set(d.id,entry);
    for(const part of obj.children){
      const mat=part.material, size=mat.transparent?24:48;
      const key=[mat.id,Math.floor(d.x/size+.5),Math.floor(d.z/size+.5)].join('/');
      if(!cells.has(key))cells.set(key,{mat,parts:[]});
      cells.get(key).parts.push({entry,matrix:part.matrixWorld.clone()});
    }
    obj.clear();
  }
  for(const {mat,parts} of cells.values()){
    const mesh=new T.InstancedMesh(box,mat,parts.length);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    parts.forEach(({entry,matrix},i)=>{
      mesh.setMatrixAt(i,matrix);
      entry.slots.push({mesh,i,matrix});
    });
    // Bounds include initially destroyed props so a reset can restore them.
    mesh.computeBoundingSphere();
    parts.forEach(({entry},i)=>{if(!entry.obj.visible)mesh.setMatrixAt(i,hidden);});
    mesh.updateMatrix();mesh.matrixAutoUpdate=false;
    group.add(mesh);
  }
  const fixturesStart=group.children.length;
  const overheadMat=new T.MeshStandardMaterial({color:0xffedca,emissive:theme==='moon'?0xb0dbed:0xd1a878,emissiveIntensity:1.4,roughness:.45});
  for(const d of data.fixtures){
    if(d.kind==='ceilingLight'){placed(T,group,box,overheadMat,d);continue;}
    const base=placed(T,group,box,metal,d);
    for(let i=0;i<4;i++){
      const slat=new T.Mesh(box,slatMat);slat.position.set(-.30+i*.20,.08,.503);slat.scale.set(.09,.60,.025);base.add(slat);
    }
  }
  if(data.utilities.length){
    const metal2=new T.MeshStandardMaterial({color:0x666d6a,roughness:.78,metalness:.15});
    const lensMat=new T.MeshStandardMaterial({color:theme==='highlands'?0xefd7b4:0xb3d6dd,emissive:theme==='highlands'?0x8f6330:0x416b74,emissiveIntensity:.5});
    for(const d of data.utilities){
      const back=placed(T,group,box,metal2,d);
      const lens=new T.Mesh(box,lensMat);lens.position.set(0,0,.51);lens.scale.set(.8,.62,.15);back.add(lens);
      for(const x of [-.45,.45]){const screw=new T.Mesh(box,slatMat);screw.position.set(x,.0,.55);screw.scale.set(.06,.16,.12);back.add(screw);}
    }
  }
  batchBoxes(T,group,group.children.slice(fixturesStart),box);
  function sync(next={},animate=false){
    for(const [id,{obj,def:d,slots}] of pieces){
      const visible=next[id]!==0&&next[d.parentEdibleId]!==0;
      if(animate&&obj.visible&&!visible){
        const count=d.kind==='cover'?16:d.kind==='glass'?10:7;
        for(let i=0;i<count;i++){
          if(fragments.length>=72){const old=fragments.shift();group.remove(old.mesh);}
          const mesh=new T.Mesh(d.kind==='glass'?shardGeo:box,d.kind==='glass'?glassMat:packMat);
          const q=(i*2.399963);mesh.position.copy(obj.position);
          mesh.position.x+=Math.cos(q)*d.w*.21;mesh.position.y+=(i%3-1)*d.h*.23;
          mesh.position.z+=Math.sin(q)*d.d*.21;
          mesh.scale.set(d.kind==='cover'?.32:d.kind==='glass'?.10:.08,d.kind==='cover'?.5:d.kind==='glass'?.17:.14,d.kind==='cover'?.09:.035);mesh.raycast=()=>{};group.add(mesh);
          fragments.push({mesh,t:0,vx:Math.cos(q)*1.7,vy:1.8+(i%4)*.55,vz:Math.sin(q)*1.7});
        }
      }
      if(visible!==obj.visible)for(const {mesh,i,matrix} of slots){
        mesh.setMatrixAt(i,visible?matrix:hidden);
        mesh.instanceMatrix.needsUpdate=true;
      }
      obj.visible=visible;
    }
    if(!animate){for(const f of fragments)group.remove(f.mesh);fragments.length=0;}
  }
  function update(dt){
    dt=Math.min(.05,Math.max(0,dt));
    for(let i=fragments.length-1;i>=0;i--){
      const f=fragments[i];f.t+=dt;f.vy-=9.8*dt;
      f.mesh.position.x+=f.vx*dt;f.mesh.position.y+=f.vy*dt;f.mesh.position.z+=f.vz*dt;
      f.mesh.rotation.x+=3*dt;f.mesh.rotation.y+=5*dt;
      if(f.t>.65){group.remove(f.mesh);fragments.splice(i,1);}
    }
  }
  // Fragile dressing is not a laser/aim ray obstacle, including after it breaks.
  group.traverse(node=>{if(node.isMesh)node.raycast=()=>{};});
  return {group,pieces,sync,update};
}
