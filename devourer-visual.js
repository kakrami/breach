import {DEVOURER_SCALE,DEVOURER_RISE_MS} from "./game-config.js?v=4.14.67";
const clamp=n=>Math.max(0,Math.min(1,n));
const SLICES=88,SIDES=32,TAU=Math.PI*2;
const wave=(t,a)=>Math.sin(t*43.7+a*17.9)*Math.cos(t*71.7-a*10.3);
function wormSkin(G){
 const geometry=new G.BufferGeometry(),positions=new Float32Array((SLICES+1)*(SIDES+1)*3),colors=new Float32Array(positions.length),indices=[];
 const dark=new G.Color(0x4a2f24),sand=new G.Color(0xa77d50),belly=new G.Color(0xc7aa7b),color=new G.Color();
 for(let i=0;i<=SLICES;i++)for(let j=0;j<=SIDES;j++){
  const t=i/SLICES,a=j/SIDES*TAU,k=(i*(SIDES+1)+j)*3;
  const plate=.5+.5*Math.cos(t*TAU*19+Math.sin(a*3)*.24);
  const grain=wave(t,a);
  color.copy(dark).lerp(sand,.32+.36*plate+.13*grain).lerp(belly,Math.max(0,-Math.sin(a))*.36);
  colors.set([color.r,color.g,color.b],k);
  if(i<SLICES&&j<SIDES){const n=i*(SIDES+1)+j,m=n+SIDES+1;indices.push(n,n+1,m,m,n+1,m+1);}
 }
 geometry.setAttribute('position',new G.BufferAttribute(positions,3).setUsage(G.DynamicDrawUsage));
 geometry.setAttribute('color',new G.BufferAttribute(colors,3));geometry.setIndex(indices);
 return new G.Mesh(geometry,new G.MeshStandardMaterial({vertexColors:true,roughness:1,side:G.DoubleSide}));
}
// Layered organic lobes connect the body directly to the throat instead of a torus.
function jawSurface(G){
 const pos=[],col=[],idx=[],rings=11,sides=64;
 const outer=new G.Color(0x90704b),inner=new G.Color(0x321a15),c=new G.Color();
 for(let i=0;i<=rings;i++)for(let j=0;j<=sides;j++){
  const t=i/rings,a=j/sides*TAU,lobe=.5+.5*Math.cos(a*3+.35);
  const rad=(1.83*(1-t)+.43*t)*(1+(.16*Math.sin(t*Math.PI)+.07*(1-t))*Math.cos(3*a+.35));
  const z=.24-1.8*Math.sin(t*Math.PI*.82)+.20*lobe*Math.sin(t*Math.PI);
  pos.push(Math.cos(a)*rad,Math.sin(a)*rad*.91,z);
  c.copy(outer).lerp(inner,Math.pow(t,.65)).multiplyScalar(.86+.14*Math.cos(a*15+t*8));col.push(c.r,c.g,c.b);
  if(i<rings&&j<sides){const n=i*(sides+1)+j,m=n+sides+1;idx.push(n,m,n+1,m,m+1,n+1);}
 }
 const geo=new G.BufferGeometry();geo.setAttribute('position',new G.Float32BufferAttribute(pos,3));geo.setAttribute('color',new G.Float32BufferAttribute(col,3));geo.setIndex(idx);geo.computeVertexNormals();
 return new G.Mesh(geo,new G.MeshStandardMaterial({vertexColors:true,roughness:1,side:G.DoubleSide}));
}
export function createDevourerModel(G){
 const root=new G.Group(),body=new G.Group(),mouth=new G.Group(),skin=wormSkin(G);
 root.add(body);body.add(skin,mouth);skin.frustumCulled=false;mouth.add(jawSurface(G));
 const dark=new G.Mesh(new G.CircleGeometry(.47,32),new G.MeshBasicMaterial({color:0x130c09,side:G.DoubleSide}));dark.position.z=-1.5;mouth.add(dark);
 const teeth=new G.MeshStandardMaterial({color:0xd3c09a,roughness:.85});
 for(let row=0;row<3;row++){
  const count=[35,29,20][row],rad=[1.51,1.1,.72][row];
  const inst=new G.InstancedMesh(new G.ConeGeometry(.095,.62,7),teeth,count),dummy=new G.Object3D(),yAxis=new G.Vector3(0,1,0);
  for(let i=0;i<count;i++){
   const a=(i+(row*.43))*TAU/count,irregular=.75+.25*Math.sin(i*2.39+row);
   const r=rad*(1+.12*Math.cos(a*3+.35));
   dummy.position.set(Math.cos(a)*r,Math.sin(a)*r*.92,[-.19,-.93,-1.37][row]);
   dummy.quaternion.setFromUnitVectors(yAxis,new G.Vector3(-Math.cos(a)*.72,-Math.sin(a)*.72,.7).normalize());
   dummy.scale.set(irregular,irregular*(1.15-row*.20),irregular);dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);
  }mouth.add(inst);
 }
 return {root,body,mouth,skin,segments:[mouth]};
}
function shapeWorm(f,at,up,swallowProgress=0,preview=false){
 const positions=f.skin.geometry.attributes.position,arr=positions.array;
 const bite=Math.sin(swallowProgress*Math.PI);
 // Head travels horizontally and slightly downward, in front of the curved torso.
 // A long exposed back arches and tapers naturally into the ground.
 const center=t=>{
  const bend=preview?0:(Math.sin(t*7-at*.004)-Math.sin(-at*.004))*t*.82;
  const h=1.62+.95*Math.sin(Math.PI*t)*1.2-4.2*t*t*t;
  return [bend,h-5.8*(1-up),-1.45-bite*.42*(1-t)+t*12.5];
 };
 for(let i=0;i<=SLICES;i++){
  const t=i/SLICES,c=center(t),next=center(Math.min(1,t+.004)),prev=center(Math.max(0,t-.004));
  const dy=next[1]-prev[1],dz=next[2]-prev[2],n=Math.hypot(dy,dz)||1,by=dz/n,bz=-dy/n;
  const radius=1.74*(1-.93*Math.pow(t,1.35));
  for(let j=0;j<=SIDES;j++){
   const a=j/SIDES*TAU,k=(i*(SIDES+1)+j)*3;
   const ridge=.5+.5*Math.cos(t*TAU*19+Math.sin(a*3)*.24);
   const ripple=.96+.07*ridge+.034*Math.sin(a*7+t*31)+.022*wave(t,a);
   const head=1+.09*Math.cos(3*a+.35)*Math.pow(1-t,10);
   const r=radius*ripple*head;
   arr[k]=c[0]+Math.cos(a)*r;arr[k+1]=c[1]+Math.sin(a)*r*by;arr[k+2]=c[2]+Math.sin(a)*r*bz;
  }
 }
 positions.needsUpdate=true;f.skin.geometry.computeVertexNormals();
 const c=center(0);f.mouth.position.set(c[0],c[1],c[2]);
 // Local +Z is the mouth opening. Turn it toward world-local -Z (forward).
 f.mouth.rotation.set(-.12-bite*.14,Math.PI,0);
 f.mouth.scale.set(1,1-.20*bite,1);
}
export function poseDevourerPreview(f){shapeWorm(f,0,1,0,true);}
const TRAIL_COUNT=144;
export function createDevourerVisual(G){
 const model=createDevourerModel(G),{root,body}=model;body.scale.setScalar(DEVOURER_SCALE);
 const dust=new G.InstancedMesh(new G.IcosahedronGeometry(1,1),new G.MeshStandardMaterial({color:0xbd9a6a,transparent:true,opacity:.25,depthWrite:false,roughness:1}),64);
 const rubble=new G.InstancedMesh(new G.IcosahedronGeometry(1,0),new G.MeshStandardMaterial({color:0x917550,roughness:1,flatShading:true}),TRAIL_COUNT);
 const wake=new G.InstancedMesh(new G.SphereGeometry(1,12,6),new G.MeshStandardMaterial({color:0x90734b,roughness:1}),TRAIL_COUNT);
 for(const mesh of [dust,rubble,wake]){mesh.frustumCulled=false;root.add(mesh);}
 const victim=new G.Group(),material=new G.MeshStandardMaterial({color:0x667d65,roughness:.9});
 const add=(g,x,y,z)=>{const m=new G.Mesh(g,material);m.position.set(x,y,z);victim.add(m);return m;};
 add(new G.CapsuleGeometry(.22,.52,4,8),0,1,0);add(new G.SphereGeometry(.17,8,6),0,1.57,0);
 for(const side of [-1,1]){add(new G.CapsuleGeometry(.09,.52,3,6),side*.15,.42,0);const arm=add(new G.CapsuleGeometry(.075,.42,3,6),side*.34,1.05,0);arm.rotation.z=side*.22;}
 root.add(victim);victim.visible=false;
 const mound=new G.Mesh(new G.SphereGeometry(1,24,12),new G.MeshStandardMaterial({color:0x947858,roughness:1}));mound.scale.set(3.5,1.05,5.3);mound.position.y=-.55;root.add(mound);
 return {...model,dust,rubble,wake,trail:[],trailLast:null,trailSerial:0,dummy:new G.Object3D(),victim,mound};
}
export function devourerEmergence(at,attack){
 if(!attack||attack.buried||at<attack.startedAt||at>=attack.endsAt)return 0;
 const riseEnd=attack.resurfaceAt||attack.impactAt;
 return Math.min(clamp(1-(riseEnd-at)/DEVOURER_RISE_MS),clamp((attack.endsAt-at)/260));
}
export function devourerCameraPose(x,y,z,heading,pitch=.46,emerged=1){
 const dx=-Math.sin(heading),dz=-Math.cos(heading),distance=34,back=Math.cos(pitch)*distance;
 const side=8;
 return {position:[x-dx*back-dz*side,y+5.6+Math.sin(pitch)*distance,z-dz*back+dx*side],look:[x+dx*4.8,y+3.5,z+dz*4.8]};
}
function updateTrail(f,at,up,terrain,active){
 if(!f.trail)return;
 const root=f.root.position,h=f.root.rotation.y,c=Math.cos(h),s=Math.sin(h);
 const last=f.trailLast;
 if(active&&(!last||Math.hypot(last.x-root.x,last.z-root.z)>1.65)){
  // Sample actual traversed world positions; trail stays there when creature turns.
  const dist=last?Math.hypot(last.x-root.x,last.z-root.z):0;
  const n=last?Math.min(12,Math.max(1,Math.floor(dist/1.65))):1;
  for(let i=1;i<=n;i++){
   const q=i/n,x=last?last.x+(root.x-last.x)*q:root.x,z=last?last.z+(root.z-last.z)*q:root.z;
   const seed=f.trailSerial++,a=seed*2.399963;
   f.trail.push({x,z,y:terrain?.(x,z)??root.y,at,a,seed,up});
  }
  f.trailLast={x:root.x,z:root.z};if(f.trail.length>TRAIL_COUNT)f.trail.splice(0,f.trail.length-TRAIL_COUNT);
 }
 while(f.trail.length&&at-f.trail[0].at>12500)f.trail.shift();
 const d=f.dummy;
 const place=(mesh,i,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0)=>{
  const dx=x-root.x,dz=z-root.z;d.position.set(c*dx-s*dz,y-root.y,s*dx+c*dz);d.rotation.set(rx,ry-h,rz);d.scale.set(sx,sy,sz);d.updateMatrix();mesh.setMatrixAt(i,d.matrix);
 };
 for(let i=0;i<f.trail.length;i++){
  const p=f.trail[i],age=at-p.at,fade=clamp((12500-age)/1800),off=2+1.8*Math.sin(p.seed*1.77);
  place(f.wake,i,p.x,p.y-.12,p.z,2.3*fade,.36*fade,2.3*fade,0,p.a,0);
  const x=p.x+Math.cos(p.a)*off,z=p.z+Math.sin(p.a)*off,y=terrain?.(x,z)??p.y,r=(.27+.36*Math.abs(Math.sin(p.seed*2.13)))*fade;
  place(f.rubble,i,x,y+r*.28,z,r,r*.65,r*.8,p.a,p.a*.72,.3);
 }
 f.wake.count=f.rubble.count=f.trail.length;f.wake.instanceMatrix.needsUpdate=f.rubble.instanceMatrix.needsUpdate=true;
 const recent=f.trail.filter(p=>at-p.at<2400).slice(-32);let idx=0;
 for(const p of recent)for(let j=0;j<2;j++){
  const age=clamp((at-p.at)/2400),a=p.a+j*2.9,r=(.65+age*1.9)*(1-age),off=(1+age*3);
  place(f.dust,idx++,p.x+Math.cos(a)*off,p.y+.25+age*(p.up?5.2:3.1),p.z+Math.sin(a)*off,r,r*.75,r,a,age*2,0);
 }
 f.dust.count=idx;f.dust.instanceMatrix.needsUpdate=true;
}
export function poseDevourer(f,at,swallow=null,attack=null,terrain=null,active=true){
 const target=active?devourerEmergence(at,attack):0;
 const elapsed=f.poseAt==null?0:Math.max(0,at-f.poseAt);f.poseAt=at;
 const last=f.visualUp??target;
 const up=active?last+Math.max(-elapsed/180,Math.min(elapsed/180,target-last)):0;
 f.visualUp=up;
 const p=swallow?clamp((at-swallow.at)/440):0;
 const biting=!!swallow&&at>=swallow.at&&p<1&&up>0;
 f.body.visible=active&&up>.035;
 if(f.mound){f.mound.visible=active&&up<.8;f.mound.scale.y=1.05+.14*Math.sin(at*.01);}
 if(f.body.visible)shapeWorm(f,at,up,biting?p:0);
 if(f.victim){
  f.victim.visible=active&&biting&&p<.87;
  if(f.victim.visible){
   const q=clamp(p/.87),v=swallow.victim,mouthY=f.mouth.position.y*DEVOURER_SCALE,mouthZ=f.mouth.position.z*DEVOURER_SCALE;
   const dx=(v?.x??f.root.position.x)-f.root.position.x,dz=(v?.z??f.root.position.z)-f.root.position.z;
   const h=f.root.rotation.y,c=Math.cos(h),s=Math.sin(h),lx=c*dx-s*dz,lz=s*dx+c*dz;
   f.victim.position.set(lx*(1-q),((v?.y??f.root.position.y)-f.root.position.y)*(1-q)+mouthY*q+1.4*Math.sin(q*Math.PI),lz*(1-q)+mouthZ*q);
   f.victim.scale.setScalar(1-.82*q);f.victim.rotation.x=-q*Math.PI*.46;
  }
 }
 updateTrail(f,at,up,terrain,active);
}
