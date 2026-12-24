// One static, depth-tested terrain overlay for the player's creature view.
// Geometry comes from the same footprint query that gates emergence on the server.
export function buildDevourerBoundaries(T,world,collision){
 const limit=world.ARENA_LIMIT, n=Math.ceil(limit*2/2),step=limit*2/n;
 const blocked=new Uint8Array(n*n),pos=[],edge=[];
 const inside=(x,z)=>x>=0&&z>=0&&x<n&&z<n;
 const at=(x,z)=>inside(x,z)?blocked[z*n+x]:0;
 const sample=(x,z)=>world.terrainHeight(x,z);
 const roof=(x,z)=>world.worldSupportHeight?.(x,z,1000,false)??sample(x,z);
 const buildings=world.BUILDINGS||[];
 const outdoors=(x,z,y)=>!buildings.some(b=>Math.abs(x-b.x)<=b.w/2-.12&&Math.abs(z-b.z)<=b.d/2-.12&&y+1.7*.72<sample(b.x,b.z)+(Number.isFinite(b.floorH)&&Number.isFinite(b.levels)?b.floorH*Math.max(1,b.levels):b.h||0)-.08);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=-limit+(i+.5)*step,z=-limit+(j+.5)*step,y=sample(x,z);
  blocked[j*n+i]=Math.abs(x)>limit-5.65||Math.abs(z)>limit-5.65||!outdoors(x,z,y)||!!collision.worldBlockerAt(x,z,y,10.5,5.55,true)?1:0;
 }
 const point=(x,z,top=false)=>[x,(top?roof(x,z):sample(x,z))+.11,z];
 const triangle=(a,b,c)=>{if(Math.max(a[1],b[1],c[1])-Math.min(a[1],b[1],c[1])<step*1.2)pos.push(...a,...b,...c);};
 function line(x1,z1,x2,z2){
  const dx=x2-x1,dz=z2-z1;
  // Build physical dashes instead of relying on platform-specific GL line widths.
  for(let t=0;t<1;t+=.5){
   const u=Math.min(1,t+.29),x=x1+dx*t,z=z1+dz*t,X=x1+dx*u,Z=z1+dz*u;
   const h=.12,nx=dz/step*h,nz=-dx/step*h;
   const a=point(x+nx,z+nz),b=point(X+nx,Z+nz),c=point(X-nx,Z-nz),d=point(x-nx,z-nz);
   if(Math.max(a[1],b[1],c[1],d[1])-Math.min(a[1],b[1],c[1],d[1])<step*1.2)edge.push(...a,...b,...c,...a,...c,...d);
  }
 }
 for(let j=0;j<n;j++)for(let i=0;i<n;i++)if(at(i,j)){
  const x=-limit+i*step,z=-limit+j*step;
  // Use terrain for the floor and actual support surfaces for the tops.
  for(const top of [false,true]){
   const a=point(x,z,top),b=point(x+step,z,top),c=point(x+step,z+step,top),d=point(x,z+step,top);
   if(top&&Math.max(a[1]-sample(x,z),b[1]-sample(x+step,z),c[1]-sample(x+step,z+step),d[1]-sample(x,z+step))<.25)continue;
   triangle(a,b,c);triangle(a,c,d);
  }
  if(inside(i-1,j)&&!at(i-1,j))line(x,z,x,z+step);
  if(inside(i+1,j)&&!at(i+1,j))line(x+step,z,x+step,z+step);
  if(inside(i,j-1)&&!at(i,j-1))line(x,z,x+step,z);
  if(inside(i,j+1)&&!at(i,j+1))line(x,z+step,x+step,z+step);
 }
 const group=new T.Group();group.name='Devourer restricted areas';group.visible=false;
 function mesh(values,opts){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(values,3));g.computeBoundingSphere();
  const m=new T.MeshBasicMaterial({side:T.DoubleSide,depthWrite:false,toneMapped:false,...opts});
  m.userData.thermalOpticSignature=true;const node=new T.Mesh(g,m);node.raycast=()=>{};group.add(node);return node;
 }
 mesh(pos,{color:0x000000,transparent:true,opacity:.40}).renderOrder=6;
 mesh(edge,{color:0xffbe35}).renderOrder=7;
 return group;
}
