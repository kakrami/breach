// Render-only gait in model space (+X right, -Z forward). Positions supplied by
// interpolation remain authoritative. A step spans one half cycle.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=x=>x*x*(3-2*x);
const tau=2*Math.PI;
const foot=()=>({x:0,z:0,h:0,toe:0,locked:false,wx:0,wz:0});
function fresh(p,yaw){
  return {x:p.x,y:p.y,z:p.z,yaw,cycle:0,side:0,forward:0,pace:0,weight:0,
    turn:0,air:0,rise:0,fall:0,wasAir:false,impact:0,elapsed:1,land:0,
    left:foot(),right:foot(),contact:0};
}
function step(f,s,d,c,sin,cos,scale,stepLength,stance,squat){
  const q=(d.cycle+(s>0 ? .5 : 0))%1;
  const moving=d.weight*(1-d.air);
  const swing=clamp((q-stance)/(1-stance),0,1);
  const arc=Math.sin(Math.PI*swing);
  const span=stepLength*stance;
  // Linear ground pass, then a smooth recovery with a small trailing heel.
  const travel=q<stance ? span-2*q*stepLength :
    span*(2*smooth(swing)-1-.22*Math.sin(tau*swing));
  const baseX=s*(.15+squat*.04+(.141+.023*d.pace)*Math.abs(d.side)*moving),baseZ=s*.067*(1-d.weight);
  let x=baseX+travel*d.side*moving;
  let z=baseZ-travel*(d.forward+s*d.turn*.58)*moving;
  const plant=q<stance&&moving>.33&&d.weight>.55&&d.air<.05;
  if(plant){
    if(!f.locked){
      f.wx=d.x+scale*(cos*x+sin*z);
      f.wz=d.z+scale*(cos*z-sin*x);
      d.contact=s;
    }
    const dx=(f.wx-d.x)/scale,dz=(f.wz-d.z)/scale;
    // Release the lock near the limits of reach, including abrupt reversals.
    x+=clamp(dx*cos-dz*sin-x,-.093,.093);
    z+=clamp(dx*sin+dz*cos-z,-.105,.105);
  }
  f.locked=plant;
  // Keep separate lanes on lateral strides so the boots never pass through each other.
  f.x=s*clamp(s*x,.09,.515);
  f.z=clamp(z,-.404,.40);
  f.h=arc*arc*moving*(.075+.19*d.pace)*(1-.45*squat);
  f.toe=arc*arc*moving*(-.28-.35*d.pace+.48*swing)*(d.forward<0?-.46:1);
  f.h=Math.max(f.h,-.21*Math.sin(f.toe),.109*Math.sin(f.toe));
  if(c){
    const wx=d.x+(cos*f.x+sin*f.z)*scale,wz=d.z+(cos*f.z-sin*f.x)*scale;
    f.h+=clamp((c(wx,wz)-d.y)/scale,-.085,.085)*(1-d.air);
  }
  const leading=s<0;
  f.x+=(s*.18-f.x)*d.air;
  f.z+=((leading?-.22:.19)+d.rise*.057-f.z)*d.air;
  f.h+=((leading ? .19:.13)+d.rise*(leading ? .046:.07)-f.h)*d.air;
  f.toe+=((leading?-.10:-.43)-f.toe)*d.air;
}
export function advanceDrive(d,p,yaw,dt,airborne,crouch,slide,scale=1,height=null){
  if(!d||!(dt>0&&dt<=.15))d=fresh(p,yaw);
  dt=clamp(dt||0,.001,.15);
  const dx=p.x-d.x,dz=p.z-d.z,dy=p.y-d.y;
  const dist=Math.hypot(dx,dz)/scale;
  const angle=Math.atan2(Math.sin(yaw-d.yaw),Math.cos(yaw-d.yaw));
  if(dist>Math.max(.6,dt*22)||Math.abs(dy)>Math.max(1.3,dt*23)||Math.abs(angle)>1.35)
    return advanceDrive(null,p,yaw,dt,airborne,crouch,slide,scale,height);
  d.x=p.x;d.z=p.z;d.yaw=yaw;d.y=p.y;d.contact=0;
  const sin=Math.sin(yaw),cos=Math.cos(yaw);
  const fast=-Math.expm1(-21*dt),soft=-Math.expm1(-13*dt);
  const moving=dist>.14*dt&&!airborne&&slide<.36;
  const turn=clamp(angle/(dt*3.4),-1,1);
  const travel=moving?dist:0;
  const pivot=!airborne&&slide<.36&&!moving&&Math.abs(turn)>.08;
  const velocity=travel/dt;
  const gain=moving?1/(scale*dist):0;
  d.side+=((dx*cos-dz*sin)*gain-d.side)*fast;
  d.forward+=(-(dx*sin+dz*cos)*gain-d.forward)*fast;
  d.turn+=(turn-d.turn)*soft;
  d.pace+=(clamp((velocity-1.7)/5.4,0,1)-d.pace)*soft;
  d.weight+=(clamp(velocity/1.4+(pivot?Math.abs(turn)*1.6:0),0,1)-d.weight)*soft;
  if(airborne)d.fall=Math.max(d.fall,-dy/dt);
  if(d.wasAir&&!airborne){d.impact=clamp((Math.max(d.fall,-dy/dt)-.9)/6,0,1);d.elapsed=0;d.fall=0;}
  d.wasAir=airborne;d.elapsed+=dt;
  const t=clamp(d.elapsed/.285,0,1);
  d.land=d.impact*16*t*(1-t)**3/1.6875;
  d.air=airborne ? d.air+(1-d.air)*fast : d.air*Math.exp(-48*dt);
  d.rise+=(clamp(dy/dt/5,-1,1)-d.rise)*soft;
  // A faster gait spends less of the cycle in contact with the ground.
  const length=clamp(.48+.145*velocity,.50,2.35)*(1-.14*crouch);
  const stance=Math.min(.52,(.29+.067*d.pace-(.12+.04*d.pace)*Math.abs(d.side))*(1-.27*crouch)/length);
  const steps=pivot?Math.abs(angle)/.82:travel/length;
  d.cycle=(d.cycle+Math.min(steps,dt*5.15)*.5)%1;
  step(d.left,-1,d,height,sin,cos,scale,length,stance,crouch);
  step(d.right,1,d,height,sin,cos,scale,length,stance,crouch);
  return d;
}

// Store only pose data in the replay, never live contact anchors.
const keys=['cycle','side','forward','pace','weight','turn','air','rise','land'];
export function recordDrive(d){
  if(!d)return null;
  const p={};
  for(const k of keys)p[k]=d[k];
  for(const k of ['left','right']){
    const {x,z,h,toe}=d[k];p[k]={x,z,h,toe};
  }
  return p;
}
export function mixDrive(a,b,t){
  if(!a||!b)return a||b;
  const p={};
  for(const k of keys)p[k]=a[k]+(b[k]-a[k])*t;
  if(Math.abs(b.cycle-a.cycle)>.5)p.cycle=(p.cycle+1+Math.sign(a.cycle-b.cycle)*t)%1;
  for(const side of ['left','right']){
    const f=p[side]={};
    for(const k of ['x','z','h','toe'])f[k]=a[side][k]+(b[side][k]-a[side][k])*t;
  }
  return p;
}
