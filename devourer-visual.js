// Stylized segmented creature. Shared between the live effect, preview and replay.
const clamp=(n)=>Math.max(0,Math.min(1,n));
export function createDevourerModel(G){
 const root=new G.Group(),body=new G.Group(),segments=[];
 root.add(body);
 const shell=new G.MeshStandardMaterial({color:0x815334,roughness:.9,metalness:.03});
 const ridge=new G.MeshStandardMaterial({color:0xb48654,roughness:.97});
 const mouthMat=new G.MeshStandardMaterial({color:0x2c1714,roughness:1});
 const toothMat=new G.MeshStandardMaterial({color:0xd7bd8b,roughness:.6});
 for(let i=0;i<10;i++){
  const segment=new G.Group(),r=1.85-i*.105;
  const flesh=new G.Mesh(new G.SphereGeometry(r,20,12),shell);
  flesh.scale.set(1,.66,1);segment.add(flesh);
  const band=new G.Mesh(new G.TorusGeometry(r*.87,.19,7,24),ridge);
  band.rotation.x=Math.PI/2;segment.add(band);
  body.add(segment);segments.push(segment);
 }
 const head=segments[0], mouth=new G.Mesh(new G.CylinderGeometry(1.38,.9,.27,24),mouthMat);
 mouth.position.y=1.19;head.add(mouth);
 for(let row=0;row<3;row++)for(let i=0;i<14;i++){
  const a=(i+row*.5)*Math.PI*2/14,rr=1.37-row*.29;
  const tooth=new G.Mesh(new G.ConeGeometry(.14,.65-row*.13,5),toothMat);
  tooth.position.set(Math.cos(a)*rr,1.43-row*.11,Math.sin(a)*rr);
  tooth.rotation.z=Math.cos(a)*.48;tooth.rotation.x=-Math.sin(a)*.48;head.add(tooth);
 }
 return {root,body,segments};
}
export function createDevourerVisual(G){
 const model=createDevourerModel(G), {root,body}=model;
 const dust=new G.InstancedMesh(new G.IcosahedronGeometry(1,0),new G.MeshStandardMaterial({color:0xa98964,transparent:true,opacity:.65,depthWrite:false,roughness:1}),24);
 dust.frustumCulled=false;root.add(dust);
 const ring=new G.Mesh(new G.RingGeometry(5.9,6.5,48),new G.MeshBasicMaterial({color:0xffa66a,transparent:true,opacity:.75,side:G.DoubleSide,depthWrite:false}));
 ring.rotation.x=-Math.PI/2;ring.position.y=.09;root.add(ring);
 const ridge=new G.Mesh(new G.SphereGeometry(1,20,10),new G.MeshStandardMaterial({color:0x886649,roughness:1}));
 ridge.scale.set(2.6,.64,4.6);ridge.position.y=-.2;root.add(ridge);
 const dummy=new G.Object3D();
 return {...model,dust,ring,ridge,dummy};
}
export function poseDevourer(f,at,eruption=null){
 const p=eruption?clamp((at-eruption.warnAt)/Math.max(1,eruption.impactAt-eruption.warnAt)):0;
 const after=eruption?Math.max(0,at-eruption.impactAt):0;
 const rise=eruption?Math.sin(Math.PI*.5*p)*clamp(1-after/1350):0;
 f.body.visible=rise>.015;
 for(let i=0;i<f.segments.length;i++){
  const h=10.5-i*1.28;
  f.segments[i].position.set(Math.sin(i*.39+at*.002)*i*.12, h*rise-2, -i*.37*rise);
  f.segments[i].rotation.z=Math.sin(i*.5+at*.002)*.12;
 }
 f.ring.visible=!!eruption&&after<300;
 f.ring.material.opacity=.45+.35*Math.sin(at*.025)**2;
 f.ridge.visible=rise<.35;
 for(let i=0;i<24;i++){
  const a=i*2.399963,phase=(at*.001+i*.173)%1,r=eruption?1+phase*6:1+phase*2.9;
  f.dummy.position.set(Math.cos(a)*r,.2+Math.sin(phase*Math.PI)*(eruption?2.8:.7),Math.sin(a)*r);
  f.dummy.scale.setScalar((.35+phase*.9)*(1-phase*.65));
  f.dummy.rotation.set(phase*3,a,phase*4);f.dummy.updateMatrix();f.dust.setMatrixAt(i,f.dummy.matrix);
 }
 f.dust.instanceMatrix.needsUpdate=true;
}
