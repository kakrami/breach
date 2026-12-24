import {DEVOURER_SCALE} from "./game-config.js?v=4.14.65";
// Original stylized creature, shared by live play, preview, and replay.
const clamp=n=>Math.max(0,Math.min(1,n));
// Continuous ribbed skin: one animated mesh rather than a chain of spheres.
const SLICES=56,SIDES=28;
function wormSkin(G){
 const geometry=new G.BufferGeometry(),positions=new Float32Array((SLICES+1)*(SIDES+1)*3),colors=new Float32Array(positions.length),indices=[];
 const dark=new G.Color(0x513125),sand=new G.Color(0xc09a67),belly=new G.Color(0xd3ad7e),color=new G.Color();
 for(let i=0;i<=SLICES;i++)for(let j=0;j<=SIDES;j++){
  const f=i/SLICES,a=j/SIDES*Math.PI*2,k=(i*(SIDES+1)+j)*3;
  const rib=.5+.5*Math.cos(f*Math.PI*2*14);
  const grain=.5+.5*Math.sin(i*9.071+j*6.795);
  color.copy(dark).lerp(sand,.26+.48*rib+.10*grain).lerp(belly,Math.max(0,-Math.sin(a))*.3);
  colors.set([color.r,color.g,color.b],k);
  if(i<SLICES&&j<SIDES){const n=i*(SIDES+1)+j,m=n+SIDES+1;indices.push(n,m,n+1,m,m+1,n+1);}
 }
 geometry.setAttribute('position',new G.BufferAttribute(positions,3).setUsage(G.DynamicDrawUsage));
 geometry.setAttribute('color',new G.BufferAttribute(colors,3));
 geometry.setIndex(indices);
 return new G.Mesh(geometry,new G.MeshStandardMaterial({vertexColors:true,roughness:.91,side:G.DoubleSide}));
}
export function createDevourerModel(G){
 const root=new G.Group(),body=new G.Group(),mouth=new G.Group(),skin=wormSkin(G);
 root.add(body);body.add(skin,mouth);skin.frustumCulled=false;
 const lip=new G.MeshStandardMaterial({color:0x84573f,roughness:.86}),inner=new G.MeshStandardMaterial({color:0x261713,roughness:.96,side:G.DoubleSide});
 const teeth=new G.MeshStandardMaterial({color:0xe8d6ae,roughness:.63});
 const collar=new G.Mesh(new G.TorusGeometry(1.62,.28,12,40),lip);mouth.add(collar);
 const throat=new G.Mesh(new G.CylinderGeometry(.73,1.78,1.05,40,1,true),inner);
 throat.rotation.x=Math.PI/2;throat.position.z=.52;mouth.add(throat);
 const dark=new G.Mesh(new G.CircleGeometry(.71,28),new G.MeshBasicMaterial({color:0x100c0b,side:G.DoubleSide}));dark.position.z=1.07;mouth.add(dark);
 // Interlocking tapered teeth curve inward from a broad, dark oral cavity.
 for(let row=0;row<2;row++){
  const count=row?22:28,rad=row?1.17:1.60,len=row?.37:.65;
  const inst=new G.InstancedMesh(new G.ConeGeometry(row?.10:.14,len,7),teeth,count),dummy=new G.Object3D(),yAxis=new G.Vector3(0,1,0);
  for(let i=0;i<count;i++){
   const a=(i+(row?.5:0))*Math.PI*2/count;
   dummy.position.set(Math.cos(a)*rad,Math.sin(a)*rad,row?.35:-.17);
   dummy.quaternion.setFromUnitVectors(yAxis,new G.Vector3(-Math.cos(a),-Math.sin(a),-.48).normalize());
   dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);
  }
  mouth.add(inst);
 }
 return {root,body,mouth,skin,segments:[mouth]};
}
function shapeWorm(f,at,up,swallowProgress=0,preview=false){
 const positions=f.skin.geometry.attributes.position,arr=positions.array;
 // Arc from the broad forward-facing mouth downward into the earth, with connected annular folds.
 const center=(t)=>{
  const bend=preview?0:Math.sin(t*7-at*.005)*t*.40*up;
  const lunge=Math.sin(swallowProgress*Math.PI)*.65*(1-t)*up;
  return [bend,(4.1*Math.exp(-t*2.7)-1.9)*up-1.85*(1-up),t*7.4*up+2.4*t*(1-up)-lunge];
 };
 for(let i=0;i<=SLICES;i++){
  const t=i/SLICES,c=center(t),next=center(Math.min(1,t+.006)),prev=center(Math.max(0,t-.006));
  const dy=next[1]-prev[1],dz=next[2]-prev[2],n=Math.hypot(dy,dz)||1,by=dz/n,bz=-dy/n;
  const ribs=.92+.08*Math.cos(t*Math.PI*2*14);
  const radius=(1.93-1.55*Math.pow(t,1.5))*ribs;
  for(let j=0;j<=SIDES;j++){
   const a=j/SIDES*Math.PI*2,k=(i*(SIDES+1)+j)*3, ripple=1+.025*Math.sin(a*7+t*37);
   arr[k]=c[0]+Math.cos(a)*radius*ripple;
   arr[k+1]=c[1]+Math.sin(a)*radius*by*ripple;
   arr[k+2]=c[2]+Math.sin(a)*radius*bz*ripple;
  }
 }
 positions.needsUpdate=true;f.skin.geometry.computeVertexNormals();
 const c=center(0),n=center(.006),angle=Math.atan2(c[1]-n[1],n[2]-c[2]);
 f.mouth.position.set(c[0],c[1]+Math.sin(angle)*.2,c[2]-Math.cos(angle)*.2);
 f.mouth.rotation.x=angle;f.mouth.scale.set(1,.96+.13*Math.sin(swallowProgress*Math.PI),1);
}
export function poseDevourerPreview(f){shapeWorm(f,0,1,0,true);}
export function createDevourerVisual(G){
 const model=createDevourerModel(G),{root,body}=model;
 body.scale.setScalar(DEVOURER_SCALE);
 const dust=new G.InstancedMesh(new G.IcosahedronGeometry(1,0),new G.MeshStandardMaterial({color:0xa98964,transparent:true,opacity:.6,depthWrite:false,roughness:1}),36);
 dust.frustumCulled=false;root.add(dust);
 const victim=new G.Group(),material=new G.MeshStandardMaterial({color:0x667d65,roughness:.9});
 const add=(g,x,y,z)=>{const m=new G.Mesh(g,material);m.position.set(x,y,z);victim.add(m);return m;};
 add(new G.CapsuleGeometry(.22,.52,4,8),0,1,0);
 add(new G.SphereGeometry(.17,8,6),0,1.57,0);
 for(const side of [-1,1]){add(new G.CapsuleGeometry(.09,.52,3,6),side*.15,.42,0);const arm=add(new G.CapsuleGeometry(.075,.42,3,6),side*.34,1.05,0);arm.rotation.z=side*.22;}
 root.add(victim);victim.visible=false;
 const mound=new G.Mesh(new G.SphereGeometry(1,24,12),new G.MeshStandardMaterial({color:0x947858,roughness:1}));
 mound.scale.set(3.5,1.05,5.3);mound.position.y=-.55;root.add(mound);
 return {...model,dust,dummy:new G.Object3D(),victim,mound};
}
export function devourerCameraPose(x,y,z,heading,pitch=.46,emerged=1){
 const dx=-Math.sin(heading),dz=-Math.cos(heading),distance=12+12*emerged,back=Math.cos(pitch)*distance;
 return {position:[x-dx*back-dz*3.5*emerged,y+1.6+Math.sin(pitch)*distance+3*emerged,z-dz*back+dx*3.5*emerged],look:[x+dx*(2.8+2*emerged),y+1+3*emerged,z+dz*(2.8+2*emerged)]};
}
export function poseDevourer(f,at,swallow=null,attack=null){
 const up=attack&&at>=attack.startedAt&&at<attack.endsAt
   ? Math.min(clamp((at-attack.startedAt)/Math.max(1,attack.impactAt-attack.startedAt)),clamp((attack.endsAt-at)/260))
   : 0;
 const p=swallow?clamp((at-swallow.at)/440):0;
 const biting=!!swallow&&at>=swallow.at&&p<1&&up>0;
 f.body.visible=up>.035;
 if(f.mound){f.mound.visible=up<.8;f.mound.scale.y=1.05+.14*Math.sin(at*.01);}
 if(f.body.visible)shapeWorm(f,at,up,biting?p:0);
 if(f.victim){
  f.victim.visible=biting&&p<.87;
  if(f.victim.visible){
   // Lightweight visual stand-in follows the swallowed avatar into the mouth.
   const q=clamp(p/.87),v=swallow.victim,mouthY=f.mouth.position.y*DEVOURER_SCALE,mouthZ=f.mouth.position.z*DEVOURER_SCALE;
   const dx=(v?.x??f.root.position.x)-f.root.position.x,dz=(v?.z??f.root.position.z)-f.root.position.z;
   const h=f.root.rotation.y,c=Math.cos(h),s=Math.sin(h),lx=c*dx-s*dz,lz=s*dx+c*dz;
   f.victim.position.set(lx*(1-q),((v?.y??f.root.position.y)-f.root.position.y)*(1-q)+mouthY*q+1.4*Math.sin(q*Math.PI),lz*(1-q)+mouthZ*q);
   f.victim.scale.setScalar(1-.82*q);f.victim.rotation.x=-q*Math.PI*.46;
  }
 }
 for(let i=0;i<36;i++){
  const phase=(at*(up?.0022:.001)+i*.173)%1,a=i*2.399963;
  f.dummy.position.set(Math.cos(a)*(0.6+phase*(up?5.5:2.7)),.10+Math.sin(phase*Math.PI)*(up?4.2:.65),Math.sin(a)*(up?6.2:2.7)+phase*(up?5.5:5.5));
  f.dummy.scale.setScalar((.16+phase*(up?.38:.17))*(1-phase*.65));f.dummy.rotation.set(phase*3,a,phase*4);
  f.dummy.updateMatrix();f.dust.setMatrixAt(i,f.dummy.matrix);
 }
 f.dust.instanceMatrix.needsUpdate=true;
}
