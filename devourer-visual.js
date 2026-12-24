// Original stylized creature, shared by live play, preview, and replay.
const clamp=n=>Math.max(0,Math.min(1,n));
export function createDevourerModel(G){
 const root=new G.Group(),body=new G.Group(),segments=[],mouth=new G.Group();
 root.add(body);
 const shell=new G.MeshStandardMaterial({color:0x815334,roughness:.9});
 const ridge=new G.MeshStandardMaterial({color:0xb48654,roughness:.97});
 const interior=new G.MeshStandardMaterial({color:0x281914,roughness:1});
 const ivory=new G.MeshStandardMaterial({color:0xd7bd8b,roughness:.6});
 for(let i=0;i<10;i++){
  const part=new G.Group(),r=2.05-i*.145;
  const flesh=new G.Mesh(new G.SphereGeometry(r,16,10),shell);
  flesh.scale.set(1,.84,1.1);part.add(flesh);
  const band=new G.Mesh(new G.TorusGeometry(r*.91,.17,6,24),ridge);
  part.add(band);body.add(part);segments.push(part);
 }
 const head=segments[0];head.add(mouth);mouth.position.z=-1.73;
 const rim=new G.Mesh(new G.TorusGeometry(1.58,.32,10,32),ridge);mouth.add(rim);
 const throat=new G.Mesh(new G.CircleGeometry(1.56,32),interior);throat.rotation.y=Math.PI;throat.position.z=.06;mouth.add(throat);
 for(let i=0;i<20;i++){
  const a=i*Math.PI*2/20;
  const tooth=new G.Mesh(new G.ConeGeometry(.13,.65,5),ivory);
  tooth.position.set(Math.cos(a)*1.38,Math.sin(a)*1.38,-.17);
  tooth.rotation.z=a+Math.PI/2;mouth.add(tooth);
 }
 return {root,body,segments,mouth};
}
export function createDevourerVisual(G){
 const model=createDevourerModel(G),{root}=model;
 const dust=new G.InstancedMesh(new G.IcosahedronGeometry(1,0),new G.MeshStandardMaterial({color:0xa98964,transparent:true,opacity:.6,depthWrite:false,roughness:1}),24);
 dust.frustumCulled=false;root.add(dust);
 const victim=new G.Group(),material=new G.MeshStandardMaterial({color:0x667d65,roughness:.9});
 const add=(g,x,y,z)=>{const m=new G.Mesh(g,material);m.position.set(x,y,z);victim.add(m);return m;};
 add(new G.CapsuleGeometry(.22,.52,4,8),0,1,0);
 add(new G.SphereGeometry(.17,8,6),0,1.57,0);
 for(const side of [-1,1]){add(new G.CapsuleGeometry(.09,.52,3,6),side*.15,.42,0);const arm=add(new G.CapsuleGeometry(.075,.42,3,6),side*.34,1.05,0);arm.rotation.z=side*.22;}
 root.add(victim);victim.visible=false;
 return {...model,dust,dummy:new G.Object3D(),victim};
}
export function devourerCameraPose(x,y,z,heading){
 const dx=-Math.sin(heading),dz=-Math.cos(heading);
 return {position:[x-dx*13.6-dz*2.5,y+8.2,z-dz*13.6+dx*2.5],look:[x+dx*5,y+1.25,z+dz*5]};
}
export function poseDevourer(f,at,swallow=null){
 const p=swallow?clamp((at-swallow.at+160)/680):0;
 const biting=!!swallow&&at>=swallow.at-160&&p<1;
 const gape=biting?Math.sin(p*Math.PI):.12+.06*Math.sin(at*.006);
 f.body.visible=true;
 for(let i=0;i<f.segments.length;i++){
  const bend=Math.sin(i*.49-at*.006),part=f.segments[i];
  part.position.set(bend*i*.16,Math.max(-.65,1.75-i*.27)+Math.sin(i*.55-at*.007)*.17,i*1.22);
  part.rotation.y=-bend*.18;part.rotation.x=i===0?-.11*gape:-.13;
 }
 f.mouth.scale.set(1,0.83+gape*.23,1);
 if(f.victim){
  f.victim.visible=biting&&p<.87;
  if(f.victim.visible){
   // Lightweight visual stand-in follows the swallowed avatar into the mouth.
   const q=clamp(p/.87),v=swallow.victim;
   const dx=(v?.x??f.root.position.x)-f.root.position.x,dz=(v?.z??f.root.position.z)-f.root.position.z;
   const h=f.root.rotation.y,c=Math.cos(h),s=Math.sin(h),lx=c*dx-s*dz,lz=s*dx+c*dz;
   f.victim.position.set(lx*(1-q),((v?.y??f.root.position.y)-f.root.position.y)*(1-q)+1.15*Math.sin(q*Math.PI*.72),lz*(1-q)-1.9*q);
   f.victim.scale.setScalar(1-.82*q);f.victim.rotation.x=-q*Math.PI*.46;
  }
 }
 for(let i=0;i<24;i++){
  const phase=(at*.001+i*.173)%1,a=i*2.399963;
  f.dummy.position.set(Math.cos(a)*(1+phase*2.2),.2+Math.sin(phase*Math.PI)*.85,1+phase*10);
  f.dummy.scale.setScalar((.35+phase*.44)*(1-phase*.65));f.dummy.rotation.set(phase*3,a,phase*4);
  f.dummy.updateMatrix();f.dust.setMatrixAt(i,f.dummy.matrix);
 }
 f.dust.instanceMatrix.needsUpdate=true;
}
