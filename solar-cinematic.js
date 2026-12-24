// Stylized game-only falling-star presentation shared by live play and replay.
export const solarVisualScale=limit=>Math.max(27,Math.min(46,limit*.40));
export function solarVisualApproach(limit,p,ground=0){
 const radius=solarVisualScale(limit),t=Math.max(0,Math.min(1,p)),q=.15*t+.85*t*t*t;
 const a=[limit*1.32,Math.max(210,limit*2.35),limit*.85],b=[0,ground+radius,0];
 return {position:a.map((v,i)=>v+(b[i]-v)*q),radius:radius*(.055+.945*Math.pow(t,1.5)),direction:a.map((v,i)=>v-b[i])};
}
// Build a surface decal from small triangles rather than a plane at its center.
// Height discontinuities (roof edges, walls and ledges) are clipped, not bridged.
export function solarSurfacePatch(T,support,x,z,width,depth,yaw=0){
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
  const cx=(a.x+b.x+c.x)/3,cz=(a.z+b.z+c.z)/3,h=support(cx,cz);
  if(!Number.isFinite(h)||Math.abs(h-(a.y+b.y+c.y)/3)>.16)return;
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
