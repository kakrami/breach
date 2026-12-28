// Floating obsidian facets with a luminous, broken halo.
export function shadowCraft(G){
  const root=new G.Group(),rotor=new G.Group();
  root.add(rotor);
  const ink=new G.MeshStandardMaterial({color:0x292439,roughness:.46,flatShading:true});
  const rim=new G.MeshBasicMaterial({color:0xbb91ff});
  ink.userData.thermalOpticSignature=rim.userData.thermalOpticSignature=true;
  function shard(parent,m,x,y,z,a,b,c){
    const mesh=new G.Mesh(new G.OctahedronGeometry(1),m);
    mesh.position.set(x,y,z);mesh.scale.set(a,b,c);parent.add(mesh);return mesh;
  }
  shard(root,ink,0,0,0,1.25,1,2.3);
  shard(root,rim,0,.12,-1.39,.89,.51,.82);
  shard(root,ink,0,.13,2.27,.36,.35,2.45);
  shard(root,rim,0,.68,4,.16,.91,.45);
  shard(root,rim,0,1,0,.16,.61,.16);
  for(const sign of [-1,1]){
    shard(root,ink,sign*1.13,-.46,0,.31,.4,1.62);
    shard(root,rim,sign*1.1,-.51,1.26,.18,.2,.54);
    shard(rotor,ink,0,1.46,0,.25,.09,4.4).rotation.y=sign*.785;
    const arc=new G.Mesh(new G.TorusGeometry(4.24,.046,4,20,2.3),rim);
    arc.rotation.order='YXZ';arc.rotation.x=Math.PI/2;arc.rotation.y=sign*Math.PI/2;
    arc.position.y=1.46;rotor.add(arc);
  }
  return root;
}
export function mist(G){
  const root=new G.Group(),mat=new G.MeshBasicMaterial({color:0x1c172b,transparent:true,opacity:.66,depthWrite:false});
  const smoke=new G.InstancedMesh(new G.IcosahedronGeometry(1),mat,9),node=new G.Object3D();
  for(let i=0;i<9;i++){
    const a=i*2.4;
    node.position.set(.61*Math.cos(a),.13+i*.167,.61*Math.sin(a));
    node.scale.set(.37,.33,.48);node.rotation.y=a;node.updateMatrix();smoke.setMatrixAt(i,node.matrix);
  }
  root.add(smoke);
  const halo=new G.Mesh(new G.TorusGeometry(.77,.026,4,26),new G.MeshBasicMaterial({color:0xbe98fa,transparent:true,depthWrite:false}));
  mat.userData.thermalOpticSignature=halo.material.userData.thermalOpticSignature=true;
  halo.rotation.x=1.34;halo.position.y=.82;root.add(halo);
  return root;
}
