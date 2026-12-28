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
  const halo=new G.Mesh(new G.TorusGeometry(.77,.026,4,26),new G.MeshBasicMaterial({color:0xadaeb2,transparent:true,depthWrite:false}));
  mat.userData.thermalOpticSignature=halo.material.userData.thermalOpticSignature=true;
  halo.rotation.x=1.34;halo.position.y=.82;root.add(halo);
  return root;
}

// One reusable soft charcoal brush. Each cast owns its sprite materials.
let brush;
export function shadowCloud(G,tree){
  if(!brush){
    const canvas=tree.createElement('canvas');canvas.width=canvas.height=128;
    const c=canvas.getContext('2d');
    const pixels=c.createImageData(128,128),data=pixels.data;
    const noise=new Float32Array(128*128);
    let seed=499;
    for(let i=0;i<noise.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      noise[i]=seed/4294967296;
    }
    const lerp=(a,b,t)=>a+(b-a)*t*t*(3-2*t);
    for(let y=0;y<128;y++)for(let x=0;x<128;x++){
      let value=0;
      for(let step=32;step>=2;step/=2){
        const u=x/step,v=y/step,j=Math.floor(u)+128*Math.floor(v);
        value+=Math.sqrt(step)*.065*lerp(lerp(noise[j],noise[j+1],u%1),
          lerp(noise[j+128],noise[j+129],u%1),v%1);
      }
      const r=Math.hypot(x-64,y-64)/64,i=4*(x+y*128);
      const alpha=Math.max(0,Math.min(1,(.43+value*.66-r)*3.7));
      const light=6+Math.pow(value,2)*45+Math.max(0,r-.45)*59;
      data[i]=light;data[i+1]=light*.93;data[i+2]=light*1.22;
      data[i+3]=255*alpha*alpha*(1-.6*value);
    }
    c.putImageData(pixels,0,0);
    brush=new G.CanvasTexture(canvas);brush.colorSpace=G.SRGBColorSpace;brush.userData.preserveTransient=true;
  }
  const root=new G.Group();
  for(let i=0;i<13;i++){
    const mat=new G.SpriteMaterial({map:brush,transparent:true,depthWrite:false});
    mat.userData.thermalOpticSignature=true;
    const puff=new G.Sprite(mat);puff.geometry.userData.sharedArt=true;root.add(puff);
  }
  return root;
}
export const CLOUD_BLOOM_MS=310;
// A short foreground wisp starts in the view. Only the world cloud marks the effect.
export function drawCastMist(c,w,h,cam,t,now,quiet){
  if(!brush||!t.castCloud)return;
  const age=now-t.castAt;
  if(age< -CLOUD_BLOOM_MS||age>610)return;
  const q=t.castCloud.clone().project(cam);
  const outside=q.z<0||q.z>1||Math.abs(q.x)>1||Math.abs(q.y)>1;
  const endX=outside?w*.5:w*(1+q.x)*.5,endY=outside?h*.87:h*(1-q.y)*.5;
  const u=Math.min(1,1+age/CLOUD_BLOOM_MS);
  c.save();
  const fade=1-Math.max(0,age)/610;
  if(!quiet){
    for(let i=0;i<8;i++){
      const p=Math.max(0,u-i*.054),a=i*2.4+u*2;
      const size=h*(.11+.08*p+.08*(1-fade)),spread=h*(.028+.06*p);
      const x=w*.5+(endX-w*.5)*p+Math.sin(a)*spread;
      const y=h*.5+(endY-h*.5)*p+Math.cos(a)*spread;
      c.globalAlpha=fade*(.66-i*.05);
      c.drawImage(brush.image,x-size/2,y-size/2,size,size);
    }
  }
  if(outside){
    c.globalAlpha=fade;c.textAlign='center';c.font='bold 11px system-ui';
    c.shadowColor='#000';c.shadowBlur=4;c.fillStyle='#eeeaf7';
    c.fillText('↓  CLOUD BELOW',w*.5,h*.89);
  }
  c.restore();
}
export function rollCloud(f,now,quiet){
  const age=now-f.start;
  f.root.children.forEach((p,i)=>{
    const a=i*2.4, flight=Math.min(1,Math.max(0,(age-i*12)/CLOUD_BLOOM_MS));
    const u=Math.max(0,Math.min(1,(age-CLOUD_BLOOM_MS-i*12)/1080));
    const spread=(i%4)*.14+Math.sqrt(u)*(i?3+i%5:0);
    const drift=(1-flight)*(1-flight);
    p.position.set(Math.sin(a)*spread+f.dx*drift,1.8+drift*f.height+u*(1+i%4),Math.cos(a)*spread+f.dz*drift);
    p.scale.setScalar((.45+flight*3.3+Math.sqrt(u)*5)*(1+.18*Math.sin(a)));
    p.material.rotation=a+(quiet?0:u*(i%2?1:-1));
    p.material.opacity=Math.min(1,flight*5)*.91*(1-u*u*u);
  });
}
