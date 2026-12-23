// Stylized fictional game props; these are presentation meshes only.
export function buildMeleeModel(G, id) {
  const group=new G.Group();
  const mat=(color,metalness=0.05,roughness=.6)=>new G.MeshStandardMaterial({color,metalness,roughness});
  const dark=mat(0x263037), light=mat(0xc9d5de,.65,.28), accent=mat(0xebb34f), grip=mat(0x5e3627), red=mat(0x9d2934), white=mat(0xe9e9dc), black=mat(0x202329);
  const mesh=(geo,m,x=0,y=0,z=0)=>{const n=new G.Mesh(geo,m);n.position.set(x,y,z);group.add(n);return n;};
  const box=(w,h,d,m,x=0,y=0,z=0)=>mesh(new G.BoxGeometry(w,h,d),m,x,y,z);
  const ball=(r,m,x=0,y=0,z=0)=>mesh(new G.SphereGeometry(r,20,16),m,x,y,z);
  if(id==='soccerBall'){
    ball(.46,white);
    const shell=new G.IcosahedronGeometry(.465,0);
    const pos=shell.attributes.position;
    const seen=new Set();
    for(let i=0;i<pos.count;i++){
      const v=new G.Vector3().fromBufferAttribute(pos,i).normalize(),key=v.toArray().map(x=>x.toFixed(3)).join(',');
      if(seen.has(key))continue;seen.add(key);
      const p=mesh(new G.CircleGeometry(.133,5),black,v.x*.461,v.y*.461,v.z*.461);
      p.quaternion.setFromUnitVectors(new G.Vector3(0,0,1),v);
    }
    shell.dispose();
  }else if(id==='glove'){
    const fist=ball(.33,red,0,.16,0);fist.scale.set(1.15,1.06,.9);
    const palm=ball(.22,red,.24,-.04,.02);palm.scale.set(.72,1.22,.8);
    const cuff=box(.43,.31,.38,dark,0,-.27,0);
    box(.35,.12,.389,accent,0,-.29,0);
    for(let i=0;i<3;i++)box(.075,.015,.02,white,-.12+i*.12,.1,.285);
  }else if(id==='sword'){
    // Recognizable long, gently curved samurai-style game silhouette.
    const shape=new G.Shape();shape.moveTo(-.052,-.16);shape.lineTo(.052,-.16);
    shape.bezierCurveTo(.073,.24,.10,.72,.205,1.04);
    shape.quadraticCurveTo(.12,1.01,.104,.94);
    shape.bezierCurveTo(.035,.68,-.03,.24,-.052,-.16);shape.closePath();
    mesh(new G.ExtrudeGeometry(shape,{depth:.024,bevelEnabled:true,bevelSize:.005,bevelThickness:.005,bevelSegments:1,steps:1}),light,0,0,-.012);
    const guard=mesh(new G.CylinderGeometry(.16,.16,.037,24),dark,0,-.17,0);guard.scale.z=.72;
    box(.10,.38,.105,grip,0,-.38,0);
    for(let i=0;i<7;i++){
      for(const sign of [-1,1]){
        const wrap=box(.12,.026,.012,dark,0,-.54+i*.048,sign*.056);wrap.rotation.z=(i%2?1:-1)*.68;
      }
    }
    box(.118,.04,.12,dark,0,-.58,0);
    box(.112,.055,.10,accent,0,-.21,0);
  }else{
    const h=.54, w=.17, bottom=-.35;
    // Exaggerated silhouette: stylized tapered blade with a curved tip.
    const shape=new G.Shape();shape.moveTo(-w,0);shape.lineTo(w,0);
    shape.quadraticCurveTo(w*1.2,h*.5,w*.42,h*.88);
    shape.lineTo(-w*.1,h);shape.quadraticCurveTo(-w*1.3,h*.6,-w,0);shape.closePath();
    const blade=mesh(new G.ExtrudeGeometry(shape,{depth:.028,bevelEnabled:true,bevelSize:.008,bevelThickness:.008,bevelSegments:1,steps:1}),light,0,bottom+.36,-.014);
    box(w*2.6,.053,.22,accent,0,bottom+.33,0);
    box(.14,.31,.13,grip,0,bottom+.15,0);
    for(let i=0;i<5;i++){const wrap=box(.151,.035,.141,dark,0,bottom+.03+i*.055,0);wrap.rotation.z=(i%2?1:-1)*.2;}
    box(.175,.055,.16,accent,0,bottom-.03,0);
  }
  // Free materials that were not used by the selected prop.
  const used=new Set();group.traverse(n=>{if(n.material)used.add(n.material);});
  for(const m of [dark,light,accent,grip,red,white,black])if(!used.has(m))m.dispose();
  group.updateMatrixWorld(true);return group;
}
