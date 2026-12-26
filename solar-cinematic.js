// Stylized game-only falling-star presentation shared by live play and replay.
export const solarVisualScale=limit=>Math.max(27,Math.min(46,limit*.40));
export function solarVisualApproach(limit,p,ground=0){
 const radius=solarVisualScale(limit),t=Math.max(0,Math.min(1,p)),q=.16*t+.44*t**3+.40*t**7;
 const a=[limit*1.32,Math.max(210,limit*2.35),limit*.85],b=[0,ground+radius,0];
 return {position:a.map((v,i)=>v+(b[i]-v)*q),radius:radius*(.055+.945*Math.pow(t,2.25)),direction:a.map((v,i)=>v-b[i])};
}
// Build a surface decal from small triangles rather than a plane at its center.
// Height discontinuities (roof edges, walls and ledges) are clipped, not bridged.
export function solarSurfacePatch(T,support,x,z,width,depth,yaw=0,clear=()=>true){
 const nx=Math.max(4,Math.ceil(width/.85)),nz=Math.max(4,Math.ceil(depth/.85)),pos=[],uv=[];
 const c=Math.cos(yaw),s=Math.sin(yaw),grid=[];
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const u=i/nx,v=j/nz,a=(u-.5)*width,b=(v-.5)*depth,px=x+a*c-b*s,pz=z+a*s+b*c;
  grid.push({x:px,z:pz,y:support(px,pz),u,v});
 }
 function triangle(a,b,c){
  if(![a,b,c].every(v=>Number.isFinite(v.y)))return;
  const low=Math.min(a.y,b.y,c.y),high=Math.max(a.y,b.y,c.y);
  if(high-low>Math.max(.34,Math.max(width/nx,depth/nz)*.75))return;
  // Check vertices, edge midpoints and center against the topmost physical
  // support and its clearance. Reject triangles crossing thin walls or steps.
  for(const [u,v,w] of [[1,0,0],[0,1,0],[0,0,1],[.5,.5,0],[.5,0,.5],[0,.5,.5],[1/3,1/3,1/3]]){
   const px=a.x*u+b.x*v+c.x*w,pz=a.z*u+b.z*v+c.z*w,py=a.y*u+b.y*v+c.y*w,h=support(px,pz);
   if(!Number.isFinite(h)||Math.abs(h-py)>.12||!clear(px,pz,py))return;
  }
  for(const v of [a,b,c]){pos.push(v.x,v.y+.045,v.z);uv.push(v.u,v.v);}
 }
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const a=grid[j*(nx+1)+i],b=grid[j*(nx+1)+i+1],d=grid[(j+1)*(nx+1)+i],e=grid[(j+1)*(nx+1)+i+1];
  triangle(a,d,b);triangle(b,d,e);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 return geometry;
}

// Advance visual embers/molten particles in short increments. Once a particle
// touches the world it is retired permanently, never reappearing through a wall.
export function solarParticleVisible(d,t,blocked){
 if(t<0||t>=d.life||d.stopped)return false;
 const prior=d.checkedAt??0;
 if(t<prior)return false;
 const span=t-prior;
 const speed=Math.hypot(d.vx,d.vz,Math.max(Math.abs(d.vy-34*prior),Math.abs(d.vy-34*t)));
 const steps=Math.max(1,Math.ceil(span*speed/.35));
 for(let i=0;i<=steps;i++){
  const q=prior+span*i/steps,x=d.x+d.vx*q,z=d.z+d.vz*q,y=d.y+d.vy*q-17*q*q;
  if(blocked(x,y,z)){d.stopped=true;return false;}
 }
 d.checkedAt=t;
 return true;
}
