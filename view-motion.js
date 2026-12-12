// Camera-space presentation only. Inputs are elapsed seconds and radians.
// Equipment and switch progress come from the client's existing action clocks.
const clamp=(v,min=-1,max=1)=>Math.min(max,Math.max(min,v));
function ease(x){x=clamp(x,0,1);return x*x*(3-2*x);}
export function createMotion(){
  return {yaw:NaN,pitch:NaN,turn:0,tilt:0,lean:0,travel:0,gait:0};
}
export function stepMotion(s,dt,{yaw,pitch,side,forward,phase,gait,sprint,crouch,aim,reduced}){
  const dy=yaw-s.yaw,dx=pitch-s.pitch;
  const wrapped=Math.atan2(Math.sin(dy),Math.cos(dy));
  const cut=!(dt>0&&dt<=.1&&Math.abs(wrapped)<.7&&Math.abs(dx)<.7);
  s.yaw=yaw;s.pitch=pitch;
  const a=cut?1:-Math.expm1(-18*dt),b=cut?1:-Math.expm1(-12*dt);
  s.turn+=((cut?0:clamp(wrapped/(dt*3.6)))-s.turn)*a;
  s.tilt+=((cut?0:clamp(dx/(dt*3.2)))-s.tilt)*a;
  s.lean+=(clamp(side)-s.lean)*b;
  s.travel+=(clamp(forward)-s.travel)*b;
  s.gait+=(clamp(gait,0,1)-s.gait)*a;
  const weight=(1-aim)*(reduced ? .15 : 1);
  const stride=s.gait*(1+.48*sprint)*(1-.46*crouch);
  const lateral=Math.sin(phase)*stride,step=Math.cos(2*phase)*stride;
  return {
    x:weight*(.014*lateral+.024*s.turn-.018*s.lean),
    y:weight*(-.010*step-.014*s.tilt-.007*Math.abs(s.lean)),
    z:weight*(.013*s.travel+.005*step),
    rx:weight*(-.032*s.tilt-.010*step),
    ry:weight*(-.045*s.turn+.014*s.lean),
    rz:weight*(.018*lateral+.035*s.turn-.057*s.lean)
  };
}
export function exchangePose(progress){
  const outgoing=progress<.44;
  return {outgoing,drop:outgoing?ease(progress/.44):1-ease((progress-.44)/.56)};
}
export function equipmentPose(action,now,duration){
  const {phase,startedAt,commitAt,recoverStartedAt,recoverUntil}=action;
  const returning=phase==='weaponRecover';
  if(!returning&&phase!=='equipmentAim'&&phase!=='equipmentThrow')return null;
  // A quick tap can enter the release while the hand is still rising.
  const weight=returning?1-ease((now-recoverStartedAt)/Math.max(1,recoverUntil-recoverStartedAt)):ease((now-startedAt)/105);
  const reach=returning?1:phase==='equipmentThrow'?ease(1-(commitAt-now)/duration):0;
  const arc=4*reach*(1-reach);
  return {weight,x:-.22+.116*reach-.034*arc,y:-.165+.078*reach+.053*arc,
    z:-.60-.205*reach+.050*arc,rx:-.39-.62*reach,ry:.27-.22*reach,rz:-.22+.29*reach};
}
